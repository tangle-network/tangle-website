// The whole night, to go through by hand. One strip sets the time for everything under it: the picture of the work as it then
// was, who was busy, the messages landing, and the shared trace view, where any agent opens to what it read, said and ran.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import TeamMap, { type Flight, type Moment } from './TeamMap';
import TeamTabs from './TeamTabs';
import { showWords } from './find-words';
import { from, isBusy, readRecord, type RecordData } from './record-data';
import type { Sent, Team } from './team';
import './record.css';

const Trace = lazy(() => import('./Trace'));
interface Props { teams: Team[]; /** Holds <team>.json and <team>/<agent>.json. */ folder: string; pictures: string; /** What the finished work is called. */ thing: string; /** What the record leaves out. */ note: string }
const NIGHT = 85_000, TRAVEL = 700, LAND = 600, LATELY = 4 * 60_000, MINUTE = 60_000; // a played night, a message on its way and landing, in ms

/** `#record/<team>/<agent>/<HHMMSS>`, the agent and the time optional. */
export const readLink = (hash: string) => { const [root, team, agent, time] = hash.replace(/^#/, '').split('/'); return root === 'record' && team ? { team, agent: agent || undefined, time: time || undefined } : null; };
const clock = (ms: number) => new Date(ms).toISOString().slice(11, 16);
const span = (ms: number) => { const m = Math.floor(ms / MINUTE), h = Math.floor(m / 60); return h ? `${h} h ${m % 60} min` : `${m} min`; };

export default function Record({ teams, folder, pictures, thing, note }: Props) {
  const [key, setKey] = useState(teams[0].key), team = teams.find((t) => t.key === key)!, start = Date.parse(team.from), length = Date.parse(team.to) - start;
  const [data, setData] = useState<RecordData | null>(null), [failed, setFailed] = useState(false), [t, setT] = useState(length), [seen, setSeen] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false), [agent, setAgent] = useState<string | undefined>(), [flights, setFlights] = useState<Flight[]>([]);
  const now = useRef(length), told = useRef(0), root = useRef<HTMLDivElement>(null), ended = t >= length;
  const name = useMemo(() => new Map(team.agents.map((a) => [a.id, a.name])), [team]);

  /** Move everything to a time. The trace view follows a few times a second, which is as fast as it can be read. */
  const put = useCallback((to: number, whole = length, soon = false) => {
    now.current = Math.max(0, Math.min(whole, to)); setT(now.current);
    const wall = performance.now(); if (soon && wall - told.current < 180 && now.current < whole) return; told.current = wall; setSeen(now.current >= whole ? null : Math.round(now.current));
  }, [length]);
  const stop = useCallback(() => { setPlaying(false); setFlights([]); }, []);

  const go = useCallback((link: ReturnType<typeof readLink>) => {
    const next = link && teams.find((x) => x.key === link.team); if (!next) return;
    const a = Date.parse(next.from), whole = Date.parse(next.to) - a; stop(); setKey(next.key); setAgent(next.agents.some((x) => x.id === link.agent) ? link.agent : undefined);
    const at = link.time?.match(/^(\d\d)(\d\d)(\d\d)$/); put(at ? Date.parse(`${next.from.slice(0, 10)}T${at.slice(1).join(':')}Z`) + 1500 - a : whole, whole);
  }, [teams, put, stop]);
  // A link from the page also leaves the words it quotes in the history entry, so the reader lands on the line itself.
  useEffect(() => {
    let done = () => {}; const on = () => { done(); go(readLink(location.hash)); const words: string | undefined = history.state?.words; if (words) done = showWords(() => document.querySelector('[role="dialog"]') ?? root.current?.querySelector('.cs-trace') ?? null, words); };
    on(); addEventListener('case-study:record', on); return () => { done(); removeEventListener('case-study:record', on); };
  }, [go]);
  useEffect(() => { let here = true; setData(null); setFailed(false); readRecord(`${folder}/${key}.json`).then((d) => { if (here) setData(d); }, () => { if (here) setFailed(true); }); return () => { here = false; }; }, [folder, key]);

  useEffect(() => {
    if (!playing || !data) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, rate = data.length / NIGHT; let frame = 0, last = performance.now(), air: (Sent & { born: number })[] = [], next = from(data.sent, now.current);
    team.pictures.forEach((p) => { new Image().src = `${pictures}/${p.src}`; });
    const step = (wall: number) => {
      put(now.current + Math.min(100, wall - last) * rate, data.length, true); last = wall;
      while (next < data.sent.length && data.sent[next].at <= now.current) air.push({ ...data.sent[next++], born: wall });
      air = air.filter((m) => wall - m.born < TRAVEL + LAND);
      setFlights(air.map((m) => { const d = wall - m.born; return { ...m, k: calm ? 1 : d < TRAVEL ? 1 - (1 - d / TRAVEL) ** 2 : 1 + (d - TRAVEL) / LAND }; }));
      if (now.current >= data.length) stop(); else frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [playing, data, team, pictures, put, stop]);

  const pick = useCallback((id: string | undefined) => {
    setAgent(id); const at = new Date(start + now.current).toISOString().slice(11, 19).replaceAll(':', '');
    history.replaceState({ ...history.state, words: undefined }, '', id ? `#record/${key}/${id}${now.current < length ? `/${at}` : ''}` : '#record');
  }, [key, start, length]);
  useEffect(() => { if (!agent) return; const close = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') pick(undefined); }; addEventListener('keydown', close); return () => removeEventListener('keydown', close); }, [agent, pick]);
  const scrub = useCallback((to: number | null) => { stop(); put(to ?? length); }, [put, stop, length]);
  const toggle = () => { if (playing) { stop(); return; } if (now.current >= length) put(0); setPlaying(true); };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -15, PageUp: 15 }[e.key];
    if (by) { e.preventDefault(); scrub(now.current + by * MINUTE); } else if (e.key === ' ') { e.preventDefault(); toggle(); }
  };

  const moment = useMemo<Moment>(() => {
    const started = new Set<string>(), working = new Set<string>();
    if (data) for (const { id } of team.agents) { if ((data.first.get(id) ?? Infinity) <= t) started.add(id); if (!ended && isBusy(data.busy.get(id), t)) working.add(id); }
    return { started, working, flights, recent: data && !playing && !ended ? data.sent.slice(from(data.sent, t - LATELY), from(data.sent, t + 1)).slice(-10) : [] };
  }, [data, team, t, flights, playing, ended]);
  const said = useMemo(() => (data ? data.sent.slice(0, from(data.sent, t + 1)).filter((m) => m.text.length > 14).slice(-2).reverse() : []), [data, t]);
  const shot = ended ? { src: `${key}-finished.webp`, caption: team.early ? `The finished ${thing}. The team worked on after this recording ends.` : `The finished ${thing}` } : team.pictures.findLast((p) => Date.parse(p.at) - start <= t);
  const area = useMemo(() => { if (!data) return ''; const top = Math.max(...data.curve, 1), n = data.curve.length - 1; return `M0 40${data.curve.map((v, i) => `L${(i / n * 1000).toFixed(1)} ${(40 - 36 * v / top).toFixed(1)}`).join('')}L1000 40Z`; }, [data]);
  const hours = useMemo(() => { const out: number[] = []; for (let h = Math.ceil(start / (60 * MINUTE)) * 60 * MINUTE; h < start + length; h += 60 * MINUTE) out.push(h); return length < 100 * MINUTE ? out : out.filter((_, i) => length < 4 * 60 * MINUTE || i % 2 === 0); }, [start, length]);

  return (
    <div className="cs-record" ref={root} data-open-agent={agent || undefined}>
      <TeamTabs teams={teams} value={key} label="Team" onChange={(next) => go({ team: next, agent: undefined, time: undefined })} />
      <div className="cs-time">
        <button type="button" className="cs-play" onClick={toggle} disabled={!data} aria-label={playing ? 'Pause' : 'Play the night'}><svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 4.500v15l12-7.500z" />}</svg></button>
        <p className="cs-clock"><b>{span(t)}</b><span>{clock(start + t)} UTC</span></p>
        <div className="cs-strip" data-label="Agents at work" style={{ '--at': t / length } as React.CSSProperties}>
          <svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true"><path d={area} /><path d={area} className="cs-strip-past" /></svg>
          <input type="range" min={0} max={length} step={1000} value={Math.round(t)} onChange={(e) => scrub(+e.target.value)} onKeyDown={keys} aria-label="Time through the night" aria-valuetext={`${span(t)} in, ${clock(start + t)} UTC`} />
          <ol aria-hidden="true">{hours.map((h) => <li key={h} style={{ left: `${(h - start) / length * 100}%` }}>{clock(h)}</li>)}</ol>
        </div>
      </div>
      <div className="cs-scene">
        <div className="cs-now">
          <figure>{shot ? <><img src={`${pictures}/${shot.src}`} alt="" loading="lazy" /><figcaption>{shot.caption}</figcaption></> : <figcaption>Nothing drawn yet</figcaption>}</figure>
          <TeamMap agents={team.agents} links={team.links} selected={agent ?? null} onSelect={(id) => pick(id === agent ? undefined : id)} live={moment} label="Who is at work. Choose an agent to open its record." />
          <p className="cs-dots" aria-hidden="true"><i data-is="working" />At work<i data-is="waiting" />Waiting<i data-is="sent" />Message</p>
          <ol className="cs-said">
            {said.map((m) => <li key={`${m.at}${m.to}`}><button type="button" onClick={() => { scrub(m.at + 1500); pick(m.from); }}><span>{clock(start + m.at)} {name.get(m.from)} to {m.to === 'lead' ? 'the lead' : name.get(m.to)?.toLowerCase()}</span>{m.text}</button></li>)}
          </ol>
        </div>
        <div className="cs-trace">
          {data ? <Suspense fallback={<p>Opening the record</p>}><Trace data={data} folder={`${folder}/${key}`} name={team.name} at={seen} onTime={scrub} agent={agent} onAgent={pick} /></Suspense>
            : <p>{failed ? <>The record did not load. <button type="button" className="site-link" onClick={() => go({ team: key, agent, time: undefined })}>Try again</button></> : 'Opening the record'}</p>}
        </div>
      </div>
      <p className="cs-fine">{team.after} {note}</p>
    </div>
  );
}
