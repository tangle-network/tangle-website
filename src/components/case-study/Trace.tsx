// The shared trace timeline with one team's recording in it. The page's own strip holds the only Play button and the clock.
import { memo, useMemo } from 'react';
import { TraceWaterfall } from '@tangle-network/sandbox-ui/run/trace';
import '@tangle-network/charts/react/flow-waterfall.css';
import type { RecordData } from './record-data';
import { clock } from './team';

interface Props { data: RecordData; name: string; /** The whole hours of that night. */ hours: number[]; at: number; onTime: (t: number) => void; agent?: string; onAgent: (id: string | undefined) => void }

export default memo(function Trace({ data, name, hours, at, onTime, agent, onAgent }: Props) {
  const { owner, said } = useMemo(() => {
    const byId = new Map(data.trace.spans.map((s) => [s.id, s])), said = new Map<string, string>();
    for (const m of data.sent) for (const id of [m.from, m.to]) said.set(id, `${said.get(id) ?? ''}\n${m.summary ?? ''} ${m.text}`.toLowerCase());
    return { said, owner: (id: string | undefined) => { while (id && !data.lives.has(id)) id = byId.get(id)?.parentId; return id; } };
  }, [data]);
  const marks = useMemo(() => hours.map((h) => ({ at: h - data.startedAt, label: clock(h).replace(':00', '') })), [hours, data]);
  return (
    <TraceWaterfall trace={data.trace} label={`The ${name.toLowerCase()} team, hour by hour`} live={false} defaultView="agents" agentFill="muted" summary={false} frameless maxHeight="fill" markers={marks}
      position={at >= data.length ? null : at} onTimeChange={(t) => onTime(t ?? data.length)} externalAgentReader selectedId={agent} onDeselect={() => onAgent(undefined)} onSelect={(span) => onAgent(owner(span.id))}
      matchSpan={(span, query) => { const q = query.toLowerCase(); return span.name.toLowerCase().includes(q) || !!(span.id && said.get(span.id)?.includes(q)); }} />
  );
});
