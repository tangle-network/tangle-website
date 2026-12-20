import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, Check, Copy, Link, Terminal } from 'lucide-react';
import { TerminalReplay } from '@tangle-network/ui/marketing';
import { AgentRunCard, ProgramEditor, TerminalStage, terminalTheme, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { Button } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { story, STORY_INSTALL, STORY_ORDER, type StoryClip } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

const topics: Record<string, string> = {
  codex: 'Ship time travel',
  prime: 'Fix a microwave',
  'claude-code': 'Build a company',
  opencode: 'Perfect the toast',
  pi: 'Center a div',
  hermes: 'Find π’s last digit',
};

function CopyAction({ label, text }: { label: string; text: () => string }) {
  const [state, setState] = useState('');
  useEffect(() => {
    if (!state) return;
    const timer = setTimeout(() => setState(''), 2000);
    return () => clearTimeout(timer);
  }, [state]);
  return <Button type="button" size={label.includes('link') ? 'lg' : 'md'} variant="outline" onClick={async () => {
    try { await writeClipboard(text()); setState('Copied'); }
    catch { setState('Copy failed'); }
  }}>
    {state === 'Copied' ? <Check aria-hidden="true" /> : label.includes('link') ? <Link aria-hidden="true" /> : <Copy aria-hidden="true" />}
    <span aria-live="polite">{state || label}</span>
  </Button>;
}

// Each window is a view into the same checked file. Copy always gets the complete, runnable program.
export function FileView({ file, ts, py, focus, install = false }: {
  file: string; ts: string; py: string; focus: [string, string]; install?: boolean;
}) {
  const program = (source: string, filename: string, match: string) => {
    const focusLine = source.split('\n').findIndex(line => line.includes(match)) + 1;
    if (!focusLine) throw new Error('Missing example line ' + match + ' in ' + filename);
    return { source, filename, focusLine };
  };
  return <ProgramEditor programs={{
    typescript: program(ts, file + '.mts', focus[0]),
    python: program(py, file + '.py', focus[1]),
  }} install={install ? STORY_INSTALL : undefined} />;
}

const stops = [
  { id: 'profile', title: 'Give it your skills.', focus: ['const profile:', 'profile = {'] },
  { id: 'machine', title: 'Create its sandbox.', focus: ['const box =', 'box = Sandbox()'] },
  { id: 'run', title: 'Send the prompt.', focus: ['const tui =', 'tui = box.session'] },
  { id: 'watch', title: 'Open the watch link.', focus: ['console.log("Watch', 'print('] },
] as const;

function Editors({ agent, clip, share, login }: { agent: Harness; clip: StoryClip; share: () => string; login: ReactNode }) {
  const program = useRef<HTMLElement>(null);
  const loginKey = clip.typescript.match(/process\.env\.(\w+_LOGIN)/)?.[1];
  // ProgramEditor owns its language choice. Mirror the selected tab in the other views of this file,
  // including changes from arrow keys. Activating a tab this way leaves keyboard focus in the original.
  useEffect(() => {
    const root = program.current!;
    const observer = new MutationObserver(records => {
      const chosen = records.find(r => (r.target as Element).matches('[role="tab"][aria-selected="true"]'));
      if (!chosen) return;
      const label = chosen.target.textContent;
      root.querySelectorAll<HTMLButtonElement>('[role="tab"][aria-selected="false"]').forEach(tab => {
        if (tab.textContent === label) tab.click();
      });
    });
    observer.observe(root, {subtree: true, attributes: true, attributeFilter: ['aria-selected']});
    return () => observer.disconnect();
  }, []);
  const detail = [
    'Save the model, instructions and skills in a profile. Reuse it on every run.',
    <>Tangle gives the agent its own machine and spending limit.{loginKey && <> The program reads the saved login from <code>{loginKey}</code>.</>}</>,
    'Start an interactive session. You can still type in the terminal while the agent works.',
    'The program prints a link to the live terminal. Open it in the account that started the sandbox.',
  ];
  return <section ref={program} className="ow-code wrap" id="program" aria-labelledby="program-title">
    <div className="ow-code-head ow-copy" data-device="profile">
      <h2 className="display" id="program-title">Run <span><img src={agent.logo} alt="" /> {agent.name}</span> from code.</h2>
      <p>Sign in to Tangle. Copy the full program from any step.</p>
      {login}
    </div>
    {stops.map(({id, title, focus}, index) => <article key={id} className="ow-step" id={id} data-bay data-device={id}>
      <div className="ow-copy">
        <h3>{title}</h3>
        <p>{detail[index]}</p>
        {id === 'watch' && <div className="ow-actions">
          <Button size="lg" asChild><a href={agent.launchHref ?? '/agent/'} data-track="agent-setup" data-cta="agent-setup">
            Set up {agent.name}
          </a></Button>
          <CopyAction key={agent.id} label="Copy replay link" text={share} />
        </div>}
      </div>
      <div className="ow-editor" data-plug={id}>
        <FileView file={agent.id} ts={clip.typescript} py={clip.python} focus={[...focus]} install={id === 'profile'} />
      </div>
    </article>)}
  </section>;
}

function Console({ agent, clip }: { agent: Harness; clip: StoryClip }) {
  const {ref, clockMs} = useRunClock<HTMLDivElement>({endMs: clip.durationMs, holdMs: 2500});
  const run: AgentRun = { id: agent.id, agent: { ...agent, model: {name: clip.model} },
    sandboxId: clip.sandboxId, startMs: 0, status: 'working', terminal: {
      kind: 'live',
      node: <TerminalReplay src={clip.cast} title={agent.name + ' in ' + clip.sandboxId}
        readable positionMs={clockMs} revealText={clockMs < 5000 ? 'Use your' : undefined} theme={terminalTheme} />,
    } };
  return <div ref={ref} className="ow-terminal" data-plug="console">
    <TerminalStage runs={[run]} clockMs={clockMs} sandbox="tangle" clock={false} />
  </div>;
}

export default function Story({ harnesses, children, login }: { harnesses: Harness[]; children: ReactNode; login?: ReactNode }) {
  const agents = STORY_ORDER.map(id => harnesses.find(h => h.id === id)).filter((h): h is Harness => !!h);
  const others = harnesses.filter(h => !story[h.id]);
  const [id, setId] = useState('codex');
  const agent = agents.find(a => a.id === id) ?? agents[0];
  const clip = story[agent.id];
  const select = (next: string) => {
    setId(next);
    // A shared replay may already contain an agent. Keep that bookmark in sync with the card.
    const url = new URL(location.href);
    if (url.searchParams.has('agent')) {
      url.searchParams.set('agent', next);
      history.replaceState(history.state, '', url);
    }
  };
  const share = () => {
    const url = new URL('/', location.href);
    url.searchParams.set('agent', agent.id);
    url.hash = 'terminal';
    return url.href;
  };
  useEffect(() => {
    const fromLink = () => {
      const selected = new URLSearchParams(location.search).get('agent');
      if (selected && STORY_ORDER.includes(selected)) setId(selected);
    };
    const reset = () => {
      const url = new URL(location.href);
      if (url.searchParams.has('agent')) {
        url.searchParams.delete('agent');
        history.replaceState(history.state, '', url);
      }
      setId('codex');
    };
    fromLink();
    const jack = document.querySelector('.ow-jack');
    jack?.addEventListener('click', reset);
    window.addEventListener('popstate', fromLink);
    return () => {
      jack?.removeEventListener('click', reset);
      window.removeEventListener('popstate', fromLink);
    };
  }, []);
  return <>
    <section className="ow-agents wrap" id="agents" data-cta-placement="agents" aria-labelledby="agents-title">
      <div className="ow-brief" data-bay data-device="task">
        <h2 id="agents-title" className="display">Bring the agent you already use.</h2>
        <div className="sr-ticket sr-fan ow-ticket" data-plug="task">
          <div className="ow-ticket-head">
            <strong><img src={agent.logo} width="26" height="26" alt="" />Task for {agent.name}</strong>
            <CopyAction key={agent.id} label="Copy" text={() => clip.prompt} />
          </div>
          <p aria-live="polite">{clip.prompt}</p>
        </div>
      </div>
      <div className="ow-cards" role="group" aria-label="Choose a coding agent" data-bay>
        {agents.map(a => <div key={a.id} ref={node => {
          // AgentRunCard's clock flag currently hides the visible clock only.
          const button = node?.querySelector('button');
          if (button) {
            button.removeAttribute('title');
            button.setAttribute('aria-label', [a.name, topics[a.id], 'Tangle ' + story[a.id].sandboxId].join(', '));
          }
        }} data-plug={a.id} data-device={a.id} data-agent={a.id} data-chosen={a.id === agent.id || undefined}>
          <AgentRunCard agent={a} sandboxId={story[a.id].sandboxId} status="working" elapsedMs={0} clock={false} sandbox={false}
            selected={a.id === agent.id} pinned={a.id === agent.id} lastLine={topics[a.id]} onSelect={() => select(a.id)} />
        </div>)}
      </div>
      <article className="ow-product ow-tui" id="terminal" data-bay data-device="console">
        <div className="ow-copy">
          <h3>Watch in your terminal.</h3>
          <p>Close your laptop. {agent.name} keeps working on Tangle. Pick up the same session when you reconnect.</p>
          <a className="mk-btn mk-ghost" href="#program"><Terminal size={18} aria-hidden="true" /> See the code <ArrowDown size={16} aria-hidden="true" /></a>
          {others.length > 0 && <ul className="ow-others" aria-label="Set up another coding agent">
            {others.map(h => <li key={h.id}>
              <a href={h.launchHref ?? '/agent/'} data-track={'agent-other:' + h.id} aria-label={'Set up ' + h.name} title={h.name}>
                <img width="24" height="24" alt={h.name} src={h.logo} loading="lazy" />
              </a>
            </li>)}
          </ul>}
        </div>
        <Console key={agent.id} agent={agent} clip={clip} />
      </article>
    </section>
    <div className="daylight">{children}<Editors login={login} agent={agent} clip={clip} share={share} /></div>
  </>;
}
