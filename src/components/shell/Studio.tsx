import { useEffect, useRef, useState } from 'react';
import { Code2, Grip, SquareTerminal, ArrowUpRight } from 'lucide-react';
import { codePreStyle } from '@tangle-network/ui/code-presentation';
import { ChatSidebarRow } from '@tangle-network/ui/chat';
import { Button } from '@tangle-network/ui/primitives';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Terminal from '../receipt/Terminal';
import SourcePane, { CopySource, Source } from '../code/SourcePane';

const subjects: Record<string, string> = {
  codex: 'Ship time travel', 'claude-code': 'Build a company', prime: 'Fix my microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find the last digit of π',
};
const parts = [
  { title: 'Profile', focus: /^(const )?profile\b/, end: /^(?:#|\/\/|$)/ },
  { title: 'Sandbox', focus: /^(const )?box = /, end: /^try/ },
  { title: 'Session', focus: /^(?:  const sessionId|    tui = box\.session)/, end: /^  (?:const show|  def show)/ },
];
const starts: Record<string, number> = { codex: 4900, prime: 7550 };

function Signal() {
  const path = useRef<SVGPathElement>(null);
  const hit = useRef<SVGPathElement>(null);
  const curve = (x = 0, y = 0) => {
    const data = 'M 14 0 C 14 ' + (28 + y) + ' ' + (114 + x) + ' ' + (4 + y) + ' 114 32';
    path.current?.setAttribute('d', data);
    hit.current?.setAttribute('d', data);
    return data;
  };
  return <svg className="studio-signal" viewBox="0 0 128 32" width="128" height="32" aria-hidden="true">
    <path ref={path} d="M14 0 C14 28 114 4 114 32" stroke="var(--studio-signal)" strokeWidth="3" fill="none"/>
    <path ref={hit} d="M14 0 C14 28 114 4 114 32" stroke="transparent" strokeWidth="18" fill="none"
      style={{ touchAction: 'none', cursor: 'grab' }}
      onPointerDown={e => {
        const handle = e.currentTarget;
        if (!e.isPrimary || e.button !== 0) return;
        const { clientX, clientY, pointerId } = e;
        handle.setPointerCapture(pointerId);
        const move = (event: PointerEvent) => {
          curve(56 * Math.tanh((event.clientX - clientX) / 56), 24 * Math.tanh((event.clientY - clientY) / 24));
        };
        handle.addEventListener('pointermove', move);
        handle.addEventListener('lostpointercapture', () => {
          handle.removeEventListener('pointermove', move);
          curve();
        }, { once: true });
      }} />
  </svg>;
}

export default function Studio({ agents, revision }: { agents: Harness[]; revision: string }) {
  const [id, choose] = useState('codex');
  const [code, showCode] = useState(false);
  const [step, setStep] = useState(0);
  const [clipReady, prime] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const active = agents.find(a => a.id === id) ?? agents[0];
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('agent');
    if (linked && agents.some(a => a.id === linked)) choose(linked);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { prime(true); observer.disconnect(); }
    }, { rootMargin: '240px' });
    if (board.current) observer.observe(board.current);
    return () => observer.disconnect();
  }, [agents]);
  if (!active) return null;
  const clip = story[active.id];
  const cli = [
    'tangle auth login',
    'tangle sandbox list',
    'read -r -p "Sandbox ID: " box',
    'tangle agent prompt "$box" ' + JSON.stringify(clip.prompt) + ' --interactive --share --json',
  ].join('\n');
  return <div className="studio" ref={board}>
    <aside className="studio-rail" aria-label="Recorded tasks">
      <div className="studio-eyebrow">Saved sessions</div>
      <div className="studio-choices">{agents.map(a =>
        <ChatSidebarRow key={a.id} className="studio-choice" label={a.name}
          selected={a.id === active.id} data-subject={subjects[a.id]} aria-label={a.name + ', ' + subjects[a.id]}
          icon={<i aria-hidden="true" className="studio-stamp" data-agent={a.id} />}
          onClick={() => choose(a.id)} />)}</div>
    </aside>
    <div className="studio-inspector">
      <header>
        <div className="studio-tabs" role="group" aria-label="Inspect the session">
          <Button variant="ghost" aria-pressed={!code} onClick={() => showCode(false)}><SquareTerminal />Terminal</Button>
          <Button variant="ghost" aria-pressed={code} onClick={() => showCode(true)}><Code2 />Code</Button>
        </div>
        <a href={active.launchHref ?? '/agent/'}>Set up {active.name}<ArrowUpRight size={15} /></a>
      </header>
      <div className="studio-body" hidden={code}>
        <div className="studio-prompt">
          <span className="studio-eyebrow">Prompt for {active.name}</span>
          <p>{clip.prompt}</p>
        </div>
        <Signal />
        <div className="studio-screen dark" id="terminal">
          {agents.map(a => (clipReady || a === active) &&
            <div key={a.id} className="studio-take" aria-hidden={active !== a}>
              <Terminal agent={a} clip={story[a.id]} active={!code && a === active} start={starts[a.id]} />
            </div>)}
        </div>
      </div>
      {code && <div className="studio-editor" id="program">
        <div className="studio-steps" role="group" aria-label="Program step">
          {[...parts, {title: 'CLI'}].map((p, i) => <Button key={p.title} variant="ghost" aria-pressed={i === step} onClick={() => setStep(i)}>{p.title}</Button>)}
        </div>
        {step === parts.length && <div className="studio-cli">
          <p>Choose a running sandbox with {active.name} signed in. Open <code>webUrl</code> from the output to connect to the terminal.</p>
          <pre tabIndex={0} style={codePreStyle}><Source source={cli} language="bash"/></pre>
          <CopySource text={cli} label="CLI commands" />
        </div>}
        {parts.map(({title, focus, end}, i) => <div key={title + active.id} hidden={step !== i} className="studio-codeblock">
          <div className="studio-grip" onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            const handle = e.currentTarget;
            const panel = handle.parentElement!;
            const {clientX, clientY, pointerId} = e;
            handle.setPointerCapture(pointerId);
            panel.style.transition = 'none';
            const move = (event: PointerEvent) => {
              panel.style.translate = (13 * Math.tanh((event.clientX - clientX) / 30)) + 'px ' +
                (12 * Math.tanh((event.clientY - clientY) / 28)) + 'px';
            };
            handle.addEventListener('pointermove', move);
            handle.addEventListener('lostpointercapture', () => {
              handle.removeEventListener('pointermove', move);
              panel.style.transition = '';
              panel.style.translate = '';
            }, {once: true});
          }}><Grip aria-hidden="true" size={15}/> {title}</div>
          <SourcePane agents={agents} initial={active} title={title} revision={revision} file={(agent, language) => ({
            source: story[agent][language], path: 'scripts/examples-typecheck/agents/' + agent + (language === 'python' ? '.py' : '.mts'),
            focus, end,
          })} />
        </div>)}
      </div>}
    </div>
  </div>;
}
