// Recorded agent sessions replayed in the product's own AgentTimeline (@tangle-network/ui/chat), in one
// of three compositions. Time is the recording's; the replay pauses off screen and in a hidden tab, and
// under reduced motion every session shows its finished state.
import { AgentTimeline } from '@tangle-network/ui/chat';
import { memo, useEffect, useRef, useState } from 'react';
import './kit.css';
import type { KitSession } from './kit-sessions';

type Layout = 'wall' | 'pair' | 'focus';

function itemsAt(s: KitSession, t: number, keep: number) {
  const byId = new Map<string, any>();
  for (const st of s.steps) if (st.t <= t) byId.set(st.item.id, st.item);
  const all = [...byId.values()];
  // The prompt sits in the pane's header; the body keeps the newest steps, like a session in progress.
  return all.filter((i) => i.id !== 'prompt').slice(-keep);
}

// Re-render a pane only when its visible steps change, not on every clock tick.
const Timeline = memo(function Timeline({ items, thinking }: { sig: string; items: any[]; thinking: boolean }) {
  return <AgentTimeline items={items} isThinking={thinking} />;
}, (a, b) => a.sig === b.sig && a.thinking === b.thinking);

function Pane({ s, t, keep, big }: { s: KitSession; t: number; keep: number; big?: boolean }) {
  const done = t >= s.end;
  const items = itemsAt(s, t, keep);
  const sig = items.map((i) => `${i.id}:${i.call?.status ?? ''}:${i.content?.length ?? ''}`).join('|');
  return (
    <section className={`kit-pane${big ? ' big' : ''}${done ? ' done' : ''}`}>
      <header>
        <img src={s.logo} alt="" width={14} height={14} />
        <b>{s.agent}</b>
        <span className="mono">{s.machine}</span>
        <span className="mono clock">{Math.min(t, s.end).toFixed(1)} s</span>
      </header>
      <p className="kit-ask">{s.prompt}</p>
      <div className="kit-body"><Timeline sig={sig} items={items} thinking={!done && t > 0} /></div>
    </section>
  );
}

export default function KitWall({ sessions, layout, span }: { sessions: KitSession[]; layout: Layout; span: string }) {
  const end = Math.max(...sessions.map((s) => s.end));
  const [t, setT] = useState(end);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = 0, elapsed = 0, visible = false;
    const LOOP = end * 1000 + 3000;
    // The clock reads in tenths, so state changes ten times a second at most.
    const tick = (n: number) => { if (last) elapsed = (elapsed + n - last) % LOOP; last = n; const next = Math.min(end, Math.floor(elapsed / 100) / 10); setT((cur) => (cur === next ? cur : next)); raf = requestAnimationFrame(tick); };
    const sync = () => {
      const run = visible && !document.hidden;
      if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (ref.current) ref.current.dataset.state = run ? 'playing' : 'paused';
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: 0.1 });
    if (ref.current) io.observe(ref.current);
    document.addEventListener('visibilitychange', sync);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); cancelAnimationFrame(raf); };
  }, [end]);
  const spent = sessions.reduce((sum, s) => sum + (s.costUsd != null && t >= s.end ? s.costUsd : 0), 0);
  const total = sessions.reduce((sum, s) => sum + (s.costUsd ?? 0), 0);
  const bar = (
    <div className="kit-bar mono">
      <span>Production sessions, side by side</span>
      <span className="meter" aria-hidden="true"><i style={{ transform: `scaleX(${total ? spent / total : 0})` }} /></span>
      <span>spent <b>${spent.toFixed(4)}</b></span>
      <span className="clock">{t.toFixed(1)} s</span>
    </div>
  );
  return (
    <div ref={ref} className="kit" data-layout={layout} aria-label={`Agent sessions recorded on production ${span}, replayed side by side in Tangle's own session view at real speed.`}>
      {bar}
      {layout === 'wall' && <div className="kit-grid">{sessions.map((s) => <Pane key={s.key} s={s} t={t} keep={4} />)}</div>}
      {layout === 'pair' && (
        <>
          <div className="kit-two">{sessions.slice(0, 2).map((s) => <Pane key={s.key} s={s} t={t} keep={6} big />)}</div>
          <div className="kit-rest">{sessions.slice(2).map((s) => <Pane key={s.key} s={s} t={t} keep={1} />)}</div>
        </>
      )}
      {layout === 'focus' && (
        <div className="kit-focus">
          {/* Claude Code's record streams in order (commands, plan, edits, tests, result); Codex's arrives as one batch, conclusion first. */}
          <Pane s={sessions[0]} t={t} keep={9} big />
          <div className="kit-side">{sessions.slice(1).map((s) => <Pane key={s.key} s={s} t={t} keep={1} />)}</div>
        </div>
      )}
      <p className="kit-src mono">Production runs recorded {span}, one after another, replayed side by side at real speed in Tangle's own session view. Spend is each run's recorded cost; these runs had no cap.</p>
    </div>
  );
}
