import { lazy, Suspense, useEffect, useState } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { Bundle } from './Connections';
import { programs } from './Workbench';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';
import project from '../../data/midnight-broth.json';

const source = programs('site-versions', { typescript, python }, 'Promise.all(', 'asyncio.gather(');
const SandboxFile = lazy(() => import('./SandboxFile'));

export default function Projects() {
  // Open on the illustrated page. The tabs keep the order of the four original runs.
  const [id, setId] = useState(project.runs.at(-1)!.id);
  const [view, setView] = useState('preview');
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const run = project.runs.find(r => r.id === id)!;
  const fallback = <iframe className="wb-app-frame" src={`/workbench/${id}/`} title="Midnight Broth" loading="lazy" sandbox="allow-scripts" />;
  return <article id="site-versions" className="wb-showcase" aria-labelledby="versions-title">
    <div className="wb-app" data-theme="website">
      <div className="wb-app-bar">
        <strong><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="24" height="24" />Sandbox</strong>
        <SegmentedControl value={view} onValueChange={setView} aria-label="View file"
          options={[{ value: 'preview', label: 'Preview' }, { value: 'code', label: 'Code' }]} />
      </div>
      <div className="wb-version-list" role="group" aria-label="Page versions and machine cost">
        {project.runs.map((version, index) =>
          <Button variant="bare" type="button" key={version.id} onClick={() => setId(version.id)} aria-pressed={id === version.id}>
            <span>Version {index + 1}</span>
            <b>{`$${version.machineUsd.toFixed(4)}`}</b>
          </Button>)}
      </div>
      {mounted ? <Suspense fallback={fallback}><SandboxFile run={run} code={view === 'code'} /></Suspense> : fallback}
      <div className="wb-app-foot"><img src="/images/harness/claude-code.svg" alt="Claude Code" width="20" height="20" />{run.sandboxId}
        <a href={`/workbench/${run.id}/`} target="_blank" rel="noopener">Open file ↗</a>
      </div>
    </div>
    <div className="wb-words">
      <h2 id="versions-title">Open the files in Sandbox.</h2>
      <p>Send one prompt to {project.runs.length} sandboxes in parallel. Each builds its own page.
        Switch versions to see the result, the code and the machine cost.</p>
      <blockquote>{project.prompt}</blockquote>
      <Bundle from={.74} to={.27} />
      <ProgramEditor programs={source} />
    </div>
  </article>;
}
