// Run wall5 cut down for the agents' terminals: nine agents, one task, one repo, a machine each. Every line a
// terminal shows is a real step at the second it happened (a command, or a message as it streamed). The loop stops
// before 46 s, so a Codex lane never reaches its error; only lanes that passed show an end state.
import wall5 from '../../hero-run/wall5-run.json';
import { LOGO } from '../harness';

export const LOOP_FROM = 16;
export const LOOP_TO = 45.5;

export type Ev = [number, string, 'm' | 'c', string, 0 | 1];
export type Lane = {
  key: string;
  agent: string;
  harness: string;
  host: string;
  end: number | null;
  diff: string;
  usd: string;
  passed: string;
  ev: Ev[];
};

const clean = (s: string) =>
  s
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

export const lanes: Lane[] = wall5.agents.map((a) => {
  const ok = a.outcome === 'done' && !a.agent.startsWith('Codex');
  const ev: Ev[] = [];
  for (const s of a.steps) {
    if (s.t > LOOP_TO) break;
    const it = s.item as { id: string; kind: string; content?: string; call?: { label: string; status: string } };
    if (it.kind === 'message') ev.push([+s.t.toFixed(2), it.id, 'm', clean(it.content || ''), 1]);
    else if (it.call) ev.push([+s.t.toFixed(2), it.id, 'c', it.call.label, it.call.status === 'running' ? 0 : 1]);
  }
  return {
    key: a.key,
    agent: a.agent,
    harness: a.harness,
    host: a.machine,
    end: ok && a.end <= LOOP_TO ? a.end : null,
    diff: a.diffStat,
    usd: `$${a.costUsd.toFixed(4)}`,
    passed: `${a.testsAfter.pass} passed`,
    ev,
  };
});

export const byKey = (k: string) => lanes.find((l) => l.key === k)!;


// The lines a terminal holds at second t: each item's latest state at or before t.
export function linesAt(lane: Lane, t: number) {
  const seen = new Map<string, { k: 'm' | 'c'; text: string; done: 0 | 1 }>();
  for (const [at, id, k, text, done] of lane.ev) {
    if (at > t) break;
    seen.set(id, { k, text, done });
  }
  return [...seen.entries()].map(([id, v]) => ({ id, ...v }));
}
