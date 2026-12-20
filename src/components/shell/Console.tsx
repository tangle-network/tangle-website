import { useEffect, useRef, useState } from 'react';
import { ChatComposer, RunningWorkStrip } from '@tangle-network/ui/chat';
import { Layers3, ArrowUp, ChevronDown, ChevronRight, Play, RotateCcw, Terminal, X } from 'lucide-react';
import { Button, Checkbox, Dialog, DialogClose, DialogContent, DialogTitle, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import AgentMark from './AgentMark';
import Outputs from './Outputs';
import RunSetup, {type LaunchAgent, type LaunchMachine} from './RunSetup';

type Turn = { output: string | null; round: number; score: number | null; sandbox: string; seconds: number; cost: number | null };
type Task = { title: string; answerLabel: string; prompt: string; unit: string; histories: Record<string, Turn[]> };
type Props = { agents: LaunchAgent[]; tasks: Task[]; bills: Record<string,number>; hourly: number; machine: LaunchMachine };

function resultLabel(turn: Turn | undefined, unit: string, compact = false) {
  if (!turn) return 'Awaiting result';
  if (turn.score === null) return 'No score returned';
  const number = turn.score.toLocaleString('en-US', { maximumFractionDigits: compact ? 2 : 5 });
  if (compact && unit === 'USD/day') return '$' + number + '/day';
  if (compact && unit === '% of coherent energy') return number + '%';
  return number + ' ' + (compact && unit === 'requests/s' ? 'req/s' : unit);
}

export default function Console({ agents, tasks, bills, machine, hourly }: Props) {
  const [draft, setDraft] = useState(tasks[0].title);
  const [picked, setPicked] = useState(agents.slice(0, 2).map(agent => agent.id));
  const [frame, setFrame] = useState<number | null>(null);
  const [open, setOpen] = useState(false);
  const [inspected, inspect] = useState<string>();
  const opener = useRef<HTMLElement | null>(null);
  const picker = useRef<HTMLDetailsElement>(null);
  const chosen = agents.filter(agent => picked.includes(agent.id));
  const title = draft.trim();
  const sample = tasks.find(task => task.title === title);
  const histories = sample ? chosen.map(agent => sample.histories[agent.id]) : [];
  const rounds = Math.max(0, ...histories.map(turns => turns.length));
  const active = frame !== null && frame < rounds;
  const visible = histories.flatMap(turns => turns.slice(0, frame ?? rounds));
  const streamsMetered = visible.length > 0 && visible.every(turn => turn.cost !== null);
  const streamedCompute = visible.reduce((total, turn) => total + (turn.cost ?? 0), 0);
  const sandboxCompute = histories.reduce((total, turns) => total + bills[turns[0].sandbox], 0);
  const cost = active
    ? (streamsMetered ? '$' + streamedCompute.toFixed(4) + ' in rounds' : 'Compute pending')
    : '$' + sandboxCompute.toFixed(4) + ' sandbox compute';
  const destinations = chosen.map((agent, index) => {
    const turns = histories[index];
    const latest = turns?.slice(0, frame ?? rounds).at(-1);
    return {
      id: agent.id,
      name: agent.name,
      answer: sample ? latest?.output ?? undefined : title,
      sandbox: turns?.[0]?.sandbox,
      score: sample ? resultLabel(latest, sample.unit, true) : title ? 'Ready to launch' : 'Waiting for task',
    };
  });
  function chooseDraft(value: string) {
    setDraft(value);
    setFrame(null);
  }
  function toggleAgent(id: string, checked: boolean) {
    const ids = checked ? [...picked,id] : picked.filter(current => current !== id);
    setPicked(ids);
    setFrame(null);
  }
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setFrame(previous => (previous ?? 0) + 1), 1000);
    return () => clearTimeout(timer);
  }, [active, frame]);
  function showDetails(id?: string) {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    inspect(id);
    setOpen(true);
  }
  function send() {
    if (!title) return;
    if (picker.current) picker.current.open = false;
    if (sample) setFrame(0);
    else showDetails();
  }
  return <div className="conductor-console">
    <header className="conductor-header">
      <div className="conductor-title"><Layers3 size={17} aria-hidden="true"/><strong>Workspace</strong><span className="conductor-crumb">/</span><span className="conductor-crumb">New task</span></div>
    <div className="conductor-examples">
      <Select value={sample?.title ?? ''} onValueChange={chooseDraft}>
        <SelectTrigger aria-label="Choose an example task" size="sm">Example tasks</SelectTrigger>
        <SelectContent className="dark" data-theme="website">
          {tasks.map(task => <SelectItem key={task.title} value={task.title}>{task.title}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    </header>
    <ChatComposer value={draft} onValueChange={chooseDraft} onSend={send}
      inputProps={{'aria-label':'Task for your sandboxes', maxLength:4000}}
      placeholder="Describe a task for your agents…"
      controls={<details className="conductor-picker" ref={picker} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={event => { if (event.key === 'Escape') { event.currentTarget.open = false; event.currentTarget.querySelector('summary')?.focus(); } }}>
        <summary>
          <Terminal size={15}/><span>{chosen.map(agent => agent.name).join(' + ')}</span><ChevronDown size={13}/>
        </summary>
        <fieldset><legend>Coding agents</legend>{agents.map(agent => <label key={agent.id}>
          <Checkbox checked={picked.includes(agent.id)} disabled={picked.length === 1 && picked[0] === agent.id}
          aria-label={agent.name} onCheckedChange={checked => toggleAgent(agent.id,checked === true)}/><AgentMark id={agent.id}/><span>{agent.name}<small>{agent.model}</small></span></label>)}</fieldset>
      </details>}
      actions={<Button variant="bare" type="button" className="conductor-send" disabled={!draft.trim()} onClick={send}>{sample ? <Play size={14}/> : <ArrowUp size={15}/>} {sample ? 'Play run' : 'Set up run'}</Button>}/>
    <Outputs destinations={destinations} answerLabel={sample?.answerLabel} running={active} disabled={!title} onInspect={showDetails} />
    <RunningWorkStrip title={sample ? 'Run details' : 'Run setup'} detail={sample ? cost : chosen.map(agent=>agent.name).join(' + ') + ' · Local draft'}
      team={<span className="conductor-team">{chosen.map(agent => <img key={agent.id} alt="" src={'/images/harness/' + agent.id + (agent.id === 'codex' ? '.png' : '.svg')}/>)}</span>}
      state={active ? (frame ? 'Round ' + frame : 'Starting') : sample ? 'Recorded' : 'Draft'}
      action={<Button variant="bare" type="button" aria-label="Open run details" disabled={!title} onClick={() => showDetails()}><ChevronRight size={18}/></Button>}/>
    <a className="conductor-meter" href="#price-day">
      {machine.cpu} vCPU, {machine.memory} GiB RAM and {machine.diskGB} GiB disk for{' '}
      <b>${hourly.toFixed(4)} per sandbox-hour</b>
    </a>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="conductor-dialog" hideCloseButton aria-describedby={undefined}
        onCloseAutoFocus={event => {
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus();
          }
        }}>
      <div className="conductor-dialog-body">
        <DialogClose asChild><Button variant="ghost" size="icon-sm" className="conductor-close" aria-label="Close run details"><X size={18}/></Button></DialogClose>
        <DialogTitle>{title}</DialogTitle>
      {open && sample && <>
        <details className="conductor-prompt"><summary>Opening prompt</summary><p>{sample.prompt}</p></details>
        <p>Recorded sandbox rounds</p>
        {chosen.filter(agent => !inspected || inspected === agent.id).map(agent =>
          <div className="conductor-log" key={agent.id}>
            <strong>{agent.name}</strong> <small>{sample.histories[agent.id][0].sandbox}</small>
            <p>Sandbox compute · {'$' + bills[sample.histories[agent.id][0].sandbox].toFixed(4)}</p>
            {sample.histories[agent.id].map((turn, index) =>
              <div key={turn.round}>
                <span>Round {turn.round}</span>
                <span>{index < (frame ?? rounds) ? resultLabel(turn, sample.unit) : 'Waiting'}</span>
                <span>{index < (frame ?? rounds) ? turn.seconds + 's' : '—'}</span>
              </div>)}
          </div>)}
        <Button variant="bare" onClick={() => setFrame(0)}><RotateCcw size={15}/> Play from start</Button>
      </>}
      {open && !sample && <RunSetup task={title}
        agents={inspected ? chosen.filter(agent => agent.id === inspected) : chosen} machine={machine} />}
      </div>
      </DialogContent>
    </Dialog>
  </div>;
}
