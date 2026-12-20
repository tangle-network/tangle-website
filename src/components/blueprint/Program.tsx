import { useEffect, useRef, useState } from 'react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { ProgramEditor } from '@tangle-network/ui/story';
import { profileLine, story, STORY_INSTALL } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Trace from './Trace';

const stages = [
  { title: 'Give it a profile.', pin: 'Profile', focus: profileLine,
    text: 'Keep the model, instructions and skills together. Reuse them on the next task.' },
  { title: 'Start a clean machine.', pin: 'Sandbox', focus: at(/^(const )?box = /),
    text: 'Set a spending limit and a lifetime. Pass the profile to a fresh Linux sandbox.' },
  { title: 'Send the prompt.', pin: 'Terminal', focus: at(/^\s*(const )?tui = /),
    text: 'Start an interactive session. Your agent can run commands, change files and answer follow-up questions.' },
  { title: 'Watch it work.', pin: 'Watch link', focus: at(/^\s*(console\.log\("Watch|print\()/),
    text: 'The program prints a private link. Open it in the account that started the sandbox, or share this example with a teammate.' },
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
  return <section className="wrap bp-program" id="program" aria-labelledby="program-title">
    <Trace start={.71} end={.2} label="SDK" />
    <div className="bp-program-head">
      <h2 className="display" id="program-title">Run an agent in your app.</h2>
      <div data-theme="light">
        <Select value={agent.id} onValueChange={choose}>
          <SelectTrigger size="lg" aria-label="Agent in the program"><SelectValue /></SelectTrigger>
          <SelectContent>
            {agents.map(item => <SelectItem key={item.id} value={item.id}>
              <span className="inline-flex items-center gap-2">
                <img src={item.logo} alt="" width="22" height="22" />{item.name}
              </span>
            </SelectItem>)}
          </SelectContent>
        </Select>
      </div>
    </div>
    {stages.map(({ title, text, focus, pin }, i) => {
      const file = (source: string, ext: string) => ({ source, filename: `${agent.id}.${ext}`, focusLine: focus(source) });
      return <div className="bp-step" key={pin}>
        <Trace start={i%2 ? .7 : .26} end={i%2 ? .26 : .7} narrow={{start: .24, end: .975}} label={pin} />
        <div className="bp-split">
          <div className="bp-caption">
            <h3>{title}</h3>
            <p>{text}</p>
            {i === 0 && <p className="bp-hint">Copy any editor to get the whole program.</p>}
            {i === stages.length-1 && <div className="acts">
              <a className="btn" data-open-start href="/agent/" data-cta="program-prompt">Get a setup prompt</a>
              <Share key={agent.id} id={agent.id} />
            </div>}
          </div>
          <div className="bp-instrument bp-source">
            {mounted && <ProgramEditor key={agent.id} programs={{ typescript: file(clip.typescript, 'ts'), python: file(clip.python, 'py') }}
              install={i === 0 ? STORY_INSTALL : undefined} />}
          </div>
        </div>
      </div>;
    })}
  </section>;
}
