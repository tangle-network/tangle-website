import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ChatComposer, RunningWorkStrip } from '@tangle-network/ui/chat';
import { ArrowUp, ChevronDown, ChevronRight, Download, Play, RotateCcw, Terminal, X } from 'lucide-react';

import Outputs from './Outputs';

const CodeBlock = lazy(() => import('@tangle-network/ui/markdown').then(({CodeBlock}) => ({default:CodeBlock})));

type Agent = { id: string; name: string; model: string };
type Turn = { round: number; score: number | null; sandbox: string; seconds: number; cost: number | null };
type Task = { title: string; unit: string; histories: Record<string, Turn[]> };
type Machine = { cpu: number; memory: number; diskGB: number };
type Props = { agents: Agent[]; tasks: Task[]; hourly: number; machine: Machine };

function commands(task: string, selected: Agent[], machine: Machine) {
  const quote = (value: string) => "'" + value.replaceAll("'", "'\\''") + "'";
  const credentials = selected.flatMap(agent => agent.id === 'codex' ?
    [': "${CODEX_SECRET:?Set CODEX_SECRET to your stored ChatGPT login secret}"'] :
    [': "${ROUTER_FREE_SECRET:?Set ROUTER_FREE_SECRET to your stored free-route key name}"']);
  return ['#!/usr/bin/env bash', 'set -euo pipefail', 'command -v jq >/dev/null', ...new Set(credentials), 'task=' + quote(task), '',
    'launch() {', '  local box', '  box=$(tangle sandbox create --json "$@" ' +
      '--cpu ' + machine.cpu + ' --memory ' + (machine.memory * 1024) + ' --disk ' + machine.diskGB + " | jq -er '.id')",
    '  echo "Clean up with: tangle sandbox delete $box --force"',
    '  tangle agent prompt --interactive "$box" -- "$task"', '}', 'pids=()',
    ...selected.flatMap(agent => ['launch --backend ' + agent.id + ' ' +
      (agent.id === 'codex' ? '--cli-auth "$CODEX_SECRET"' :
      '--backend-model ' + quote(agent.model) + ' --backend-base-url https://router.tangle.tools/v1 --backend-model-secret "$ROUTER_FREE_SECRET"') + ' &',
      'pids+=($!)']),
    'failed=0', 'for pid in "${pids[@]}"; do wait "$pid" || failed=1; done', 'exit "$failed"', '',
  ].join('\n');
}

export default function Console({ agents, tasks, machine, hourly }: Props) {
  const [draft, setDraft] = useState(tasks[0].title);
  const [picked, setPicked] = useState(agents.slice(0,2).map(agent => agent.id));
  const [run, setRun] = useState({ title: tasks[0].title, ids: picked });
  const [frame, setFrame] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLDetailsElement>(null);
  const chosen = agents.filter(agent => picked.includes(agent.id));
  const sample = tasks.find(task => task.title === run.title);
  const histories = sample ? run.ids.map(id => sample.histories[id]) : [];
  const rounds = Math.max(0, ...histories.map(turns => turns.length));
  const active = frame !== null && frame < rounds;
  const visible = histories.flatMap(turns => turns.slice(0, frame ?? rounds));
  const completeBill = visible.length > 0 && visible.every(turn => turn.cost !== null);
  const cost = completeBill ? '$' + visible.reduce((total, turn) => total + (turn.cost ?? 0), 0).toFixed(4) + ' compute' : 'Compute pending';
  const runner = agents.filter(agent => run.ids.includes(agent.id));
  const destinations = runner.map((agent,i) => {
    const turns = histories[i];
    const turn = turns?.slice(0,frame ?? rounds).at(-1);
    return {id:agent.id, name:agent.name, sandbox:turns?.[0]?.sandbox, score:!sample ? 'Ready to launch' :
      !turn ? 'Awaiting result' : turn.score === null ? 'No score returned' : turn.score.toLocaleString() + ' ' + sample.unit};
  });
  function chooseDraft(value: string, ids = picked) {
    setDraft(value);
    setRun({title:value.trim(),ids:agents.filter(agent => ids.includes(agent.id)).map(agent=>agent.id)});
    setFrame(null);
  }
  function toggleAgent(id: string, checked: boolean) {
    const ids = checked ? [...picked,id] : picked.filter(current => current !== id);
    setPicked(ids);
    chooseDraft(draft,ids);
  }
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setFrame(previous => (previous ?? 0) + 1), 1000);
    return () => clearTimeout(timer);
  }, [active, frame]);
  useEffect(() => {
    if (open) dialog.current?.showModal(); else dialog.current?.close();
  }, [open]);
  function send() {
    if (!draft.trim()) return;
    const title = draft.trim();
    setRun({title, ids: chosen.map(agent => agent.id)});
    setFrame(0);
    if (picker.current) picker.current.open = false;
    if (!tasks.some(task => task.title === title)) setOpen(true);
  }
  function download() {
    const url = URL.createObjectURL(new Blob([commands(run.title, runner, machine)], {type:'text/plain'}));
    const link = document.createElement('a');
    link.href = url; link.download = 'run-sandboxes.sh'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const preset = tasks.some(task => task.title === draft.trim());
  return <div className="conductor-console">
    <ChatComposer value={draft} onValueChange={chooseDraft} onSend={send}
      inputProps={{'aria-label':'Task for your sandboxes', maxLength:4000}}
      placeholder="Describe a task for your agents…"
      controls={<details className="conductor-picker" ref={picker} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus(); } }}>
        <summary><Terminal size={15}/>{chosen.map(agent => agent.name).join(' + ')}<ChevronDown size={13}/></summary>
        <fieldset><legend>Coding agents</legend>{agents.map(agent => <label key={agent.id}>
          <input type="checkbox" checked={picked.includes(agent.id)} disabled={picked.length === 1 && picked[0] === agent.id}
          onChange={event => toggleAgent(agent.id,event.currentTarget.checked)}/><span>{agent.name}<small>{agent.model}</small></span></label>)}</fieldset>
      </details>}
      actions={<button type="button" className="conductor-send" disabled={!draft.trim()} onClick={send}>{preset ? <Play size={14}/> : <ArrowUp size={15}/>} {preset ? 'Play run' : 'Get CLI script'}</button>}/>
    <label className="conductor-examples"><span>Example tasks</span><ChevronDown size={12}/><select aria-label="Choose an example task" value="" onChange={event => chooseDraft(event.currentTarget.value)}>
      <option value="" disabled>Example tasks</option>{tasks.map(task => <option key={task.title}>{task.title}</option>)}
    </select></label>
    <Outputs destinations={destinations}/>
    <RunningWorkStrip title={sample ? 'Run details' : 'Launch script'} detail={sample ? cost : runner.map(agent=>agent.name).join(' + ') + ' · Local draft'}
      team={<span className="conductor-team">{runner.map(agent => <img key={agent.id} alt="" src={'/images/harness/' + agent.id + (agent.id === 'codex' ? '.png' : '.svg')}/>)}</span>}
      state={active ? (frame ? 'Round ' + frame : 'Starting') : sample ? 'Recorded' : 'Draft'}
      action={<button type="button" aria-label="Open run details" disabled={!run.title} onClick={() => setOpen(true)}><ChevronRight size={18}/></button>}/>
    <a className="conductor-meter" href="#price-day">{machine.cpu} vCPU · {machine.memory} GB RAM · {machine.diskGB} GB disk <b>${hourly.toFixed(4)}/hr</b></a>
    <dialog className="conductor-dialog" ref={dialog} onClose={() => setOpen(false)} onClick={event => { if(event.target === dialog.current) setOpen(false); }}>
      <div className="conductor-dialog-body"><button className="conductor-close" aria-label="Close run details" onClick={() => setOpen(false)}><X size={18}/></button>
      <h2>{run.title}</h2>
      {sample ? <><p>Recorded sandbox rounds</p>{runner.map((agent, i) => <div className="conductor-log" key={agent.id}><strong>{agent.name}</strong> <small>{histories[i][0]?.sandbox}</small>
        {histories[i].map((turn, n) => <div key={turn.round}><span>Round {turn.round}</span><span>{n < (frame ?? rounds) ? (turn.score === null ? 'No score' : turn.score.toLocaleString() + ' ' + sample.unit) : 'Waiting'}</span><span>{n < (frame ?? rounds) ? turn.seconds + 's' : '—'}</span></div>)}</div>)}
        <button onClick={() => setFrame(0)}><RotateCcw size={15}/> Play from start</button></>
        : <><p>Sign in to the Tangle CLI and set the secret names in the script. Run the script with Bash to start a billed sandbox for each selection. It prints the terminal links and cleanup commands.</p>{open && <Suspense fallback={<p>Loading script…</p>}><CodeBlock label="run-sandboxes.sh" language="bash" light={false} code={commands(run.title,runner,machine)}/></Suspense>}<button onClick={download}><Download size={16}/> Download script</button></>}
      </div>
    </dialog>
  </div>;
}
