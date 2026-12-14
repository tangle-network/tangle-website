// Nine agents given one task at once, replayed in the product's own AgentTimeline (@tangle-network/ui/chat),
// in one of three compositions. Time is the recording's; the meter sums the ledger's own rows. The first frame
// is the finished run; the replay starts when the reader scrolls it into view or presses Replay, pauses off
// screen and in a hidden tab, and never starts under reduced motion.
import { AgentTimeline } from '@tangle-network/ui/chat';
import { memo, useEffect, useRef, useState } from 'react';
import './kit.css';
import type { KitRun, KitSession } from './kit-sessions';

const at = <T extends { t: number }>(xs: T[], t: number) => { let cur: T | undefined; for (const x of xs) if (x.t <= t) cur = x; return cur; };

type Layout = 'wall' | 'pair' | 'focus';

function itemsAt(s: KitSession, t: number, keep: number) {
  const byId = new Map<string, any>();
  for (const st of s.steps) if (st.t <= t) byId.set(st.item.id, st.item);
  const all = [...byId.values()];
  // The prompt sits in the pane's header; the body keeps the newest steps, like a session in progress.
  return all.slice(-keep);
}

// Re-render a pane only when its visible steps change, not on every clock tick.
const Timeline = memo(function Timeline({ items, thinking }: { sig: string; items: any[]; thinking: boolean }) {
  return <AgentTimeline items={items} isThinking={thinking} />;
}, (a, b) => a.sig === b.sig && a.thinking === b.thinking);

function Pane({ s, t, keep, big, ask = true }: { s: KitSession; t: number; keep: number; big?: boolean; ask?: boolean }) {
  const done = t >= s.end;
  const items = itemsAt(s, t, keep);
  const sig = items.map((i) => `${i.id}:${i.call?.status ?? i.kind}`).join('|');
  const cost = s.outcome.costUsd != null ? ` · $${s.outcome.costUsd.toFixed(4)}` : '';
  // While it runs, the header counts the suite's own readings; once it ends, it shows the recorded result.
  const now = at(s.tests, t)!;
  const looked = s.looks.filter((l) => l.t <= t);
  return (
    <section className={`kit-pane${big ? ' big' : ''}${done ? (s.failed ? ' failed' : ' done') : ''}`}>
      <header>
        <div className="who">
          <img src={s.logo} alt="" width={14} height={14} />
          <b>{s.agent}</b>
          <span className="mono machine">{s.machine}</span>
        </div>
        {/* The result from the record, large enough to read from across the room; the body below is the real timeline. */}
        <p className={`kit-result ${done ? s.outcome.kind : 'working'}`}>
          {!done ? <>{now.pass} of {now.total} passing <span className="mono">{t.toFixed(0)} s</span></>
            : s.outcome.kind === 'done' ? <>{s.outcome.pass} of {s.outcome.total} passing <span className="mono">{s.end.toFixed(0)} s{cost}</span></>
            : s.outcome.kind === 'refused' ? <>refused at the limit <span className="mono">{s.end.toFixed(1)} s{cost}</span></>
            : <>stopped: {s.outcome.reason} <span className="mono">{s.end.toFixed(0)} s{cost}</span></>}
        </p>
      </header>
      {ask && <p className="kit-ask">{s.prompt}</p>}
      {looked.length > 0 && <p className="kit-look mono">read the repo · {looked.length === 1 ? looked[0].label : `${looked.length} commands`}</p>}
      <div className="kit-body"><Timeline sig={sig} items={items} thinking={!done && t > 0} /></div>
    </section>
  );
}

// The pair and the focus read Claude Code and Codex on the same task; both finished with every test passing.
// A two-agent run (pair1) shows its own two.
const PAIR = ['p9', 'p6'];
const FOCUS = 'p9';

export default function KitWall({ run, layout }: { run: KitRun; layout: Layout }) {
  const { sessions, task, charges, recorded, capUsd, limitAt } = run;
  const two = sessions.length === 2 ? sessions : PAIR.map((k) => sessions.find((s) => s.key === k)!);
  // When every agent got the same task, it is shown once under the bar instead of in every pane.
  const shared = sessions.every((s) => s.prompt === sessions[0].prompt);
  const end = Math.max(...sessions.map((s) => s.end));
  // No agent prints before its CLI is up (about 9 s in), so the loop starts half a second before the first
  // recorded output; the clocks still show recorded seconds from the moment the task went out.
  const start = Math.max(0, Math.min(...sessions.map((s) => s.steps[0]?.t ?? 0)) - 0.5);
  const [t, setT] = useState(end);
  const ref = useRef<HTMLDivElement>(null);
  const replay = useRef<() => void>(() => {});
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setStill(true); return; }
    // The first frame is the finished run. A replay runs once from the first output to the end and holds the
    // finished state; it starts when the reader scrolls it well into view (not merely on load, when the hero
    // already shows its top), starts again on the next scroll back into view, and on Replay.
    let raf = 0, last = 0, elapsed = 0, playing = false, inView = false, scrolled = false, ratio = 0, armed = true;
    const mark = () => { if (ref.current) ref.current.dataset.state = raf ? 'playing' : playing ? 'paused' : 'finished'; };
    const tick = (n: number) => {
      if (last) elapsed += n - last;
      last = n;
      // State moves in fifths of a second (five renders a second at most); a step lands within 0.2 s of its recorded time.
      const next = Math.min(end, Math.floor((start * 1000 + elapsed) / 200) / 5);
      setT((cur) => (cur === next ? cur : next));
      if (next >= end) { playing = false; raf = 0; mark(); return; }
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      const run = playing && inView && !document.hidden;
      if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
      mark();
    };
    const begin = () => { armed = false; elapsed = 0; playing = true; setT(start); sync(); };
    // Leaving the view re-arms it, so scrolling back plays it again.
    const maybe = () => { if (armed && scrolled && !playing && inView && ratio >= 0.4) begin(); };
    replay.current = begin;
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting; ratio = e.intersectionRatio;
      if (!inView) armed = true;
      maybe(); sync();
    }, { threshold: [0, 0.4] });
    const onScroll = () => { scrolled = true; removeEventListener('scroll', onScroll); maybe(); };
    if (ref.current) io.observe(ref.current);
    addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', sync);
    mark();
    return () => { io.disconnect(); removeEventListener('scroll', onScroll); document.removeEventListener('visibilitychange', sync); cancelAnimationFrame(raf); };
  }, [start, end]);
  const spent = charges.reduce((sum, c) => sum + (c.t <= t ? c.usd : 0), 0);
  // The meter's track is the cap only when the run reached it; otherwise it fills to what the run spent.
  // An unreached cap is not shown: the limit stays off the first screen (lead, 09:02).
  const reached = capUsd != null && limitAt != null;
  const total = reached ? capUsd : charges.reduce((sum, c) => sum + (c.t <= end ? c.usd : 0), 0);
  const limited = limitAt != null && t >= limitAt;
  const bar = (
    <div className="kit-bar mono">
      <span>{sessions.length === 2 ? 'The same bug, two agents' : `${sessions.length} agents at once`} · tangle-network/sandbox-demo</span>
      <span className="meter" aria-hidden="true"><i style={{ transform: `scaleX(${total ? Math.min(1, spent / total) : 0})` }} /></span>
      <span>spent <b>${spent.toFixed(4)}</b>{reached && <> of ${capUsd!.toFixed(2)} limit</>}</span>
      {limitAt != null && <span className={`kit-limit${limited ? ' on' : ''}`}>{limited ? `refusing from ${limitAt.toFixed(1)} s` : 'under the limit'}</span>}
      <span className="clock">{t.toFixed(1)} s</span>
      {!still && <button type="button" className="kit-replay" onClick={() => replay.current()}>Replay</button>}
    </div>
  );
  return (
    <div ref={ref} className="kit" data-layout={layout} aria-label={`Agents given the same task at once on one repository, recorded on production ${recorded}, replayed in Tangle's own session view at real speed.`}>
      {bar}
      {shared && (
        <details className="kit-task">
          <summary><span className="mono">Task</span>{task}</summary>
          <p>{sessions[0].prompt}</p>
        </details>
      )}
      {layout === 'wall' && <div className="kit-grid">{sessions.map((s) => <Pane key={s.key} s={s} t={t} keep={4} ask={!shared} />)}</div>}
      {layout === 'pair' && (
        <>
          <div className="kit-two">{two.map((s) => <Pane key={s.key} s={s} t={t} keep={6} big ask={!shared} />)}</div>
          {sessions.length > 2 && <div className="kit-rest">{sessions.filter((s) => !two.includes(s)).map((s) => <Pane key={s.key} s={s} t={t} keep={1} ask={!shared} />)}</div>}
        </>
      )}
      {layout === 'focus' && (
        <div className="kit-focus">
          <Pane s={sessions.find((s) => s.key === FOCUS)!} t={t} keep={9} big ask={!shared} />
          <div className="kit-side">{sessions.filter((s) => s.key !== FOCUS).map((s) => <Pane key={s.key} s={s} t={t} keep={1} ask={!shared} />)}</div>
        </div>
      )}
      <p className="kit-src mono">
        Production run recorded {recorded}: every agent got the same task at the same moment, each in its own copy of the repository, replayed at real speed in Tangle's own session view. Spend is the billing ledger's own rows.
        {reached && ' Each model call reserves the most its answer could cost, so the key refused new calls once the reserved amount would pass the limit. Nothing was charged past it, and the machines kept running.'}
      </p>
    </div>
  );
}
