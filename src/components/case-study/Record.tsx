// The whole night, to go through by hand. One strip sets the time for everything under it: who is working, the messages landing,
// what was drawn by then, what each agent is doing, and the record of any agent the reader opens.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type SyntheticEvent } from 'react';
import { useStore } from '@nanostores/react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { AgentMessages, type AgentMessage } from '@tangle-network/sandbox-ui/run/trace';
import TeamMap, { Messages } from './TeamMap';
import TeamTabs from './TeamTabs';
import { showWords } from './find-words';
import { doing, flying, gaps, readRecord, stateOf, type AgentState, type RecordData } from './record-data';
import { ASKER, chosen, clock, type Team } from './team';
import './record.css';
import './trace.css';

const Trace = lazy(() => import('./Trace')), AgentRecord = lazy(() => import('./AgentRecord'));
interface Props { teams: Team[]; /** Holds <team>.json and <team>/<agent>.json. */ folder: string; pictures: string; /** What the finished work is called. */ thing: string; /** What the record leaves out. */ note: string }
interface Note extends AgentMessage { wait: number; refused?: boolean }
/** Played, half a minute of the night goes by every second, which leaves time to read a message as it lands. */
const RATE = 30, READ = 1300, MINUTE = 60_000, HOUR = 60 * MINUTE;
const OTHERS = new Map([[ASKER, { name: 'Tangle' }]]);

/** `#record/<team>/<agent>/<HHMMSS>`, the agent and the time optional. The time in the address is UTC. */
export const readLink = (hash: string) => { const [root, team, agent, time] = hash.replace(/^#/, '').split('/'); return root === 'record' && team ? { team, agent: agent || undefined, time: time || undefined } : null; };
const opens = (team: Team) => Date.parse(team.open) - Date.parse(team.from);
const opening = (text: string) => { const plain = gaps(text).replace(/\*\*|`|^#+ /gm, '').replace(/\s+/g, ' ').trim(); return plain.length <= 260 ? plain : `${plain.slice(0, 250).replace(/\s+\S*$/, '')} …`; };
const waited = (ms: number) => { const m = Math.round(ms / MINUTE); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
const useNarrow = () => { const [narrow, set] = useState(false); useEffect(() => { const q = matchMedia('(max-width: 999px)'), on = () => set(q.matches); on(); q.addEventListener('change', on); return () => q.removeEventListener('change', on); }, []); return narrow; };

export default function Record({ teams, folder, pictures, thing, note }: Props) {
  const key = useStore(chosen) || teams[0].key, team = teams.find((t) => t.key === key)!, start = Date.parse(team.from), length = Date.parse(team.to) - start, narrow = useNarrow();
  const [data, setData] = useState<RecordData | null>(null), [failed, setFailed] = useState(false), [again, setAgain] = useState(0);
  const [t, setT] = useState(() => opens(team)), [slow, setSlow] = useState(t), [words, setWords] = useState(t), [playing, setPlaying] = useState(false), [agent, setAgent] = useState<string | undefined>(), [view, setView] = useState<'map' | 'timeline'>('map');
  const now = useRef(t), told = useRef([0, 0]), root = useRef<HTMLDivElement>(null), onScreen = useRef(false), begun = useRef(false), linked = useRef(false), from = useRef<HTMLElement | null>(null), ended = t >= length;

  /** Move everything to a time. While it plays, the list follows a few times a second and the words on the map hold still long enough to read. */
  const put = useCallback((to: number, whole: number, soon = false) => {
    now.current = Math.max(0, Math.min(whole, to)); setT(now.current);
    const wall = performance.now(), last = now.current >= whole; if (!soon || last || wall - told.current[0] > 220) { told.current[0] = wall; setSlow(now.current); } if (!soon || last || wall - told.current[1] > READ) { told.current[1] = wall; setWords(now.current); }
  }, []);
  const stop = useCallback(() => { begun.current = true; setPlaying(false); }, []);

  const go = useCallback((link: ReturnType<typeof readLink>) => {
    const next = link && teams.find((x) => x.key === link.team); if (!next) return;
    const a = Date.parse(next.from), whole = Date.parse(next.to) - a, at = link.time?.match(/^(\d\d)(\d\d)(\d\d)$/); stop(); setView('map'); from.current = null;
    if (next.key !== (chosen.get() || teams[0].key)) { linked.current = true; chosen.set(next.key); }
    setAgent(next.agents.some((x) => x.id === link.agent) ? link.agent : undefined); put(at ? Date.parse(`${next.from.slice(0, 10)}T${at.slice(1).join(':')}Z`) + 1500 - a : link.agent ? whole : opens(next), whole);
  }, [teams, put, stop]);
  // A link from the page also leaves the words it quotes in the history entry, so the reader lands on the line itself.
  useEffect(() => {
    let done = () => {}; const on = () => { done(); go(readLink(location.hash)); const words: string | undefined = history.state?.words; if (words) done = showWords(() => root.current?.querySelector('.cs-agent-rows') ?? null, words); };
    on(); addEventListener('case-study:record', on); return () => { done(); removeEventListener('case-study:record', on); };
  }, [go]);
  // Another team starts at its own busy moment, unless a link named the agent and the time to go to.
  const shown = useRef(key);
  useEffect(() => { if (shown.current === key) return; shown.current = key; if (linked.current) { linked.current = false; return; } setAgent(undefined); put(opens(team), length); }, [key, team, length, put]);
  useEffect(() => { let here = true; setData(null); setFailed(false); readRecord(folder, team).then((d) => { if (here) setData(d); }, () => { if (here) setFailed(true); }); return () => { here = false; }; }, [folder, team, again]);

  // The night plays by itself while it is on screen, until the reader touches it.
  useEffect(() => {
    const seen = new IntersectionObserver(([e]) => { onScreen.current = e.isIntersecting; if (e.isIntersecting && data && !begun.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) { begun.current = true; setPlaying(true); } }, { rootMargin: '-35% 0px -35% 0px' });
    seen.observe(root.current!); return () => seen.disconnect();
  }, [data]);
  useEffect(() => {
    if (!playing || !data) return; let frame = 0, last = performance.now(); team.pictures.forEach((p) => { new Image().src = `${pictures}/${p.src}`; });
    const step = (wall: number) => { frame = requestAnimationFrame(step); if (wall - last < 30) return; const passed = Math.min(120, wall - last); last = wall; if (!onScreen.current) return; put(now.current + passed * RATE, data.length, true); if (now.current >= data.length) setPlaying(false); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, [playing, data, team, pictures, put]);

  const pick = useCallback((id: string | undefined) => {
    if (id) from.current = document.activeElement as HTMLElement | null; else { const back = from.current, was = agent; requestAnimationFrame(() => (back?.isConnected ? back : root.current?.querySelector<HTMLElement>(`.cs-map [data-id="${was}"]`))?.focus({ preventScroll: true })); }
    setAgent(id); const at = new Date(start + now.current).toISOString().slice(11, 19).replaceAll(':', '');
    history.replaceState({ ...history.state, words: undefined }, '', id ? `#record/${key}/${id}${now.current < length ? `/${at}` : ''}` : '#record');
  }, [agent, key, start, length]);
  useEffect(() => { if (!agent) return; const close = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); pick(undefined); } }; addEventListener('keydown', close); return () => removeEventListener('keydown', close); }, [agent, pick]);
  const scrub = useCallback((to: number) => { stop(); put(to, length); }, [put, stop, length]);
  const toggle = () => { begun.current = true; if (playing) { setPlaying(false); return; } if (now.current >= length) put(0, length); setPlaying(true); };
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -15, PageUp: 15 }[e.key];
    if (by) { e.preventDefault(); scrub(now.current + by * MINUTE); } else if (e.key === ' ') { e.preventDefault(); toggle(); }
  };
  const touch = (e: SyntheticEvent) => { if (playing && !('key' in e && ['Tab', 'Shift', 'Escape'].includes(String(e.key)))) stop(); };

  const states = useMemo(() => new Map(team.agents.map(({ id }): [string, AgentState] => [id, stateOf(data?.lives.get(id), slow)])), [data, team, slow]);
  const flights = useMemo(() => (data ? flying(data.sent, t) : []), [data, t]), lit = [...new Set(flights.filter((m) => m.glow > .55).flatMap((m) => [m.from, m.to]))].sort().join(' ');
  const notes = useMemo(() => data?.sent.map((m, i): Note => ({ id: String(i), at: new Date(data.startedAt + m.at).toISOString(), from: m.from, to: [m.to], text: m.text, wait: m.land - m.at, refused: m.refused, label: `${clock(data.startedAt + m.at)}${m.refused ? ', never arrived' : ''}` })) ?? [], [data]);
  const upTo = useMemo(() => { let n = 0; while (data && n < data.sent.length && data.sent[n].at <= slow) n++; return n; }, [data, slow]), said = useMemo(() => notes.slice(Math.max(0, upTo - 40), upTo), [notes, upTo]);
  const tasks = useMemo(() => new Map(data && words < length ? team.agents.flatMap(({ id }): [string, string][] => { const life = data.lives.get(id); return life && stateOf(life, words) === 'working' ? [[id, doing(life, words)]] : []; }) : []), [data, team, words, length]);

  const shot = ended ? { src: `${key}-finished.webp`, caption: team.early ? `The last version of the ${thing}. The team worked on after this recording ends.` : `The last version of the ${thing}` } : team.pictures.findLast((p) => Date.parse(p.at) - start <= slow);
  // The row of pictures keeps the one from this moment in view.
  const film = useRef<HTMLOListElement>(null);
  useEffect(() => { const row = film.current, on = row?.querySelector<HTMLElement>('[aria-current]')?.parentElement; if (row && on) row.scrollTo({ left: on.offsetLeft - row.offsetLeft - (row.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' }); }, [shot?.src]);
  const bands = useMemo(() => { if (!data) return null; const top = Math.max(...data.curve.map((c) => c.started), 1), n = data.curve.length - 1, draw = (what: 'working' | 'started') => `M0 40${data.curve.map((c, i) => `L${(i / n * 1000).toFixed(1)} ${(40 - 37 * c[what] / top).toFixed(1)}`).join('')}L1000 40Z`; return { working: draw('working'), started: draw('started') }; }, [data]);
  const hours = useMemo(() => { const out: number[] = []; const by = length < 3 * HOUR ? HOUR / 2 : HOUR; for (let h = Math.ceil(start / by) * by; h < start + length * .985; h += by) out.push(h); return out; }, [start, length]);
  const who = team.agents.find((a) => a.id === agent), reader = who && data && <Suspense fallback={<p className="cs-quiet">Opening its record</p>}><AgentRecord agent={who} data={data} url={`${folder}/${key}/${who.id}.json`} at={slow} phone={narrow} onClose={() => pick(undefined)} /></Suspense>;

  return (
    <div className="cs-record" ref={root} data-open-agent={agent || undefined}>
      <TeamTabs teams={teams} value={key} label="Team" onChange={(next) => { stop(); chosen.set(next); history.replaceState({ ...history.state, words: undefined }, '', '#record'); }} />
      <div className="cs-time">
        <button type="button" className="cs-play" onClick={toggle} disabled={!data} aria-label={playing ? 'Pause' : 'Play the night'}><svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 4.500v15l12-7.500z" />}</svg></button>
        <p className="cs-clock"><b>{clock(start + t)}</b><span>{ended ? 'The recording ends' : 'Pacific time'}</span></p>
        <div className="cs-strip" style={{ '--at': t / length } as CSSProperties}>
          <svg viewBox="0 0 1000 40" preserveAspectRatio="none" aria-hidden="true">{bands && <><path d={bands.started} data-is="started" /><path d={bands.working} /></>}</svg>
          <input type="range" min={0} max={length} step={1000} value={Math.round(t)} onChange={(e) => scrub(+e.target.value > length - 1000 ? length : +e.target.value)} onKeyDown={keys} aria-label="Time through the night" aria-valuetext={`${clock(start + t)}, Pacific time`} />
          <ol aria-hidden="true">{hours.map((h) => <li key={h} style={{ left: `${(h - start) / length * 100}%` }}>{clock(h).replace(':00', '')}</li>)}</ol>
        </div>
      </div>
      <div onPointerDownCapture={touch} onKeyDownCapture={touch}>
        <div className="cs-scene">
          <div className="cs-main">
            <div className="cs-view">
              <SegmentedControl aria-label="Look at the team as" size="md" value={view} onValueChange={(next: 'map' | 'timeline') => { stop(); setView(next); }} options={[{ value: 'map', label: 'Map' }, { value: 'timeline', label: 'Timeline' }]} />
              {view === 'map' && <p aria-hidden="true"><i data-is="working" />At work<i data-is="waiting" />Waiting<i data-is="sent" />Message</p>}
            </div>
            {!data ? <p className="cs-empty">{failed ? <>The record did not load. <button type="button" className="site-link" onClick={() => setAgain((n) => n + 1)}>Try again</button></> : 'Opening the record'}</p>
              : view === 'map' ? <div className="cs-live"><Messages agents={team.agents} flights={flights} /><TeamMap agents={team.agents} links={team.links} selected={agent ?? null} onSelect={(id) => pick(id === agent ? undefined : id)} live={states} tasks={tasks} lit={lit} label="Who is at work. Choose an agent to open its record." /></div>
              : <div className="cs-trace"><Suspense fallback={<p className="cs-empty">Opening the timeline</p>}><Trace data={data} name={team.name} hours={hours} at={slow} onTime={scrub} agent={agent} onAgent={pick} /></Suspense></div>}
          </div>
          <div className="cs-side">
            {reader && !narrow ? reader : <>
              <figure>{shot ? <><img src={`${pictures}/${shot.src}`} alt="" /><figcaption>{shot.caption}</figcaption></> : <figcaption>Nothing drawn yet</figcaption>}</figure>
              <AgentMessages className="cs-messages" title="What they said to each other" messages={said} members={team.agents} others={OTHERS} onOpenAgent={pick} empty="No messages yet." read={(m) => ({ prose: m.text, excerpt: opening(m.text ?? '') })}
                renderFooter={(m: Note) => m.wait >= 2 * MINUTE && !m.refused && <p className="cs-quiet">Read {waited(m.wait)} later</p>} />
            </>}
          </div>
        </div>
        {narrow && tasks.size > 0 && <ul className="cs-tasks">{[...tasks].map(([id, task]) => <li key={id}><button type="button" onClick={() => pick(id)}><b>{team.agents.find((a) => a.id === id)!.name}</b>{task}</button></li>)}</ul>}
        {team.pictures.length > 0 && <ol className="cs-film" ref={film} aria-label={`The ${thing} through the night`}>
          {team.pictures.map((p) => { const at = Date.parse(p.at) - start; return <li key={p.src}><button type="button" aria-current={!ended && shot?.src === p.src || undefined} onClick={() => { if (agent) pick(undefined); scrub(at + 1000); }}><img src={`${pictures}/${p.src}`} alt="" loading="lazy" /><span>{clock(p.at)}</span>{p.caption}</button></li>; })}
        </ol>}
      </div>
      <p className="cs-fine">{team.after} {note}</p>
      {narrow && reader}
    </div>
  );
}
