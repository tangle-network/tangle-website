import ProgramTabs from '../site/ProgramTabs';

export type State = { id: string; name: string; source: string; text: string; printed: string; times: { name: string; ms: number }[] };

/** Three programs from src/examples/sandboxes, each with what it printed and how long the call took on its recorded run. */
export default function SavedWork({ states }: { states: State[] }) {
  return (
    <ProgramTabs label="Snapshots, copies and stops" programs={states}>
      {({ id }) => {
        const state = states.find((s) => s.id === id)!;
        return <>
          <p>{state.text}</p>
          <div className="programs-printed"><h3>It printed</h3><div>{state.printed}</div></div>
          <dl className="programs-times">{state.times.map((t) => <div key={t.name}><dt>{t.name}</dt><dd>{(t.ms / 1000).toFixed(2)} s</dd></div>)}</dl>
        </>;
      }}
    </ProgramTabs>
  );
}
