import type { Team } from './team';

/** One choice of team, used above the map and above the record. `images` is the folder with a small picture for each key. */
export default function TeamTabs({ teams, value, onChange, images, label }: { teams: Pick<Team, 'key' | 'name'>[]; value: string; onChange: (key: string) => void; images?: string; label: string }) {
  return (
    <div className="cs-tabs" role="group" aria-label={label} data-plain={!images || undefined}>
      {teams.map((t) => <button key={t.key} type="button" aria-pressed={t.key === value} onClick={() => onChange(t.key)}>{images && <img src={`${images}/${t.key}.webp`} width="96" height="96" alt="" loading="lazy" decoding="async" />}{t.name}</button>)}
    </div>
  );
}
