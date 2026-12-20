import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { AgentRun } from '@tangle-network/ui/story';

type Props = {
  runs: AgentRun[];
  current: string;
  label: string;
  onChange: (id: string) => void;
};

export default function RunPicker({ runs, current, onChange, label }: Props) {
  return <SegmentedControl aria-label={label} value={current} onValueChange={onChange}
    options={runs.map(({ id, agent }) => ({
      value: id, label: <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span>,
    }))} />;
}
