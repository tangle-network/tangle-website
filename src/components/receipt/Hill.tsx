import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import type { Campaign } from './climb';
import ScorePlot, { formatClimbScore } from './ScorePlot';
import RunDetails from './RunDetails';
import AgentPicker from '../AgentPicker';

// What each agent was asked, in plain words. The prompt itself is shown beneath, as the agents received it.
const names: Record<string, string> = { traffic: 'Balance six servers', audio: 'Line up six sounds', bakery: 'Run a bakery' };
const questions: Record<string, string> = {
  traffic: 'Split traffic across six servers of unknown size to serve the most requests per second before one overloads.',
  audio: 'Six sound pulses arrive out of step. Delay each one so together they are as loud as possible.',
  bakery: 'Choose how many of six breads to bake each day to earn the most. Unsold bread is thrown away.',
};
// The first round's instruction, without the round number and the line on where to write the answer.
const brief = (prompt: string) => prompt.split('\n')[0].replace(/^Round \d+\/\d+\.\s*/, '');
const units: Record<string, string> = {
  traffic: 'Requests per second', audio: 'Energy (% of perfect sync)', bakery: 'Daily profit ($)',
};
type Selection = { task: string; index: number; round: number; opener?: HTMLButtonElement; example?: boolean };

export default function Hill({ tasks, agents, rounds, prompts, children, shell = false }: Campaign & { prompts: Record<string, string>; children?: ReactNode; shell?: boolean }) {
  const [active, setActive] = useState(tasks[0].id);
  const [agent, filter] = useState('all');
  const [round, pickRound] = useState(rounds);
  const [selection, inspect] = useState<Selection>();
  const current = agents.find(a => a.id === agent);
  const improvedAll = tasks.reduce((sum, task) => sum + task.workers.filter(({ scores }) => {
    const first = scores[0];
    return first != null && scores.some(s => s != null && s > first);
  }).length, 0);
  const sandboxes = tasks.reduce((sum, task) => sum + task.workers.length, 0);
  const free = useMemo(() => new Set(agents.filter(a => a.free).map(a => a.id)), [agents]);
  const groups = useMemo(() => tasks.map(task => {
    const workers = agent === 'all' ? task.workers : task.workers.filter(w => w.agent === agent);
    const improved = workers.filter(({ scores }) => {
      const first = scores[0];
      return first != null && scores.some(s => s != null && s > first);
    }).length;
    return { task, workers, improved };
  }), [tasks, agent]);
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
        {shell ? <h2>Give an agent another try. It usually does better.</h2> : <h3 className="display">How often did another try pay off?</h3>}
        <p className="lead">We gave {sandboxes} sandboxes one of three puzzles with a hidden best answer. Each agent answered, saw its score and tried again, for {rounds} rounds in all. {improvedAll} of {sandboxes} beat their first score.</p>
        {exampleScores && <Button type="button" variant="bare" className="climb-example" aria-haspopup="dialog"
          onClick={event => inspect({ task: traffic.id, index: exampleIndex, round: 2, opener: event.currentTarget, example: true })}>
          <span>Follow one server run from {formatClimbScore(exampleScores[0]!)} to {formatClimbScore(exampleScores.at(-1)!)} requests per second</span>
          <ArrowRight size={17} />
        </Button>}
      </div>
      {children}
    </div>
    <div className="climb-board" id="benchmark-run">
      <div className="climb-heading">
        <h3 className="display">How the scores changed</h3>
        <AgentPicker label="Filter by coding agent" value={agent} onChange={filter} agents={agents} all="All coding agents" />
      </div>
      <div className="climb-sheet">
        <div className="climb-key">
          <span className="mean-key">Average</span>
          {!current?.free && <span className="plan-key">Plan model</span>}
          {(!current || current.free) && <span className="free-key">Free model</span>}
        </div>
        <div className="climb-picker">
          <SegmentedControl fill aria-label="Benchmark task" value={active} onValueChange={setActive}
            options={tasks.map(t => ({ value: t.id, label: names[t.id] ?? t.label }))} />
        </div>
        <div className="climb-plots">
          {groups.map(({ task, workers, improved }) =>
            <section className="climb-task" data-task={task.id} data-active={active === task.id || undefined} key={task.id}>
              <div className="climb-target">
                <h4>{names[task.id] ?? task.label}</h4>
                <p className="climb-brief">{questions[task.id]}</p>
                {prompts[task.id] && <p className="climb-prompt"><span>Prompt</span>{brief(prompts[task.id])}</p>}
                <div className="climb-unit">{units[task.id] ?? task.unit}</div>
              </div>
              <ScorePlot task={task} workers={workers} rounds={rounds} free={free}
                selected={round} onSelect={pickRound} />
              <Button variant="bare" type="button" className="climb-open"
                aria-label={'View ' + (names[task.id] ?? task.label) + ' runs'} aria-haspopup="dialog"
                onClick={event => inspect({ task: task.id, index: 0, round, opener: event.currentTarget })}>
                <span><b>{improved} of {workers.length}</b> improved</span>
                <span>Runs <ArrowRight size={16} /></span>
              </Button>
            </section>)}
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
