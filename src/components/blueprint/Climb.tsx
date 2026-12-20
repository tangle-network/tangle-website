import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { nameFor, toast, type BenchmarkSheet, type RunScore } from '../../data/hill-climb';
import type { RunOutcome } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';

type ChartProps = { sheet: BenchmarkSheet; harnesses: Harness[] };
type Props = ChartProps & { parser: Pick<RunOutcome, 'agent' | 'measure'>[]; task: string };

function Picker({ ids, value, change, label, children }: {
  ids: string[]; value: string; change: (value: string) => void; label: string; children: ReactNode;
}) {
  const step = (delta: number) => change(ids[(ids.indexOf(value) + delta + ids.length) % ids.length]);
  return ids.length <= 1 ? children : <div className="bp-picker">
    <Button type="button" variant="ghost" size="icon" aria-label={`Previous ${label}`} onClick={() => step(-1)}>
      <ChevronLeft size={18} />
    </Button>
    <span aria-live="polite">{children}</span>
    <Button type="button" variant="ghost" size="icon" aria-label={`Next ${label}`} onClick={() => step(1)}>
      <ChevronRight size={18} />
    </Button>
  </div>;
}

const unique = (ids: string[]) => [...new Set(ids)];
const bugIds = ['cli-flag', 'null-guard', 'timezone'];

// A bug-fix verdict belongs to one prompt. Compare the two costs for that
// task, never draw a slope or extrapolate a success rate from one attempt.
function Fixes({ sheet, harnesses }: ChartProps) {
  const tasks = unique(sheet.runs.map(run => run.task));
  const [task, setTask] = useState(tasks[0]);
  const runs = sheet.runs.filter(run => run.task === task);
  const models = unique(sheet.agents.flatMap(entry =>
    typeof entry !== 'string' && entry.model && runs.some(r => r.agent === entry.id) ? [entry.model] : []));
  return <div className="bp-fixes">
    <Picker ids={tasks} value={task} change={setTask} label="bug">
      <strong>{nameFor(sheet.tasks, task)}</strong>
    </Picker>
    {models.length === 1 && <p>One prompt each on {models[0] === 'deepseek/deepseek-v4.1-flash' ? 'DeepSeek V4.1 Flash' : models[0]}</p>}
    <div className="bp-comparison" aria-live="polite">
      {runs.map(({ agent, score, sandbox, cost_usd }) => {
        const harness = harnesses.find(h => h.id === agent);
        return <div key={agent}>
          <strong>{harness && <img src={harness.logo} width="26" height="26" alt="" />}{nameFor(sheet.agents, agent)}</strong>
          <span>{score === 1 ? 'Fixed' : 'Unresolved'}</span>
          {cost_usd != null && <b>{(cost_usd * 100).toPrecision(3)}¢</b>}
          {sandbox && <small>{sandbox}</small>}
        </div>;
      })}
    </div>
    <a className="jump" href="/examples/?example=evals/compare-harnesses#quickstart-title" data-cta="benchmark-program">
      Open the benchmark code <span aria-hidden="true">→</span>
    </a>
  </div>;
}

function Course({ sheet, harnesses }: ChartProps) {
  const source = sheet.runs.length ? sheet : toast;
  const tasks = unique(source.runs.map(run => run.task));
  const [task, setTask] = useState(tasks[0]);
  const runs = source.runs.filter(run => run.task === task);
  const ids = unique(runs.map(run => run.agent));
  const [follow, setFollow] = useState(ids[0]);
  const selected = ids.includes(follow) ? follow : ids[0];
  const name = nameFor(source.agents, selected);
  const agent = harnesses.find(h => h.id === selected || h.name === name);
  const byAgent = new Map<string, [number, number][]>();
  let min = 0, max = source === toast ? 100 : -Infinity;
  for (const { agent, round, score } of runs) {
    if (!byAgent.has(agent)) byAgent.set(agent, []);
    byAgent.get(agent)!.push([round, score]);
    min = Math.min(min, score);
    max = Math.max(max, score);
  }
  const lines = [...ids.filter(id => id !== selected), selected].map(id => ({
    name: nameFor(source.agents, id), label: (n: number) => `Round ${n}`,
    points: byAgent.get(id)!.sort((a,b) => a[0] - b[0]),
    color: id === selected ? 'var(--btn-primary-bg)' : 'color-mix(in srgb, var(--soft) 32%, transparent)',
    marker: id === selected ? 'circle' as const : undefined,
  }));
  const ticks = [...new Set([min, (min + max) / 2, max])].map(value => ({ value, label: String(+value.toPrecision(4)) }));
  return <>
    <div className="bp-picks">
      <Picker ids={tasks} value={task} change={setTask} label="task">
        <strong>{nameFor(source.tasks, task)}</strong>
      </Picker>
      <Picker ids={ids} value={selected} change={setFollow} label="agent">
        <span className="inline-flex items-center gap-2">
          {agent && <img src={agent.logo} width="24" height="24" alt="" />}{agent?.name || name}
        </span>
      </Picker>
    </div>
    <figure aria-label={`Score by round for ${nameFor(source.tasks, task)}`}>
      <div>{source === toast ? 'Toast score' : 'Score'}</div>
      <Lines series={lines} rows={10} axis={String} ticks={ticks} />
      <div>Round</div>
    </figure>
    {source === toast && <a className="jump" href="/?agent=opencode#use-cases" data-cta="watch-climb">
      Watch OpenCode run the simulator <span aria-hidden="true">↑</span>
    </a>}
  </>;
}

// Keep one-turn runs out of the hill climb even as new tasks arrive.
function trajectories(rows: RunScore[]) {
  const rounds = new Map<string, Set<number>>();
  const key = (r: RunScore) => JSON.stringify([r.task, r.agent]);
  for (const r of rows) {
    const id = key(r);
    if (!rounds.has(id)) rounds.set(id, new Set());
    rounds.get(id)!.add(r.round);
  }
  return rows.filter(r => rounds.get(key(r))!.size > 1);
}

export default function Climb({ sheet, parser, task, harnesses }: Props) {
  const [choice, change] = useState('rounds');
  const rows = sheet.runs.filter(r => r.agent && r.task && Number.isFinite(r.score) && Number.isFinite(r.round));
  const fixes = rows.filter(r => bugIds.includes(r.task) && r.round === 1);
  const options = [
    { value: 'rounds', label: 'Hill climb' },
    ...(fixes.length ? [{ value: 'fixes', label: 'Bug fixes' }] : []),
    { value: 'parser', label: 'Parser speed' },
  ];
  return <section className="wrap bp-split" id="benchmark" aria-labelledby="benchmark-title">
    <div className="bp-caption">
      <h2 id="benchmark-title" className="display">Benchmark agents on your task.</h2>
      <p>Give each agent a fresh copy of the same project. Run your benchmark after each change and keep the patch that works best.</p>
      <a className="jump" href="/benchmarks/" data-cta="use-case-benchmark">Explore benchmarks <span aria-hidden="true">→</span></a>
    </div>
    <div className="bp-instrument bp-plot" data-theme="light">
      <SegmentedControl value={choice} onValueChange={change} aria-label="Benchmark" size="md" fill options={options} />
      {choice === 'rounds' && <Course sheet={{...sheet, runs: trajectories(rows)}} harnesses={harnesses} />}
      {choice === 'fixes' && <Fixes sheet={{...sheet, runs: fixes}} harnesses={harnesses} />}
      {choice === 'parser' && <div className="bp-race">
        <p>{task}</p>
        {parser.map(({ agent, measure }) => <div key={agent.id}>
          <img src={agent.logo} width="30" height="30" alt="" />
          <strong>{agent.name}</strong>
          <span>{measure?.before} → {measure?.after}</span>
          <b>{measure?.result}</b>
        </div>)}
      </div>}
    </div>
  </section>;
}
