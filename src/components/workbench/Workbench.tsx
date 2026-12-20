import { memo, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Box, Braces, Check, ChevronDown, ChevronUp, Copy, FileChartLine, FileCode2, FileText,
  FolderClosed, FolderOpen, GitBranch, Globe, Link2,
  Files as FileStack, ReceiptText, SquareTerminal, ExternalLink, MonitorPlay,
} from 'lucide-react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { Button } from '@tangle-network/ui/primitives';
import { InstallRow } from '@tangle-network/ui/marketing';
import { ProgramEditor } from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { programs, useEditorLanguage, type EditorState } from './programs';
import { Recording } from './Recording';
import { Bundle, PatchBay } from './Connections';

type Props = { harnesses: Harness[]; activity: Record<string, number[]> };
const files = [
  { id: 'agents', name: 'prompt.md', icon: FileText },
  { id: 'profile', name: 'profile.ts', icon: Braces },
  { id: 'sandbox', name: 'sandbox.ts', icon: Box },
  { id: 'run', name: 'run.ts', icon: FileCode2 },
  { id: 'watch', name: 'watch.url', icon: SquareTerminal },
  { id: 'use-cases', name: 'terminal', icon: MonitorPlay },
  { id: 'site-versions', name: 'index.html', icon: Globe },
  { id: 'benchmark', name: 'scores.json', icon: FileChartLine },
  { id: 'integrations', name: 'apps', icon: GitBranch },
  { id: 'why', name: 'costs', icon: ReceiptText },
];

function CopyAction({ text, label, link = false }: { text: string; label: string; link?: boolean }) {
  const [status, setStatus] = useState('');
  const el = useRef<HTMLButtonElement>(null);
  const feedback = useRef<ReturnType<typeof createCopyFeedback> | null>(null);
  function copy() {
    feedback.current ??= createCopyFeedback(state => {
      setStatus(state.copied ? 'Copied' : state.status || '');
    }, undefined, el.current!);
    void feedback.current.copy(text);
  }
  const Icon = status === 'Copied' ? Check : link ? Link2 : Copy;
  return <Button ref={el} variant={link ? 'outline' : 'ghost'} size={link ? 'lg' : 'sm'} type="button"
    onClick={copy} aria-label={status || label} title={status || label}>
    <Icon size={16} aria-hidden="true" />
    <span className={link ? '' : 'sr-only'} role="status">{status || label}</span>
  </Button>;
}

const taskNames: Record<string, string> = {
  codex: 'Time travel', prime: 'Microwave timer', 'claude-code': 'Start a company',
  opencode: 'Perfect toast', pi: 'Center a div', hermes: 'The last digit of pi',
};

function ReplayPrompt({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  return <div className="wb-replay-prompt">
    <Button variant="outline" size="lg" type="button" aria-expanded={open} aria-controls="wb-replay-task"
      onClick={() => setOpen(!open)}>
      <FileText size={16} aria-hidden="true" />{taskNames[id]} prompt
      {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
    </Button>
    <div id="wb-replay-task">{open && <blockquote>{story[id].prompt}</blockquote>}</div>
  </div>;
}

function Files({ active, selected, language }: { active: string; selected: Harness; language: EditorState['language'] }) {
  const filename = (name: string) => language === 'python' ? name.replace(/\.ts$/, '.py') : name;
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const name = filename(files.find(item => item.id === active)?.name ?? 'prompt.md');
  return <nav aria-label="Workbench files" className="wb-files" data-open={open}
    onKeyDown={e => {
      if (e.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); }
    }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="wb-files-head"><FolderOpen size={19} />Workbench</div>
    <Button variant="bare" type="button" ref={trigger} aria-expanded={open} aria-controls="wb-entries" className="wb-menu-btn"
      onClick={() => setOpen(!open)}>
      <FileStack size={18} />Files <ChevronDown size={14} /><span>{name}</span>
    </Button>
    <div id="wb-entries">
      <div className="wb-folder"><ChevronDown size={14} /><FolderOpen size={17} />agents</div>
      {files.map(({ id, icon: Icon, name }, index) => <a key={id} href={`#${id}`} data-depth={index < 5 ? 1 : 0}
        aria-current={active === id ? 'location' : undefined} onClick={() => setOpen(false)}>
        <Icon size={16} aria-hidden="true" />{filename(name)}
      </a>)}
      <div className="wb-selected" hidden={['site-versions', 'benchmark'].includes(active)}>
        <img src={selected.logo} width="28" height="28" alt="" />
        <span>{selected.name}<small>{story[selected.id].model}</small></span>
      </div>
    </div>
  </nav>;
}

function Markers({ bars }: { bars: number[] }) {
  return <svg className="wb-levels" viewBox="0 0 128 20" preserveAspectRatio="none" aria-hidden="true">
    {bars.map((value, i) => <rect key={i} x={4 * i} width="2.5" rx="1" height={3 + value * 17}
      y={(1 - value) * 17} opacity={value ? 1 : .25} />)}
  </svg>;
}

const steps = [
  { id: 'profile', ts: 'const profile:', py: 'profile =', title: (name: string) => `Give ${name} a profile.`,
    description: 'Save the model, skills and instructions together. Load that profile into as many sandboxes as you need.' },
  { id: 'sandbox', ts: 'const box =', py: 'box = Sandbox', title: () => 'Set a budget for the sandbox.',
    description: 'Set both limits when you start the machine. This sandbox has a 10¢ budget and a 15-minute lifetime.' },
  { id: 'run', ts: 'const tui =', py: 'tui = box.', title: () => 'Send the prompt.',
    description: 'Start an interactive session. Your agent can run commands and write files while you follow along in its terminal.' },
] as const;

const CodeSteps = memo(function CodeSteps({ agent, editor }: { agent: Harness; editor: EditorState }) {
  const { id } = agent;
  const clip = story[id];
  return <>
    {steps.map(({ id: part, ts, py, title, description }, index) => <div key={part} className="wb-step">
      <Bundle from={index === 0 ? .5 : index === 1 ? .72 : .33} to={index === 1 ? .33 : .72} />
      <article id={part} className="wb-pair" aria-labelledby={`${part}-title`}>
        <div className="wb-words">
          <h3 id={`${part}-title`}>{title(agent.name)}</h3>
          <p>{description}</p>
        </div>
        <ProgramEditor key={editor.keys[part]} initialLanguage={editor.language}
          programs={programs(id, clip, ts, py)} install={index === 0 ? STORY_INSTALL : undefined} />
      </article>
    </div>)}
    <Bundle from={.72} to={.29} />
  </>;
});

export default function Workbench({ harnesses, activity }: Props) {
  const agents = STORY_ORDER.map(key => harnesses.find(h => h.id === key)).filter((h): h is Harness => !!h);
  const [id, setId] = useState('codex');
  const [file, setFile] = useState('agents');
  const editor = useEditorLanguage();
  const [docked, setDocked] = useState(false);
  const [origin, setOrigin] = useState('');
  const active = agents.findIndex(h => h.id === id);
  const agent = agents[active] ?? agents[0];
  const clip = story[agent.id];
  const dock = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function locate() {
      const query = new URLSearchParams(location.search).get('agent');
      setId(query && story[query] && harnesses.some(h => h.id === query) ? query : 'codex');
    }
    setOrigin(location.origin);
    locate();
    window.addEventListener('popstate', locate);
    const targets = files.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const update = () => {
      const current = targets.filter(el => el.getBoundingClientRect().top < Math.min(390, innerHeight * .39)).at(-1);
      setFile(current?.id ?? 'agents');
      const path = dock.current?.getBoundingClientRect();
      setDocked(!!path && path.top < innerHeight * .76 && path.bottom > 0);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      window.removeEventListener('popstate', locate);
    };
  }, [harnesses]);

  const select = (index: number) => {
    const next = agents[index];
    setId(next.id);
    const url = new URL(location.href);
    if (url.hash) url.hash = file;
    url.searchParams.set('agent', next.id);
    history.replaceState(history.state, '', url);
  };
  const move = (event: KeyboardEvent) => {
    const next = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: agents.length - 1 }[event.key];
    if (next == null) return;
    event.preventDefault();
    const target = (next + agents.length) % agents.length;
    select(target);
    tabs.current?.querySelectorAll('button')[target].focus();
  };
  const shareUrl = `${origin}/?agent=${agent.id}#use-cases`;

  return <>
    <Files active={file} selected={agent} language={editor.language} />
    <section className="wb-main" id="agents" aria-labelledby="agents-title" data-cta-placement="agents">
      <div className="wb-topline">
        <FolderClosed size={16} />agents <span>/</span><FileText size={16} />prompt.md
        <a className="wb-open" href={agent.launchHref ?? '/agent/'} data-cta="open-in-sandbox">Open in Sandbox <ExternalLink size={15} /></a>
      </div>
      <div className="wb-contents">
        <div className="wb-choose" data-circuit="">
          <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
          <div className="wb-tabs" ref={tabs} role="tablist" aria-label="Coding agent" onKeyDown={move}>
            {agents.map(({ id, logo, name }, index) =>
              <Button variant="bare" key={id} id={`agent-${id}`} role="tab" type="button" aria-selected={agent.id === id}
                tabIndex={agent.id === id ? 0 : -1} aria-controls="assignment" onClick={() => select(index)}>
                <span><img src={logo} alt="" width="26" height="26" />{name}</span>
                <Markers bars={activity[id]} />
              </Button>)}
          </div>
          <PatchBay tabs={tabs} count={agents.length} selected={active} choose={select} />
          <div className="wb-ticket" role="tabpanel" id="assignment" aria-labelledby={`agent-${agent.id}`}>
            <div><img src={agent.logo} alt="" width="24" height="24" /><b>{agent.name}</b>
              <span className="wb-location"><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="18" height="18" />{clip.sandboxId}</span>
              <CopyAction key={agent.id} text={clip.prompt} label="Copy prompt" />
            </div>
            <p>{clip.prompt}</p>
          </div>
        </div>
        <div ref={dock} className="wb-path" data-docked={docked}>
          <CodeSteps agent={agent} editor={editor} />
          <Recording agent={agent} agents={agents} choose={select} compact />
        </div>
        <article className="wb-pair wb-watch" id="watch" aria-labelledby="watch-title">
          <ProgramEditor key={editor.keys.watch} initialLanguage={editor.language} programs={programs(agent.id, clip, 'console.log("Watch', 'print(')} />
          <div className="wb-words">
            <h3 id="watch-title">Open the run in your browser.</h3>
            <p>The program prints a private watch link. Sign in with the Tangle account that started the sandbox.</p>
            <InstallRow className="wb-login" command="npx tangle-sandbox auth login" copyLabel="Copy the sandbox login command" />
          </div>
        </article>
        <Bundle from={.27} to={.5} />
        <div className="wb-project" id="use-cases" data-cta-placement="use-cases">
          <h2 className="display">Build ambitious projects from a prompt.</h2>
          <div className="wb-pair wb-product">
            <div className="wb-words">
              <h3>Work in the terminal.</h3>
              <p>Open {agent.name} on your laptop or phone. Send another prompt or run a command in the same sandbox.</p>
              <ReplayPrompt key={agent.id} id={agent.id} />
            </div>
            <Recording agent={agent} agents={agents} choose={select} />
          </div>
        </div>
        <div className="wb-action" data-cta-placement="run">
          <a href={agent.launchHref ?? '/agent/'} className="mk-btn mk-primary" data-track="agent-setup" data-cta="agent-setup">
            <img width="24" height="24" src={agent.logo} alt="" />Set up {agent.name}
          </a>
          <CopyAction key={shareUrl} text={shareUrl} label="Copy replay link" link />
        </div>
        <div className="wb-more">
          {harnesses.filter(h => !story[h.id]).map(h =>
            <a key={h.id} href={h.launchHref ?? '/agent/'} aria-label={`Set up ${h.name}`}><img src={h.logo} alt="" width="22" height="22" />{h.name}</a>)}
        </div>
      </div>
    </section>
  </>;
}
