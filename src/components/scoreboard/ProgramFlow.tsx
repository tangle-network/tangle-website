import { useEffect, useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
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
  const [status, setStatus] = useState<'idle' | 'copied' | 'select'>('idle');
  useEffect(() => {
    if (status !== 'copied') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2200);
    return () => clearTimeout(timer);
  }, [status]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(new URL(href, location.origin).href);
      setStatus('copied');
    } catch {
      setStatus('select');
    }
  };
  return <div className="replay-link">
    <Button asChild size="lg"><a href={href} data-cta="open-replay">Watch {agent.name}</a></Button>
    <Button variant="outline" size="lg" onClick={copy} aria-live="polite">
      {status === 'copied' ? <><Check /> Copied</> : <><Link2 /> Copy replay link</>}
    </Button>
    {status === 'select' && <input type="text" aria-label="Replay link" readOnly value={new URL(href, location.origin).href}
      onFocus={event => event.currentTarget.select()} autoFocus />}
  </div>;
}

export default function ProgramFlow({ agent }: { agent: Harness }) {
  const clip = story[agent.id];
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <section className="daylight program" id="program" aria-labelledby="program-title">
    <div className="wrap">
      <div className="lab-copy">
        <h2 className="display" id="program-title">Run {agent.name} from your code.</h2>
        <p className="lead">Save the model, skills and instructions in a profile. Use it again on a fresh machine for each task. Copy the full program from any step.</p>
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
              <p>Your program prints a private link to the live terminal. You can share this example’s replay with anyone.</p>
              <RecordingLink key={agent.id} agent={agent} />
            </div>}
          </div>;
        })}
      </div>
    </div>
  </section>;
}
