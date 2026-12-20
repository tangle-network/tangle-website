import { lazy, memo, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import monitorStyles from './monitor.css?inline';
import { TerminalReplay, terminalTheme } from '@tangle-network/ui/marketing';
import { ProgramEditor, TerminalStage, useRunClock } from '@tangle-network/ui/story';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { profileLine, story, STORY_INSTALL, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import PatchLeads from './PatchLeads';
import Scenery from './Scenery';
import { Pause, Play } from 'lucide-react';

const BrowserDesk = memo(lazy(() => import('./BrowserDesk')));
const tasks: Record<string, string> = {
  'claude-code': 'Build a company', codex: 'Ship time travel', prime: 'Fix the microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find π’s last digit',
};

function ReplayLink({id}: {id: string}) {
  const [label, setLabel] = useState('Copy replay link');
  const [feedback] = useState(() => createCopyFeedback(state => {
    setLabel(state.copied ? 'Link copied' : state.status && !state.pending ? 'Copy failed' : 'Copy replay link');
  }));
  return <button type="button" className="mk-btn mk-ghost" aria-live="polite"
    onClick={() => void feedback.copy(new URL('/?watch=' + id + '#terminal', location.origin).href)}>
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M10 14l4-4m-2-3 2-2a4 4 0 0 1 6 6l-3 3m-5 3-2 2a4 4 0 0 1-6-6l3-3"/>
    </svg>{label}
  </button>;
}

// Xterm reads each new glyph's width synchronously. Keep its changing
// rows in their own style scope so each measurement stays in the terminal.
function Monitor({children}: {children: ReactNode}) {
  const host = useRef<HTMLDivElement>(null);
  const [root, setRoot] = useState<ShadowRoot>();
  useEffect(() => {
    const el = host.current!;
    setRoot(el.shadowRoot ?? el.attachShadow({mode: 'open'}));
  }, []);
  return <div className="monitor" ref={host}>
    {root && createPortal(<>
      <style>{monitorStyles}</style>
      <div className="sr-stage reader">{children}</div>
    </>, root)}
  </div>;
}

function Console({agent}: {agent: Harness}) {
  const clip = story[agent.id];
  const [paused, pause] = useState<number>();
  const {ref, clockMs, still} = useRunClock({endMs: clip.durationMs, holdMs: 2400, atMs: paused});
  // Replay at the recorded width and wrap only the visible frame. Keep
  // the prompt in view during the opening screen, then follow the cursor.
  const node = <Monitor>
    <TerminalReplay src={clip.cast} title={agent.name + ' in ' + clip.sandboxId}
      positionMs={clockMs} readable fontSize={14} theme={terminalTheme}
      revealText={clockMs < 3500 ? clip.prompt.slice(0, 12) : undefined}/>
    <p className="cue" aria-hidden="true">{clip.prompt}</p>
  </Monitor>;
  return <div ref={ref}>
    <TerminalStage runs={[{
      id: agent.id, agent: {...agent, model: {name: clip.model}}, sandboxId: clip.sandboxId,
      startMs: 0, status: 'working', terminal: {kind: 'live', node},
    }]} prompt={tasks[agent.id]} clockMs={clockMs} clock={false} sandbox="tangle"/>
    <div className="replay-controls">
      {!still && <button type="button" className="transport" onClick={() => pause(paused === undefined ? clockMs : undefined)}>
        {paused === undefined ? <Pause aria-hidden="true" size={15}/> : <Play aria-hidden="true" size={15}/>}
        {paused === undefined ? 'Pause' : 'Play'}
      </button>}
      <a href="#agents">Change agent</a>
      <ReplayLink id={agent.id}/>
    </div>
  </div>;
}

const steps = [
  {id: 'profile', title: 'Give your agent a profile.', focus: profileLine},
  {id: 'box', title: 'Set a budget for the sandbox.', focus: lineOf(/Sandbox\(\)\.create/)},
  {id: 'run', title: 'Send the task.', focus: lineOf(/const start = |tui\.start\(/)},
  {id: 'watch', title: 'Open the watch link.', focus: lineOf(/Watch it live/)},
];

function lineOf(pattern: RegExp) {
  return (source: string) => source.split('\n').findIndex(line => pattern.test(line)) + 1;
}

// Each pane opens the tested file at one point. Copy always gives the complete
// program, including its imports, credentials setup and sandbox cleanup.
function Program({agent}: {agent: Harness}) {
  const clip = story[agent.id];
  const section = useRef<HTMLElement>(null);
  const [prepared, setPrepared] = useState<string>();
  useEffect(() => {
    // Opening another recording changes the code several rooms below. Wait
    // until the plotter approaches before highlighting four copies of it.
    setPrepared(undefined);
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setPrepared(agent.id);
      observer.disconnect();
    }, {rootMargin: '720px 0px'});
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, [agent.id]);
  return <section ref={section} className="room drawing" id="program" aria-labelledby="program-title">
    <Scenery name="blueprint"/>
    <Scenery name="loom"/>
    <div className="wrap">
      <div className="draft-intro">
        <h2 className="display" id="program-title">Run {agent.name} from your code.</h2>
        <p className="lead">Keep the same skills and instructions across machines. Copy the full program from any editor.</p>
      </div>
      <div className="draft">
        <PatchLeads cables={[
          {from: ['profile','right',.58], to: ['box','left',.27], strands: 4},
          {from: ['box','left',.76], to: ['run','right',.33], strands: 4},
          {from: ['run','right',.75], to: ['watch','left',.27], strands: 4},
        ]}/>
        {steps.map(({id,title,focus}) => <div className="draft-step" key={id}>
          <h3>{title}</h3>
          <div className="draft-pane" data-jack={id}>
            {prepared === agent.id && <ProgramEditor
              install={id === 'profile' ? STORY_INSTALL : undefined}
              programs={{
                typescript: {source: clip.typescript, filename: agent.id + '.mts', focusLine: focus(clip.typescript)},
                python: {source: clip.python, filename: agent.id + '.py', focusLine: focus(clip.python)},
              }} />}
          </div>
          {id === 'watch' && <>
            <p>Your link opens the live terminal in your Tangle account. <a href="#terminal">Watch this replay ↑</a></p>
            <div className="cta">
              <a href={agent.launchHref ?? '/agent/'} className="mk-btn mk-primary"
                data-track="agent-setup" data-cta="agent-setup">Set up {agent.name} →</a>
              <ReplayLink id={agent.id} key={agent.id}/>
            </div>
          </>}
        </div>)}
      </div>
    </div>
  </section>;
}

export default function Switchboard({harnesses, children}: {harnesses: Harness[]; children: ReactNode}) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((agent): agent is Harness => !!agent);
  const others = harnesses.filter(h => !story[h.id]);
  const [selected, select] = useState('codex');
  const [ready, mount] = useState(false);
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('watch');
    if (linked && STORY_ORDER.includes(linked)) select(linked);
    mount(true);
  }, []);
  const active = agents.find(agent => agent.id === selected) ?? agents[0];
  if (!active) return null;

  return <>
    <section className="room racks" aria-labelledby="agents-title" id="agents" data-cta-placement="agents">
      <Scenery name="racks"/>
      <div className="wrap distribution">
        <PatchLeads cables={agents.flatMap(({id}, index) => [
          {from: ['task','bottom',.25+index*.1], to: [id,'top',.5], lit: id === active.id, onSelect: () => select(id)},
          {from: [id,'bottom',.5], to: ['screen','top',.14+index*.12], lit: id === active.id, onSelect: () => select(id)},
        ])}/>
        <div className="dispatch">
          <div>
            <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
            <p className="lead">Choose an agent to watch its run on Tangle.</p>
          </div>
          <article className="slip" data-jack="task" aria-live="polite">
            <div><img src={active.logo} alt="" width="24" height="24"/><b>Task for {active.name}</b>
              <a href="#terminal">Watch ↓</a>
            </div>
            <p>{story[active.id].prompt}</p>
          </article>
        </div>
        <div className="ports" role="group" aria-label="Agent replays">
          {agents.map(agent => <button type="button" data-jack={agent.id} key={agent.id}
            className="sr-card" data-status="working" data-selected={active.id === agent.id || undefined}
            aria-controls="terminal" aria-pressed={active.id === agent.id} onClick={() => select(agent.id)}>
            <span className="sr-card-h">
              <img src={agent.logo} alt="" width="30" height="30"/><strong>{agent.name}</strong>
              <span className="sr-lamp" aria-hidden="true"/>
            </span>
            <span className="job">{tasks[agent.id]}</span>
            <span className="sr-bar" data-busy="true" aria-hidden="true"><i/></span>
            <span className="location" title={story[agent.id].sandboxId}>
              Tangle · {story[agent.id].sandboxId.split('-')[1].toUpperCase()} · {story[agent.id].sandboxId.slice(-4)}
            </span>
          </button>)}
        </div>
        <div className="station" id="terminal">
          <div className="station-copy">
            <h2 className="display">Build ambitious projects from a prompt.</h2>
            <p className="lead">Watch {active.name} in your terminal. The sandbox keeps running when you close your laptop.</p>
            {children}
            <a href="#program" className="quiet">Run {active.name} from code →</a>
          </div>
          <div data-jack="screen" className="console">
            {ready && <Console key={active.id} agent={active}/>}
          </div>
        </div>
      </div>
      <div className="wrap other-agents" aria-label="Set up another agent">
        {others.map(h => <a key={h.id} href={h.launchHref ?? '/agent/'} data-track={'agent-other:' + h.id} aria-label={'Set up ' + h.name}>
          <img src={h.logo} alt="" width="24" height="24" loading="lazy"/>{h.name}
        </a>)}
      </div>
    </section>
    <section className="room desk" id="use-cases" aria-labelledby="desk-title">
      <Scenery name="desk"/>
      <div className="wrap station workbench">
        <div className="station-copy">
          <h2 id="desk-title" className="display">Open the work in Sandbox.</h2>
          <p className="lead">Send the same brief to four sandboxes at once. In the web app, open each site and inspect the files Claude Code wrote.</p>
        </div>
        {ready && <Suspense><BrowserDesk/></Suspense>}
      </div>
    </section>
    <Program agent={active}/>
  </>;
}
