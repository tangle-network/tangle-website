// The real production run every lab first screen replays: src/examples/fleets/cancel-on-cap.mts,
// recorded by scripts/record-examples.mts into src/data/runs/fleets/cancel-on-cap.json.
// Nothing here is invented: spend samples are the script's own fleet.spend() reads, costs and
// last lines are each agent's result, and the stop times are the agent.finished events.
import recording from '../../../data/runs/fleets/cancel-on-cap.json';

type Event = { atMs: number; kind: string; name?: string; type?: string; result?: any; data?: any };
const events = (recording as { events: Event[] }).events;

// The idea each agent was given, in the order of src/examples/fleets/cancel-on-cap.mts.
const ideas = ['a lookup table', 'a streaming parser', 'fewer allocations', 'worker threads', 'WebAssembly', 'a hand written tokenizer'];

const started = events.filter((e) => e.data?.type === 'agent.started');
const startMs = Math.min(...started.map((e) => e.atMs));
const spends = events.filter((e) => e.kind === 'call' && e.name === 'spend');
const cancel = events.find((e) => e.kind === 'call' && e.name === 'cancel')!;
const finished = events.find((e) => e.data?.type === 'fleet.finished')!.data.results as any[];
const finishedAt = new Map(events.filter((e) => e.data?.type === 'agent.finished').map((e) => [e.data.result.agentId, e.atMs]));

// The cap the script drew, from cancel-on-cap.mts (softCapUsd); the Platform's own cap on this fleet was $2.
export const CAP_USD = 0.2;
export const PLATFORM_CAP_USD = (events[0].result?.record?.policy?.maxSpendUsd as number) ?? 2;

const lastLine = (text: string) => {
  const line = text.trim().split('\n').filter(Boolean).pop() ?? '';
  return line.replace(/[*`#]/g, '').trim();
};

export const run = {
  fleetId: (recording as any).run.id as string,
  recordedAt: (recording as any).run.recordedAt as string,
  totalUsd: (recording as any).run.costUsd as number,
  model: 'DeepSeek V4.1 Flash',
  harness: 'Claude Code',
  // Times are ms from the first agent start.
  samples: [{ t: 0, usd: 0 }, ...spends.map((e) => ({ t: e.atMs - startMs, usd: e.result.spentUsd as number }))],
  cancelAt: cancel.atMs - startMs,
  stopAt: Math.max(...[...finishedAt.values()]) - startMs,
  agents: finished.map((agent, index) => ({
    id: agent.agentId as string,
    idea: ideas[index],
    usd: agent.costUsd as number,
    stopAt: (finishedAt.get(agent.agentId) ?? cancel.atMs) - startMs,
    last: lastLine(agent.result?.response ?? ''),
  })),
};

export const recordedDay = new Date(run.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
export const stopMs = run.stopAt - run.cancelAt;
export const speed = Math.round(run.cancelAt / 5400);
// The one caption every variant puts under the replay; it links to the code that made the run.
export const caption = `Production run, ${recordedDay}: ${run.harness} agents on ${run.model}, each making one parser faster its own way. Replayed ${speed}× faster.`;
export const captionHref = '/?example=fleets%2Fcancel-on-cap#quickstart';
