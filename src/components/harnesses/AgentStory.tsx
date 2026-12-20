import { useEffect, useState } from 'react';
import { Lines } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/live.css';
import { CodeRunPanel, type CodeRunAgent } from '@tangle-network/ui/story';
import { profileLine, story, STORY_INSTALL, STORY_ORDER, WATCH_LINE } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

// Home, in the hero: pick an agent and see the program that gave it a profile beside the clip of the run it made. The
// shared CodeRunPanel draws the picker, the program (TypeScript and Python, opened at the profile) and the clip, whose
// first line is the prompt the program sent. Each clip plays by itself while it is on screen; when it ends the panel moves
// to the next agent, with the bar under each agent as the only timer. Under the clip is the line every program prints: a
// link to watch the agent's terminal live. Every other agent Tangle runs is a chip under the panel.

type Props = { harnesses: Harness[] };

// opencode-toast.cast, 4.2 s. These are the consecutive rows printed for seed 7.
// OpenCode elided the later rounds. Don't interpolate through the missing rows.
const scores: [number, number][] = [[1, 6.76], [2, 14.92], [3, 21.02], [4, 35.84], [5, 59.11], [6, 80.62], [7, 95.19]];
function ToastScore() {
  return <figure className="hs-toast" data-theme="light" aria-label="Toast score by round">
    <div>Toast score</div>
    <Lines series={[{ name: 'Toast score', label: (round) => `Round ${round}`, points: scores,
      color: 'var(--btn-primary-bg)', marker: 'circle' }]} rows={6}
      axis={String} ticks={[0, 50, 100].map((value) => ({ value, label: String(value) }))} />
    <div>Round</div>
  </figure>;
}

export default function AgentStory({ harnesses }: Props) {
  const told = STORY_ORDER.map((id) => harnesses.find((h) => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const others = harnesses.filter((h) => !story[h.id]);
  const [id, setId] = useState(told[0]?.id);
  // The panel's terminal is drawn by xterm in the browser; the server sends a box of the same size.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const active = told.find((h) => h.id === id) ?? told[0];
  if (!active) return null;

  const agents: CodeRunAgent[] = told.map((h) => {
    const s = story[h.id];
    const program = (source: string) => ({ source, terminal: { kind: 'cast' as const, src: s.cast }, durationMs: s.durationMs, sandboxId: s.sandboxId,
      prompt: s.prompt, focusLine: profileLine(source), watch: { url: WATCH_LINE, label: 'Running it prints a link to watch live' } });
    return {
      agent: { id: h.id, name: h.name, logo: h.logo, model: { name: s.model } },
      result: h.id === 'opencode' ? <ToastScore /> : undefined,
      programs: { typescript: { ...program(s.typescript), filename: `${h.id}.ts` }, python: { ...program(s.python), filename: `${h.id}.py` } },
    };
  });

  return (
    <div className="hs">
      {mounted ? <CodeRunPanel className="hs-story" agents={agents} initialId={active.id} install={STORY_INSTALL} onSelect={setId}
        autoAdvance clock={false} />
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
