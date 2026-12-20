import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { buttonVariants } from '@tangle-network/ui/presentation';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { ProgramEditor, TerminalStage, Wire, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { Code2, Globe, Link2, Maximize2, Minimize2 } from 'lucide-react';
import { story, STORY_INSTALL, type StoryClip } from '../../data/agent-story';
import { useProfile, taskNames } from './useProfile';
import type { Harness } from '../../data/harnesses';
import designs from '../../data/midnight-broth.json';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';

const Workbench = lazy(() => import('./SandboxPane'));

// The editors are different views into one checked program. Every Copy returns the
// whole file, including the imports, the setup of the skill and the finally block.
const anchors = {
  profile: ['const profile:', 'profile = {'],
  sandbox: ['const box =', 'box = Sandbox().create('],
  run: ['const tui =', 'tui = box.session()'],
  link: ['console.log("Watch it live:', '"Watch it live:'],
  designs: ['Promise.all(', 'asyncio.gather('],
};
function Editor({ file, clip, step }: {
  file: string; clip: Pick<StoryClip, 'typescript' | 'python'>; step: keyof typeof anchors;
}) {
  function focus(source: string, marker: string, ext: string) {
    const focusLine = source.split('\n').findIndex(line => line.includes(marker)) + 1;
    if (!focusLine) throw new Error(`Missing ${step} in ${file}.${ext}`);
    return { source, focusLine, filename: file + '.' + ext };
  }
  return <ProgramEditor className={'cr-' + step} install={step === 'profile' ? STORY_INSTALL : undefined} programs={{
    typescript: focus(clip.typescript, anchors[step][0], 'mts'),
    python: focus(clip.python, anchors[step][1], 'py'),
  }} />;
}

function Patch({ back = false }: { back?: boolean }) {
  return <svg className="cr-patch" data-circuit="" viewBox="0 0 1200 124" preserveAspectRatio="none" aria-hidden="true">
    <g transform={back ? 'translate(1200 0) scale(-1 1)' : undefined}>
      {[-8, 0, 8].map((n) =>
        <Wire key={n} variant="bundle"
          d={`M${293 + n} 0 V16 C${293 + n} ${62 - n} 372 ${62 - n} 439 ${62 - n} H761 C828 ${62 - n} ${907 + n} ${62 - n} ${907 + n} 108 V124`} />)}
    </g>
  </svg>;
}

function Recording({ agent, clip }: { agent: Harness; clip: StoryClip }) {
  // Open on Codex reading the skill, after its idle prompt.
  const fromMs = agent.id === 'codex' ? 4200 : 0;
  const endMs = clip.durationMs - fromMs;
  const { ref, clockMs } = useRunClock({ endMs });
  const run: AgentRun = {
    id: agent.id, agent: { ...agent, model: { name: clip.model } }, sandboxId: clip.sandboxId,
    startMs: 0, endMs, status: 'working', result: 'Done',
    terminal: { kind: 'cast', src: clip.cast, fromMs },
  };
  return <div className="cr-tui" id="replay-screen" ref={ref}>
    <TerminalStage runs={[run]} clockMs={clockMs} clock={false} sandbox="tangle" />
  </div>;
}

function Watch({ agent, clip }: { agent: Harness; clip: StoryClip }) {
  const [notice, setNotice] = useState('');
  const [wide, setWide] = useState(false);
  const resize = wide ? 'Restore terminal size' : 'Widen terminal';
  const share = async () => {
    const url = new URL('/', location.origin);
    url.searchParams.set('watch', agent.id);
    url.hash = 'terminal';
    try {
      await writeClipboard(url.href);
      setNotice('Link copied');
    } catch { setNotice(url.href); }
  };
  return <div className="cr-watch cr-row" id="terminal" data-wide={wide || undefined}>
    <div className="cr-prose">
      <h3>Watch it work.</h3>
      <p>Follow the run in your terminal or open the private link in Tangle Sandbox. Share the replay without giving anyone access.</p>
      <Editor file={agent.id} clip={clip} step="link" />
      <div className="cr-share">
        <a className={buttonVariants({ size: 'lg' })}
          href={agent.launchHref ?? '/agent/'} data-track="watch-setup" data-cta="watch-setup">Open Sandbox</a>
        <Button variant="outline" size="lg" onClick={share}><Link2 aria-hidden="true" />Share replay</Button>
      </div>
      <span className="cr-notice" role="status">{notice}</span>
    </div>
    <div className="cr-monitor">
      <Recording agent={agent} clip={clip} />
      <Button variant="ghost" size="icon-sm" className="cr-resize" aria-controls="replay-screen" aria-label={resize} title={resize}
        onClick={() => {
          setWide(!wide);
          requestAnimationFrame(() => document.getElementById('replay-screen')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
        }}>
        {wide ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
      </Button>
    </div>
  </div>;
}

// First paint and the no-script fallback use the first sandbox's rendered HTML.
// The actual workbench takes over before the reader reaches the window.
function Poster() {
  return <picture>
    <source media="(max-width: 540px)" srcSet="/images/control-room/midnight-356.jpg" />
    <img src="/images/control-room/midnight-640.jpg" loading="lazy" width="640" height="482" alt="Midnight Broth, the first design" />
  </picture>;
}

function SandboxView() {
  const [index, select] = useState('0');
  const product = useRef<HTMLDivElement>(null);
  const [code, setCode] = useState(false);
  const [near, setNear] = useState(false);
  const [used, setUsed] = useState(false);
  useEffect(() => {
    // Avoid running the preview's JavaScript in the background. Once someone
    // uses it, keep their file, scroll position and preview state intact.
    if (used) return;
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '500px' });
    observer.observe(product.current!);
    return () => observer.disconnect();
  }, [used]);
  const run = designs.runs[Number(index)];
  return <article id="site-versions" className="cr-row cr-versions">
    <div className="cr-prose">
      <h3>Open the work in Tangle Sandbox.</h3>
      <p>Start {designs.runs.length} sandboxes at once. Give Claude Code the same brief in each, then compare the designs and their HTML.</p>
      <blockquote>{designs.prompt}</blockquote>
      <Editor file="site-versions" clip={{ typescript, python }} step="designs" />
    </div>
    <div className="cr-product" ref={product} onFocus={() => setUsed(true)} onPointerEnter={() => setUsed(true)}>
      <div className="cr-toolbox">
        <span className="cr-logo"><img src="/images/providers/price/tangle-knot.svg" width="26" height="26" alt="Tangle" /><strong>Sandbox</strong></span>
        <SegmentedControl aria-label="Design" value={index} onValueChange={select} options={designs.runs.map((_, i) =>
          ({ value: String(i), label: String(i + 1) }))} />
        <Button variant="outline" size="sm" aria-controls="file-panel" aria-label={code ? 'Preview' : 'Code'} onClick={() => setCode(!code)}>
          {code ? <Globe aria-hidden="true" /> : <Code2 aria-hidden="true" />}
          <span className="cr-mode-text">{code ? 'Preview' : 'Code'}</span>
        </Button>
      </div>
      <div className="cr-browser" id="file-panel" role="region" aria-label={code ? 'Design source' : 'Design preview'}>
        <Suspense fallback={<Poster />}>
          {near || used ? <Workbench id={run.id} html={run.html} code={code} /> : <Poster />}
        </Suspense>
      </div>
      <div className="cr-product-foot">
        <span>{run.sandboxId}</span>
        <a href={'/preview/broth/' + run.id + '/'} target="_blank" rel="noopener" data-cta="design-open">Open design ↗</a>
      </div>
    </div>
  </article>;
}

export default function Workflow({ harnesses }: { harnesses: Harness[] }) {
  const { agents, active, choose, opening } = useProfile(harnesses);
  const clip = story[active.id];
  useEffect(() => {
    if (new URL(location.href).searchParams.has('watch') && location.hash === '#terminal') {
      requestAnimationFrame(() => {
        const target = matchMedia('(max-width: 979px)').matches ? 'replay-screen' : 'terminal';
        document.getElementById(target)?.scrollIntoView({ block: 'center', behavior: 'instant' });
      });
    }
  }, []);
  return <div className="cr-story">
    <div className="cr-program" data-opening={opening || undefined}>
      <div className="cr-switch">
        <SegmentedControl aria-label="Agent profile" value={active.id} onValueChange={choose}
          variant="tabs" options={agents.map(h => ({ value: h.id,
            label: <span className="cr-agent"><img src={h.logo} width="26" height="26" alt="" />{h.name}</span>,
          }))} />
      </div>
      <div className="cr-row cr-first">
        <div className="cr-prose">
          <h3>Give {active.name} your skills.</h3>
          <p>Save your model, instructions and skills in a profile. Reuse it on every new machine.</p>
        </div>
        <Editor file={active.id} clip={clip} step="profile" />
      </div>
      <Patch back />
      <div className="cr-row cr-reverse">
        <div className="cr-prose">
          <h3>Set a sandbox budget.</h3>
          <p>This example limits the sandbox to 10¢ and 15 minutes. Give it only the secrets it needs.</p>
        </div>
        <Editor file={active.id} clip={clip} step="sandbox" />
      </div>
      <Patch />
      <div className="cr-row">
        <div className="cr-prose">
          <h3>{taskNames[active.id]}.</h3>
          <p>Start {active.name} with your prompt in the sandbox. Keep the session ID so you can reconnect to the same terminal.</p>
        </div>
        <Editor file={active.id} clip={clip} step="run" />
      </div>
      <Patch back />
      <Watch key={active.id} agent={active} clip={clip} />
    </div>
    <Patch back />
    <SandboxView />
  </div>;
}
