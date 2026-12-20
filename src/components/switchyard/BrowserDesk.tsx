import { useState } from 'react';
import { CodeSurface, PanelHeader, PillTabs } from '@tangle-network/sandbox-ui/workbench';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import record from '../../data/midnight-broth.json';

const versions = record.runs.map((run, index) => ({value: run.id, label: String(index + 1)}));
const views = [{value: 'preview', label: 'Preview'}, {value: 'code', label: 'Code'}];
const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:">';

export default function BrowserDesk() {
  const [id, setId] = useState(record.runs[0].id);
  const [view, setView] = useState('preview');
  const run = record.runs.find(item => item.id === id)!;
  // Sandbox's own file controls over the actual output, isolated from the
  // marketing site. Copy and Code keep the file exactly as the agent wrote it.
  return <div className="file-window">
    <div className="machine">
      <span><img src="/images/providers/price/tangle-knot.svg" width="23" height="23" alt="Tangle"/> Sandbox</span>
      <SegmentedControl aria-label="Site version" value={id} onValueChange={setId} options={versions} />
    </div>
    <p className="brief">{record.prompt}</p>
    <PanelHeader filename="site/index.html" copyText={run.html}>
      <PillTabs aria-label="File view" items={views} onChange={setView} value={view} />
    </PanelHeader>
    <div className="file-content" key={run.id}>
      {view === 'preview'
        ? <iframe title={'Midnight Broth ' + run.id} sandbox="" loading="lazy"
          srcDoc={run.html.replace(/<head>/i, '<head>' + policy)}/>
        : <CodeSurface filename="index.html" code={run.html} wrap/>}
    </div>
    <div className="file-foot"><span>{run.sandboxId}</span><span>${run.machineUsd.toFixed(6)} compute</span></div>
  </div>;
}

