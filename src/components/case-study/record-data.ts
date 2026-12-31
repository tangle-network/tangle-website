// Reads one team's recording and answers the questions the page asks of it: who is working at a moment and on what, which
// messages are on their way, and what each agent's own record holds. One rule decides who is working, for the map, the cards and
// the strip alike: an agent works while a reply or a command of its own is running. A command that only sleeps counts as waiting.
import type { TraceWaterfallProps } from '@tangle-network/sandbox-ui/run/trace';
import type { AgentStreamOpener } from '@tangle-network/sandbox-ui/run/record';
import { ASKER, type Team } from './team';

type Trace = TraceWaterfallProps['trace'];
type Span = Trace['spans'][number];
/** A message, with its times in milliseconds from the start. One that was turned away never lands. */
export interface Sent { from: string; to: string; at: number; land: number; text: string; summary?: string; refused?: boolean; report?: boolean }
export type AgentState = 'absent' | 'working' | 'waiting' | 'finished';
interface Step { from: number; to: number; words: string; asleep: boolean }
interface Life { first: number; last: number; open: boolean; busy: number[]; steps: Step[]; thinking: number[] }
export interface RecordData {
  trace: Trace; startedAt: number; length: number; sent: Sent[]; lives: Map<string, Life>;
  jobs: Map<string, { job?: string; startedBy?: string; span?: Span }>;
  /** How many agents were working, and how many had been started and were not done, at even steps through the night. */
  curve: { working: number; started: number }[];
}
interface Saved {
  startedAt: number; to: string; totalMs: number; spans: (Span & { by?: 'us' | 'agent' })[]; agents: { id: string; name: string; job?: string; startedBy?: string }[];
}
interface SavedMessage { from: string; to: string[]; at: string; arrivedAt?: string; text: string; summary?: string; refused?: boolean; kind?: string }

const JOIN = 4000, STEPS = 360, MINUTE = 60_000;
const load = async <T,>(url: string): Promise<T> => { const reply = await fetch(url); if (!reply.ok) throw new Error(`The record answered ${reply.status}.`); return reply.json(); };
const merge = (list: [number, number][], gap: number) => {
  const out: number[] = []; list.sort((a, b) => a[0] - b[0]);
  for (const [a, b] of list) if (out.length && a - out[out.length - 1] <= gap) out[out.length - 1] = Math.max(out[out.length - 1], b); else out.push(a, b);
  return out;
};
/** Whether a list of start and end times covers `t`. */
const covers = (list: number[], t: number) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] <= t) lo = m + 1; else hi = m; } return lo % 2 === 1; };

export async function readRecord(folder: string, team: Team): Promise<RecordData> {
  const [saved, { messages }] = await Promise.all([load<Saved>(`${folder}/${team.key}.json`), load<{ messages: SavedMessage[] }>(`${folder}/${team.key}/messages.json`)]);
  const start = saved.startedAt, length = Date.parse(saved.to) - start, ids = new Set(saved.agents.map((a) => a.id)), byId = new Map(saved.spans.map((s) => [s.id, s]));
  const owner = (s: Span | undefined) => { while (s && !ids.has(s.id!)) s = byId.get(s.parentId); return s?.id; };
  const work = new Map<string, [number, number][]>(), thought = new Map<string, [number, number][]>(), steps = new Map<string, Step[]>();
  const put = <T,>(map: Map<string, T[]>, id: string, value: T) => { const list = map.get(id); if (list) list.push(value); else map.set(id, [value]); };
  for (const s of saved.spans) {
    if (ids.has(s.id!) || s.kind === 'pipeline') continue;
    const id = owner(s); if (!id) continue; const to = s.endMs ?? length;
    if (s.kind === 'model') { put(work, id, [s.startMs, to]); put(thought, id, [s.startMs, to]); }
    else { if (s.kind === 'tool') put(work, id, [s.startMs, to]); if (s.name !== 'Waiting') put(steps, id, { from: s.startMs, to, words: s.name, asleep: s.kind === 'waiting' }); }
  }
  const lives = new Map<string, Life>(), jobs = new Map<string, { job?: string; startedBy?: string; span?: Span }>();
  for (const a of saved.agents) {
    const s = byId.get(a.id); if (!s) continue;
    lives.set(a.id, { first: s.startMs, last: s.endMs ?? length, open: !!s.outcome, busy: merge(work.get(a.id) ?? [], JOIN), steps: (steps.get(a.id) ?? []).sort((x, y) => x.from - y.from), thinking: merge(thought.get(a.id) ?? [], 0) });
    jobs.set(a.id, { job: a.job, startedBy: a.startedBy, span: s });
  }
  const curve = Array.from({ length: STEPS + 1 }, (_, i) => { let working = 0, started = 0; for (const life of lives.values()) { const s = stateOf(life, length * i / STEPS); if (s === 'working') working++; if (s === 'working' || s === 'waiting') started++; } return { working, started }; });
  const sent = messages.map((m): Sent => { const at = Date.parse(m.at) - start, land = m.arrivedAt ? Date.parse(m.arrivedAt) - start : at; return { from: m.from, to: m.to[0], at, land: Math.max(at, land), text: m.text, summary: m.summary, refused: m.refused, report: m.kind === 'report' }; }).filter((m) => (ids.has(m.from) || m.from === ASKER) && ids.has(m.to)).sort((a, b) => a.at - b.at);
  return { trace: { spans: saved.spans, totalMs: saved.totalMs } as Trace, startedAt: start, length, sent, lives, jobs, curve };
}
export const stateOf = (life: Life | undefined, t: number): AgentState => !life || t < life.first ? 'absent' : covers(life.busy, t) ? 'working' : t >= life.last && !life.open ? 'finished' : 'waiting';

/** Where the record leaves something out, a mark in square brackets names the reason. In a short line it reads as a gap. */
const MARK = /\[[^[\]\n]*(?:kept private|left out|not shown for length|not part of this file)[^[\]\n]*\]/g;
export const gaps = (text: string) => text.replace(MARK, '…').replace(/…(?:[\s,;:.]*…)+/g, '…');

const NOW: Record<string, string> = { waited: 'waiting', looked: 'looking', wrote: 'writing', read: 'reading', edited: 'editing', ran: 'running', searched: 'searching', measured: 'measuring', listed: 'listing', sent: 'sending', rendered: 'rendering', checked: 'checking', stopped: 'stopping', added: 'adding', tried: 'trying', copied: 'copying', counted: 'counting', made: 'making', built: 'building', used: 'using', changed: 'changing', saved: 'saving', deleted: 'deleting', compared: 'comparing', moved: 'moving', put: 'putting', worked: 'working', started: 'starting' };
/** Steps are named for what they did and how that ended. While one is still running it is said as it happens, without an ending; an
 *  agent's own title stays as written. */
const saying = (words: string) => gaps(words).replace(/ \((?:failed|ended with an error|not allowed to run|not delivered|\d+ of \d+ failed or never came back)\)$/, '').replace(/^[A-Z][a-z]+/, (w) => { const now = NOW[w.toLowerCase()]; return now ? now[0].toUpperCase() + now.slice(1) : w; }).replace(/\b(then|and) ([a-z]+)\b/g, (all, join: string, w: string) => (NOW[w] ? `${join} ${NOW[w]}` : all));
/** What an agent at work is doing at a moment: the step that is running, or thinking. */
export function doing(life: Life, t: number): string {
  let i = life.steps.length - 1; while (i >= 0 && life.steps[i].from > t) i--;
  for (let k = i; k >= 0 && k > i - 14; k--) if (life.steps[k].to > t && !life.steps[k].asleep) return saying(life.steps[k].words);
  return 'Thinking';
}
/** How long a message stays lit once it has landed, and the least time it takes to cross, in the night's own time. */
const LIT = 1.8 * MINUTE, CROSS = .75 * MINUTE, LONGEST = 2.5 * MINUTE;
export interface Flight extends Sent { /** How far along its line it is, 0 to 1. */ way: number; /** How bright, 1 to 0. */ glow: number }
/** The messages on their way at a moment. A long wait to be read is drawn shorter; the list beside it says how long it was. */
export function flying(sent: Sent[], t: number): Flight[] {
  const out: Flight[] = [];
  for (const m of sent) {
    if (m.at > t) break;
    const trip = Math.min(LONGEST, Math.max(CROSS, m.land - m.at)), end = m.at + trip; if (t > end + LIT) continue;
    const k = Math.min(1, (t - m.at) / trip), eased = 1 - (1 - k) ** 2; out.push({ ...m, way: m.refused ? Math.min(.55, eased) : eased, glow: t <= end ? 1 : 1 - .85 * ((t - end) / LIT) });
  }
  return out.slice(-14);
}

interface Row { seq: number; at: string; stream?: string; event: { kind: string; id?: string; toolCallId?: string; toolName?: string; title?: string; status?: string; durationMs?: number; result?: unknown; args?: { to?: string; summary?: string; message?: string }; text?: string; sealed?: boolean } }
const kept = new Map<string, Promise<{ events: Row[] }>>();
/** One agent's rows. An agent writes to another through a tool, so its message also gets a line of its own, word for word, just
 *  before the call that sent it; and when it was turned away, so does the answer. The shared reader keeps the last 2,000 rows, so
 *  a step that came back within five seconds is told in one row, and the longest record fits from its first line. */
const rowsOf = (url: string) => {
  let rows = kept.get(url); if (rows) return rows;
  rows = load<{ events: Row[] }>(url).then(({ events }) => {
    const calls = new Map<string, Row>(), quick = new Map<string, Row>();
    for (const row of events) { const id = row.event.toolCallId!, call = calls.get(id); if (row.event.kind === 'tool-call') calls.set(id, row); else if (row.event.kind === 'tool-result' && call && Date.parse(row.at) - Date.parse(call.at) < 5000) quick.set(id, row); }
    return { events: events.flatMap((row): Row[] => {
      const { kind, toolCallId, toolName, title, args, result } = row.event, back = quick.get(toolCallId!), line = (by: number, id: string, text: string): Row => ({ seq: row.seq + by, at: row.at, event: { kind: 'text', id: `${id}-${row.seq}`, sealed: true, text } });
      if (kind === 'tool-result') { const own = back ? [] : [row]; return typeof result === 'string' && result.startsWith('Not delivered') ? [...own, line(.5, 'answer', `**It got back**\n\n${result}`)] : own; }
      if (kind !== 'tool-call') return [row];
      const step = back ? { ...row, event: { ...back.event, toolName, title, args, durationMs: Date.parse(back.at) - Date.parse(row.at) } } : row;
      if (!args?.message || (toolName !== 'SendMessage' && toolName !== 'SubagentHandback')) return [step];
      return [line(-.5, 'message', `**To ${!args.to || args.to === 'main' ? 'the lead' : args.to}**\n\n${args.message.replaceAll('"*"', '"\\*"')}`), step];
    }) };
  });
  kept.set(url, rows); rows.catch(() => kept.delete(url)); return rows;
};
/** The shared reader takes an agent's rows from an event stream. This one plays back the saved file. */
export const openSaved: AgentStreamOpener = (url) => {
  const heard = new Map<string, ((event: MessageEvent<string>) => void)[]>(); let open = true;
  const send = (type: string, data: string) => { if (open) for (const f of heard.get(type) ?? []) f(new MessageEvent(type, { data })); };
  rowsOf(url).then((saved) => { send('rows', JSON.stringify(saved)); send('end', '{}'); }, () => send('error', ''));
  return { addEventListener: (type: string, f: (event: MessageEvent<string>) => void) => { heard.set(type, [...(heard.get(type) ?? []), f]); }, close: () => { open = false; } };
};
