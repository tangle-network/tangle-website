import { memo, type ReactNode } from 'react';
import type { Harness } from '../../data/harnesses';
import { story } from '../../data/agent-story';
import SourcePane, { CopySource, Source } from '../code/SourcePane';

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
  'npm install -g \\',
  '  @tangle-network/sandbox-cli@latest',
  'tangle auth login',
  'tangle sandbox list',
  'printf "Sandbox ID: "',
  'read -r box && \\',
  '  tangle agent prompt "$box" \\',
  '  "Build a time machine in Python" \\',
  '  --interactive --share --json',
].join('\n');

const revoke = [
  'printf "watchLinkId: "',
  'read -r link && \\',
  '  tangle sandbox share revoke \\',
  '  "$box" "$link"',
].join('\n');

function Shell({ title, commands }: { title: string; commands: string }) {
  return <div className="shell-window dark" data-code-scheme="dark">
    <div><strong><img src="/images/providers/price/tangle-knot.svg" alt="" width="24" height="24"/>{title}</strong>
      <CopySource text={commands} label={title + ' commands'} /></div>
    <pre tabIndex={0}><Source source={commands} language="bash" /></pre>
  </div>;
}

function Programs({ agents, agent, forward, reverse, revision }: {
  agents: Harness[]; agent: Harness; forward: ReactNode; reverse: ReactNode; revision: string;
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
    <article className="job-scene job-step job-flip shell-guide" id="web-terminal">
      <div className="job-copy">
        <h3 className="display">Open a live terminal.</h3>
        <p className="lead">Pick a running sandbox with your coding agent signed in. Enter its ID to get two links.</p>
        <p className="lead">Open <code>webUrl</code> and select <b>Connect to agent</b> to type in the browser.
          Share only <code>watchUrl</code>. Anyone with it can read your prompt and watch the terminal.</p>
        <details>
          <summary>Stop sharing the terminal</summary>
          <p className="lead">In the same shell, enter the <code>watchLinkId</code> from the command output.</p>
          <Shell title="Revoke access" commands={revoke} />
        </details>
      </div>
      <Shell title="Tangle CLI" commands={cli} />
    </article>
  </section>;
}

export default memo(Programs);
