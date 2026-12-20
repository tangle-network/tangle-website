import { useState } from 'react';
import { CodeSurface, PanelHeader, PillTabs } from '@tangle-network/sandbox-ui/workbench';
import { Button, Dialog, DialogContent, DialogTitle, DialogTrigger, SegmentedControl } from '@tangle-network/ui/primitives';
import { Maximize2 } from 'lucide-react';
import { ProgramEditor } from '@tangle-network/ui/story';
import record from '../../data/midnight-broth.json';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';

const versions = record.runs.map((run, index) => ({value: run.id, label: String(index + 1)}));
const views = [{value: 'preview', label: 'Preview'}, {value: 'code', label: 'Code'}];
const policy = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'; font-src data:">';

function atLaunch(source: string, loop: string) {
  return {source, focusLine: source.split('\n').findIndex(line => line.includes(loop)) + 1};
}
const programs = {
  typescript: atLaunch(typescript, 'Promise.all('),
  python: atLaunch(python, 'asyncio.gather('),
};

// The four pages include live business-hours widgets. A static, scriptless
// preview can't answer those, so omit the clocks and their loading indicators.
const hidden = '#navPill,.status,.clock,[role="status"],.countdown,#countdown,.now';
const preview = (html: string) => html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<head>/i, '<head>' + policy)
  .replace('</head>', '<style>' + hidden + '{display:none!important} *{animation:none!important}</style></head>');

// Each thumbnail is the initial viewport of this exact file at 1152 × 734.
// Expand to read the rest of the page at the visitor's own viewport width.
function Preview({run, select}: {run: typeof record.runs[number]; select: (id: string) => void}) {
  const title = 'Midnight Broth ' + run.id;
  return <Dialog>
    <DialogTrigger asChild>
      <Button variant="bare" className="file-thumbnail" type="button" aria-label={'Open ' + title}>
        <img width="1152" height="734" src={'/images/switchyard/' + run.id + '.webp'} alt={title}/>
        <span><Maximize2 size={16} aria-hidden="true"/> Open preview</span>
      </Button>
    </DialogTrigger>
    <DialogContent className="site-preview" aria-describedby={undefined}>
      <div className="preview-toolbar">
        <DialogTitle>{title}</DialogTitle>
        <SegmentedControl aria-label="Design" value={run.id} onValueChange={select} options={versions} />
        <small>{run.sandboxId}</small>
      </div>
      <iframe key={run.id} title={title} sandbox="" srcDoc={preview(run.html)}/>
    </DialogContent>
  </Dialog>;
}

export default function BrowserDesk() {
  const [id, setId] = useState(record.runs[0].id);
  const [view, setView] = useState('preview');
  const run = record.runs.find(item => item.id === id)!;
  // Sandbox's own file controls over the actual output, isolated from the
  // marketing site. Copy and Code keep the file exactly as the agent wrote it.
  return <>
    <div className="parallel-launch">
      <ProgramEditor programs={programs}/>
      <a href="https://sandbox.tangle.tools/dashboard/new" className="mk-btn mk-ghost">Open Sandbox →</a>
    </div>
    <div className="file-window">
      <div className="machine">
        <span><img src="/images/providers/price/tangle-knot.svg" width="23" height="23" alt="Tangle"/> Sandbox</span>
        <SegmentedControl aria-label="Site version" value={id} onValueChange={setId} options={versions} />
      </div>
      <p className="brief">{record.prompt}</p>
      <PanelHeader filename="site/index.html" copyText={run.html}>
        <PillTabs aria-label="File view" items={views} onChange={setView} value={view} />
      </PanelHeader>
      <div className="file-content">
        {view === 'preview'
          ? <Preview run={run} select={setId}/>
          : <CodeSurface key={run.id} filename="index.html" code={run.html} wrap/>}
      </div>
      <div className="file-foot"><span>{run.sandboxId}</span><span>${run.machineUsd.toFixed(6)} compute</span></div>
    </div>
  </>;
}
