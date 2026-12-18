"""Offline contract tests. Use real SDK call shapes, no provider RPCs."""
import inspect
import json
import os
from pathlib import Path
from datetime import datetime, timezone, timedelta
from types import SimpleNamespace as NS
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import MagicMock, patch
from importlib.metadata import version
import ledger
import rivals as r

PLAN = dict(cell='test',region='example',app='example',runtime='vm',image='example',
            terms_allow_run=True, dedicated_project=True, no_card=True, hard_stop=True,
            quota_checked=True, credit_usd='1.25',worst_case_usd='1.00',
            valid_until=(datetime.now(timezone.utc)+timedelta(hours=1)).isoformat())

class Shell:
    def __init__(self):
        self.file = ''
    def __call__(self, cmd, **kwargs):
        if 'echo old' in cmd:
            self.file = cmd.split('&& echo ')[1].split()[0]
        data = self.file if cmd.startswith('cat ') else ''
        return NS(exit_code=0,stdout=data,stderr='')

class Tests(unittest.TestCase):
    def exercise(self, arm):
        result = r.lifecycle(arm,dict(op='preflight',i=0))
        self.assertTrue(result['ok'],result)
        self.assertTrue(result['state_kept'])
        self.assertIsNone(result['charges_usd'])
        return result

    def test_default_offline(self):
        for provider in r.ARMS:
            self.assertEqual(version(provider), r.PINS[provider])
            row = json.loads(subprocess.check_output([sys.executable,'rivals.py',provider]))
            self.assertFalse(row['scored'])
            self.assertEqual(row['status'],'offline')

    def test_refusals(self):
        for provider in r.ARMS:
            env = {k:'test-only' for k in r.CREDS[provider]}
            now = datetime.now(timezone.utc)
            plan = dict(PLAN,provider=provider)
            self.assertFalse(r.eligibility(provider,plan,now,env))
            for change in [dict(credit_usd='1.24'),dict(worst_case_usd='NaN'), dict(hard_stop=False),
                           dict(valid_until=now.isoformat()),dict(no_card=False),dict(terms_allow_run=False)]:
                self.assertTrue(r.eligibility(provider,{**plan,**change},now,env))
            with patch.dict(os.environ,{},clear=True):
                self.assertEqual(r.run(provider,plan,True)['status'],'refused')

    def test_e2b(self):
        import e2b
        s = MagicMock(sandbox_id='id')
        s.commands.run.side_effect = Shell()
        s.get_info.side_effect = [NS(cpu_count=2,memory_mb=2048,state='running'),
            NS(state='paused'),NS(state='running'),e2b.SandboxNotFoundException('absent')]
        s.connect.return_value=s
        with patch.object(e2b.Sandbox,'create',autospec=True,return_value=s) as create:
            self.exercise(r.E2B(PLAN,'tag'))
            self.assertFalse(create.call_args.kwargs['allow_internet_access'])
            s.kill.assert_called_once()

    def test_daytona(self):
        import daytona
        from daytona.v2.daytona import AsyncDaytona
        s = MagicMock(id='id',state='started',region='region')
        s.exec.side_effect=Shell()
        s.pause.side_effect=lambda **kw:setattr(s,'state','paused')
        s.resume.side_effect=lambda **kw:setattr(s,'state','started')
        with patch.object(daytona,'Daytona') as client:
            create = client.return_value.v2.create
            create.return_value=s
            self.exercise(r.DaytonaV2(PLAN,'tag'))
            inspect.signature(AsyncDaytona.create).bind(None,*create.call_args.args,**create.call_args.kwargs)
            self.assertEqual(create.call_args.kwargs['resources'].memory_max_mib,2048)
            s.delete.assert_called_once()
            client.return_value.close.assert_called_once()

    def test_modal(self):
        import modal
        shell = Shell()
        def execute(a,b,cmd,**kw):
            p=MagicMock(returncode=0)
            p.stdout.read.return_value=shell(cmd).stdout
            return p
        boxes = [MagicMock(object_id=str(i)) for i in range(2)]
        for box in boxes:
            box.exec.side_effect=execute
            box.terminate.return_value=0
        with patch.object(modal.App,'lookup',autospec=True), patch.object(
                modal.Sandbox,'create',autospec=True,side_effect=boxes) as create:
            row=self.exercise(r.Modal(PLAN,'tag'))
            self.assertFalse(row['same_identity'])
            self.assertIsNone(row['resume_ms'])
            self.assertIs(create.call_args.kwargs['image'],boxes[0].snapshot_filesystem.return_value)
            for box in boxes:
                box.terminate.assert_called_once_with(wait=True)

    def test_blaxel(self):
        from blaxel.core import SyncSandboxInstance as B
        shell=Shell()
        s=MagicMock()
        s.metadata.name='tag'
        s.spec.runtime.memory=2048
        s.process.exec.side_effect=lambda cfg:shell(cfg['command'])
        with patch.object(B,'create',autospec=True,return_value=s), patch.object(B,'get',autospec=True,
                side_effect=[NS(sandbox=NS(state='STANDBY')),NS(status='TERMINATED')]):
            row=self.exercise(r.Blaxel(PLAN,'tag'))
            self.assertIsNone(row['resume_ms'])
            s.delete.assert_called_once()

    def test_failure_and_cleanup(self):
        arm=MagicMock(recovery='native_pause')
        arm.create.return_value={'id':'id'}
        arm.resume.return_value=arm.create.return_value
        arm.describe.return_value={}
        arm.exec.return_value=(0,'old','')
        arm.delete.side_effect=RuntimeError('secret error body')
        row=r.lifecycle(arm,dict(op='preflight',i=0))
        self.assertFalse(row['ok'])
        self.assertEqual(row['error_phase'],'marker')
        self.assertEqual(row['cleanup'],'unknown')
        self.assertNotIn('secret',json.dumps(row))
        arm.delete.assert_called_once()
        arm.create.side_effect=TimeoutError()
        self.assertEqual(r.lifecycle(arm,dict(op='preflight',i=0))['error_phase'],'create')
        arm.delete.assert_called_once()

    def test_customer_round(self):
        plan = dict(PLAN, provider='e2b', week='example')
        with patch.dict(os.environ,{'E2B_API_KEY':'fake'}), patch.dict(r.ARMS,{'e2b':MagicMock()}) as arms:
            arm = arms['e2b'].return_value
            arm.recovery = 'native_pause'
            arm.create.return_value = {'id':'fixture'}
            arm.resume.return_value = arm.create.return_value
            arm.describe.return_value = {}
            shell = Shell()
            def call(box, cmd):
                return (0, shell(cmd).stdout, '')
            arm.exec.side_effect = call
            self.assertEqual(r.run('e2b',plan,True,0)['status'],'refused')
            prior = r.run('e2b',plan,True)
            row = r.run('e2b',plan,True,119,prior)
            self.assertEqual((row['ok'],row['block'],row['i']),(True,11,119))
            self.assertEqual(r.run('e2b',dict(plan,cell='other'),True,0,prior)['status'],'refused')
            with self.assertRaises(ValueError):
                r.run('e2b',plan,True,120,prior)
            self.assertEqual(arm.create.call_count,2)

    def test_costs(self):
        rows = [dict(week='w',provider=p,cell='c',task='patch',op='task',scored=True,
                     round=i,verified=i>0,gross_usd='1',net_usd='0') for p in ('a','b') for i in range(120)]
        rows[-1]['net_usd']=None
        report=ledger.summarize(rows)
        self.assertEqual(report['paired_verified'],119)
        self.assertEqual(report['paired_starts'],120)
        self.assertEqual(report['providers']['a']['gross_usd']['known_subtotal'],'120')
        self.assertIsNone(report['providers']['b']['net_usd']['per_pass'])
        self.assertIsNone(ledger.summarize(rows[:1])['providers']['a']['gross_usd']['per_pass'])
        for invalid in (rows+rows[:1], [rows[0],dict(rows[1],cell='d')]):
            with self.assertRaises(ValueError):
                ledger.summarize(invalid)

    @unittest.skipUnless(os.environ.get('H2H_DIR'),'Optional AC checkout')
    def test_upstream_fixture(self):
        base=Path(os.environ['H2H_DIR'])
        fixture=base.parents[1]/'fixtures'/'head-to-head-20261115T2146Z'
        with tempfile.TemporaryDirectory() as root:
            out=Path(root)/'tests/harness/scripts/head-to-head'
            out.mkdir(parents=True)
            for src in (base/'h2h_arms.py',Path('rivals.py'),Path('requirements.txt')):
                shutil.copy(src,out)
            subprocess.run(['git','apply',str(Path('h2h.patch').absolute())],cwd=root,check=True)
            for provider in r.ARMS:
                row=json.loads(subprocess.check_output([sys.executable,'-I',str(out/'h2h_arms.py'),provider,
                    str(fixture/'plan.json'),'customer-check']))
                self.assertEqual(row['status'],'offline')
                self.assertIn('client',row)
                self.assertEqual(row['op'],'preflight')
            dest=Path(root)/'archive'
            shutil.copytree(fixture,dest)
            subprocess.run([sys.executable,'-I',str(base/'h2h_report.py'),str(dest)],check=True,
                           stdout=subprocess.DEVNULL)
            self.assertTrue((dest/'summary.md').is_file())
