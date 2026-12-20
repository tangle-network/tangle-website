import { ProductMark } from '@tangle-network/ui/primitives';

export default function AgentMark({ id }: { id: string }) {
  return <ProductMark name={id} size="1.1rem" decorative className="conductor-agent-mark" />;
}
