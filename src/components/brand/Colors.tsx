import { DataTable } from '@tangle-network/ui/primitives';
import '@tangle-network/ui/styles/presentation.css';

type Color = { variable: string; use: string; light: string; dark: string };

const Swatch = ({ value }: { value: string }) => (
  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
    <i aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 4, background: value, boxShadow: 'inset 0 0 0 1px rgb(20 19 28 / .16)' }} />{value}
  </span>
);

export default function Colors({ colors }: { colors: Color[] }) {
  return (
    <DataTable label="Brand colors" rows={colors} rowKey={(c) => c.variable} columns={[
      { key: 'use', header: 'Use', primary: true, cell: (c) => c.use },
      { key: 'variable', header: 'Name', cell: (c) => c.variable },
      { key: 'light', header: 'Light', cell: (c) => <Swatch value={c.light} /> },
      { key: 'dark', header: 'Dark', cell: (c) => <Swatch value={c.dark} /> },
    ]} />
  );
}
