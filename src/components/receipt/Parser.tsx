import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import type { AgentRef } from '@tangle-network/ui/story';
import Terminal from './Terminal';

type Clip = { agent: AgentRef; cast: string; sandboxId: string; durationMs: number };

// Both recordings begin with CLI setup. Enter as the agents inspect the repo.
export default function Parser({ clips, prompt }: { clips: Clip[]; prompt: string }) {
  const [id, select] = useState(clips[0].agent.id);
  const selected = clips.find(clip => clip.agent.id === id)!;
  return (
    <section className="wrap job-scene job-parser" id="parser" aria-labelledby="parser-title">
      <div className="job-copy">
        <h2 className="display" id="parser-title">One prompt, two terminals.</h2>
        <p className="lead">Try two approaches in parallel. Tangle gives each agent a fresh copy of your repo so they can work on the same file.</p>
        <blockquote>{prompt}</blockquote>
        <SegmentedControl value={id} onValueChange={select} aria-label="Watch a parser run"
          options={clips.map(({ agent }) => ({ value: agent.id, label: (
            <span className="job-choice"><img alt="" src={agent.logo} width="21" height="21" />{agent.name}</span>
          ) }))} />
      </div>
      <Terminal key={id} clip={selected} agent={selected.agent} start={id === 'claude-code' ? 36800 : 21700} />
    </section>
  );
}
