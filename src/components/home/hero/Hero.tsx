import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { V, climb, type Clock, type Look, type Scene } from './run';
import { calm } from './kit';
import Strip from './Strip';
import engine from './engine/Engine';
import './hero.css';

// To add an example: write its Run and View, and name it here. Only the first loads with the page.
const scenes: { id: string; tab: string; load(): Promise<Scene> }[] = [
  { id: 'engine', tab: 'Design a rocket engine', load: async () => engine },
  { id: 'claims', tab: 'Underwrite legal claims', load: () => import('./dots/claims').then((m) => m.default) },
  { id: 'papers', tab: 'Survey a field of research', load: () => import('./dots/papers').then((m) => m.default) },
  { id: 'program', tab: 'Turn a research paper into a program', load: () => import('./program/Program').then((m) => m.default) },
];
const HOLD = 7, FIRST = 1.2, BACK = 1.15; // seconds on the finished result, on the first look at it, and going back to version 1

export default function Hero({ children }: { children?: ReactNode }) {
  const [at, setAt] = useState(0);
  const [ready, setReady] = useState<Record<number, Scene>>({ 0: engine });
  const [v, setV] = useState(V);
  const [live, setLive] = useState(false), [still, setStill] = useState(false), [playing, setPlaying] = useState(false), [ended, setEnded] = useState(true);
  const [over, setOver] = useState<number | null>(null), [pin, setPin] = useState<number | null>(null), [peek, setPeek] = useState<number | null>(null);
  const tabs = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), asked = useRef(0);
  const clock = useRef<Clock>({ t: V, on: new Set() }).current, film = useRef({ mode: 'hold' as 'hold' | 'back' | 'climb', s: HOLD - FIRST });
  const { run } = ready[at], { best, cross } = useMemo(() => climb(run), [run]);
  const show = over ?? pin, busy = show !== null || peek !== null;

  const put = useCallback((t: number) => { clock.t = t; clock.on.forEach((f) => f(t)); setV(Math.max(1, Math.min(V, Math.floor(t + 1e-6)))); }, [clock]);
  /** Seconds spent on each version: long enough to read what matters, quick past the rest. */
  const pace = useMemo(() => run.steps.map((s, k) => (k === cross ? 2.1 : s.undone ? .85 : s.tool ? .8 : k === cross - 1 ? .7 : k > cross ? .13 : .18)), [run, cross]);

  useEffect(() => {
    const quiet = calm(); setStill(quiet); setPlaying(!quiet);
    const watch = new IntersectionObserver(([e]) => setLive(e.isIntersecting), { threshold: .15 }); watch.observe(stage.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !live || busy) return;
    let frame = 0, last = performance.now(); const f = film.current;
    const step = (now: number) => {
      const dt = clock.wait ? 0 : Math.max(0, Math.min(.1, (now - last) / 1000)); last = now; f.s += dt;
      if (f.mode === 'hold' && f.s > HOLD) { f.mode = run.rewinds ? 'back' : 'climb'; f.s = 0; setEnded(false); if (!run.rewinds) put(1); }
      else if (f.mode === 'back') { const u = Math.min(1, f.s / BACK); put(V - (V - 1) * u * u * (3 - 2 * u)); if (u === 1) f.mode = 'climb'; }
      else if (f.mode === 'climb') { const t = Math.min(V, clock.t + dt / pace[Math.floor(clock.t)]); put(t); if (t === V) { f.mode = 'hold'; f.s = 0; setEnded(true); } }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [playing, live, busy, run, pace, put, clock]);

  const free = () => { setPin(null); setOver(null); setPeek(null); }, hold = useCallback(() => setPlaying(false), []);
  const go = useCallback((to: number) => { film.current = { mode: to === V ? 'hold' : 'climb', s: 0 }; setPlaying(false); setEnded(to === V); free(); put(to); }, [put]);
  const fetchScene = useCallback(async (i: number) => { const scene = await scenes[i].load(); setReady((r) => (r[i] ? r : { ...r, [i]: scene })); }, []);
  const choose = async (i: number) => {
    const row = tabs.current!, chip = row.children[i] as HTMLElement; row.scrollTo({ left: chip.offsetLeft - 24, behavior: still ? 'auto' : 'smooth' });
    asked.current = i; if (i === at) return; await fetchScene(i); if (asked.current !== i) return; // a quicker second choice wins
    free(); film.current = { mode: still ? 'hold' : 'climb', s: 0 }; clock.wait = false; setAt(i); setEnded(still); setPlaying(!still); put(still ? V : 1);
  };
  const look: Look = useMemo(() => ({ over: setOver, pin: (i) => { setPin(i); if (i === null) setOver(null); }, pinned: pin }), [pin]);

  // While it plays, the line keeps the last change worth reading; the versions in between go by too fast to read.
  const told = peek ?? (playing && !ended ? run.steps.reduce((a, s, k) => (k && k <= v && (s.tool || s.undone || k === cross) ? k : a), 1) : v), step = run.steps[told];
  const done = ended && v === V, item = show ?? (done && peek === null ? run.last ?? null : null), seen = item === null ? null : run.read(item, v);
  const own = show !== null && seen?.facts, facts = own || run.facts(v), room = run.facts(v), tone = seen ? seen.tone : step.undone ? 'bad' : told >= cross ? 'best' : undefined;
  return (
    <div className="hero" data-scene={scenes[at].id} data-live={live || undefined}>
      {children}
      <p className="hero-goal"><b>Prompt</b>{run.goal}</p>
      <dl className="hero-facts" data-own={own ? seen!.tone ?? 'good' : undefined} data-long={facts.some((f) => f.value.length > 6) || undefined}>{[...facts, ...(run.crew?.(v) ?? [])].map((f, i) => <div key={i} data-crew={i >= facts.length || undefined}><dt>{f.name}</dt><dd>{f.value}{f.unit && <small>{f.unit}</small>}{(f.wide ?? room[i]?.wide) && <i aria-hidden="true">{f.wide ?? room[i].wide}{(f.unit ?? room[i]?.unit) && <small>{f.unit ?? room[i].unit}</small>}</i>}</dd>{(f.note || (own && i < facts.length)) && <dd className="hero-from" data-same={!f.note || (v === 1 && f.note.startsWith('from')) || undefined}>{f.note ?? '–'}</dd>}</div>)}</dl>
      <div className="hero-stage" ref={stage}>
        {scenes.map((s, i) => { const View = ready[i]?.View; return View && <div key={s.id} className="hero-pic" data-scene={s.id} hidden={i !== at}><View v={i === at ? v : V} peek={i === at ? peek : null} clock={clock} show={i === at ? item : null} look={look} active={i === at && live} done={i === at && done} still={still} hold={hold} /></div>; })}
      </div>
      <div className="hero-bar">
        <div className="hero-tabs" ref={tabs} role="group" aria-label="Problem">{scenes.map((s, i) => <button key={s.id} type="button" aria-pressed={i === at} onPointerEnter={() => { void fetchScene(i); }} onFocus={() => { void fetchScene(i); }} onClick={() => { void choose(i); }}>{s.tab}</button>)}</div>
      </div>
      <p className="hero-read" data-tone={tone} data-link={!!run.link || undefined} aria-live={pin !== null ? 'polite' : 'off'}>
        {seen ? <><b>{seen.label}</b> <span>{seen.text}</span></>
          : <><b>Fleet’s tools, v{told}</b> <span>{step.text}</span>{' '}{told > 1 && (step.undone ? <em>Worse. Undone.</em> : best[told] === told && <em>{run.gain(told, best[told - 1])}</em>)}</>}
      </p>
      {run.link && <a className="site-link hero-link" href={run.link.href}>{run.link.text}</a>}
      <p className="hero-note"><button type="button" onClick={() => { free(); setPlaying(!playing); }}>{playing ? 'Pause' : 'Play'}</button></p>
      <Strip run={run} best={best} cross={cross} v={v} clock={clock} go={go} peek={peek} onPeek={setPeek} />
    </div>
  );
}
