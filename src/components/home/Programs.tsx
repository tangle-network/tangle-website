import { useState } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import review from './programs/review.mts?raw';
import fix from './programs/fix.mts?raw';
import app from './programs/app.mts?raw';
import docker from './programs/docker.mts?raw';
import type { Agent } from './SandboxOptions';
import './programs.css';

// Whole programs, checked by the site's typecheck. Choosing an agent changes only the one line that names it.
const programs = [
  { id: 'review', name: 'Review five packages at once', source: review },
  { id: 'fix', name: 'Fix a failing test', source: fix },
  { id: 'app', name: 'Build an app and share it', source: app },
  { id: 'docker', name: 'Run a database in Docker', source: docker },
];
const BACKEND = /(backend: \{ type: ")[^"]+/;

export default function Programs({ agents }: { agents: Agent[] }) {
  const [at, setAt] = useState(0);
  const [agent, setAgent] = useState('codex');
  const go = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: programs.length - 1 }[e.key]; if (to === undefined) return;
    e.preventDefault(); const next = (to + programs.length) % programs.length; setAt(next); document.getElementById(`program-${programs[next].id}`)?.focus({ preventScroll: true });
  };
  const { id, source } = programs[at];
  return (
    <div className="programs">
      <div className="site-tabs" role="tablist" aria-label="Programs" onKeyDown={go}>
        {programs.map((p, i) => <button key={p.id} id={`program-${p.id}`} type="button" role="tab" aria-selected={i === at} aria-controls="program-source" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{p.name}</button>)}
      </div>
      <div className="programs-source" id="program-source" role="tabpanel" aria-labelledby={`program-${id}`}><ProgramEditor key={id} programs={{ typescript: { source: source.replace(BACKEND, `$1${agent}`), filename: `${id}.mts` } }} /></div>
      <div className="programs-agents" role="group" aria-label="Agent in the program">
        <h3>Choose the agent</h3>
        <div>{agents.map((a) => <button key={a.id} type="button" aria-pressed={a.id === agent} onClick={() => setAgent(a.id)}><img src={a.logo} width="28" height="28" alt="" loading="lazy" />{a.name}</button>)}</div>
      </div>
    </div>
  );
}
