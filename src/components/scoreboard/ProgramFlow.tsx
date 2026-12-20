import { useEffect, useState, type ReactNode } from 'react';
import { Button, Input } from '@tangle-network/ui/primitives';
import { useCopy } from './useCopy';
import { ProgramEditor } from '@tangle-network/ui/story';
import { Check, Link2 } from 'lucide-react';
import { story, STORY_INSTALL } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Connections from './Connections';

const steps = [
  { name: 'Define the profile.', match: /^(const )?profile\b/ },
  { name: 'Create a sandbox.', match: /^(const )?box\b/ },
  { name: 'Send the prompt.', match: /\.interactive\(\)/ },
  { name: 'Open the terminal.', match: /Watch it live:/ },
];

function RecordingLink({ agent }: { agent: Harness }) {
  const href = '/?agent=' + encodeURIComponent(agent.id) + '#terminal';
  const url = new URL(href, location.origin).href;
  const { status, copy } = useCopy(url);
  return <div className="replay-link">
    <Button asChild size="lg"><a href={href} data-cta="open-replay">Watch {agent.name}</a></Button>
    <Button variant="outline" size="lg" onClick={copy} aria-live="polite">
      {status === 'copied' ? <><Check /> Copied</> : <><Link2 /> Copy replay link</>}
    </Button>
    {status === 'select' && <Input type="text" aria-label="Replay link" readOnly value={url}
      onFocus={event => event.currentTarget.select()} autoFocus />}
  </div>;
}

export default function ProgramFlow({ agent, loginCommand }: { agent: Harness; loginCommand: ReactNode }) {
  const clip = story[agent.id];
  const login = clip.typescript.match(/process\.env\.(\w+_LOGIN)/)?.[1];
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <section className="daylight program" id="program" aria-labelledby="program-title">
    <div className="wrap">
      <div className="lab-copy">
        <h2 className="display" id="program-title">Run {agent.name} from your code.</h2>
        <p className="lead">Put your model, skills and instructions in a profile. Give it a fresh machine for every task.</p>
      </div>
      <div className="sign-in-row">
        {loginCommand}
        <p>Sign in and set <code>{login}</code> to your saved login reference. Each editor copies the full program.</p>
      </div>
      <div className="code-chain">
        <Connections chain />
        {steps.map(({ name, match }, i) => {
          const file = (source: string, ext: string) => ({
            source, filename: agent.id + '.' + ext, focusLine: source.split('\n').findIndex(line => match.test(line)) + 1,
          });
          return <div key={name} className="code-step">
            <h3>{name}</h3>
            <div className="code-window" data-socket={name} data-theme="website">
              {ready && <ProgramEditor key={agent.id} install={i === 0 ? STORY_INSTALL : undefined}
                programs={{ typescript: file(clip.typescript, 'mts'), python: file(clip.python, 'py') }} />}
            </div>
            {i === steps.length - 1 && <div className="share-end" data-theme="website">
              <p>Only your account can open the live link. Share this replay to show someone else how it ran.</p>
              {ready && <RecordingLink key={agent.id} agent={agent} />}
            </div>}
          </div>;
        })}
      </div>
    </div>
  </section>;
}
