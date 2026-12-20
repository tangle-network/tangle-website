import { useEffect, useMemo, useRef, useState } from 'react';
import { Histogram } from '@tangle-network/charts/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogTitle } from '@tangle-network/ui/primitives';
import type { Agent, Task, Worker } from './climb';
import { formatClimbScore } from './ScorePlot';

type Turn = { prompt: string; output: string | null; feedback: string };
type History = Record<string, Turn[]>;
type Props = {
  task: Task; workers: Worker[]; agents: Agent[]; onClose: () => void;
  selection: { index: number; round: number; opener?: HTMLButtonElement };
};

const money = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 5,
}).format;

function CostDistribution({ task, workers }: {task: Task; workers: Worker[]}) {
  const { bins, unknown } = useMemo(() => {
    // Keep the task's dollar ranges fixed when a visitor filters by harness.
    const valid = (cost: number | null | undefined): cost is number =>
      typeof cost === 'number' && Number.isFinite(cost) && cost >= 0;
    const knownCosts = task.workers.map(w => w.compute).filter(valid);
    const maximum = Math.max(0, ...knownCosts);
    const ideal = maximum ? maximum / 6 : 1;
    const magnitude = 10 ** Math.floor(Math.log10(ideal));
    const width = magnitude * ([1, 2, 2.5, 5, 10].find(n => n >= ideal / magnitude) ?? 10);
    const bins = Array.from({length: Math.max(1, Math.ceil(maximum / width))}, (_, i) => ({
      lo: i * width, hi: (i + 1) * width, n: 0,
    }));
    let unknown = 0;
    for (const {compute} of workers) {
      if (valid(compute)) bins[Math.min(bins.length - 1, Math.floor(compute / width))].n++;
      else unknown++;
    }
    return {bins, unknown};
  }, [task, workers]);
  return <figure className="climb-cost-histogram">
    <figcaption>{task.label} · {workers.length} sandboxes</figcaption>
    <p>Sandboxes</p>
    {workers.length > unknown
      ? <Histogram bins={bins} unit="compute per sandbox" format={money} rows={10} color="var(--iris-9)" />
      : <p>No recorded compute bills.</p>}
    <p className="cost-axis">Compute per sandbox (USD)</p>
    <span className="sr-only">{bins.map(bin => money(bin.lo) + ' to ' + money(bin.hi) + ', ' + bin.n + (bin.n === 1 ? ' sandbox' : ' sandboxes')).join('. ')}</span>
    <small>Model charges excluded. {unknown ? unknown + (unknown === 1 ? ' sandbox with an unknown bill excluded.' : ' sandboxes with unknown bills excluded.') : 'Every sandbox has a recorded compute bill.'}</small>
  </figure>;
}

export default function RunDetails({ task, workers, agents, selection, onClose }: Props) {
  const [index, show] = useState(() => {
    const i = selection.index;
    if (!selection.opener || workers[i]?.scores[selection.round - 1] != null) return i;
    const available = workers.findIndex(w => w.scores[selection.round - 1] != null);
    return available < 0 ? i : available;
  });
  const [round, pick] = useState(selection.round - 1);
  const [history, setHistory] = useState<History | null>();
  const [open, setOpen] = useState(true);
  const [costOpen, setCostOpen] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const worker = workers[index];
  const { sandbox, scores } = worker;
  const agent = agents.find(a => a.id === worker.agent)!;
  const turn = history?.[sandbox]?.[round];
  const value = scores[round];
  const bestRound = scores.indexOf(Math.max(...scores.filter(s => s != null)));

  useEffect(() => {
    const controller = new AbortController();
    fetch('/benchmarks/climb/' + task.id + '.json', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('Run details unavailable');
        return response.json();
      }).then(setHistory)
      .catch(() => { if (!controller.signal.aborted) setHistory(null); });
    return () => controller.abort();
  }, [task.id]);

  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogContent className="climb-detail light" aria-describedby={undefined}
      onOpenAutoFocus={event => { event.preventDefault(); title.current?.focus({ preventScroll: true }); }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        const opener = selection.opener ?? document.querySelector<HTMLButtonElement>('.climb-task[data-active] .climb-open');
        opener?.focus({ preventScroll: true });
        onClose();
      }}>
      <DialogTitle ref={title} tabIndex={-1}>{task.title}</DialogTitle>
      <div className="climb-switch">
        <strong><img src={agent.logo} alt="" width="24" height="24" />{agent.name}</strong>
        <div>
          <Button variant="outline" size="icon" aria-label="Previous sandbox" disabled={workers.length < 2}
            onClick={() => show((index + workers.length - 1) % workers.length)}><ChevronLeft /></Button>
          <span aria-live="polite">{index + 1} / {workers.length}</span>
          <Button variant="outline" size="icon" aria-label="Next sandbox" disabled={workers.length < 2}
            onClick={() => show((index + 1) % workers.length)}><ChevronRight /></Button>
        </div>
      </div>
      <p className="climb-model">{agent.model} · {agent.free ? 'Free model' : 'Plan model'}</p>
      <div className="climb-attempts" role="group" aria-label={'Score by round in ' + task.unit}>
        {scores.map((s, i) =>
          <Button type="button" variant="bare" aria-pressed={i === round} key={i}
            aria-label={'Round ' + (i + 1) + (s == null ? ', no score' : ', ' + s + ' ' + task.unit) + (i === bestRound ? ', best score' : '')}
            data-best={i === bestRound || undefined} onClick={() => pick(i)}>
            <span>R{i + 1}</span><b>{s == null ? '—' : formatClimbScore(s)}</b>
          </Button>)}
      </div>
      <div className="climb-turn" aria-live="polite">
        <div><strong>Prompt</strong>
          <span>{value == null ? 'No score' : formatClimbScore(value) + ' ' + task.unit}</span>
        </div>
        {turn ? <>
          <p>{turn.prompt}</p>
          {turn.output ? <>
            <div><strong>Answer</strong><samp>{turn.output}</samp></div>
            <p>{turn.feedback}</p>
          </> : <p>The sandbox returned no answer this round.</p>}
        </> : <p>{history === undefined ? 'Loading the prompt…' : 'The prompt is unavailable.'}</p>}
      </div>
      <div className="climb-source">
        <span>{sandbox}</span>
        <strong>{Number.isFinite(worker.compute) ? money(worker.compute) + ' compute' : 'Compute bill unavailable'}</strong>
      </div>
      <details className="climb-cost-details" open={costOpen} onToggle={event => setCostOpen(event.currentTarget.open)}>
        <summary>Compare sandbox costs</summary>
        {costOpen && <CostDistribution task={task} workers={workers} />}
      </details>
    </DialogContent>
  </Dialog>;
}
