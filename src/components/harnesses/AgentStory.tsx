import { useEffect, useState } from 'react';
import { CodeRunPanel, type CodeRunAgent } from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

// Home section 2, under the hero: pick an agent and see the program that gave it a profile beside the clip of the run it
// made. The shared CodeRunPanel draws the picker, the program (TypeScript and Python) and the clip; the clip plays by
// itself while it is on screen and loops, with no buttons. The prompt the program sent sits above it as a caption.
// Every other agent Tangle runs is a chip under the panel that opens Sandbox with that agent chosen.

type Props = { harnesses: Harness[] };

export default function AgentStory({ harnesses }: Props) {
  const told = STORY_ORDER.map((id) => harnesses.find((h) => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const others = harnesses.filter((h) => !story[h.id]);
  const [id, setId] = useState(told[0]?.id);
  // The panel's terminal is drawn by xterm in the browser; the server sends a box of the same size.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = told.find((h) => h.id === id) ?? told[0];
  if (!active) return null;
  const clip = story[active.id];

  const agents: CodeRunAgent[] = told.map((h) => {
    const s = story[h.id];
    const program = (source: string) => ({ source, terminal: { kind: 'cast' as const, src: s.cast }, durationMs: s.durationMs });
    return {
      agent: { id: h.id, name: h.name, logo: h.logo, model: { name: s.model } },
      programs: { typescript: { ...program(s.typescript), filename: `${h.id}.ts` }, python: { ...program(s.python), filename: `${h.id}.py` } },
    };
  });

  return (
    <div className="hs">
      <p className="hs-caption"><span aria-hidden="true">❯</span> <q>{clip.prompt}</q></p>
      {mounted ? <CodeRunPanel className="hs-story" agents={agents} initialId={active.id} install={STORY_INSTALL} onSelect={setId} />
        : <div className="hs-story" />}
      <div className="hs-more">
        <a className="mk-btn mk-ghost" href={active.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
          Set up {active.name} <span aria-hidden="true">→</span>
        </a>
        <ul className="hs-others" aria-label="Every other agent Tangle runs">
          {others.map((h) => (
            <li key={h.id}>
              <a className="hs-logo" href={h.launchHref ?? '/agent/'} data-track={`agent-other:${h.id}`} aria-label={`Set up ${h.name}`}>
                <img src={h.logo} alt="" width="24" height="24" loading="lazy" />{h.name}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
