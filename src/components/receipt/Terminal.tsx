import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import stageStyles from '@tangle-network/ui/styles/story-run.css?inline';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import { TerminalStage, terminalTheme, useRunClock, type AgentRef } from '@tangle-network/ui/story';
import { onApproach } from './on-approach';

// xterm measures each new glyph with a synchronous layout read. Keep those writes
// local so typing a line does not make the browser rematch the page's :has rules.
function Screen({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [screen, mount] = useState<ShadowRoot>();
  useEffect(() => {
    const el = host.current!;
    return onApproach(el, () => mount(el.shadowRoot ?? el.attachShadow({ mode: 'open' })));
  }, []);
  return (
    <div ref={host} className="job-display">
      {screen && createPortal(<>
        <style>{stageStyles + `
          .sr-stage .mk-term[data-readable] .mk-term-screen {
            /* xterm changes its inline height as rows wrap. Keep its viewport
               stable so the replay can follow the cursor within the stage. */
            min-height: var(--screen-height); max-height: var(--screen-height);
            overflow-x: hidden; overflow-y: auto;
            scrollbar-width: thin; scrollbar-color: var(--mauve-7) transparent;
          }`}</style>
        <div className="sr-stage" style={{ display: 'contents' }}>{children}</div>
      </>, screen)}
    </div>
  );
}

type Clip = { cast: string; sandboxId: string; durationMs: number; model?: string };

export default function Terminal({ agent, clip, prompt, start = 0 }: {
  agent: AgentRef; clip: Clip; prompt?: string; start?: number;
}) {
  const { ref, clockMs } = useRunClock({ endMs: clip.durationMs - start, holdMs: 2400 });
  // The replay keeps the recording's columns, then wraps the visible rows at phone widths.
  const replay = (
    <Screen>
      <TerminalReplay src={clip.cast} title={agent.name + ' on Tangle'} readable
        revealText={clip.model && start + clockMs < 5500 ? 'Use your' : undefined}
        positionMs={start + clockMs} fontSize={clip.model ? 15 : 13} theme={terminalTheme} />
    </Screen>
  );
  return (
    <div className="job-terminal" ref={ref}>
      <TerminalStage sandbox="tangle" clockMs={clockMs} clock={false} prompt={prompt} runs={[{
        id: agent.id, agent: clip.model ? { ...agent, model: { name: clip.model } } : agent,
        startMs: 0, status: 'working', sandboxId: clip.sandboxId,
        terminal: { kind: 'live', node: replay },
      }]} />
    </div>
  );
}
