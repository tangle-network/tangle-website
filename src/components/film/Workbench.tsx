import { useState } from 'react';
import { createPortal } from 'react-dom';
import { SandboxArtifactPane } from '@tangle-network/sandbox-ui/workbench';
import surface from '@tangle-network/sandbox-ui/globals.css?inline';

type Props = { original: string; edited: string; path: string };

// The app's own Code / Diff tabs, syntax highlighting, wrap and copy controls.
// Keep its Tailwind reset and the website's header in different style scopes.
export default function Workbench({ original, edited, path }: Props) {
  const [target, show] = useState<ShadowRoot | null>(null);
  return <div className="workbench" ref={node => {
    if (node && !node.shadowRoot) show(node.attachShadow({ mode: 'open' }));
  }}>
    {target && createPortal(<>
      <style>{surface}</style>
      <div data-sandbox-ui="" className="dark" data-theme="dark" style={{ height: '100%' }}>
        <SandboxArtifactPane defaultView="diff" showTree={false}
          artifact={{ id: path, path, filename: path, language: 'javascript', baselineContent: original, content: edited }} />
      </div>
    </>, target)}
  </div>;
}
