// Reads one team's recording and works out what the page shows beside the shared trace view: when each agent was busy, and
// every message with the words that survived.
import type { TraceWorkspaceProps } from '@tangle-network/sandbox-ui/run/trace';
import type { Sent } from './team';

type Graph = NonNullable<TraceWorkspaceProps['agentGraph']>;
interface Saved {
  trace: TraceWorkspaceProps['trace']; startedAt: number; cards: TraceWorkspaceProps['agentCards']; markers: TraceWorkspaceProps['events'];
  edges: Graph['edges']; calls: NonNullable<Graph['calls']>; agents: { id: string; name: string; job: string | null }[];
  recording: { from: string; to: string; ends: string; after: string };
}
export interface RecordData extends Saved {
  /** Length in milliseconds. */
  length: number;
  sent: Sent[];
  /** Busy stretches per agent, in order: start, end, start, end. */
  busy: Map<string, number[]>;
  first: Map<string, number>;
  /** How many agents were busy at even steps through the night. */
  curve: number[];
}
const GAP = 45_000, STEPS = 240;
const MARK = /\s*\[[^[\]]*left out[^[\]]*\]\s*/g;
/** A message's own words without the marks. Nothing is put in their place; an empty result means the words were left out. */
const words = (label: string) => label.replace(MARK, ' ').replace(/[`*]/g, '').replace(/\s+/g, ' ').trim();

export async function readRecord(url: string): Promise<RecordData> {
  const reply = await fetch(url); if (!reply.ok) throw new Error(`The record answered ${reply.status}.`);
  const saved = await reply.json() as Saved, length = Date.parse(saved.recording.to) - saved.startedAt, ids = new Set(saved.agents.map((a) => a.id));
  const parent = new Map(saved.trace.spans.map((s) => [s.id, s.parentId])), owner = (id: string | undefined) => { while (id && !ids.has(id)) id = parent.get(id); return id; };
  const spans = new Map<string, [number, number][]>(), first = new Map<string, number>();
  for (const s of saved.trace.spans) {
    if (s.id && ids.has(s.id)) { first.set(s.id, s.startMs); continue; }
    const id = owner(s.parentId); if (!id || (s.kind !== 'model' && s.kind !== 'tool')) continue;
    (spans.get(id) ?? spans.set(id, []).get(id)!).push([s.startMs, s.endMs ?? length]);
  }
  const busy = new Map<string, number[]>();
  for (const [id, list] of spans) {
    const out: number[] = []; list.sort((a, b) => a[0] - b[0]);
    for (const [a, b] of list) if (out.length && a - out[out.length - 1] < GAP) out[out.length - 1] = Math.max(out[out.length - 1], b); else out.push(a, b);
    busy.set(id, out);
  }
  const curve = Array.from({ length: STEPS + 1 }, (_, i) => { const t = length * i / STEPS; let n = 0; for (const list of busy.values()) if (isBusy(list, t)) n++; return n; });
  const sent = saved.calls.map((c) => ({ from: c.from, to: c.to, at: c.startedAt - saved.startedAt, text: words(c.label ?? '') })).sort((a, b) => a.at - b.at);
  return { ...saved, length, sent, busy, first, curve };
}
/** Whether a list of start and end times covers `t`. */
export const isBusy = (list: number[] | undefined, t: number) => { if (!list) return false; let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] <= t) lo = m + 1; else hi = m; } return lo % 2 === 1; };
/** The first message at or after `t`. */
export const from = (sent: Sent[], t: number) => { let lo = 0, hi = sent.length; while (lo < hi) { const m = (lo + hi) >> 1; if (sent[m].at < t) lo = m + 1; else hi = m; } return lo; };

interface Row { seq: number; at: string; event: { kind: string; toolCallId?: string; toolName?: string; result?: unknown; args?: { to?: string; summary?: string; message?: string }; text?: string; id?: string; sealed?: boolean } }
/** The trace view folds an agent's tool calls into one line, and agents write to each other through a tool. So a message also gets
 *  a line of its own, word for word, just before the call that sent it; and when it was turned away, so does the answer. */
const spoken = (row: Row): Row[] => {
  if (row.event.kind === 'tool-result' && typeof row.event.result === 'string' && row.event.result.startsWith('Not delivered')) return [row, { seq: row.seq + .5, at: row.at, event: { kind: 'text', id: `answer-${row.seq}`, sealed: true, text: `**The answer:** ${row.event.result}` } }];
  const { kind, toolName, args } = row.event; if (kind !== 'tool-call' || !args?.message || (toolName !== 'SendMessage' && toolName !== 'SubagentHandback')) return [row];
  const to = !args.to || args.to === 'main' ? 'the lead' : args.to;
  return [{ seq: row.seq - .5, at: row.at, event: { kind: 'text', id: `message-${row.seq}`, sealed: true, text: `**To ${to}**${args.summary ? `, ${args.summary}` : ''}\n\n${args.message}` } }, row];
};
/** The trace view reads an agent's rows from an event stream. This one plays back the saved file. */
export const openSaved: NonNullable<TraceWorkspaceProps['openEventSource']> = (url) => {
  const heard = new Map<string, ((event: MessageEvent<string>) => void)[]>(); let open = true;
  const send = (type: string, data: string) => { if (open) for (const f of heard.get(type) ?? []) f(new MessageEvent(type, { data })); };
  fetch(url).then((r) => r.json()).then((saved: { events: Row[] }) => { send('rows', JSON.stringify({ ...saved, events: saved.events.flatMap(spoken) })); send('end', '{}'); }, () => send('error', ''));
  return { addEventListener: (type, f) => { heard.set(type, [...(heard.get(type) ?? []), f]); }, close: () => { open = false; } };
};
