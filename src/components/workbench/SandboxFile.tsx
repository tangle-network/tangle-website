import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CodeView, PreviewView } from '@tangle-network/sandbox-ui/workbench';
import css from '@tangle-network/sandbox-ui/styles?inline';

// Mount the web app's viewer with its own product stylesheet, isolated from the website theme.
export default function SandboxFile({ run, code }: { run: { id: string; html: string }; code: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<ShadowRoot | null>(null);
  useEffect(() => {
    if (host.current) setTarget(host.current.shadowRoot ?? host.current.attachShadow({ mode: 'open' }));
  }, []);
  return <div className="wb-app-frame" ref={host}>
    {target && createPortal(<>
      <style>{css}</style>
      <div data-sandbox-ui="true" className="light h-full text-foreground" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {code
          ? <CodeView className="min-h-0 flex-1" filename="index.html" path="site/index.html" language="html" content={run.html} showTree={false} defaultWrap themeType="light" />
          : <PreviewView key={run.id} variant="embedded" title="site/index.html" url={`${location.origin}/workbench/${run.id}/`} />}
      </div>
    </>, target)}
  </div>;
}
