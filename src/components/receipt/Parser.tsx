import { useState, useSyncExternalStore } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { Wire, type AgentRef } from '@tangle-network/ui/story';
import Terminal from './Terminal';

type Clip = { agent: AgentRef; cast: string; sandboxId: string; durationMs: number; measure: { before: string; after: string; result: string } };
const wide = () => matchMedia('(min-width: 921px)');
function subscribe(change: () => void) {
  const query = wide();
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

// Both recordings begin with CLI setup. Enter as the agents inspect the repo.
export default function Parser({ clips, prompt }: { clips: Clip[]; prompt: string }) {
  const [id, select] = useState(clips[0].agent.id);
  const both = useSyncExternalStore(subscribe, () => wide().matches, () => false);
  return (
    <section className="wrap job-parser" id="parser" aria-labelledby="parser-title">
      <div className="job-copy">
        <h2 className="display" id="parser-title">One prompt, two terminals.</h2>
        <p className="lead">Each agent gets a fresh copy of your repo. Both can edit the same file at the same time.</p>
        <blockquote>{prompt}</blockquote>
        <div className="parser-picker">
          <SegmentedControl value={id} onValueChange={select} aria-label="Watch a parser run"
            options={clips.map(({ agent }) => ({ value: agent.id, label: (
              <span className="job-choice"><img alt="" src={agent.logo} width="21" height="21" />{agent.name}</span>
            ) }))} />
        </div>
      </div>
      <svg className="branch-pair" data-circuit="" viewBox="0 0 1200 68" preserveAspectRatio="none" aria-hidden="true">
        <Wire d="M586 0 V15 Q586 32 569 32 H310 Q293 32 293 49 V68" />
        <Wire d="M597 0 V20 Q597 42 575 42 H314 Q304 42 304 52 V68" flow="off" />
        <Wire d="M614 0 V15 Q614 32 631 32 H890 Q907 32 907 49 V68" flow="off" />
        <Wire d="M603 0 V20 Q603 42 625 42 H886 Q896 42 896 52 V68" />
      </svg>
      <svg className="parser-feed" data-circuit="" viewBox="0 0 20 32" aria-hidden="true">
        <Wire d="M7 0 V32" flow="off" />
        <Wire d="M13 0 V32" />
      </svg>
      <div className="job-wall">
        {clips.map(clip => <Terminal key={clip.agent.id} active={both || clip.agent.id === id} clip={clip} agent={clip.agent}
          start={clip.agent.id === 'claude-code' ? 36800 : 21700} />)}
      </div>
      <div className="parser-outcomes" role="group" aria-label="Parser benchmark results">
        {clips.map(({ agent, measure }) => <div key={agent.id} hidden={!both && agent.id !== id}>
          <strong><span className="sr-only">{agent.name} </span>{measure.result}</strong>
          <span>{measure.after === 'unchanged' ? measure.before : measure.before + ' → ' + measure.after}</span>
        </div>)}
      </div>
    </section>
  );
}
