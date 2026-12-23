import { DataTable } from '@tangle-network/ui/primitives';
import '@tangle-network/ui/styles/presentation.css';
import type { Size } from '../home/SandboxOptions';

type PricedSize = Size & { disk: number; hour: string; day: string };

/** Each starting size with its price from the live rate card. */
export default function Sizes({ sizes }: { sizes: PricedSize[] }) {
  return (
    <DataTable label="Sandbox sizes and prices" rows={sizes} rowKey={(s) => s.name} columns={[
      { key: 'size', header: 'Size', primary: true, cell: (s) => s.name },
      { key: 'cpu', header: 'vCPU', align: 'end', cell: (s) => s.cpu },
      { key: 'memory', header: 'Memory', align: 'end', cell: (s) => `${s.memory} GiB` },
      { key: 'disk', header: 'Disk', align: 'end', cell: (s) => `${s.disk} GiB` },
      { key: 'hour', header: 'An hour', align: 'end', cell: (s) => s.hour },
      { key: 'day', header: 'Eight hours', align: 'end', cell: (s) => s.day },
    ]} />
  );
}
