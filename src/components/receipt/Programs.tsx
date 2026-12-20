import { memo, useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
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

function Programs({ agents, agent, revision }: {
  agents: Harness[]; agent: Harness; revision: string;
}) {
  const [step, setStep] = useState(0);
  return <section id="program" className="wrap job-program" aria-labelledby="program-title">
    <div className="job-scene job-step">
      <div className="job-copy">
        <h2 className="display" id="program-title">Run an agent from code.</h2>
        <div role="group" aria-label="Choose a step" className="program-steps">
          {steps.map((item, i) => <Button variant="ghost" size="lg" type="button" key={item.title} aria-pressed={i === step}
            onClick={() => setStep(i)}>{item.title.replace(/\.$/, '')}</Button>)}
        </div>
        <p className="lead program-description">{steps[step].text}</p>
      </div>
      <div className="program-panes">
        {steps.map(({ title, focus, end }, i) => <div key={title} hidden={i !== step}>
          <SourcePane agents={agents} initial={agent} title={title} revision={revision} file={(id, language) => ({
            source: story[id][language], path: 'scripts/examples-typecheck/agents/' + id + (language === 'typescript' ? '.mts' : '.py'),
            focus, end,
          })} />
        </div>)}
      </div>
    </div>
    <details className="cli-guide">
      <summary>Open a live terminal with the CLI</summary>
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
    </details>
  </section>;
}

export default memo(Programs);
