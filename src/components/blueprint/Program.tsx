import { useEffect, useRef, useState } from 'react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { ProgramEditor } from '@tangle-network/ui/story';
import { profileLine, story, STORY_INSTALL } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Trace from './Trace';

const stages = [
  { title: 'Give it a profile.', pin: 'Profile', focus: profileLine,
    text: 'Keep the model, instructions and skills together. Reuse them on the next task.' },
  { title: 'Start a clean machine.', pin: 'Sandbox', focus: at(/^(const )?box = /),
    text: 'Set a spending limit and a lifetime. Pass the profile to a fresh Linux sandbox.' },
  { title: 'Send the prompt.', pin: 'Terminal', focus: at(/^\s*(initialPrompt:|initial_prompt=)/),
    text: 'Start an interactive session. Your agent can run commands, change files and answer follow-up questions.' },
  { title: 'Watch it work.', pin: 'Watch link', focus: at(/^\s*(console\.log\()?"Watch it live/),
    text: 'The program prints a link only your account can open. Share this example with a teammate and keep your terminal private.' },
];

function at(pattern: RegExp) {
  return (source: string) => source.split('\n').findIndex(line => pattern.test(line)) + 1;
}

function Share({ id }: { id: string }) {
  const [message, setMessage] = useState('');
  const writer = useRef<ReturnType<typeof createCopyFeedback> | null>(null);
  useEffect(() => {
    const feedback = createCopyFeedback(state => setMessage(state.copied ? 'Copied' : state.status));
    writer.current = feedback;
    return () => feedback.dispose();
  }, [id]);
  function share() {
    const url = new URL('/', location.href);
    url.searchParams.set('agent', id);
    url.hash = 'agents';
    writer.current?.copy(url.href);
  }
  return <Button variant="bare" type="button" className="jump" onClick={share} aria-live="polite">{message || 'Copy example link'}</Button>;
}

// Each editor opens the same runnable file at a different call. Copy always
// includes imports, auth, cleanup and everything else outside the viewport.
export default function Program({ agent, mounted, agents, choose }: {
  agent: Harness; mounted: boolean; agents: Harness[]; choose: (id: string) => void;
}) {
  const clip = story[agent.id];
  // ProgramEditor owns its tabs. Keep focus on the tab that changed and
  // reopen the other three copies of this file in the same language.
  const [open, sync] = useState(() => stages.map(() => ({ language: 'typescript' as 'typescript' | 'python', version: 0 })));
  function pickLanguage(target: EventTarget, index: number) {
    const tab = target instanceof Element ? target.closest('[role=tab]') : null;
    if (!tab) return;
    const language = tab.textContent === 'Python' ? 'python' : 'typescript';
    sync(panes => panes[index].language === language ? panes : panes.map((pane, i) => ({
      language, version: i === index ? pane.version : pane.version + 1,
    })));
  }
  return <section className="wrap bp-program" id="program" aria-labelledby="program-title">
    <Trace start={.71} end={.84} label="SDK" narrow={{start: .71, end: .975}} />
    <div className="bp-program-head">
      <h2 className="display" id="program-title">Run an agent in your app.</h2>
      <div className="bp-choices" data-theme="light">
        <SegmentedControl value={agent.id} onValueChange={choose} fill size="md" aria-label="Agent in the program"
          options={agents.map(({ id, name, logo }) => ({
            value: id, label: <img title={name} src={logo} alt={name} width="24" height="24" />,
          }))} />
      </div>
    </div>
    {stages.map(({ title, text, focus, pin }, i) => {
      const file = (source: string, ext: string) => ({ source, filename: `${agent.id}.${ext}`, focusLine: focus(source) });
      return <div className="bp-step" key={pin}>
        <Trace start={i === 0 ? .84 : i%2 ? .7 : .26} end={i%2 ? .26 : .7} narrow={{start: i === 0 ? .5 : .24, end: .975}} label={pin} />
        <div className="bp-split">
          <div className="bp-caption">
            <h3>{title}</h3>
            <p>{text}</p>
            {i === 0 && <p className="bp-hint">Copy any editor to get the full {agent.name} program.</p>}
            {i === stages.length-1 && <div className="acts">
              <a className="btn" href="#use-cases" data-cta="program-watch">Open {agent.name} run <span aria-hidden="true">↑</span></a>
              <Share key={agent.id} id={agent.id} />
            </div>}
          </div>
          <div className="bp-instrument bp-source"
            onClick={event => pickLanguage(event.target, i)} onKeyUp={event => pickLanguage(event.target, i)}>
            {mounted && <ProgramEditor key={`${agent.id}-${open[i].version}`} initialLanguage={open[i].language}
              programs={{ typescript: file(clip.typescript, 'ts'), python: file(clip.python, 'py') }}
              install={i === 0 ? STORY_INSTALL : undefined} />}
          </div>
        </div>
      </div>;
    })}
  </section>;
}
