import { lazy, Suspense, useEffect, useState } from 'react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { ProgramEditor, TerminalStage, Wire, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { Link2 } from 'lucide-react';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import designs from '../../data/midnight-broth.json';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';

const Workbench = lazy(() => import('@tangle-network/sandbox-ui/workbench')
  .then((m) => ({ default: m.SandboxArtifactPane })));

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

function Watch({ agent, clip }: { agent: Harness; clip: StoryClip }) {
  const { ref, clockMs } = useRunClock({ endMs: clip.durationMs });
  const [notice, setNotice] = useState('');
  const run: AgentRun = {
    id: agent.id, agent: { ...agent, model: { name: clip.model } }, sandboxId: clip.sandboxId,
    startMs: 0, endMs: clip.durationMs, status: 'working',
    terminal: { kind: 'cast', src: clip.cast },
  };
  const share = async () => {
    const url = new URL('/', location.origin);
    url.searchParams.set('watch', agent.id);
    url.hash = 'terminal';
    try {
      await writeClipboard(url.href);
      setNotice('Link copied');
    } catch { setNotice(url.href); }
  };
  return <div className="cr-watch cr-row" id="terminal">
    <div className="cr-prose">
      <h3>Watch from your terminal.</h3>
      <p>The same session opens in your browser. Use the link your program prints while you’re signed in to Tangle.</p>
      <Editor file={agent.id} clip={clip} step="link" />
      <div className="cr-share">
        <a className="mk-btn mk-primary" href={agent.launchHref ?? '/agent/'} data-track="watch-setup" data-cta="watch-setup">Open Sandbox</a>
        <Button variant="outline" size="lg" onClick={share}><Link2 aria-hidden="true" />Share replay</Button>
      </div>
      <span className="cr-notice" role="status">{notice}</span>
    </div>
    <div className="cr-tui" ref={ref}>
      <TerminalStage runs={[run]} clockMs={clockMs} clock={false} sandbox="tangle" />
    </div>
  </div>;
}

function SandboxView() {
  const [index, select] = useState('0');
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(location.origin), []);
  const run = designs.runs[Number(index)];
  return <article id="site-versions" className="cr-row cr-versions">
    <div className="cr-prose">
      <h3>Open the work in Tangle Sandbox.</h3>
      <p>Send the same brief to {designs.runs.length} sandboxes in parallel. Each agent writes its own page so you can try every design.</p>
      <blockquote>{designs.prompt}</blockquote>
      <Editor file="site-versions" clip={{ typescript, python }} step="designs" />
    </div>
    <div className="cr-product">
      <div className="cr-toolbox">
        <img src="/images/providers/price/tangle-knot.svg" width="26" height="26" alt="" />
        <strong>Sandbox</strong>
        <SegmentedControl aria-label="Design" value={index} onValueChange={select} options={designs.runs.map((_, i) =>
          ({ value: String(i), label: String(i + 1) }))} />
      </div>
      <div className="cr-browser">
        <Suspense fallback={<p>Opening preview…</p>}>
          {origin && <Workbench key={run.id} artifact={{ id: run.id, path: 'site/index.html', filename: 'index.html', content: run.html }}
            showTree={false} previewUrl={origin + '/preview/broth/' + run.id + '/'} defaultView="preview" />}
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
  const [id, setId] = useState('codex');
  const agents = STORY_ORDER.map((key) => harnesses.find((h) => h.id === key)).filter((h): h is Harness => !!h);
  const active = agents.find((h) => h.id === id) ?? agents[0];
  const clip = story[active.id];
  useEffect(() => {
    const chosen = new URL(location.href).searchParams.get('watch');
    if (chosen && STORY_ORDER.includes(chosen)) setId(chosen);
  }, []);
  return <div className="cr-story">
    <SegmentedControl aria-label="Agent profile" value={active.id} onValueChange={setId}
      variant="tabs" options={agents.map(h => ({ value: h.id,
        label: <span className="cr-agent"><img src={h.logo} width="26" height="26" alt="" />{h.name}</span>,
      }))} />
    <div className="cr-row cr-first">
      <div className="cr-prose">
        <h3>Bring your skills.</h3>
        <p>Save your model, instructions and skills in a profile. Reuse it on every new machine.</p>
      </div>
      <Editor file={active.id} clip={clip} step="profile" />
    </div>
    <Patch back />
    <div className="cr-row cr-reverse">
      <div className="cr-prose">
        <h3>Give it a sandbox.</h3>
        <p>Set how much the agent can spend and how long the machine can run. Choose which secrets it can use.</p>
      </div>
      <Editor file={active.id} clip={clip} step="sandbox" />
    </div>
    <Patch />
    <div className="cr-row">
      <div className="cr-prose">
        <h3>Start the run.</h3>
        <blockquote>{clip.prompt}</blockquote>
      </div>
      <Editor file={active.id} clip={clip} step="run" />
    </div>
    <Patch back />
    <Watch key={active.id} agent={active} clip={clip} />
    <Patch back />
    <SandboxView />
  </div>;
}
