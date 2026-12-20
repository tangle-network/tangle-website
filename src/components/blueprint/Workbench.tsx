import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CodeView, PanelHeader, PillTabs } from '@tangle-network/sandbox-ui/workbench';
import styles from '@tangle-network/sandbox-ui/styles?inline';
import { Code2, Globe } from 'lucide-react';

const views = [
  { label: 'Preview', value: 'preview', icon: <Globe size={15}/> },
  { label: 'Code', value: 'code', icon: <Code2 size={15}/> },
];

// Sandbox owns its workbench and style sheet. Keep the product's selectors
// inside its shadow root so they cannot restyle the site's header and footer.
export default function Workbench({ html, preview }: { html: string; preview: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [root, attach] = useState<ShadowRoot>();
  const [view, change] = useState('preview');
  useEffect(() => {
    const host = box.current!;
    attach(host.shadowRoot ?? host.attachShadow({ mode: 'open' }));
  }, []);

  return <div ref={box} className="bp-embedded">
    {root && createPortal(<>
      <style>{styles}</style>
      <style>{`
        [data-sandbox-ui] { height:100%; display:flex; flex-direction:column; }
        [role=tabpanel] { flex:1; min-height:0; overflow:hidden; }
        iframe { display:block; height:100%; width:100%; border:none; background:white; }
        @media(prefers-reduced-motion:reduce) { * { animation:none!important; transition:none!important; } }
      `}</style>
      <div data-sandbox-ui="" data-theme="light">
        <PanelHeader filename="index.html" copyText={html}>
          <PillTabs items={views} value={view} onChange={change} aria-label="File view" panelId="project" idPrefix="file" />
        </PanelHeader>
        <div id="project" role="tabpanel" aria-labelledby={`file-${view}`}>
          {view === 'preview' ? preview :
            <CodeView path="site/index.html" filename="index.html" content={html} language="html" showTree={false} defaultWrap />}
        </div>
      </div>
    </>,root)}
  </div>;
}
