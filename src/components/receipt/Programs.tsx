import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import type { Harness } from '../../data/harnesses';
import { story, STORY_INSTALL } from '../../data/agent-story';

function Share({ id }: { id: string }) {
  const [label, setLabel] = useState('');
  const [failed, setFailed] = useState(false);
  const copy = useMemo(() => createCopyFeedback(state => {
    setLabel(state.copied ? 'Link copied' : '');
    if (!state.pending && state.status) setFailed(!state.copied);
  }), []);
  useEffect(() => () => copy.dispose(), [copy]);
  const href = '/?agent=' + encodeURIComponent(id) + '#terminal';
  return failed
    ? <a className="quiet" href={href}>Open replay ↗</a>
    : <button type="button" className="quiet" aria-live="polite"
        onClick={() => void copy.copy(new URL(href, location.origin).href)}>{label || 'Copy replay link'}</button>;
}

function program(source: string, filename: string, target: RegExp) {
  const focusLine = source.split('\n').findIndex(line => target.test(line)) + 1;
  if (!focusLine) throw new Error('Missing ' + target + ' in ' + filename);
  return { source, filename, focusLine };
}

export default function Programs({ agent, forward, reverse }: {
  agent: Harness; forward: ReactNode; reverse: ReactNode;
}) {
  const { id, name, launchHref } = agent;
  const clip = story[id];
  // The shared editor injects its code stylesheet on mount. Reserve each sheet's space until then.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const steps = [
    {
      title: 'Give ' + name + ' a profile.',
      text: 'Pick a model and pack the instructions, files and skills you want to reuse on every task.',
      target: /^(const )?profile\b/,
    },
    {
      title: 'Put a limit on the bill.',
      text: 'Create a sandbox for this job. Here, Tangle stops it at ten cents of compute or fifteen minutes, whichever comes first.',
      target: /^(const )?box = /,
    },
    {
      title: 'Send the prompt.',
      text: 'Start an interactive session with the profile. Each sandbox has its own disk, so agents can change the same file without overwriting each other.',
      target: /^(  const sessionId =|    tui =)/,
    },
    {
      title: 'Open the watch link.',
      text: 'The program prints a private link to the terminal in Sandbox. Share a replay to show someone the run without giving them access.',
      target: /Watch it live:/,
    },
  ];
  return (
    <section id="program" className="wrap job-program" aria-label={'Run ' + name + ' on Tangle'}>
      {steps.map(({ title, text, target }, i) => (
        <div key={i}>
          {i > 0 && (i % 2 === 0 ? forward : reverse)}
          <article className={'job-scene job-step' + (i % 2 ? ' job-flip' : '')}>
            <div className="job-copy">
              <h3 className="display">{title}</h3>
              <p className="lead">{text}</p>
              {i === 3 && <div className="cta">
                <a className="mk-btn mk-primary" href={launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
                  Set up {name} <span aria-hidden="true">→</span>
                </a>
                <Share key={id} id={id} />
              </div>}
            </div>
            <div className="job-editor">
              {mounted && <ProgramEditor install={i === 0 ? STORY_INSTALL : undefined} programs={{
                typescript: program(clip.typescript, id + '.mts', target),
                python: program(clip.python, id + '.py', target),
              }} />}
            </div>
          </article>
        </div>
      ))}
    </section>
  );
}
