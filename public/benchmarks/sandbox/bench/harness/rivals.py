"""One opt-in customer lifecycle sample or preflight. No scheduler, live default, implicit account or public upload."""
from __future__ import annotations

import argparse
import hashlib
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from importlib.metadata import version
import json
import os
from pathlib import Path
import sys
import time
import uuid

PINS = dict(line.split('==') for line in Path(__file__).with_name('requirements.txt').read_text().splitlines())
CREDS = {'e2b': ('E2B_API_KEY',), 'daytona': ('DAYTONA_API_KEY',),
         'modal': ('MODAL_TOKEN_ID', 'MODAL_TOKEN_SECRET'), 'blaxel': ('BL_WORKSPACE', 'BL_API_KEY')}


def eligibility(provider, plan, clock, env):
    """Check only explicit declarations from the project owner. No remote billing claims."""
    reasons = [k for k in ('terms_allow_run', 'dedicated_project', 'no_card', 'hard_stop', 'quota_checked')
               if plan.get(k) is not True]
    if provider != 'e2b' and not plan.get('region'):
        reasons.append('region')
    if provider == 'modal':
        if not plan.get('app') or plan.get('runtime') not in ('vm', 'gvisor'):
            reasons.append('app/runtime')
    elif not plan.get('image'):
        reasons.append('image')
    if plan.get('provider') != provider or not plan.get('cell'):
        reasons.append('provider/cell')
    try:
        valid_until = datetime.fromisoformat(plan['valid_until'])
        if valid_until <= clock + timedelta(minutes=20):
            reasons.append('expiry')
    except (TypeError, KeyError, ValueError):
        reasons.append('expiry')
    try:
        remaining, bound = (Decimal(str(plan[k])) for k in ('credit_usd', 'worst_case_usd'))
        if not (remaining.is_finite() and bound.is_finite() and 0 < bound <= remaining*Decimal('.8')):
            reasons.append('reserve')
    except (ArithmeticError, KeyError):
        reasons.append('reserve')
    if any(not env.get(k) for k in CREDS[provider]):
        reasons.append('client_auth')
    return reasons


class Arm:
    """The create/exec/stop/resume/delete contract used by agent-container h2h_arms."""
    recovery = 'native_pause'
    def __init__(self, plan, tag):
        self.plan, self.tag = plan, tag

    def describe(self, box):
        return {}

    def close(self):
        pass


class E2B(Arm):
    def create(self, op, i):
        from e2b import Sandbox
        sb = Sandbox.create(self.plan['image'], timeout=300, request_timeout=120,
                            idempotency_key=self.tag, metadata={'bench': self.tag},
                            allow_internet_access=False, secure=True,
                            lifecycle={'on_timeout':'kill','auto_resume':False,'paused_retention':3600})
        return {'id':sb.sandbox_id, 'sb':sb}

    def exec(self, box, cmd, timeout=30):
        p = box['sb'].commands.run(cmd, timeout=timeout)
        return p.exit_code, p.stdout, p.stderr

    def describe(self, box):
        d = box['sb'].get_info()
        return dict(cpu_count=d.cpu_count, memory_mib=d.memory_mb, state=str(d.state))

    def stop(self, box):
        box['sb'].pause(request_timeout=120)
        if str(box['sb'].get_info().state) != 'paused':
            raise RuntimeError('unconfirmed pause')

    def resume(self, box):
        sb = box['sb'].connect(timeout=300, request_timeout=120)
        if sb.sandbox_id != box['id'] or str(sb.get_info().state) != 'running':
            raise RuntimeError('unconfirmed resume')
        return box

    def delete(self, box):
        from e2b import SandboxNotFoundException
        sb = box['sb']
        sb.kill()
        try:
            sb.get_info()
        except SandboxNotFoundException:
            return
        raise RuntimeError('deletion not confirmed')


class DaytonaV2(Arm):
    def __init__(self, plan, tag):
        super().__init__(plan, tag)
        from daytona import Daytona
        self.client = Daytona()

    def create(self, op, i):
        from daytona.v2 import Resources
        sb = self.client.v2.create(
            self.plan['image'], region=self.plan['region'], labels={'bench':self.tag},
            idempotency_key=self.tag, persistent=True, wait_seconds=120,
            resources=Resources(cpu=.5, cpu_max=.5, memory_mib=2048, memory_max_mib=2048,
                                disk_mib=10240, disk_max_mib=10240),
            lifecycle_policy={'timeout_seconds':300, 'on_timeout':'delete'},
            network_policy={'block_all': True})
        return {'id':sb.id, 'sb':sb}

    def exec(self, box, cmd, timeout=30):
        sb = box['sb']
        if sb.state != 'started':
            raise RuntimeError('not started')
        p = sb.exec(cmd, timeout=timeout, execution_timeout=timeout)
        return p.exit_code, p.stdout, p.stderr

    def describe(self, box):
        sb = box['sb']
        sb.refresh_data()
        return dict(reported_region=sb.region, physical_cores=sb.cpu_max,
                    memory_mib=sb.memory_max_mib, disk_mib=sb.disk_max_mib)

    def stop(self, box):
        box['sb'].pause(timeout=120)
        if box['sb'].state != 'paused':
            raise RuntimeError('unconfirmed pause')

    def resume(self, box):
        box['sb'].resume(timeout=120)
        if box['sb'].id != box['id'] or box['sb'].state != 'started':
            raise RuntimeError('unconfirmed resume')
        return box

    def delete(self, box):
        box['sb'].delete(timeout=60)  # v2 waits for destroyed or authoritative absence

    def close(self):
        self.client.close()


class Modal(Arm):
    recovery = 'filesystem_snapshot_boot'

    def __init__(self, plan, tag):
        super().__init__(plan, tag)
        import modal
        self.app = modal.App.lookup(plan['app'], create_if_missing=False)
        self.image = modal.Image.debian_slim(python_version='3.11')

    def create(self, op, i, image=None):
        import modal
        sb = modal.Sandbox.create(app=self.app, image=self.image if image is None else image,
                                  tags={'bench':self.tag}, region=self.plan['region'],
                                  runtime=self.plan['runtime'], block_network=True,
                                  cpu=(.5,.5), memory=(2048,2048), timeout=300)
        return {'id':sb.object_id, 'sb':sb}

    def exec(self, box, cmd, timeout=30):
        p = box['sb'].exec('sh', '-c', cmd, timeout=timeout)
        p.wait()
        return p.returncode, p.stdout.read(), p.stderr.read()

    def stop(self, box):
        box['image'] = box['sb'].snapshot_filesystem(ttl=600)
        self.delete(box)

    def resume(self, box):
        return self.create('restore', 0, box['image'])

    def delete(self, box):
        if box['sb'].terminate(wait=True) is None:
            raise RuntimeError('termination not confirmed')


class Blaxel(Arm):
    recovery = 'automatic_standby_wake'

    def create(self, op, i):
        from blaxel.core import SyncSandboxInstance
        sb = SyncSandboxInstance.create({'name':self.tag, 'image':self.plan['image'],
                                         'region':self.plan['region'], 'memory':2048, 'ttl':'5m'},
                                        timeout=50)
        return {'id':sb.metadata.name, 'sb':sb}

    def exec(self, box, cmd, timeout=30):
        p = box['sb'].process.exec({'command':cmd, 'timeout':timeout, 'wait_for_completion':True})
        return p.exit_code, p.stdout or '', p.stderr or ''

    def describe(self, box):
        spec = box['sb'].spec
        return dict(reported_region=str(spec.region), memory_mb=int(spec.runtime.memory))

    def stop(self, box):
        from blaxel.core import SyncSandboxInstance
        end = time.monotonic() + 90
        while time.monotonic() < end:
            if str(SyncSandboxInstance.get(box['id']).sandbox.state) == 'STANDBY':
                return
            time.sleep(2)
        raise TimeoutError('standby not observed')

    def resume(self, box):
        # The first read itself triggers wake. Never report a zero-length resume.
        return box

    def delete(self, box):
        from blaxel.core import SyncSandboxInstance
        box['sb'].delete()
        end = time.monotonic()+60
        while time.monotonic() < end:
            try:
                if str(SyncSandboxInstance.get(box['id']).status) == 'TERMINATED':
                    return
            except Exception as exc:
                if getattr(exc, 'status_code', None) == 404:
                    return
                raise
            time.sleep(1)
        raise TimeoutError('termination not confirmed')


ARMS = {'e2b': E2B, 'daytona': DaytonaV2, 'modal': Modal, 'blaxel': Blaxel}


def elapsed(start, end):
    return round((end-start)*1000, 3)


def lifecycle(arm, row):
    """One lifecycle round. Capture errors without raw SDK text, IDs or guest data."""
    box = None
    phase = 'create'
    row.update(ok=False, recovery=arm.recovery, cleanup='unknown', charges_usd=None)
    try:
        row['started_at'] = datetime.now(timezone.utc).isoformat()
        start = time.monotonic()
        box = arm.create(row['op'], row['i'])
        created = time.monotonic()
        row['create_ms'] = elapsed(start, created)
        if created-start > 120:
            raise TimeoutError()
        phase = 'first_command'
        code, _, _ = arm.exec(box, 'true')
        first = time.monotonic()
        row.update(first_cmd_ms=elapsed(created, first), tti_ms=elapsed(start, first))
        if first-created > 30:
            raise TimeoutError()
        if code != 0:
            raise RuntimeError()
        phase = 'allocation'
        row['granted'] = arm.describe(box)
        phase = 'write'
        token = uuid.uuid4().hex
        path = 'bench-' + token[:10]
        code, _, _ = arm.exec(box, f'echo old > {path} && echo {token} > {path}')
        if code != 0:
            raise RuntimeError()
        phase = 'stop'
        begin = time.monotonic()
        arm.stop(box)
        stopped = time.monotonic()
        row['stop_ms'] = elapsed(begin, stopped)
        phase = 'resume'
        previous = box['id']
        box = arm.resume(box)
        running = time.monotonic()
        row['same_identity'] = previous == box['id']
        row['resume_ms'] = None if arm.recovery != 'native_pause' else elapsed(stopped,running)
        if arm.recovery == 'native_pause' and not row['same_identity']:
            raise RuntimeError()
        if running-stopped > 120:
            raise TimeoutError()
        phase = 'marker'
        code, text, _ = arm.exec(box, f'cat {path}')
        read = time.monotonic()
        row.update(resume_to_cmd_ms=elapsed(stopped,read), state_kept=code == 0 and text.strip() == token)
        if read-running > 30:
            raise TimeoutError()
        if not row['state_kept']:
            raise ValueError()
        row['ok'] = True
    except Exception as exc:
        row.update(error_phase=phase, error=type(exc).__name__)
    finally:
        if box is not None:
            before = time.monotonic()
            try:
                arm.delete(box)
                row['cleanup'] = 'terminated' if arm.recovery in ('filesystem_snapshot_boot', 'automatic_standby_wake') else 'deleted'
            except Exception as exc:
                row.update(ok=False, delete_error=type(exc).__name__)
            row['delete_ms'] = elapsed(before,time.monotonic())
        try:
            arm.close()
        except Exception as exc:
            row.update(ok=False, close_error=type(exc).__name__)
    return row


def run(provider, plan, live=False, index=None, prior=None):
    """A caller can supply one of 120 round indices and its own preflight receipt."""
    if index is not None and (type(index) != int or index not in range(120)):
        raise ValueError('Round must be in 0..119')
    shape = {k:plan.get(k) for k in ('provider','cell','region','runtime','app','image','week')}
    fingerprint = hashlib.sha256(json.dumps(shape,sort_keys=True).encode()).hexdigest()
    stamp = datetime.now(timezone.utc)
    tag = 'bench-' + uuid.uuid4().hex[:20]
    row = dict(provider=provider, sdk=PINS[provider], generation='v2' if provider=='daytona' else None,
               op='preflight', i=0, ok=False, t=stamp.isoformat(), tag=tag, scored=False,
               requested_region=plan.get('region') if provider!='e2b' else None,
               cell=plan.get('cell'), eligible_for_ranking=False)
    row.update(plan_shape_sha256=fingerprint, week=plan.get('week'),
               requested_runtime=plan.get('runtime') if provider=='modal' else None)
    reasons = eligibility(provider, plan, stamp, os.environ)
    if index is not None:
        row.update(op='lifecycle', i=index, block=index//10)
        if not plan.get('week'):
            reasons.append('week')
        if not (isinstance(prior, dict) and prior.get('op')=='preflight'
                and prior.get('provider')==provider and prior.get('sdk')==PINS[provider]
                and prior.get('plan_shape_sha256')==fingerprint and prior.get('ok') is True
                and prior.get('cleanup') in ('deleted','terminated')):
            reasons.append('preflight')
    if not live or reasons:
        return dict(row, status='offline' if not live else 'refused', missing=reasons)
    try:
        if version(provider) != PINS[provider]:
            return dict(row, status='sdk_mismatch')
        arm = ARMS[provider](plan, tag)
    except Exception as exc:
        return dict(row, status='client_error', error=type(exc).__name__)
    return lifecycle(arm, dict(row, status='attempted'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('provider', choices=ARMS)
    parser.add_argument('--plan', type=Path)
    parser.add_argument('--live', action='store_true', help='Use a permitted, dedicated, capped customer account')
    parser.add_argument('--round', type=int, metavar='0..119', help='One unranked customer sample')
    parser.add_argument('--receipt', type=Path, help='Successful JSON preflight for this plan')
    args = parser.parse_args()
    result = run(args.provider, json.loads(args.plan.read_text()) if args.plan else {}, args.live,
                 args.round, json.loads(args.receipt.read_text()) if args.receipt else None)
    print(json.dumps(result))
    sys.exit(int(args.live and not result['ok']))
