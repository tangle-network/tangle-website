import { lazy, Suspense, useEffect, useState } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { Bundle } from './Connections';
import { programs } from './Workbench';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';
import project from '../../data/midnight-broth.json';

const source = programs('site-versions', { typescript, python }, 'Promise.all(', 'asyncio.gather(');
const SandboxFile = lazy(() => import('./SandboxFile'));

export default function Projects() {
  const [id, setId] = useState(project.runs[0].id);
  const [view, setView] = useState('preview');
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const run = project.runs.find(r => r.id === id)!;
  const fallback = <iframe className="wb-app-frame" src={`/workbench/${id}/`} title="Midnight Broth" loading="lazy" sandbox="" />;
  return <article id="site-versions" className="wb-showcase" aria-labelledby="versions-title">
    <div className="wb-app">
      <div className="wb-app-bar">
        <strong><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="24" height="24" />Sandbox</strong>
        <SegmentedControl value={view} onValueChange={setView} aria-label="View file"
          options={[{ value: 'preview', label: 'Preview' }, { value: 'code', label: 'Code' }]} />
      </div>
      <div className="wb-version-list">
        {project.runs.map((version, index) =>
          <button type="button" key={version.id} onClick={() => setId(version.id)} aria-pressed={id === version.id}>
            <span>Version {index + 1}</span>
            <b>{`$${version.machineUsd.toFixed(4)}`}</b>
          </button>)}
      </div>
      {mounted ? <Suspense fallback={fallback}><SandboxFile run={run} code={view === 'code'} /></Suspense> : fallback}
      <div className="wb-app-foot"><img src="/images/harness/claude-code.svg" alt="Claude Code" width="20" height="20" />{run.sandboxId}</div>
    </div>
    <div className="wb-words">
      <h2 id="versions-title">Open the files in Sandbox.</h2>
      <p>Try a few directions at once. This loop gives the same brief to {project.runs.length} separate machines. Each writes its own page.</p>
      <blockquote>{project.prompt}</blockquote>
      <Bundle from={.74} to={.27} />
      <ProgramEditor programs={source} />
    </div>
  </article>;
}
