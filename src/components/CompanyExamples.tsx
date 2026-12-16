import { ExampleWorkbench, type ExampleSubject } from '@tangle-network/ui/marketing';
import {
  Button, DropdownMenu, DropdownMenuContent,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';
import { useEffect, useRef, useState } from 'react';
import './company-examples.css';

// `subjects` is the page's shell: every topic and title, and the opening example in full apart from its recorded
// steps. `src` is the full set (src/data/examples.ts homeExamples), fetched as the editor starts; a choice made
// before it arrives waits for it.
interface Props { subjects: ExampleSubject[]; initial: string; src: string }

const introductions: Record<string, { title: string; description: string; link: string; path: string }> = {
  sandboxes: {
    title: 'Give each agent its own machine.',
    description: 'A Linux sandbox with a shell, git and the agent installed. Stop it and it bills nothing; resume it and every file is still there.',
    link: 'Sandbox SDK reference', path: 'sandbox/sdk-typescript',
  },
  router: {
    title: 'Call any model in the catalog with one key.',
    description: 'Router is OpenAI-compatible, so your SDK only needs a new base URL. A request can require zero data retention or run on your own provider key.',
    link: 'Router quickstart', path: 'gateway/getting-started',
  },
  evals: {
    title: 'Test a prompt or model change before you ship it.',
    description: 'Run the shipped and the new version on the same cases with the same judge. The regression gate fails CI when the new one scores lower.',
    link: 'Evaluation guide', path: 'sandbox/evaluation',
  },
  products: {
    title: 'Give each of your customers their own agent.',
    description: 'Each customer gets a sandbox that keeps their files and conversation between visits. Every turn reports its cost, so you can bill for it.',
    link: 'Agent app examples', path: 'sandbox/examples/products',
  },
  fleets: {
    title: 'Run many agents under one budget.',
    description: 'Shard a test suite or give each agent one package. Tangle refuses any charge past the budget, mid-turn included.',
    link: 'Fleet guide', path: 'sandbox/agents-fleet',
  },
  runtime: {
    title: 'Run the same agent on another cloud.',
    description: 'Keep the agent and the task, and change the provider to E2B, Daytona, Boat or ComputeSDK.',
    link: 'Provider guide', path: 'sandbox/other-providers',
  },
};

function Picker({ label, value, options, choose }: {
  label: string; value: string; options: { id: string; label: string }[]; choose: (value: string) => void;
}) {
  const current = options.find(item => item.id === value);
  const [open, setOpen] = useState(false);
  return <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
    <DropdownMenuTrigger asChild
      // A touch release can land on a menu item when Radix opens the menu on pointer-down.
      onPointerDownCapture={event => { if (event.button === 0 && !event.ctrlKey) event.stopPropagation(); }}
      onClick={() => setOpen(value => !value)}><Button variant="outline" aria-label={`${label}, ${current?.label}`}>
      <span>{current?.label}</span><span aria-hidden="true">▾</span>
    </Button></DropdownMenuTrigger>
    <DropdownMenuContent align="start" sideOffset={4} className="ce-menu" aria-label={label}>
      <DropdownMenuRadioGroup value={value}>
        {options.map(item => (
          <DropdownMenuRadioItem className="ce-option" value={item.id} key={item.id} onSelect={() => choose(item.id)}>
            {item.label}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuContent>
  </DropdownMenu>;
}

export default function CompanyExamples({ subjects: shell, initial, src }: Props) {
  const [full, setFull] = useState<ExampleSubject[] | null>(null);
  const subjects = full ?? shell;
  const pending = useRef<Promise<ExampleSubject[]> | null>(null), loaded = useRef(false);
  const load = () => pending.current ??= fetch(src)
    .then(res => { if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`); return res.json() as Promise<ExampleSubject[]>; })
    .then(list => { loaded.current = true; setFull(list); return list; })
    .catch(error => { pending.current = null; throw error; });
  const [ready, setReady] = useState(false);
  const [selection, setSelection] = useState(initial);
  const [entry, setEntry] = useState({ revision: 0, play: false });
  const [topic] = selection.split('/');
  const subject = subjects.find(item => item.id === topic) ?? subjects[0];
  const intro = introductions[subject.id];
  useEffect(() => {
    // The shell lists every example, so a deep link is checked at once; only one past the opening example waits.
    const linked = () => {
      const value = new URL(window.location.href).searchParams.get('example');
      return value && shell.some(s => s.ideas.some(i => `${s.id}/${i.id}` === value)) ? value : initial;
    };
    const read = () => {
      const key = linked();
      if (key === initial || loaded.current) setSelection(key);
      else load().then(() => setSelection(key), () => {});
    };
    const restore = () => {
      read();
      setEntry(previous => ({ revision: previous.revision + 1, play: false }));
    };
    read();
    load().catch(() => {});
    setReady(true);
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [initial, shell]);

  // Resolves once the chosen example's data is here; false when the full set could not load.
  const ensure = async (key: string) => {
    if (key === initial || loaded.current) return true;
    try { await load(); return true; } catch { return false; }
  };
  async function choose(key: string) {
    if (!await ensure(key)) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('example') !== key) {
      url.searchParams.set('example', key);
      window.history.pushState(window.history.state, '', url);
    }
    setSelection(key);
  }
  async function chooseSubject(id: string) {
    const next = subjects.find(item => item.id === id);
    if (!next) return;
    const key = initial.startsWith(id + '/') ? initial : `${id}/${next.ideas[0].id}`;
    if (!await ensure(key)) return;
    setEntry(previous => ({ revision: previous.revision + 1, play: true }));
    await choose(key);
  }
  return <fieldset className="company-examples" aria-label="Code examples" aria-busy={!ready} disabled={!ready}>
    <header className="quickstart-heading">
      <h2 id="quickstart-title">{intro.title}</h2>
      <div>
        <p>{intro.description}</p>
        <a className="quickstart-link" href={`https://docs.tangle.tools/${intro.path}`}>{intro.link} <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <nav className="ce-topics" aria-label="Example topics">
      {subjects.map(item => <Button variant="ghost" size="sm" type="button" key={item.id} aria-pressed={item.id === subject.id} onClick={() => void chooseSubject(item.id)}>{item.label}</Button>)}
    </nav>
    <div className="ce-pickers">
      <Picker label="Topic" value={subject.id} options={subjects} choose={id => void chooseSubject(id)} />
    </div>
    <ExampleWorkbench
      key={entry.revision}
      subjects={[subject]}
      value={selection}
      initial={initial}
      onSelect={key => void choose(key)}
      playOnView
      playOnSelect={entry.play}
      showReceipt={false}
    />
  </fieldset>;
}
