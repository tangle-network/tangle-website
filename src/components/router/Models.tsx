import { DataTable, ProductMark, modelMaker } from '@tangle-network/ui/primitives';
import '@tangle-network/ui/styles/presentation.css';
import type { RouterModel } from '../../data/router-models.mjs';
import './models.css';

const usd = (n: number) => `$${n.toFixed(2)}`;

/** Models with their list prices; each opens its own page in Router. */
export default function Models({ models }: { models: RouterModel[] }) {
  return (
    <DataTable label="Models and prices per million tokens" rows={models} rowKey={(m) => m.id} columns={[
      { key: 'model', header: 'Model', primary: true, cell: (m) => <a className="router-model" href={`https://router.tangle.tools/${m.id}`}><ProductMark name={modelMaker(m.id)} size={24} decorative /><span>{m.name}{m.ownKey && <> <small>with your own key</small></>}</span></a> },
      { key: 'maker', header: 'Made by', cell: (m) => m.maker },
      { key: 'input', header: 'Input', align: 'end', cell: (m) => usd(m.input) },
      { key: 'output', header: 'Output', align: 'end', cell: (m) => usd(m.output) },
    ]} />
  );
}
