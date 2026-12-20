import { useEffect, useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { evolveRun } from '../../data/benchmark';
import Screening from './Screening';

const { runs, task, outcomes } = evolveRun;
const editedRun = outcomes.find(result => result.patch)!;
const path = editedRun.files![0].path;

function Trials() {
  const [id, setId] = useState(runs[0].id);
  const run = runs.find(r => r.id === id)!;
  return <div className="monitor dual-run">
    <SegmentedControl aria-label="Agent terminal" size="lg" value={id} onValueChange={setId}
      options={runs.map(({ id, agent }) => ({
        value: id,
        label: <span className="agent-label"><img src={agent.logo} alt="" width="24" height="24" />{agent.name}</span>,
      }))} />
    <Screening key={id} run={run} columns={80} duration={run.endMs!} playMs={45_000} from={12_000} />
  </div>;
}

type Props = { original: string; edited: string };

export default function ProductViews(props: Props) {
  // The Sandbox app needs a browser. Its initial HTML is the actual file,
  // so the page also has a useful view before the interactive diff loads.
  const [Workbench, load] = useState<typeof import('./Workbench').default>();
  useEffect(() => {
    void import('./Workbench').then(module => load(() => module.default));
  }, []);
  return <section id="use-cases" className="product-views" aria-labelledby="use-cases-title" data-cta-placement="use-cases">
    <div className="site-wrap">
      <article id="terminal-view" className="sequence">
        <div className="dialogue">
          <h2 className="scene-title" id="use-cases-title">One prompt. Two terminals.</h2>
          <p>Give both agents the same repo in separate sandboxes. Switch between their terminals as they work.</p>
          <blockquote>{task.text}</blockquote>
        </div>
        <Trials />
      </article>
      <article id="sandbox-view" className="sequence">
        <div className="dialogue">
          <h2 className="scene-title">Review it in Sandbox.</h2>
          <p>Open the faster parser. Switch between the full file and the lines that changed.</p>
          <dl className="results">
            {outcomes.map(({ agent, measure }) => measure && <div key={agent.id}>
              <dt><img src={agent.logo} alt="" width="24" height="24" />{agent.name}</dt>
              <dd>{measure.before} → {measure.after}</dd>
            </div>)}
          </dl>
          <a className="mk-btn mk-primary" href="https://sandbox.tangle.tools/dashboard" data-cta="open-sandbox"
            data-track="open-sandbox">Open Sandbox</a>
        </div>
        <div className="monitor workspace">
          <div className="workspace-title">
            <img src="/favicon-v1.svg" width="26" height="26" alt="Tangle" />
            <strong>Sandbox</strong>
            <span>{editedRun.sandboxId}</span>
          </div>
          {Workbench ? <Workbench {...props} path={path} /> :
            <div className="workbench original-file">{props.edited}</div>}
        </div>
      </article>
    </div>
  </section>;
}
