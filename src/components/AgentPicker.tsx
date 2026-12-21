import { ProductMark, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { Users } from 'lucide-react';
import './agent-picker.css';

export type PickerAgent = { id: string; name: string; logo?: string };

/** A coding agent: its shared product mark, then its name, on one line. */
export function AgentChoice({ agent }: { agent: PickerAgent }) {
  return <span className="agent-choice"><ProductMark name={agent.name} seed={agent.id} src={agent.logo} size={20} decorative />
    <span>{agent.name}</span></span>;
}

/** The site's one coding-agent picker: the shared Select with each agent's mark inline before its name. */
export default function AgentPicker({ label, value, onChange, agents, all }: {
  label: string; value: string; onChange: (id: string) => void; agents: PickerAgent[]; all?: string;
}) {
  const current = agents.find(agent => agent.id === value);
  const everyone = all && <span className="agent-choice"><Users size={18} aria-hidden="true" /><span>{all}</span></span>;
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger size="lg" aria-label={label} className="agent-picker">
      {current ? <AgentChoice agent={current} /> : everyone}
    </SelectTrigger>
    <SelectContent className="light agent-picker-menu">
      {all && <SelectItem value="all" textValue={all}>{everyone}</SelectItem>}
      {agents.map(agent => <SelectItem key={agent.id} value={agent.id} textValue={agent.name}><AgentChoice agent={agent} /></SelectItem>)}
    </SelectContent>
  </Select>;
}
