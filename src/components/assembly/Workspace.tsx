import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { ExternalLink } from 'lucide-react';
import type { previewPages } from '../../data/site-previews';

const Preview = lazy(async () => {
  const { PreviewView } = await import('@tangle-network/sandbox-ui/workbench');
  return { default: PreviewView };
});

// This is the initial view of the second saved page. Keep it in place when the
// browser defers painting an off-screen iframe, including before hydration.
function Poster() {
  return <picture className="al-poster">
    <source media="(max-width: 479px)" srcSet="/recordings/preview/midnight-358.webp" />
    <img src="/recordings/preview/midnight-624.webp" width="624" height="980" loading="lazy"
      alt="Midnight Broth, a moon and chopsticks above a bowl of ramen" />
  </picture>;
}

export default function Workspace({ pages }: { pages: typeof previewPages }) {
  const [origin, setOrigin] = useState('');
  const [id, select] = useState('v2');
  const [loaded, setLoaded] = useState('');
  const [visible, setVisible] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const page = pages.find(p => p.id === id) ?? pages[0];
  const path = '/recordings/preview/' + page.id + '.htm';
  useEffect(() => {
    setOrigin(window.location.origin);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: '200px' });
    if (frame.current) observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div className="al-app" data-theme="dark">
      <div className="al-app-bar">
        <img src="/images/providers/price/tangle-knot.svg" alt="" width="24" height="24" />
        <strong>Sandbox</strong>
        <SegmentedControl value={id} onValueChange={select} aria-label="Choose a design"
          options={pages.map(({ id }) => ({ value: id, label: id.toUpperCase() }))} />
      </div>
      <div className="al-preview" ref={frame} onLoadCapture={e => {
        if (e.target instanceof HTMLIFrameElement) setLoaded(id);
      }}>
        {origin && <Suspense fallback={null}>
          <Preview key={path} url={origin + path} variant="embedded" title="site/index.html" />
        </Suspense>}
        {id === 'v2' && (loaded !== id || !visible) && <Poster />}
      </div>
      <div className="al-app-bar">
        <span className="al-address">{page.sandboxId}</span>
        <span>{(page.machineUsd * 100).toPrecision(3)}¢ compute</span>
        <a href={path} target="_blank" rel="noopener noreferrer">Open page <ExternalLink size={15} aria-hidden="true" /></a>
      </div>
    </div>
  );
}
