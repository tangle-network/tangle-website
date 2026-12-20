import { lazy, Suspense, useEffect, useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { ProgramEditor } from '@tangle-network/ui/story';
import record from '../../data/midnight-broth.json';
import ts from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import py from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';

const Workbench = lazy(() => import('./Workbench'));
const choices = record.runs.map(({ id }, i) => ({ label: `V${i+1}`, value: id }));
function program(source: string, call: string) {
  const focusLine = source.split('\n').findIndex(line => line.includes(call)) + 1;
  if (!focusLine) throw new Error('Missing sandbox launch in site-versions');
  return { source, focusLine };
}

const programs = { typescript: program(ts, 'Promise.all('), python: program(py, 'asyncio.gather(') };

export default function Workspace() {
  const [version, choose] = useState(choices.at(-1)!.value);
  const [mounted, mount] = useState(false);
  useEffect(() => mount(true), []);
  const run = record.runs.find(item => item.id === version)!;
  // Keep the exact source in Code and Copy. The static preview never runs
  // scripts, even if the saved project tries to set a local opening time.
  const document = run.html.replaceAll('<script>', '<script type="text/plain">');
  const preview = <iframe title={`Midnight Broth ${version}`} key={run.id} sandbox="" srcDoc={document} />;
  return <section className="bp-split bp-second" id="workspace" aria-labelledby="workspace-title">
    <div className="bp-caption">
      <h3 id="workspace-title">Compare ideas in Sandbox.</h3>
      <p>Send one brief to {record.runs.length} sandboxes at once. Each returns a different site. Open the page or read its HTML.</p>
      <blockquote>{record.prompt}</blockquote>
      <details className="bp-loop">
        <summary>See how to start {record.runs.length} sandboxes</summary>
        {mounted && <ProgramEditor programs={programs} />}
      </details>
      <a className="jump" href="https://sandbox.tangle.tools/dashboard" data-cta="workspace" data-track="workspace">
        Open Sandbox <span aria-hidden="true">↗</span>
      </a>
    </div>
    <div className="bp-instrument bp-workspace" data-theme="light">
      <div className="bp-versions">
        <strong><img src="/images/harness/claude-code.svg" width="24" height="24" alt="" />Claude Code</strong>
        <SegmentedControl value={version} onValueChange={choose} options={choices} fill aria-label="Midnight Broth versions" size="lg" />
      </div>
      <div className="bp-webview">
        {mounted ? <Suspense fallback={preview}>
          <Workbench html={run.html} preview={preview} />
        </Suspense> : preview}
      </div>
      <div className="bp-runtime" aria-live="polite">
        <span>{run.sandboxId}</span>
        <span>{(run.machineUsd * 100).toPrecision(3)}¢ compute</span>
      </div>
    </div>
  </section>;
}
