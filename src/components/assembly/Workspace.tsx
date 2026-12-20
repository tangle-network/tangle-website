import { lazy, Suspense, useEffect, useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { ExternalLink } from 'lucide-react';

const Preview = lazy(async () => {
  const { PreviewView } = await import('@tangle-network/sandbox-ui/workbench');
  return { default: PreviewView };
});

type Page = { id: string; sandboxId: string; machineUsd: number };
export default function Workspace({ pages }: { pages: Page[] }) {
  const [origin, setOrigin] = useState('');
  const [id, select] = useState(pages[0].id);
  const page = pages.find(p => p.id === id) ?? pages[0];
  const path = '/recordings/preview/' + page.id + '.htm';
  useEffect(() => setOrigin(window.location.origin), []);
  return (
    <div className="al-app" data-theme="dark">
      <div className="al-app-bar">
        <img src="/images/providers/price/tangle-knot.svg" alt="" width="24" height="24" />
        <strong>Sandbox</strong>
        <SegmentedControl value={id} onValueChange={select} aria-label="Choose a design"
          options={pages.map(({ id }) => ({ value: id, label: id.toUpperCase() }))} />
      </div>
      <div className="al-preview">
        {origin && <Suspense fallback={null}>
          <Preview key={path} url={origin + path} variant="embedded" title="site/index.html" />
        </Suspense>}
      </div>
      <div className="al-app-bar">
        <span className="al-address">{page.sandboxId}</span>
        <span>{(page.machineUsd * 100).toPrecision(3)}¢ compute</span>
        <a href={path} target="_blank" rel="noopener noreferrer">Open page <ExternalLink size={15} aria-hidden="true" /></a>
      </div>
    </div>
  );
}
