// The shared trace view with one team's recording in it. The page's own strip holds the only Play button and the time, so the
// view's playback row is hidden (record.css) and its clock is driven from here.
import { memo, useMemo } from 'react';
import { TraceWorkspace } from '@tangle-network/sandbox-ui/run/trace';
import '@tangle-network/charts/react/flow-waterfall.css';
import '@tangle-network/charts/react/agent-graph.css';
import '@tangle-network/charts/react/live.css';
import './trace.css';
import { openSaved, type RecordData } from './record-data';

interface Props { data: RecordData; folder: string; name: string; at: number | null; onTime: (t: number | null) => void; agent?: string; onAgent: (id: string | undefined) => void }

export default memo(function Trace({ data, folder, name, at, onTime, agent, onAgent }: Props) {
  const job = useMemo(() => data.agents.find((a) => a.id === agent)?.job, [data, agent]);
  const graph = useMemo(() => ({ edges: at === null ? data.edges : [], calls: data.calls, defaultLayout: 'hub' as const, title: 'Who talks to whom' }), [data, at === null]);
  return (
    <TraceWorkspace defaultView="agents" agentFill="muted" live={false} docked frameless summary={false} externalAgentReader label={`The ${name.toLowerCase()} team`}
      trace={data.trace} startedAt={data.startedAt} events={data.markers} agentCards={data.cards} agentGraph={graph}
      position={at} onTimeChange={onTime} streamUrl={(id) => `${folder}/${id}.json`} openEventSource={openSaved}
      commission={job ? { by: 'the lead', text: job } : undefined} selectedAgentId={agent} onSelectAgent={onAgent} />
  );
});
