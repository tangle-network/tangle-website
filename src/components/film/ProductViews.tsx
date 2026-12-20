import { useState } from 'react';
import { SegmentedControl } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock } from '@tangle-network/ui/story';
import { endOf, evolveRun } from '../../data/benchmark';

const { runs, task } = evolveRun;
const end = endOf(evolveRun);
const cut = 45_000;

function Trials() {
  const [id, setId] = useState(runs[0].id);
  const { ref, clockMs } = useRunClock<HTMLDivElement>({ endMs: cut });
  return <div className="monitor dual-run" ref={ref}>
    <SegmentedControl aria-label="Agent terminal" size="lg" value={id} onValueChange={setId}
      options={runs.map(({ id, agent }) => ({
        value: id,
        label: <span className="agent-label"><img src={agent.logo} alt="" width="24" height="24" />{agent.name}</span>,
      }))} />
    <TerminalStage sandbox="tangle" runs={runs} activeId={id} clock={false} rows={30} clockMs={clockMs * end / cut} />
  </div>;
}

export default function ProductViews() {
  return <section id="use-cases" className="product-views" aria-labelledby="use-cases-title" data-cta-placement="use-cases">
    <div className="site-wrap">
      <article id="terminal-view" className="sequence">
        <div className="dialogue">
          <h2 className="scene-title" id="use-cases-title">Build from a prompt.</h2>
          <p>Give each agent a copy of your repo. Follow both runs from your terminal.</p>
          <blockquote>{task.text}</blockquote>
        </div>
        <Trials />
      </article>
      <article id="sandbox-view" className="sequence">
        <div className="dialogue">
          <h2 className="scene-title">Or open Sandbox.</h2>
          <p>Chat with your agent, browse its files and open a shell on the same machine.</p>
          <a className="mk-btn mk-primary" href="https://sandbox.tangle.tools/dashboard" data-cta="open-sandbox" data-track="open-sandbox">Open Sandbox</a>
        </div>
        <a className="monitor workspace" href="https://sandbox.tangle.tools/dashboard/new">
          <img src="/images/film/workspace.jpg" width="1440" height="900" loading="lazy"
            alt="Open a new sandbox like this one, with OpenCode, the chat composer and the files pane." />
        </a>
      </article>
    </div>
  </section>;
}
