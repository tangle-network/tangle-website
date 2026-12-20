import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import {
  ProgramEditor, RunFanout,
  type AgentRun, type CodeLanguage,
} from '@tangle-network/ui/story';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import { Link2 } from 'lucide-react';
import Screening from './Screening';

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

const scenes = [
  { id: 'profile', cue: ['const profile:', 'profile ='], line: '' },
  { id: 'box', cue: ['const box =', 'box = Sandbox'], line: 'Set a budget for the sandbox.' },
  { id: 'run', cue: ['initialPrompt:', 'initial_prompt='], line: 'Send the prompt.' },
  { id: 'watch', cue: ['console.log("Watch it live', '"Watch it live'], line: 'Open the terminal.' },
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
  return <Button variant="outline" size="display" onClick={copy}><Link2 aria-hidden="true" /> <span role="status">{label}</span></Button>;
}

export default function FilmAgents({ harnesses }: { harnesses: Harness[] }) {
  const agents = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id))
    .filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const runs = useMemo(() => agents.map(runFor), [agents]);
  const casting = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // RunFanout hides the timer visually but still includes it in its tooltip.
    // Let each button announce its visible agent, sandbox and task instead.
    const group = casting.current?.querySelector('.sr-fan-row');
    group?.setAttribute('aria-label', 'Agent recordings');
    group?.querySelectorAll('.sr-card').forEach(card => {
      card.removeAttribute('title');
      card.removeAttribute('aria-label');
    });
  }, [runs]);
  const [selected, setSelected] = useState('codex');
  const [language, setLanguage] = useState<CodeLanguage>('typescript');
  const active = agents.find(h => h.id === selected) ?? agents[0];
  const clip = story[active.id];
  useEffect(() => {
    const watch = new URLSearchParams(location.search).get('watch');
    if (watch && agents.some(h => h.id === watch)) setSelected(watch);
  }, [agents]);
  const select = (id: string) => {
    setSelected(id);
    const url = new URL(location.href);
    if (url.searchParams.has('watch')) {
      url.searchParams.set('watch', id);
      history.replaceState(history.state, '', url);
    }
    // On a phone the list alone fills the screen. Follow the selected wire
    // to its terminal, where the prompt is repeated above the recording.
    if (matchMedia('(max-width: 700px)').matches) {
      requestAnimationFrame(() => {
        document.getElementById('terminal')?.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      });
    }
  };
  const others = harnesses.filter(h => !story[h.id]);

  return <>
    <section id="agents" className="exchange" aria-labelledby="agents-title" data-cta-placement="agents">
      <div className="site-wrap">
        <div className="casting" data-circuit="" ref={casting}>
          <h2 id="agents-title" className="scene-title">Bring the agent you already use.</h2>
          <RunFanout task={{ text: clip.prompt }} runs={runs} clockMs={0} clock={false}
            activeId={active.id} pinnedId={active.id} onSelect={select} />
        </div>
        <div id="terminal">
          <Screening key={active.id} run={runs.find(r => r.id === active.id)!} duration={clip.durationMs}
            from={1800} prompt={clip.prompt} />
          <div className="screen-actions">
            <a href={active.launchHref ?? '/agent/'} className="mk-btn mk-primary" data-track="agent-setup" data-cta="agent-setup">
              Set up {active.name}
            </a>
            <Share key={active.id} id={active.id} />
          </div>
          <ul className="supporting" aria-label="Other agents on Tangle">
            {others.map(h => <li key={h.id}>
              <a href={h.launchHref ?? '/agent/'} aria-label={`Set up ${h.name}`} data-track={`agent-other:${h.id}`}>
                <img src={h.logo} alt="" width="28" height="28" loading="lazy" />{h.name}
              </a>
            </li>)}
          </ul>
        </div>
      </div>
    </section>

    <section id="program" aria-label={active.name + ' program'} className="program">
      <div className="site-wrap">
        {scenes.map(({ id, line, cue }, index) =>
          <article key={id} className="sequence" id={id} aria-labelledby={id + '-title'}>
            <div className="dialogue">
              <h2 className="scene-title" id={id + '-title'}>{line || `Give ${active.name} your skills.`}</h2>
              {id === 'profile' && <SegmentedControl value={language} aria-label="Program language" size="lg"
                options={[{ value: 'typescript', label: 'TypeScript' }, { value: 'python', label: 'Python' }]}
                onValueChange={value => setLanguage(value === 'python' ? 'python' : 'typescript')} />}
              {id === 'watch' && <>
                <p>The link from Sandbox is private. You can share this replay with anyone.</p>
                <div className="screen-actions">
                  <a className="mk-btn mk-primary" href="#terminal">Watch {active.name}</a>
                  <Share key={active.id} id={active.id} />
                </div>
              </>}
            </div>
            <div className="window">
              <ProgramEditor key={active.id + language} initialLanguage={language} programs={{
                [language]: program(active.id, clip, language, cue[language === 'python' ? 1 : 0]),
              }} install={index === 0 ? STORY_INSTALL : undefined} />
            </div>
          </article>)}
      </div>
    </section>
  </>;
}
