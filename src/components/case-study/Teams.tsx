// The team section: pick a team, see its shape, point at an agent to see who it worked with, and go to what it did.
import { useMemo, useState } from 'react';
import { useStore } from '@nanostores/react';
import TeamMap from './TeamMap';
import TeamTabs from './TeamTabs';
import { ASKER, ROLES, chosen, type TeamAgent, type Team } from './team';

interface Props { teams: Team[]; /** What this team's shape was, by key. */ about: Record<string, string>; images: string; /** Where each team's work is kept, up to its key. */ files?: string }
const stamp = (at: string) => at.slice(11, 19).replaceAll(':', '');

export default function Teams({ teams, about, images, files }: Props) {
  const key = useStore(chosen) || teams[0].key, [id, setId] = useState<string | null>(null), [whole, setWhole] = useState(false);
  const team = teams.find((t) => t.key === key)!, agent = team.agents.find((a) => a.id === id);
  const { wrote, tried } = useMemo(() => {
    const name = (x: string) => team.agents.find((a) => a.id === x)!;
    return { wrote: team.links.flatMap(([a, b, n]) => (a === id ? [{ agent: name(b), n }] : b === id ? [{ agent: name(a), n }] : [])).sort((a, b) => b.n - a.n).map((x) => x.agent), tried: team.refused.flatMap(([a, b]) => (a === id ? [name(b)] : [])) };
  }, [team, id]);
  const busiest = useMemo(() => { const n = new Map<string, number>(); for (const [a, b, k] of team.links) { n.set(a, (n.get(a) ?? 0) + k); n.set(b, (n.get(b) ?? 0) + k); } return [...team.agents].sort((a, b) => (n.get(b.id) ?? 0) - (n.get(a.id) ?? 0)); }, [team]);
  const pick = (next: string) => setId((was) => (was === next ? null : next));
  const list = (agents: TeamAgent[], name?: string) => <ul className={name}>{agents.map((a) => <li key={a.id}><button type="button" aria-pressed={a.id === id} onClick={() => setId(a.id)}>{a.name}</button></li>)}</ul>;
  return (
    <div className="cs-teams">
      <TeamTabs teams={teams} value={key} images={images} label="Team" onChange={(next) => { chosen.set(next); setId(null); setWhole(false); }} />
      <div className="cs-teams-body">
        <TeamMap agents={team.agents} links={team.links} refused={team.refused} selected={id} onSelect={pick} label={`The ${team.name.toLowerCase()} team. Choose an agent.`} />
        <aside aria-live="polite">
          {id === ASKER ? <>
            <h3>Tangle</h3>
            <p>We gave the lead the problem. During the night we wrote to it again and asked for more.</p>
            <a className="site-link" href={`#record/${team.key}/lead/${stamp(team.asked)}`}>See what we asked</a>
          </> : agent ? <>
            <h3>{agent.name}</h3>
            <p>{ROLES[agent.role] ?? agent.role}.</p>
            {agent.id !== 'lead' && (wrote.length ? <><p>Worked with</p>{list(wrote)}</> : <p>The lead started it. It had not reported back when the recording ends.</p>)}
            {tried.length > 0 && <><p>Tried to write to, and was turned away</p>{list(tried)}</>}
            <a className="site-link" href={`#record/${team.key}/${agent.id}`}>Open its record</a>
          </> : <>
            <h3>{team.name}</h3>
            <p>{about[team.key]}</p>
            {files && <a className="site-link" href={files + team.key}>Open the engine’s files</a>}
            <p>Pick any agent to see who it worked with.</p>
            <p className="cs-key"><svg width="44" height="10" aria-hidden="true"><path d="M1 5H43" className="cs-key-line" strokeWidth="3" /></svg>Messages. A thicker line carried more.</p>
            {team.refused.length > 0 && <p className="cs-key"><svg width="44" height="10" aria-hidden="true"><path d="M1 5H43" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2 6" strokeLinecap="round" /></svg>Never delivered.</p>}
          </>}
        </aside>
        <div className="cs-names">
          {list(whole ? team.agents : busiest.slice(0, 7))}
          {!whole && team.agents.length > 7 && <button type="button" className="site-link" onClick={() => setWhole(true)}>Show everyone</button>}
        </div>
      </div>
    </div>
  );
}
