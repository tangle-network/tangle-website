import { Button } from '@tangle-network/ui/primitives';
import type { AgentRun } from '@tangle-network/ui/story';

type Props = { runs: AgentRun[]; current: string; label: string; onChange: (id: string) => void };

export default function RunPicker({ runs, current, onChange, label }: Props) {
  return <div className="paired-agents" role="group" aria-label={label}>
    {runs.map(({ id, agent }) => <Button variant="ghost" size="lg" key={id} aria-pressed={id === current}
      onClick={() => onChange(id)}><span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span></Button>)}
  </div>;
}
