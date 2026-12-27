import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import agents from './uses/agents.mts?raw';
import fleet from './uses/fleet.mts?raw';
import key from './uses/key.mts?raw';
import network from './uses/network.mts?raw';
import team from './uses/team.mts?raw';
import './uses.css';

interface Use { id: string; name: string; text: string; alt: string; source?: string; clip?: boolean }
/** What a program does, without the lines above it that make its client. The section before this one shows those. */
const steps = (program: string) => program.slice(program.indexOf('\n\n') + 2);
/** Each picture is the app at work on one job, and each program does what the picture shows. */
const USES: Use[] = [
  { id: 'agents', name: 'Run agents side by side', source: steps(agents), text: 'They share one sandbox and its files. Each has its own chat.', alt: 'One sandbox with a chat each for Claude Code, Codex, OpenCode and Pi, beside the eclipse map they are making' },
  { id: 'fleet', name: 'Run a whole fleet', source: steps(fleet), clip: true, text: 'Each agent gets its own sandbox. Those with a question come first.', alt: 'Sandboxes at work on the eclipse map. Two of them have a question, with the answers as buttons' },
  { id: 'network', name: 'Choose what it can reach', source: steps(network), clip: true, text: 'It was refused a site it needs. Allow that one site, or don\u2019t.', alt: 'The network rules of a sandbox. One refused site has an Allow button' },
  { id: 'key', name: 'Give it a key', source: steps(key), text: 'Save it once, then tick it when you start a sandbox. Name the sites it is for and the sandbox only sees a placeholder.', alt: 'The New sandbox screen with saved keys to tick and a team to share with' },
  { id: 'team', name: 'Share it with your team', source: steps(team), text: 'Members can run it. Viewers can only look.', alt: 'The team page, with an owner, an admin, a member and a viewer, and the menu that changes a role' },
  { id: 'watch', name: 'Send a link to watch', text: 'Whoever opens it sees the terminal live. They need no account and cannot type.', alt: 'A shared page with an agent\u2019s terminal, marked watch only and live' },
];
const LINES = Math.max(...USES.map(({ source }) => source?.trim().split('\n').length ?? 0));
const at = (id: string, end: string) => `/images/sandbox/use-${id}${end}`;

/** What people do with more than one agent: choose one, and see the app's own screen for it and the code that does the same. */
export default function Uses({ children }: { /** The commands for a link to watch. */ children?: ReactNode }) {
  const [open, setOpen] = useState(USES[0].id);
  const [others, setOthers] = useState(false); // the other pictures load once the first is up, so a choice answers at once
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { const soon = setTimeout(() => setOthers(true), 900); return () => clearTimeout(soon); }, []);
  const choose = (id: string, button: HTMLElement) => {
    setOpen(id);
    const list = row.current!; // on a phone the names are one row: bring the chosen one into view, and nothing else
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: button.offsetLeft - 24, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const now = USES.find(({ id }) => id === open)!;
  return (
    <div className="uses">
      <div ref={row} className="uses-names" role="group" aria-label="What to do with it">
        {USES.map(({ id, name, text }) => (
          <button key={id} type="button" aria-pressed={id === open} onClick={(e) => choose(id, e.currentTarget)}><b>{name}</b>{id === open && <span>{text}</span>}</button>
        ))}
      </div>
      <div className="uses-open">
        <p>{now.text}</p>
        <div className="uses-screen">
          {USES.filter(({ id }) => others || id === open).map(({ id, alt, clip }) => (
            <div key={id} data-open={id === open}>
              <picture>
                <source media="(max-width: 860px)" srcSet={at(id, '-390.webp')} width="780" height="1040" />
                <img src={at(id, '.webp')} alt={alt} width="1780" height="1120" loading="lazy" decoding="async" />
              </picture>
              {clip && id === open && <video src={at(id, '.webm')} width="1780" height="1120" autoPlay muted playsInline aria-hidden="true" />}
            </div>
          ))}
        </div>
        <div className="uses-code" style={{ '--sc-editor-height': `${LINES * 22.4 + 24}px` } as React.CSSProperties}>
          {now.source ? <ProgramEditor key={open} programs={{ typescript: { source: now.source, filename: `${open}.mts` } }} /> : null}
          <div className="uses-commands" hidden={!!now.source}>{children}</div>
        </div>
      </div>
    </div>
  );
}
