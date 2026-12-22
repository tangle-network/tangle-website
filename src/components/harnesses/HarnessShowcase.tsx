import { useState } from 'react';
import SessionScreen from '../shell/SessionScreen';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import type { Poster } from '../../data/session-frames';

// The chosen agent's recording plays by itself while it is on screen and starts again after its last frame.
// There is no play, pause or replay button and no clip length (SessionScreen owns the clock).
export default function HarnessShowcase({ agents, posters }: { agents: Harness[]; posters: Record<string, Poster> }) {
  const [id, choose] = useState(agents[0].id);
  const agent = agents.find((a) => a.id === id) ?? agents[0];
  return (
    <div className="hs">
      <div className="hs-bar">
        <div className="hs-tabs" role="group" aria-label="Coding agent">
          {agents.map((a) => (
            <button key={a.id} type="button" className="hs-logo" aria-pressed={a.id === agent.id} onClick={() => choose(a.id)}>
              <img src={a.logo} alt="" width="28" height="28" />{a.name}
            </button>
          ))}
        </div>
        <a className="btn" href={agent.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
          Set up {agent.name} <span aria-hidden="true">→</span>
        </a>
      </div>
      <div className="hs-screen dark">
        <p className="hs-prompt"><span aria-hidden="true">❯</span> {story[agent.id].prompt}</p>
        <SessionScreen key={agent.id} agent={agent} poster={posters[agent.id]} />
      </div>
    </div>
  );
}
