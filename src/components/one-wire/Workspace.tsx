import { useEffect, useState } from 'react';
import { EmbeddedAppView } from '@tangle-network/sandbox-ui/workbench/embedded-app';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, SegmentedControl } from '@tangle-network/ui/primitives';
import { TangleKnot } from '@tangle-network/brand';
import record from '../../data/midnight-broth.json';
import ts from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import py from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';
import { FileView } from './Story';

const pages = record.runs.map(({ id, sandboxId }) => ({ id, sandboxId }));

export default function Workspace() {
  const [version, setVersion] = useState('v2');
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(location.origin), []);
  const selected = pages.find(page => page.id === version)!;
  return <section className="ow-workspace wrap" id="use-cases" aria-labelledby="use-cases-title" data-cta-placement="use-cases">
    <article className="ow-product ow-web" id="site-versions" data-bay data-device="preview">
      <div className="ow-copy">
        <h2 className="display" id="use-cases-title">One prompt. Four designs.</h2>
        <p>Tangle starts four copies of Claude Code in separate sandboxes. Open each design in the Sandbox web app while the others finish.</p>
        <blockquote>{record.prompt}</blockquote>
        <div className="ow-actions">
          <Button size="lg" asChild><a href="https://sandbox.tangle.tools/dashboard/new" data-track="open-sandbox">Open Sandbox</a></Button>
          <Dialog>
            <DialogTrigger asChild><Button size="lg" variant="outline">See the code</Button></DialogTrigger>
            <DialogContent className="ow-source light" data-theme="website">
              <DialogHeader>
                <DialogTitle>Build four versions at once</DialogTitle>
                <DialogDescription>The highlighted loop sends the same prompt to four sandboxes. Save the pages to your computer.</DialogDescription>
              </DialogHeader>
              <div className="ow-editor"><FileView file="site-versions" ts={ts} py={py} focus={['Promise.all(', 'asyncio.gather(']} install /></div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
      <div className="ow-app" data-plug="preview" data-theme="website">
        <div className="ow-app-head">
          <strong><TangleKnot size={22} label="" /> Sandbox</strong>
          <SegmentedControl aria-label="Choose a sandbox" value={version} onValueChange={setVersion}
            options={pages.map(({ id }, i) => ({ value: id, label: String(i + 1) }))} />
        </div>
        <div className="ow-app-view">
          {origin && <EmbeddedAppView key={version} app={{id: version, name: 'Midnight Broth', status: 'ready',
            previewUrl: origin + '/recordings/midnight-broth/' + selected.id + '.htm'}} allowedOrigins={[origin]} />}
        </div>
        <div className="ow-app-foot">
          <img src="/images/harness/claude-code.svg" width="21" height="21" alt="Claude Code" />
          <span>{selected.sandboxId}</span>
        </div>
      </div>
    </article>
  </section>;
}
