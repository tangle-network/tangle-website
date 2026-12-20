import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUpRight, Expand, Link2, SquareTerminal } from 'lucide-react';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import {
  Button, CodeBlock, CopyButton, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, SegmentedControl,
} from '@tangle-network/ui/primitives';
import { ProgramEditor, useRunClock, terminalTheme, type CodeLanguage } from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { Circuit, Rail } from './Circuit';
import AgentRack from './AgentRack';

const steps = [
  { title: 'Define your agent.', body: 'Save your model, skills and instructions in a profile. Reuse it in any Tangle sandbox.' },
  { title: 'Start a sandbox.', body: 'Give the agent a Linux machine, pass in its login as a secret and set a limit on what it can spend.' },
  { title: 'Send the prompt.', body: 'The program sends your prompt and prints a private link. Open it in Tangle Sandbox to follow the run.' },
];

// Each window is an excerpt of the shipped SDK example, not a retyped example.
// Copy always takes the whole file with imports, setup, attach and cleanup.
function excerpts(source: string, lang: CodeLanguage) {
  const lines = source.trimEnd().split('\n');
  const start = (needle: RegExp) => {
    const i = lines.findIndex(line => needle.test(line));
    if (i === -1) throw new Error('Missing example line ' + needle);
    return i;
  };
  const profile = start(/^(const )?profile\b/);
  const box = start(/^(const )?box = /);
  const run = start(lang === 'typescript' ? /const sessionId = / : /tui = box\.session/);
  const watch = start(/Watch it live:/);
  const tail = lang === 'typescript' ? watch + 2 : watch + 4;
  return [
    lines.slice(profile, box - 1).join('\n').replace(/\n(?:\/\/|#) [^\n]+$/, '').trimEnd(),
    lines.slice(box - 1, start(/^try[: ]/)).join('\n'),
    lines.slice(run, tail).join('\n'),
  ];
}

function FileView({ take, file, language, step }: {
  take: StoryClip; file: string; language: CodeLanguage; step: number;
}) {
  function program(lang: CodeLanguage) {
    const source = take[lang];
    const excerpt = excerpts(source, lang)[step];
    const focusLine = source.slice(0, source.indexOf(excerpt)).split('\n').length;
    return { source, focusLine };
  }
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={'Open the full ' + file + ' program'} title="Open full file">
          <Expand size={16} aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="al-file-view light" data-theme="light">
        <DialogHeader>
          <DialogTitle>{steps[step].title}</DialogTitle>
          <DialogDescription>{take.prompt}</DialogDescription>
        </DialogHeader>
        <ProgramEditor initialLanguage={language} programs={{ typescript: program('typescript'), python: program('python') }}
          install={STORY_INSTALL} />
      </DialogContent>
    </Dialog>
  );
}

function Editors({ id, take }: { id: string; take: StoryClip }) {
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const file = id + (language === 'typescript' ? '.mts' : '.py');
  const windows = excerpts(take[language], language);
  return (
    <div className="al-editors wrap">
      {steps.map(({ title, body }, i) => (
        <div key={title}>
          {i > 0 && <Circuit from={i === 1 ? .25 : .78} to={i === 1 ? .78 : .25} continueOnPhone />}
          <article className={'al-station ' + (i === 1 ? 'al-right' : '')} data-station="">
            <div className="al-explain">
              <Rail right={i === 1} />
              <h3>{title}</h3>
              <p>{body}</p>
              {i === 0 && <SegmentedControl aria-label="Example language" value={language} onValueChange={(value: CodeLanguage) => setLanguage(value)}
                options={[{ value: 'typescript', label: 'TypeScript' }, { value: 'python', label: 'Python' }]} />}
            </div>
            <div className="al-editor" key={file}>
              <CodeBlock className="al-source" code={windows[i]} language={language} light label={file}>
                <div className="al-edit-tools">
                  <CopyButton text={take[language]} label="Copy file" aria-label={'Copy the complete ' + file + ' program'} />
                  <FileView take={take} file={file} language={language} step={i} />
                </div>
              </CodeBlock>
              {i === 0 && <div className="al-install" data-theme="dark">
                <SquareTerminal aria-hidden="true" size={18} />
                <code>{STORY_INSTALL[language]}</code>
                <CopyButton aria-label="Copy install command" text={STORY_INSTALL[language]} />
              </div>}
            </div>
          </article>
        </div>
      ))}
      <Circuit from={.25} to={.73} continueOnPhone />
    </div>
  );
}

function Watch({ agent, take }: { agent: Harness; take: StoryClip }) {
  const { ref, clockMs } = useRunClock<HTMLDivElement>({ endMs: take.durationMs, holdMs: 3000 });
  return (
    <div className="al-terminal" ref={ref} data-theme="dark">
      <div className="al-terminal-bar">
        <img src={agent.logo} alt="" width={32} height={32} />
        <strong>{agent.name}</strong><span>{take.model}</span>
        <span className="al-address">{take.sandboxId}</span>
      </div>
      <div className="al-screen">
        <TerminalReplay src={take.cast} positionMs={clockMs} title={agent.name + ' on ' + take.sandboxId}
          revealText={clockMs < 6400 ? take.prompt.slice(0, 15) : undefined}
          fontSize={13} readable theme={terminalTheme} />
      </div>
    </div>
  );
}

function WatchLink({ agent }: { agent: Harness }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const link = new URL('/', window.location.origin);
    link.searchParams.set('watch', agent.id);
    link.hash = 'watch';
    setUrl(link.href);
  }, [agent.id]);
  return (
    <div className="al-share">
      <Link2 aria-hidden="true" size={18} />
      <a href={url || '#watch'} target="_blank" rel="noopener noreferrer" aria-label={'Open ' + agent.name + ' recording in a new tab'}>
        Open {agent.name} replay <ArrowUpRight size={16} aria-hidden="true" />
      </a>
      <CopyButton text={url} label="Copy link" aria-label="Copy link to this recording" />
    </div>
  );
}

export default function Assembly({ harnesses }: { harnesses: Harness[] }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const [selected, setSelected] = useState('codex');
  const active = agents.find(agent => agent.id === selected) ?? agents[0];
  const take = story[active.id];
  const ticket = useRef<HTMLDivElement>(null);
  const edge = useRef<number | null>(null);
  useLayoutEffect(() => {
    // Keep the buttons under the pointer when the prompt wraps to a different number of lines.
    if (edge.current !== null && ticket.current) {
      const shift = ticket.current.getBoundingClientRect().bottom - edge.current;
      if (Math.abs(shift) > 1) window.scrollBy({ top: shift, behavior: 'instant' });
      edge.current = null;
    }
  }, [selected]);
  function choose(id: string) {
    if (id === selected) return;
    edge.current = ticket.current?.getBoundingClientRect().bottom ?? null;
    setSelected(id);
    const link = new URL(location.href);
    link.searchParams.set('watch', id);
    if (link.hash === '#watch') link.hash = 'agents';
    history.replaceState(history.state, '', link);
  }
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('watch');
    if (id && STORY_ORDER.includes(id)) {
      setSelected(id);
      if (location.hash === '#watch') requestAnimationFrame(() => document.getElementById('watch')?.scrollIntoView());
    }
    setReady(true);
  }, []);
  return (
    <>
      <div className="al-choose wrap">
        <Circuit from={.13} to={.73} className="al-lead-in" continueOnPhone />
        <div className="al-choice" ref={ticket}>
          <div className="al-input">
            <Rail right />
            <h2 id="agents-title" className="display">Bring the agent you already use.</h2>
          </div>
          <div aria-live="polite" className="al-ticket" data-theme="light">
            <div className="al-ticket-top">
              <img src={active.logo} width={26} height={26} alt="" />
              <strong>{active.name}</strong>
              <a href="#watch">See terminal <ArrowDown aria-hidden="true" size={16} /></a>
            </div>
            <p>{take.prompt}</p>
          </div>
        </div>
        <AgentRack agents={agents} active={active} choose={choose} />
        <Circuit from={(agents.indexOf(active) + .5) / agents.length} to={.25} className="al-crossing" continueOnPhone />
      </div>
      <div className="daylight al-floor" data-theme="light">
        <Editors id={active.id} take={take} />
        <div className="wrap">
          <article className="al-watch" data-station="">
            <div className="al-explain">
              <Rail right />
              <h3>Step in from your terminal.</h3>
              <p>Connect to the session to steer {active.name} as it works. You can share this replay with a teammate.</p>
              <a className="mk-btn mk-primary" href={active.launchHref ?? '/agent/'} data-cta="agent-setup" data-track="agent-setup">
                Set up {active.name} <span aria-hidden="true">→</span>
              </a>
              <ul className="hs-others" aria-label="Other agents you can run">
                {harnesses.filter(h => !story[h.id]).map(h => (
                  <li key={h.id}>
                    <a href={h.launchHref ?? '/agent/'} aria-label={'Set up ' + h.name} title={h.name} data-track={'agent-other:' + h.id}>
                      <img src={h.logo} alt="" width="28" height="28" loading="lazy" /><span>{h.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
            <div id="watch" className="al-playback">
              {ready ? <Watch key={active.id} agent={active} take={take} /> : <div className="al-loading" />}
              <WatchLink agent={active} />
            </div>
          </article>
        </div>
      </div>
    </>
  );
}
