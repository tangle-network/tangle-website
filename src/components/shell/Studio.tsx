import { useEffect, useRef, useState } from 'react';
import { Code2, SquareTerminal, ArrowUpRight } from 'lucide-react';
import { codePreStyle } from '@tangle-network/ui/code-presentation';
import { ChatSidebarRow } from '@tangle-network/ui/chat';
import { ProductMark, SegmentedControl } from '@tangle-network/ui/primitives';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import SessionScreen from './SessionScreen';
import type { Poster } from '../../data/session-frames';
import { CopySource, Source } from '../code/SourcePane';

const subjects: Record<string, string> = {
  codex: 'Ship time travel', 'claude-code': 'Build a company', prime: 'Fix my microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find the last digit of π',
};
type View = 'terminal' | 'code';
type Language = 'typescript' | 'python' | 'bash';
const languageNames: Record<Language, string> = { typescript: 'TypeScript', python: 'Python', bash: 'CLI' };

function Signal() {
  const path = useRef<SVGPathElement>(null);
  const hit = useRef<SVGPathElement>(null);
  const curve = (x = 0, y = 0) => {
    const data = 'M 14 0 C 14 ' + (28 + y) + ' ' + (114 + x) + ' ' + (4 + y) + ' 114 32';
    path.current?.setAttribute('d', data);
    hit.current?.setAttribute('d', data);
  };
  return <svg className="studio-signal" viewBox="0 0 128 32" width="128" height="32" aria-hidden="true">
    <path ref={path} d="M14 0 C14 28 114 4 114 32" stroke="var(--chat-gold)" strokeWidth="3" fill="none"/>
    <path ref={hit} d="M14 0 C14 28 114 4 114 32" stroke="transparent" strokeWidth="18" fill="none"
      className="studio-signal-hit"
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

export default function Studio({ agents, revision, posters }: { agents: Harness[]; revision: string; posters: Record<string, Poster> }) {
  const [id, choose] = useState('codex');
  const [view, setView] = useState<View>('terminal');
  const [language, setLanguage] = useState<Language>('typescript');
  const code = useRef<HTMLPreElement>(null);
  const active = agents.find(a => a.id === id) ?? agents[0];
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('agent');
    if (linked && agents.some(a => a.id === linked)) choose(linked);
  }, [agents]);
  useEffect(() => { code.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [id, language]);
  if (!active) return null;
  const clip = story[active.id];
  const quotedPrompt = "'" + clip.prompt.replaceAll("'", "'\\''") + "'";
  const cli = [
    'tangle auth login',
    'tangle sandbox list',
    'read -r -p "Sandbox ID: " box',
    'tangle agent prompt --interactive --json -- "$box" ' + quotedPrompt,
  ].join('\n');
  const path = 'scripts/examples-typecheck/agents/' + active.id + (language === 'python' ? '.py' : '.mts');
  const source = language === 'bash' ? cli : story[active.id][language].trimEnd();
  const file = 'https://github.com/tangle-network/tangle-website/blob/' + revision + '/' + path;
  return <div className="studio">
    <aside className="studio-rail" aria-label="Saved sessions">
      <div className="studio-eyebrow">Saved sessions</div>
      <div className="studio-choices">{agents.map(a =>
        <ChatSidebarRow key={a.id} className="studio-choice" label={a.name}
          selected={a.id === active.id} data-subject={subjects[a.id]} aria-label={a.name + ', ' + subjects[a.id]}
          icon={<span className="studio-mark"><ProductMark name={a.name} seed={a.id} src={a.logo} size={30} decorative /></span>}
          onClick={() => choose(a.id)} />)}</div>
    </aside>
    <div className="studio-inspector">
      <header className="studio-bar" data-view={view}>
        <SegmentedControl aria-label="Show the session as" value={view} onValueChange={value => setView(value as View)}
          options={[
            { value: 'terminal', label: <span className="studio-option"><SquareTerminal size={16} aria-hidden="true" /><span className="studio-option-name">Terminal</span></span> },
            { value: 'code', label: <span className="studio-option"><Code2 size={16} aria-hidden="true" /><span className="studio-option-name">Code</span></span> },
          ]} />
        {view === 'code' && <SegmentedControl aria-label="Language" value={language} onValueChange={value => setLanguage(value as Language)}
          options={(Object.keys(languageNames) as Language[]).map(lang => ({ value: lang, label: <span className="studio-option" title={languageNames[lang]}>
            {lang === 'bash' ? <SquareTerminal size={16} aria-hidden="true" /> : <img src={'/images/languages/' + lang + '.svg'} width="16" height="16" alt="" />}
            <span className="studio-option-name">{languageNames[lang]}</span></span> }))} />}
        <span className="studio-bar-end">
          {view === 'code' && <CopySource key={active.id + language} text={source} label={languageNames[language] + ' example'} />}
          {view === 'code' && language !== 'bash'
            ? <a href={file} target="_blank" rel="noreferrer">Full file<ArrowUpRight size={15} aria-hidden="true" /></a>
            : <a href={active.launchHref ?? '/agent/'}>Set up {active.name}<ArrowUpRight size={15} aria-hidden="true" /></a>}
        </span>
      </header>
      <div className="studio-body" hidden={view === 'code'}>
        <div className="studio-prompt">
          <span className="studio-eyebrow">Prompt for {active.name}</span>
          <p>{clip.prompt}</p>
        </div>
        <Signal key={active.id} />
        <div className="studio-screen dark" id="terminal">
          {view === 'terminal' && <SessionScreen key={active.id} agent={active} poster={posters[active.id]} />}
        </div>
      </div>
      {view === 'code' && <pre ref={code} className="studio-code source-pane" id="program" tabIndex={0} role="region"
        aria-label={active.name + ' in ' + languageNames[language]} style={codePreStyle} data-language={language}>
        <Source source={source} language={language} />
      </pre>}
    </div>
  </div>;
}
