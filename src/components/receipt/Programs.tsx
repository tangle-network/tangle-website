import { memo, type ReactNode } from 'react';
import type { Harness } from '../../data/harnesses';
import { story } from '../../data/agent-story';
import SourcePane, { CopySource } from '../code/SourcePane';

const revision = 'fe09420d19e02c4abeb46f83006861061bd1f1dc';
const steps = [
  {
    title: 'Give your agent a profile.',
    text: 'Choose a model, add skills and pack the files your agent needs for every run.',
    focus: /^(const )?profile\b/,
    end: /^(?:#|\/\/|$)/,
  },
  {
    title: 'Start a sandbox.',
    text: 'Set a budget and a time limit. Tangle stops the sandbox as soon as it reaches either one.',
    focus: /^(const )?box = /,
    end: /^try/,
  },
  {
    title: 'Send the prompt.',
    text: 'Start an interactive session with the profile. You can follow along in your terminal or open the same session in your browser.',
    focus: /^(?:  const sessionId|    tui = box\.session)/,
    end: /^  (?:const show|  def show)/,
  },
];

const cli = [
  'tangle auth login',
  'tangle sandbox list',
  'printf "Sandbox ID: "',
  'read -r box',
  'tangle agent prompt "$box" \\',
  '  "Build a time machine in Python" \\',
  '  --interactive --share --json',
].join('\n');

function Programs({ agents, agent, forward, reverse }: {
  agents: Harness[]; agent: Harness; forward: ReactNode; reverse: ReactNode;
}) {
  return <section id="program" className="wrap job-program" aria-label="Run a coding agent from your code">
    {steps.map(({ title, text, focus, end }, i) => (
      <div key={i}>
        {i > 0 && (i % 2 === 0 ? forward : reverse)}
        <article className={'job-scene job-step' + (i % 2 ? ' job-flip' : '')}>
          <div className="job-copy">
            <h3 className="display">{title}</h3>
            <p className="lead">{text}</p>
          </div>
          <SourcePane agents={agents} initial={agent} title={title} revision={revision} file={(id, language) => ({
            source: story[id][language], path: 'scripts/examples-typecheck/agents/' + id + (language === 'typescript' ? '.mts' : '.py'),
            focus, end,
          })} />
        </article>
      </div>
    ))}
    {reverse}
    <article className="job-scene job-step job-flip" id="web-terminal">
      <div className="job-copy">
        <h3 className="display">Open a live terminal.</h3>
        <p className="lead">From the Tangle CLI, choose a running sandbox with your agent signed in. Open <code>webUrl</code> to type in the browser.</p>
        <p className="lead">Anyone with <code>watchUrl</code> can see the prompt and terminal output. They can’t type.</p>
      </div>
      <div className="shell-window dark" data-code-scheme="dark">
        <div><strong><img src="/images/providers/price/tangle-knot.svg" alt="" width="24" height="24"/>Tangle CLI</strong>
          <CopySource text={cli} label="CLI commands" /></div>
        <pre tabIndex={0}><code>{cli}</code></pre>
      </div>
    </article>
  </section>;
}

export default memo(Programs);
