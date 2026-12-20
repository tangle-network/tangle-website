import { memo, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import {
  Box, Braces, Check, ChevronDown, ChevronUp, Copy, FileChartLine, FileCode2, FileText,
  FolderClosed, FolderOpen, GitBranch, Globe, Link2, PanelBottomClose, PanelBottomOpen, Pause, Play,
  PanelLeft, ReceiptText, SquareTerminal, ExternalLink, MonitorPlay,
} from 'lucide-react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { Button } from '@tangle-network/ui/primitives';
import { InstallRow, TerminalReplay } from '@tangle-network/ui/marketing';
import { ProgramEditor, terminalTheme, useRunClock } from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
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

function Files({ active, selected }: { active: string; selected: Harness }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const name = files.find(item => item.id === active)?.name;
  return <nav aria-label="Workbench files" className="wb-files" data-open={open}
    onKeyDown={e => {
      if (e.key === 'Escape' && open) { setOpen(false); trigger.current?.focus(); }
    }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
    <div className="wb-files-head"><FolderOpen size={19} />Workbench</div>
    <Button variant="bare" type="button" ref={trigger} aria-expanded={open} aria-controls="wb-entries" className="wb-menu-btn"
      onClick={() => setOpen(!open)}>
      <PanelLeft size={18} />Files <ChevronDown size={14} /><span>{name}</span>
    </Button>
    <div id="wb-entries">
      <div className="wb-folder"><ChevronDown size={14} /><FolderOpen size={17} />agents</div>
      {files.map(({ id, icon: Icon, name }, index) => <a key={id} href={`#${id}`} data-depth={index < 5 ? 1 : 0}
        aria-current={active === id ? 'location' : undefined} onClick={() => setOpen(false)}>
        <Icon size={16} aria-hidden="true" />{name}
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

function line(source: string, pattern: string) {
  const index = source.split('\n').findIndex(value => value.includes(pattern));
  if (index < 0) throw new Error(`Agent program no longer includes ${pattern}`);
  return index + 1;
}

export function programs(id: string, clip: Pick<StoryClip, 'typescript' | 'python'>, ts: string, py: string) {
  return {
    typescript: { source: clip.typescript, filename: `${id}.mts`, focusLine: line(clip.typescript, ts) },
    python: { source: clip.python, filename: `${id}.py`, focusLine: line(clip.python, py) },
  };
}

const steps = [
  { id: 'profile', ts: 'const profile:', py: 'profile =', title: 'Give your agent a profile.',
    description: 'Choose a model, skills and instructions once. Reuse them in every new sandbox.' },
  { id: 'sandbox', ts: 'const box =', py: 'box = Sandbox', title: 'Set a budget for the sandbox.',
    description: 'Tangle starts a Linux machine for this agent. You decide how much it can spend and when it shuts down.' },
  { id: 'run', ts: 'const tui =', py: 'tui = box.', title: 'Send the prompt.',
    description: 'Start an interactive session. Your agent can run commands and write files while you follow along in its terminal.' },
] as const;

// Each editor opens at its own line in the exact, complete program. Copy always takes the whole runnable file.
const CodeSteps = memo(function CodeSteps({ id }: { id: string }) {
  const clip = story[id];
  return <>
    {steps.map(({ id: part, ts, py, title, description }, index) => <div key={part} className="wb-step">
      <Bundle from={index === 0 ? .5 : index === 1 ? .72 : .33} to={index === 1 ? .33 : .72} />
      <article id={part} className="wb-pair" aria-labelledby={`${part}-title`}>
        <div className="wb-words">
          <h3 id={`${part}-title`}>{title}</h3>
          <p>{description}</p>
        </div>
        <ProgramEditor programs={programs(id, clip, ts, py)} install={index === 0 ? STORY_INSTALL : undefined} />
      </article>
    </div>)}
    <Bundle from={.72} to={.29} />
  </>;
});

function Recording({ agent, compact = false }: { agent: Harness; compact?: boolean }) {
  const clip = story[agent.id];
  // The first part of the Codex cast is its waiting screen. Open when the commands are in view.
  const start = agent.id === 'codex' ? 12_900 : 0;
  const [paused, pause] = useState<number>();
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({
    endMs: clip.durationMs - start, holdMs: 3800, atMs: paused,
  });
  const [folded, setFolded] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <div ref={ref} className={`wb-terminal${compact ? ' wb-drawer' : ''}`} data-code-scheme="dark" data-folded={folded}>
    <div className="wb-term-head">
      <img src={agent.logo} alt="" width="25" height="25" />
      <strong>{agent.name}</strong>
      <span className="wb-location"><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="18" height="18" />{clip.sandboxId}</span>
      <div className="wb-term-actions">
        {!still && !folded && <Button variant="bare" type="button" aria-label={paused == null ? 'Pause replay' : 'Resume replay'}
          title={paused == null ? 'Pause replay' : 'Resume replay'} onClick={() => pause(paused == null ? clockMs : undefined)}>
          {paused == null ? <Pause size={16} /> : <Play size={16} />}
        </Button>}
        {compact && <>
          <a href="#use-cases" aria-label="Open full terminal" title="Open full terminal"><ChevronUp size={19} /></a>
          <Button variant="bare" type="button" onClick={() => setFolded(!folded)}
            aria-label={folded ? 'Show terminal' : 'Hide terminal'} title={folded ? 'Show terminal' : 'Hide terminal'} aria-expanded={!folded}>
            {folded ? <PanelBottomOpen size={18} /> : <PanelBottomClose size={18} />}
          </Button>
        </>}
      </div>
    </div>
    <div className="wb-screen" hidden={folded}>
      {mounted && <TerminalReplay src={clip.cast} positionMs={start + clockMs} title={`${agent.name} terminal on Tangle`}
        fontSize={14} theme={terminalTheme} readable />}
    </div>
  </div>;
}

export default function Workbench({ harnesses, activity }: Props) {
  const agents = STORY_ORDER.map(key => harnesses.find(h => h.id === key)).filter((h): h is Harness => !!h);
  const [id, setId] = useState('codex');
  const [file, setFile] = useState('agents');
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
      if (query && story[query] && harnesses.some(h => h.id === query)) setId(query);
    }
    setOrigin(location.origin);
    locate();
    window.addEventListener('popstate', locate);
    const targets = files.map(({ id }) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    const update = () => {
      const current = targets.filter(el => el.getBoundingClientRect().top < innerHeight * .39).at(-1);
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
    <Files active={file} selected={agent} />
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
          <PatchBay count={agents.length} selected={active} choose={select} />
          <div className="wb-ticket" role="tabpanel" id="assignment" aria-labelledby={`agent-${agent.id}`}>
            <div><img src={agent.logo} alt="" width="24" height="24" /><b>{agent.name}</b>
              <span className="wb-location"><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="18" height="18" />{clip.sandboxId}</span>
              <CopyAction key={agent.id} text={clip.prompt} label="Copy prompt" />
            </div>
            <p>{clip.prompt}</p>
          </div>
        </div>
        <div ref={dock} className="wb-path" data-docked={docked}>
          <CodeSteps id={agent.id} />
          <Recording key={agent.id} agent={agent} compact />
        </div>
        <article className="wb-pair wb-watch" id="watch" aria-labelledby="watch-title">
          <ProgramEditor programs={programs(agent.id, clip, 'console.log("Watch', 'print(')} />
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
              <h3>Follow the terminal.</h3>
              <p>See what the agent changed, send another prompt or run a command yourself. You and the agent work on the same files.</p>
            </div>
            <Recording key={agent.id} agent={agent} />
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
