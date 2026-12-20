import { useEffect, useState } from 'react';
import { ArrowDown, Link2, SquareTerminal } from 'lucide-react';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import { CodeBlock, CopyButton, SegmentedControl } from '@tangle-network/ui/primitives';
import { AgentRunCard, Wire, useRunClock, terminalTheme, type CodeLanguage } from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { Circuit } from './Circuit';

const titles: Record<string, string> = {
  codex: 'Ship time travel',
  'claude-code': 'Build a company',
  prime: 'Fix my microwave',
  opencode: 'Perfect the toast',
  pi: 'Center a div',
  hermes: 'Find π’s last digit',
};

function Rack({ agents, active, choose }: { agents: Harness[]; active: Harness; choose: (id: string) => void }) {
  return (
    <div className="al-rack" role="group" aria-label="Choose an agent and task">
      <svg className="al-fan wide" viewBox="0 0 1200 104" preserveAspectRatio="none" data-circuit="" aria-hidden="true">
        {agents.map(({ id }, i) => {
          const from = 845 + i * 11;
          const to = (i + .5) * 1200 / agents.length + (i / (agents.length - 1) - .5) * 14;
          const y = 32 + i * 8;
          const r = Math.min(24, Math.abs(from - to) / 2) * Math.sign(to - from);
          return <Wire key={id} d={'M' + from + ' 0 V' + (y - Math.abs(r)) +
            ' Q' + from + ' ' + y + ' ' + (from + r) + ' ' + y + ' H' + (to - r) +
            ' Q' + to + ' ' + y + ' ' + to + ' ' + (y + Math.abs(r)) + ' V104'}
            data-picked={active.id === id || undefined} onClick={() => choose(id)} />;
        })}
      </svg>
      <svg className="al-fan narrow" viewBox="0 0 360 430" preserveAspectRatio="none" data-circuit="" aria-hidden="true">
        <Wire d="M180 0 V366" />
        {agents.map(({ id }, i) => {
          const y = 90 + Math.floor(i / 2) * 138;
          return <Wire key={id} d={'M180 ' + (y - 32) + ' V' + (y - 12) + ' Q180 ' + y + ' ' + (i % 2 ? 194 : 166) + ' ' + y + ' h' + (i % 2 ? 18 : -18)}
            data-picked={active.id === id || undefined} onClick={() => choose(id)} />;
        })}
      </svg>
      {agents.map(agent => (
        <AgentRunCard key={agent.id} agent={agent} sandboxId={'Tangle · ' + story[agent.id].sandboxId.split('-')[1]}
          selected={active.id === agent.id} pinned={active.id === agent.id}
          status="working" elapsedMs={0} clock={false} lastLine={titles[agent.id]} onSelect={() => choose(agent.id)} />
      ))}
    </div>
  );
}

const steps = [
  { title: 'Keep your skills with your agent.', body: 'Save the model, instructions and skills in a profile you can use again.' },
  { title: 'Give it a clean workspace.', body: 'Tangle starts a new Linux sandbox with your profile, your login and a spending limit.' },
  { title: 'Send the prompt.', body: 'An interactive session lets you follow the work as it happens and step in from your terminal.' },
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

function Editors({ id, take }: { id: string; take: StoryClip }) {
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const file = id + (language === 'typescript' ? '.mts' : '.py');
  const windows = excerpts(take[language], language);
  return (
    <div className="al-editors wrap">
      {steps.map(({ title, body }, i) => (
        <div key={title}>
          {i > 0 && <Circuit from={i === 1 ? .25 : .78} to={i === 1 ? .78 : .25} />}
          <article className={'al-station ' + (i === 1 ? 'al-right' : '')} data-station="">
            <div className="al-explain">
              <h3>{title}</h3>
              <p>{body}</p>
              {i === 0 && <SegmentedControl aria-label="Example language" value={language} onValueChange={(value: CodeLanguage) => setLanguage(value)}
                options={[{ value: 'typescript', label: 'TypeScript' }, { value: 'python', label: 'Python' }]} />}
            </div>
            <div className="al-editor">
              <CodeBlock className="al-source" code={windows[i]} language={language} light label={file} showLineNumbers>
                <CopyButton text={take[language]} label="Copy file" aria-label={'Copy the complete ' + file + ' program'} />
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
      <Circuit from={.25} to={.73} />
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
        {url.replace(/^https?:\/\//, '')}
      </a>
      <CopyButton text={url} aria-label="Copy link to this recording" />
    </div>
  );
}

export default function Assembly({ harnesses }: { harnesses: Harness[] }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h && !!story[h.id]);
  const [selected, setSelected] = useState('codex');
  const active = agents.find(agent => agent.id === selected) ?? agents[0];
  const take = story[active.id];
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = new URLSearchParams(location.search).get('watch');
    if (id && STORY_ORDER.includes(id)) setSelected(id);
    setReady(true);
  }, []);
  return (
    <>
      <div className="al-choose wrap">
        <Circuit from={.13} to={.73} className="al-lead-in" />
        <div className="al-choice">
          <h2 id="agents-title" className="display">Bring the agent you already use.</h2>
          <div aria-live="polite" className="al-ticket" data-theme="light">
            <div className="al-ticket-top">
              <img src={active.logo} width={26} height={26} alt="" />
              <strong>{active.name}</strong>
              <a href="#watch">See terminal <ArrowDown aria-hidden="true" size={16} /></a>
            </div>
            <p>{take.prompt}</p>
          </div>
        </div>
        <Rack agents={agents} active={active} choose={setSelected} />
        <Circuit from={(agents.indexOf(active) + .5) / agents.length} to={.25} className="al-crossing" />
      </div>
      <div className="daylight al-floor" data-theme="light">
        <Editors id={active.id} take={take} />
        <div className="wrap">
          <article id="watch" className="al-watch" data-station="">
            <div className="al-explain">
              <h3>Watch from your terminal.</h3>
              <p>The same session opens in Tangle Sandbox. The live link is private to your account.</p>
              <a className="mk-btn mk-primary" href={active.launchHref ?? '/agent/'} data-cta="agent-setup" data-track="agent-setup">
                Set up {active.name} <span aria-hidden="true">→</span>
              </a>
            </div>
            <div className="al-playback">
              {ready ? <Watch key={active.id} agent={active} take={take} /> : <div className="al-loading" />}
              <WatchLink agent={active} />
            </div>
          </article>
          <ul className="hs-others" aria-label="Other agents you can run">
            {harnesses.filter(h => !story[h.id]).map(h => (
              <li key={h.id}>
                <a href={h.launchHref ?? '/agent/'} aria-label={'Set up ' + h.name} data-track={'agent-other:' + h.id}>
                  <img src={h.logo} alt="" width="28" height="28" loading="lazy" />{h.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
