import { useState } from 'react';
import ProgramTabs, { ProgramChoice } from '../site/ProgramTabs';
import review from './programs/review.mts?raw';
import fix from './programs/fix.mts?raw';
import app from './programs/app.mts?raw';
import docker from './programs/docker.mts?raw';
import type { Agent } from './SandboxOptions';

// Whole programs, checked by the site's typecheck. Choosing an agent changes only the one line that names it.
const programs = [
  { id: 'review', name: 'Review five packages at once', source: review },
  { id: 'fix', name: 'Fix a failing test', source: fix },
  { id: 'app', name: 'Build an app and share it', source: app },
  { id: 'docker', name: 'Run a database in Docker', source: docker },
];
const BACKEND = /(backend: \{ type: ")[^"]+/;

export default function Programs({ agents }: { agents: Agent[] }) {
  const [agent, setAgent] = useState('codex');
  return (
    <ProgramTabs label="Programs" programs={programs.map((p) => ({ ...p, source: p.source.replace(BACKEND, `$1${agent}`) }))}>
      {() => <ProgramChoice label="Choose the agent" value={agent} onChange={setAgent}
        options={agents.map(({ id, name, logo }) => ({ id, name, mark: <img src={logo} width="28" height="28" alt="" loading="lazy" /> }))} />}
    </ProgramTabs>
  );
}
