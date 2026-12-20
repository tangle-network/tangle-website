import { useState } from 'react';
import { CodeView, PillTabs, PreviewView } from '@tangle-network/sandbox-ui/workbench';
import { Code2, Globe } from 'lucide-react';

export default function SandboxPane({ id, html }: { id: string; html: string }) {
  const [view, setView] = useState<'preview' | 'code'>('preview');
  return <>
    <div className="cr-pane-head">
      <code>site/index.html</code>
      <PillTabs aria-label="Sandbox file" idPrefix="file" panelId="file-panel" value={view} onChange={setView}
        items={[
          { value: 'preview', label: 'Preview', icon: <Globe aria-hidden="true" size={14} /> },
          { value: 'code', label: 'Code', icon: <Code2 aria-hidden="true" size={14} /> },
        ]} />
    </div>
    <div id="file-panel" role="tabpanel" aria-label={view === 'preview' ? 'Preview' : 'Code'}>
      {view === 'preview'
        ? <PreviewView variant="embedded" title="Midnight Broth" url={location.origin + '/preview/broth/' + id + '/'} />
        : <CodeView path="site/index.html" filename="index.html" language="html" content={html} showTree={false} defaultWrap themeType="light" />}
    </div>
  </>;
}
