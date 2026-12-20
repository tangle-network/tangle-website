import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Button, Select, SelectContent, SelectItem, SelectTrigger, SegmentedControl,
} from '@tangle-network/ui/primitives';
import type { Agent, Campaign, Worker } from './climb';
import { confidence, improvementInterval } from '../../data/climb-measures';
import ScorePlot, { formatClimbScore } from './ScorePlot';
import RunDetails from './RunDetails';

function AgentName({ agent }: { agent: Agent }) {
  return <span className="job-choice"><img src={agent.logo} alt="" width="20" height="20" />{agent.name}</span>;
}

function finish(workers: Worker[]) {
  const totals = { higher: 0, tied: 0, lower: 0, missing: 0 };
  for (const { scores } of workers) {
    const first = scores[0];
    const last = scores.at(-1);
    if (first == null || last == null) totals.missing++;
    else if (last > first) totals.higher++;
    else if (last < first) totals.lower++;
    else totals.tied++;
  }
  return totals;
}

const questions: Record<string, string> = {
  traffic: 'Serve more requests before a server overloads.',
  audio: 'Delay each channel to make the combined sound louder.',
  bakery: 'Earn more per day without wasting unsold bread.',
};
const units: Record<string, string> = {
  traffic: 'Requests per second', audio: 'Energy (% of perfect sync)', bakery: 'Daily profit ($)',
};
type Selection = { task: string; index: number; round: number; opener?: HTMLButtonElement; example?: boolean };

export default function Hill({ tasks, agents, rounds, children, shell = false }: Campaign & { children: ReactNode; shell?: boolean }) {
  const [active, setActive] = useState(tasks[0].id);
  const [agent, filter] = useState('all');
  const [round, pickRound] = useState(rounds);
  const [selection, inspect] = useState<Selection>();
  const current = agents.find(a => a.id === agent);
  const free = useMemo(() => new Set(agents.filter(a => a.free).map(a => a.id)), [agents]);
  const groups = useMemo(() => tasks.map(task => {
    const workers = agent === 'all' ? task.workers : task.workers.filter(w => w.agent === agent);
    const improved = workers.filter(({ scores }) => {
      const first = scores[0];
      return first != null && scores.some(s => s != null && s > first);
    }).length;
    return { task, workers, improved, interval: improvementInterval(improved, workers.length) };
  }), [tasks, agent]);
  const totals = finish(groups.flatMap(g => g.workers));
  // Use the first complete traffic run in file order. Keep the example
  // independent of the comparison filter, including when the filter changes.
  const traffic = tasks.find(t => t.id === 'traffic')!;
  const exampleIndex = traffic.workers.findIndex(w => w.scores.every(score => score != null));
  const exampleScores = traffic.workers[exampleIndex]?.scores;
  const viewed = selection?.example
    ? { task: traffic, workers: traffic.workers }
    : groups.find(g => g.task.id === selection?.task);

  useEffect(() => {
    const params = new URL(location.href).searchParams;
    const linked = params.get('run');
    if (!linked) return;
    const requested = Number(params.get('round'));
    const linkedRound = Number.isInteger(requested) && requested > 0 && requested <= rounds ? requested : 1;
    for (const task of tasks) {
      const worker = task.workers.find(w => w.sandbox === linked);
      if (!worker) continue;
      const group = task.workers.filter(w => w.agent === worker.agent);
      filter(worker.agent);
      setActive(task.id);
      pickRound(linkedRound);
      inspect({ task: task.id, index: group.indexOf(worker), round: linkedRound });
      break;
    }
  }, [tasks, rounds]);

  return <>
    <div className="climb-question">
      <div>
        {shell ? <h2>Does another round improve the result?</h2> : <h3 className="display">How often did another try pay off?</h3>}
        <p className="lead">Each sandbox tunes traffic, audio or bakery settings for {rounds} rounds. Higher throughput, louder sound or more profit beats the opening score.</p>
        {exampleScores && <Button type="button" variant="bare" className="climb-example" aria-haspopup="dialog"
          onClick={event => inspect({ task: traffic.id, index: exampleIndex, round: 2, opener: event.currentTarget, example: true })}>
          <span>Follow one traffic run from {formatClimbScore(exampleScores[0]!)} to {formatClimbScore(exampleScores.at(-1)!)} requests per second</span>
          <ArrowRight size={17} />
        </Button>}
      </div>
      {children}
    </div>
    <div className="climb-board" id="benchmark-run">
      <div className="climb-heading">
        <h3 className="display">How the scores changed</h3>
        <Select value={agent} onValueChange={filter}>
          <SelectTrigger size="lg" aria-label="Filter by coding agent">
            {current ? <AgentName agent={current} /> : 'All coding agents'}
          </SelectTrigger>
          <SelectContent className="light">
            <SelectItem value="all">All coding agents</SelectItem>
            {agents.map(a => <SelectItem value={a.id} key={a.id} textValue={a.name}>
              <AgentName agent={a} />
            </SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      <div className="climb-sheet">
        <div className="climb-key">
          <span className="mean-key">Average</span>
          {!current?.free && <span className="plan-key">Plan model</span>}
          {(!current || current.free) && <span className="free-key">Free model</span>}
        </div>
        <div className="climb-picker">
          <SegmentedControl fill aria-label="Benchmark task" value={active} onValueChange={setActive}
            options={tasks.map(t => ({ value: t.id, label: t.label }))} />
        </div>
        <div className="climb-plots">
          {groups.map(({ task, workers, improved, interval }) =>
            <section className="climb-task" data-task={task.id} data-active={active === task.id || undefined} key={task.id}>
              <div className="climb-target">
                <h4>{task.label}</h4>
                <p className="climb-brief">{questions[task.id]}</p>
                <div className="climb-unit">{units[task.id] ?? task.unit}</div>
              </div>
              <ScorePlot task={task} workers={workers} rounds={rounds} free={free}
                selected={round} onSelect={pickRound} />
              <div className="climb-spent">Compute <b>${workers.reduce((sum, w) => sum + w.compute, 0).toFixed(4)}</b></div>
              <div className="climb-interval">
                <a href="#intervals">{confidence} interval</a>
                <b>{interval}</b>
              </div>
              <Button variant="bare" type="button" className="climb-open"
                aria-label={'View ' + task.label + ' runs'} aria-haspopup="dialog"
                onClick={event => inspect({ task: task.id, index: 0, round, opener: event.currentTarget })}>
                <span><b>{improved} of {workers.length}</b> improved</span>
                <span>Runs <ArrowRight size={16} /></span>
              </Button>
            </section>)}
        </div>
        <div className="climb-finish" aria-live="polite">
          <strong>All tasks · Final vs. first</strong>
          <span><b>{totals.higher}</b> higher</span>
          <span><b>{totals.tied}</b> tied</span>
          <span><b>{totals.lower}</b> lower</span>
          <span><b>{totals.missing}</b> missing either score</span>
        </div>
      </div>
      {selection && viewed && <RunDetails {...viewed} agents={agents} selection={selection} onClose={() => {
        if (!selection.opener) {
          const url = new URL(location.href);
          url.searchParams.delete('run');
          url.searchParams.delete('round');
          history.replaceState(history.state, '', url);
        }
        inspect(undefined);
      }} />}
    </div>
  </>;
}
