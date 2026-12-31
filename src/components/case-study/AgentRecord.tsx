// One agent's record up to the moment shown: what it was asked, what it said and ran, what came back, and what it thought where
// that was saved. It reads the saved rows through the shared reader and draws them with the shared timeline.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AgentTimeline, type AgentTimelineItem } from '@tangle-network/ui/chat';
import { timelineItems, useAgentStream, type AgentTranscriptEntry } from '@tangle-network/sandbox-ui/run/record';
import { openSaved, type RecordData } from './record-data';
import { ROLES, clock, type TeamAgent } from './team';

interface Props {
  agent: TeamAgent; data: RecordData; url: string; /** The moment shown, in ms from the start. */ at: number;
  phone: boolean; onClose: () => void;
}
const PAGE = 120, short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
type Tool = Extract<AgentTimelineItem, { kind: 'tool' }>;

/** The shared rows with this record's own words: a fold by what its steps did, a thought as a thought, and the time whenever a
 *  minute or more has passed. */
function told(entries: AgentTranscriptEntry[]): AgentTimelineItem[] {
  const byId = new Map(entries.map((e) => [e.id, e])), out: AgentTimelineItem[] = []; let minute = '';
  // The title of a step that failed says so, and its output says why.
  const tool = (item: Tool): Tool => ({ ...item, call: { ...item.call, detail: undefined } });
  const plain = (item: AgentTimelineItem): AgentTimelineItem => {
    if (item.kind === 'tool') return tool(item);
    if (item.kind === 'fold') { const items = item.items.map(plain), names = [...new Set(items.flatMap((x) => (x.kind === 'tool' ? [x.call.label] : [])))]; return { ...item, items, summary: names.length > 2 ? `${names.slice(0, 2).join(', ')} and more` : names.join(', ') }; }
    const e = byId.get(item.id); if (e?.kind !== 'notice') return item;
    return { id: item.id, kind: 'custom', content: e.id.startsWith('thought-') ? <p className="cs-thought"><b>Thought</b>{e.text}</p> : <p className="cs-note">{e.text}</p> };
  };
  for (const item of timelineItems(entries, false)) {
    const e = byId.get(item.id.replace(/^(fold|reasoning):/, '')), now = e && Number.isFinite(e.at) ? clock(e.at) : '';
    if (now && now !== minute) { minute = now; out.push({ id: `at-${item.id}`, kind: 'custom', content: <time className="cs-at" dateTime={new Date(e!.at).toISOString()}>{now}</time> }); }
    out.push(plain(item));
  }
  return out;
}

export default function AgentRecord({ agent, data, url, at, phone, onClose }: Props) {
  const own = data.jobs.get(agent.id), life = data.lives.get(agent.id), done = at >= data.length;
  const stream = useAgentStream(url, openSaved, undefined, done ? undefined : { through: data.startedAt + at });
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [url]);
  const items = useMemo(() => told(stream.entries), [stream.entries]), shown = items.slice(-limit);

  const sheet = useRef<HTMLDialogElement>(null), heading = useRef<HTMLHeadingElement>(null), scroller = useRef<HTMLDivElement>(null), stuck = useRef(true);
  useEffect(() => { if (phone && !sheet.current!.open) sheet.current!.showModal(); }, [phone]);
  useEffect(() => { stuck.current = true; heading.current?.focus({ preventScroll: true }); }, [agent.id]);
  useLayoutEffect(() => { const box = scroller.current; if (box && stuck.current) box.scrollTop = box.scrollHeight; }, [items]);
  const tokens = own?.span?.promptTokens && own.span.completionTokens ? `It read ${short.format(own.span.promptTokens)} tokens and wrote ${short.format(own.span.completionTokens)}.` : '';
  const began = life && `${own?.startedBy === 'lead' ? 'The lead started it' : 'It started'} at ${clock(data.startedAt + life.first)}.`;
  const body = (
    <>
      <header>
        <div><h3 id="cs-agent-name" ref={heading} tabIndex={-1}>{agent.name}</h3><p>{ROLES[agent.role] ?? agent.role}. {began} {tokens}</p></div>
        <button type="button" className="site-link" onClick={onClose}>Close</button>
      </header>
      <div className="cs-agent-rows" ref={scroller} tabIndex={0} role="region" aria-label={`The record of ${agent.name}`} onScroll={(e) => { const b = e.currentTarget; stuck.current = b.scrollHeight - b.scrollTop - b.clientHeight < 40; }}>
        {items.length > limit && <button type="button" className="site-link" onClick={() => { stuck.current = false; setLimit((n) => n + PAGE); }}>Show earlier</button>}
        {shown.length ? <AgentTimeline className="p-0" items={shown} /> : <p className="cs-quiet">{stream.error ? 'Its record did not load.' : life && at < life.first ? 'It has not started yet.' : 'Opening its record'}</p>}
        {!done && shown.length > 0 && <p className="cs-quiet">This is its record up to {clock(data.startedAt + at)}. Move the time to read on.</p>}
      </div>
    </>
  );
  return phone
    ? <dialog className="cs-agent" ref={sheet} aria-labelledby="cs-agent-name" onCancel={(e) => { e.preventDefault(); onClose(); }}>{body}</dialog>
    : <section className="cs-agent" aria-labelledby="cs-agent-name">{body}</section>;
}
