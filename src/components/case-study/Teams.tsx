// The team section: pick a team, see its shape, point at an agent to see who it worked with, and go to what it did.
import { useMemo, useState } from 'react';
import TeamMap from './TeamMap';
import TeamTabs from './TeamTabs';
import { ROLES, type TeamAgent, type Team } from './team';

interface Props { teams: Team[]; /** What this team's shape was, by key. */ about: Record<string, string>; images: string }

export default function Teams({ teams, about, images }: Props) {
  const [key, setKey] = useState(teams[0].key), [id, setId] = useState<string | null>(null);
  const team = teams.find((t) => t.key === key)!, agent = team.agents.find((a) => a.id === id);
  const { wrote, tried } = useMemo(() => {
    const name = (x: string) => team.agents.find((a) => a.id === x)!;
    return { wrote: team.links.flatMap(([a, b, n]) => (a === id ? [{ agent: name(b), n }] : b === id ? [{ agent: name(a), n }] : [])).sort((a, b) => b.n - a.n).map((x) => x.agent), tried: team.refused.flatMap(([a, b]) => (a === id ? [name(b)] : [])) };
  }, [team, id]);
  const list = (agents: TeamAgent[]) => <ul>{agents.map((a) => <li key={a.id}><button type="button" onClick={() => setId(a.id)}>{a.name}</button></li>)}</ul>;
  const pick = (next: string) => setId((was) => (was === next ? null : next));
  return (
    <div className="cs-teams">
      <TeamTabs teams={teams} value={key} images={images} label="Team" onChange={(next) => { setKey(next); setId(null); }} />
      <div className="cs-teams-body">
        <TeamMap names agents={team.agents} links={team.links} refused={team.refused} selected={id} onSelect={pick} label={`The ${team.name.toLowerCase()} team. Choose an agent.`} />
        <aside aria-live="polite">
          {agent ? <>
            <h3>{agent.name}</h3>
            <p>{ROLES[agent.role] ?? agent.role}.</p>
            {agent.id !== 'lead' && (wrote.length ? <><p>In contact with</p>{list(wrote)}</> : <p>It had no contact with anyone when the recording ends.</p>)}
            {tried.length > 0 && <><p>Tried to write to, and was turned away</p>{list(tried)}</>}
            <a className="site-link" href={`#record/${team.key}/${agent.id}`}>Open its record</a>
          </> : <>
            <h3>{team.name}</h3>
            <p>{about[team.key]}</p>
            <p>Pick any agent to see who it worked with.</p>
            <p className="cs-key"><svg width="44" height="10" aria-hidden="true"><path d="M1 5H43" className="cs-key-line" strokeWidth="3" /></svg>Messages. A thicker line carried more.</p>
            {team.refused.length > 0 && <p className="cs-key"><svg width="44" height="10" aria-hidden="true"><path d="M1 5H43" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2 6" strokeLinecap="round" /></svg>Never delivered.</p>}
          </>}
        </aside>
      </div>
    </div>
  );
}
