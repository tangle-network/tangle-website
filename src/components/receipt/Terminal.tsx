import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import stageStyles from '@tangle-network/ui/styles/story-run.css?inline';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import { TerminalStage, terminalTheme, type AgentRef } from '@tangle-network/ui/story';
import { onApproach } from './on-approach';

const terminalStyles = stageStyles + `
  .xterm-rows[data-held] { position: absolute; inset: 0; pointer-events: none; }
  .xterm .xterm-dim { opacity: .84; }
  .sr-stage .mk-term[data-readable] .mk-term-screen {
    /* xterm changes its inline height as rows wrap. Keep its viewport
       stable so the replay can follow the cursor within the stage. */
    min-height: var(--screen-height); max-height: var(--screen-height);
    overflow-x: hidden; overflow-y: auto;
    scrollbar-width: thin; scrollbar-color: var(--mauve-7) transparent;
  }`;

// In readable mode xterm resets the visible rows when a new, reflowed
// frame arrives. Chromium can paint between that reset and xterm's next
// animation frame. Reuse the detached spans during that gap. This buffer
// never modifies xterm's own rows or starts a second playback clock.
function holdFrame(screen: ShadowRoot) {
  let held: HTMLElement | undefined;
  const observer = new MutationObserver(records => {
    const rows = screen.querySelector<HTMLElement>('.xterm-rows:not([data-held])');
    if (!rows) return;
    if (rows.textContent) {
      held?.remove();
      held = undefined;
      return;
    }
    if (held) return;
    for (const { target, removedNodes } of records) {
      if (target.parentElement !== rows || !removedNodes.length) continue;
      if (!held) {
        held = rows.cloneNode(true) as HTMLElement;
        held.dataset.held = '';
        rows.after(held);
      }
      const index = Array.prototype.indexOf.call(rows.children, target);
      held.children[index]?.append(...removedNodes);
    }
  });
  observer.observe(screen, { childList: true, subtree: true });
  return () => { observer.disconnect(); held?.remove(); };
}

// xterm measures each new glyph with a synchronous layout read. Keep those writes
// local so typing a line does not make the browser rematch the page's :has rules.
function Screen({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const [screen, mount] = useState<ShadowRoot>();
  useEffect(() => {
    const el = host.current!;
    return onApproach(el, () => mount(el.shadowRoot ?? el.attachShadow({ mode: 'open' })), 260);
  }, []);
  useEffect(() => screen && holdFrame(screen), [screen]);
  return (
    <div ref={host} className="job-display">
      {screen && createPortal(<>
        <style>{terminalStyles}</style>
        <div className="sr-stage" style={{ display: 'contents' }}>{children}</div>
      </>, screen)}
    </div>
  );
}

type Clip = { cast: string; sandboxId: string; durationMs: number; model?: string };

type Props = { agent: AgentRef; clip: Clip; start?: number; active?: boolean };

const Terminal = memo(function Terminal({ agent, clip, start = 0, active = true }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const [position, setPosition] = useState(start);
  useEffect(() => {
    if (!active) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const end = clip.durationMs - start;
    // xterm reflows a recorded screen on every seek. Paired terminals
    // share the viewport, so give each fewer, larger writes. Keeping
    // inactive frames mounted lets the picker still switch in one paint.
    const cadence = clip.model ? 240 : 420;
    const hold = 2400;
    let timer = 0;
    let since = 0;
    let inView = false;
    const tick = () => {
      const now = performance.now();
      elapsed.current = (elapsed.current + now - since) % (end + hold);
      since = now;
      setPosition(start + Math.min(end, Math.floor(elapsed.current)));
    };
    const sync = () => {
      window.clearInterval(timer);
      if (reduced.matches) setPosition(clip.durationMs);
      else if (inView && !document.hidden) {
        since = performance.now();
        tick();
        timer = window.setInterval(tick, cadence);
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .2;
      sync();
    }, { threshold: [0, .2] });
    observer.observe(ref.current!);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [active, clip.durationMs, clip.model, start]);
  return <div className="job-terminal" ref={ref} aria-hidden={!active}>
    <Frame active={active} agent={agent} clip={clip} position={position} />
  </div>;
});
export default Terminal;

// Build each terminal once, including its first frame. Inactive screens stay
// on their last frame. Rewinding when hidden would make xterm clear the screen
// and parse the same data again when a reader returned to the agent.
const Frame = memo(function Frame({ agent, clip, position }: Props & { position: number }) {
  const replay = (
    <Screen>
      <TerminalReplay src={clip.cast} title={agent.name + ' on Tangle'} readable
        revealText={agent.id === 'codex' && position < 13050 ? 'I’ll use the harden' :
          clip.model && position < 5500 ? 'Use your' : undefined}
        positionMs={position} fontSize={clip.model ? 15 : 14} theme={terminalTheme} />
    </Screen>
  );
  return <TerminalStage sandbox="tangle" clockMs={position} clock={false} runs={[{
    id: agent.id, agent: clip.model ? { ...agent, model: { name: clip.model } } : agent,
    startMs: 0, status: 'working', sandboxId: clip.sandboxId,
    terminal: { kind: 'live', node: replay },
  }]} />;
}, (last, next) => last.agent === next.agent && last.clip === next.clip &&
  (!next.active || next.position === last.position));
