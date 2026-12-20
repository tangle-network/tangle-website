import { useEffect, useMemo, useState } from 'react';
import { Button } from '@tangle-network/ui/primitives';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import {
  ProgramEditor, RunFanout, TerminalStage, useRunClock,
  type AgentRun, type CodeLanguage,
} from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { Link2 } from 'lucide-react';

const tasks: Record<string, string> = {
  codex: 'Ship time travel', prime: 'Fix a microwave', 'claude-code': 'Build a company',
  opencode: 'Make perfect toast', pi: 'Center a div', hermes: 'Find the last digit of π',
};

function runFor(agent: Harness): AgentRun {
  const clip = story[agent.id];
  return {
    id: agent.id, agent: { ...agent, model: { name: clip.model } }, startMs: 0,
    sandboxId: clip.sandboxId, lastLine: tasks[agent.id],
    terminal: { kind: 'cast', src: clip.cast },
  };
}

// These are independent recorded tasks, not scores. The bar indicates activity only.
// Keep the clock local to the screen so none of the editors rerender on a frame.
function Screening({ run }: { run: AgentRun }) {
  const { ref, clockMs } = useRunClock<HTMLDivElement>({ endMs: story[run.id].durationMs });
  return <div className="screening" ref={ref}>
    <TerminalStage sandbox="tangle" runs={[run]} clock={false} clockMs={clockMs} />
  </div>;
}

const scenes = [
  { id: 'profile', cue: ['const profile:', 'profile ='], line: 'Give it your skills.' },
  { id: 'box', cue: ['const box =', 'box = Sandbox'], line: 'Set a budget for the sandbox.' },
  { id: 'run', cue: ['const sessionId', 'tui = box.session'], line: 'Send the prompt.' },
  { id: 'watch', cue: ['console.log("Watch it live', '"Watch it live'], line: 'Watch it live.' },
] as const;

// Each window opens the original, typechecked file at a different line. Copy always
// gets the complete program, including imports, credentials setup and cleanup.
function program(id: string, clip: StoryClip, lang: CodeLanguage, marker: string) {
  const source = clip[lang];
  const line = source.split('\n').findIndex((s) => s.includes(marker));
  if (line < 0) throw new Error(`No ${marker} in ${id} (${lang})`);
  return { source, filename: id + (lang === 'typescript' ? '.mts' : '.py'), focusLine: line + 1 };
}

function Share({ id }: { id: string }) {
  const [label, setLabel] = useState('Copy replay link');
  const feedback = useMemo(() => createCopyFeedback(({ copied, status, pending }) => {
    setLabel(pending ? 'Copying…' : copied ? 'Link copied' : status ? 'Copy failed' : 'Copy replay link');
  }), []);
  useEffect(() => () => feedback.dispose(), [feedback]);
  const copy = () => {
    const url = new URL('/', location.origin);
    url.searchParams.set('watch', id);
    url.hash = 'terminal';
    void feedback.copy(url.href);
  };
  return <Button variant="outline" size="lg" onClick={copy}><Link2 aria-hidden="true" /> <span role="status">{label}</span></Button>;
}

export default function FilmAgents({ harnesses }: { harnesses: Harness[] }) {
  const agents = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id))
    .filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const runs = useMemo(() => agents.map(runFor), [agents]);
  const [selected, setSelected] = useState('codex');
  const active = agents.find(h => h.id === selected) ?? agents[0];
  const clip = story[active.id];
  useEffect(() => {
    const watch = new URLSearchParams(location.search).get('watch');
    if (watch && agents.some(h => h.id === watch)) setSelected(watch);
  }, [agents]);
  const others = harnesses.filter(h => !story[h.id]);

  return <>
    <section id="agents" className="exchange" aria-labelledby="agents-title" data-cta-placement="agents">
      <div className="site-wrap">
        <div className="casting" data-circuit="">
          <h2 id="agents-title" className="scene-title">Bring the agent you already use.</h2>
          <RunFanout task={{ text: clip.prompt }} runs={runs} clockMs={0} clock={false}
            activeId={active.id} pinnedId={active.id} onSelect={setSelected} />
        </div>
        <div id="terminal">
          <Screening key={active.id} run={runs.find(r => r.id === active.id)!} />
          <div className="screen-actions">
            <a href={active.launchHref ?? '/agent/'} className="mk-btn mk-primary" data-track="agent-setup" data-cta="agent-setup">
              Set up {active.name}
            </a>
            <Share key={active.id} id={active.id} />
          </div>
        </div>
        <ul className="supporting" aria-label="Other agents on Tangle">
          {others.map(h => <li key={h.id}>
            <a href={h.launchHref ?? '/agent/'} data-track={`agent-other:${h.id}`}>
              <img src={h.logo} alt="" width="28" height="28" loading="lazy" />{h.name}
            </a>
          </li>)}
        </ul>
      </div>
    </section>

    <section id="program" aria-label={active.name + ' program'} className="program">
      <div className="site-wrap">
        {scenes.map(({ id, line, cue }, index) =>
          <article key={id} className="sequence" id={id} aria-labelledby={id + '-title'}>
            <div className="dialogue">
              <h2 className="scene-title" id={id + '-title'}>{index === 0 ? `Give ${active.name} your skills.` : line}</h2>
              {id === 'watch' && <>
                <p>The program prints a private link to your terminal in Sandbox.</p>
                <a className="mk-btn mk-primary" href="#terminal">Watch {active.name} work</a>
              </>}
            </div>
            <div className="window">
              <ProgramEditor key={active.id} initialLanguage={active.id === 'prime' ? 'python' : 'typescript'} programs={{
                typescript: program(active.id, clip, 'typescript', cue[0]),
                python: program(active.id, clip, 'python', cue[1]),
              }} install={index === 0 ? STORY_INSTALL : undefined} />
            </div>
          </article>)}
      </div>
    </section>
  </>;
}
