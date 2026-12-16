import { ExampleWorkbench, type ExampleSubject } from '@tangle-network/ui/marketing';
import {
  Button, DropdownMenu, DropdownMenuContent,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';
import { useCallback, useEffect, useRef, useState } from 'react';
import './company-examples.css';

// `subjects` is the page's shell: every topic and title, and the opening example in full apart from its recorded
// steps. `src` is the full set (src/data/examples.ts homeExamples), fetched as the editor starts; a choice made
// before it arrives waits for it.
interface Props {
  subjects: ExampleSubject[];
  initial: string;
  src: string;
  result?: { tests: number; patch: string; duration: number; cost: number | null; timeline?: string };
}
type Choice = { key: string; action: 'topic' | 'example' | 'history' };

const introductions: Record<string, { title: string; description: string; link: string; path: string }> = {
  sandboxes: {
    title: 'Run code in a fresh sandbox.',
    description: 'Run a command, open a browser or let a coding agent work on a copy of your repo.',
    link: 'Sandbox SDK reference', path: 'sandbox/sdk-typescript',
  },
  integrations: {
    title: 'Start agents from your product.',
    description: 'A webhook starts a workflow, an agent works in its own sandbox, and the result goes back through accounts connected on the Hub.',
    link: 'Workflows guide', path: 'sandbox/workflows',
  },
  router: {
    title: 'Switch models with one API key.',
    description: 'Point your OpenAI SDK at Tangle Router. Choose a model for each request and track the cost in one place.',
    link: 'Router quickstart', path: 'gateway/getting-started',
  },
  evals: {
    title: 'Compare two agents on the same task.',
    description: 'Run the same test cases against both versions. See which answers got better and which got worse.',
    link: 'Evaluation guide', path: 'sandbox/evaluation',
  },
  products: {
    title: 'Build an agent for each customer.',
    description: 'Keep files and conversations separate. When a customer returns, their agent can continue the work.',
    link: 'Agent app examples', path: 'sandbox/examples/products',
  },
  fleets: {
    title: 'Split a job across agents.',
    description: 'Run test suites in parallel or assign each agent a package. Set one spending limit for the whole job.',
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

export default function CompanyExamples({ subjects: shell, initial, src, result }: Props) {
  const [full, setFull] = useState<ExampleSubject[] | null>(null);
  const subjects = full ?? shell;
  const [ready, setReady] = useState(false);
  const [selection, setSelection] = useState(initial);
  const [entry, setEntry] = useState({ revision: 0, play: false });
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<Choice | null>(null);
  const request = useRef<Promise<void> | null>(null);
  const latest = useRef(0);
  const loaded = useRef(false);

  // The first example is usable immediately. Share one fetch across choices, with a fresh request on retry.
  const load = useCallback(() => request.current ??= fetch(src, { signal: AbortSignal.timeout(15000) })
    .then(async response => {
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data: ExampleSubject[] = await response.json();
      if (!Array.isArray(data) || !data.length) throw new Error('Missing examples');
      loaded.current = true;
      setFull(data);
    }).catch(error => { request.current = null; throw error; }), [src]);

  const choose = useCallback(async (choice: Choice) => {
    const id = ++latest.current;
    const { key, action } = choice;
    setFailed(null);
    const wait = key !== initial && !loaded.current;
    setLoading(wait);
    if (wait) {
      try { await load(); }
      catch {
        if (id === latest.current) { setLoading(false); setFailed(choice); }
        return;
      }
    }
    if (id !== latest.current) return;
    setLoading(false);
    if (action !== 'history') {
      const url = new URL(window.location.href);
      if (url.searchParams.get('example') !== key || url.hash === '#ralph-loop') {
        if (url.hash === '#ralph-loop') url.hash = 'quickstart';
        url.searchParams.set('example', key);
        window.history.pushState(window.history.state, '', url);
      }
    }
    if (action !== 'example') {
      setEntry(previous => ({ revision: previous.revision + 1, play: action === 'topic' }));
    }
    setSelection(key);
  }, [initial, load]);

  useEffect(() => {
    const restore = (event?: PopStateEvent) => {
      const value = new URL(window.location.href).searchParams.get('example');
      const key = value && shell.some(s => s.ideas.some(i => `${s.id}/${i.id}` === value)) ? value : initial;
      if (event || key !== initial) void choose({ key, action: 'history' });
      // A background failure must leave the opening example usable. A requested choice offers a retry.
      if (key === initial) void load().catch(() => {});
    };
    restore();
    setReady(true);
    window.addEventListener('popstate', restore);
    return () => { ++latest.current; window.removeEventListener('popstate', restore); };
  }, [initial, shell, choose, load]);

  function chooseSubject(id: string) {
    const next = subjects.find(item => item.id === id);
    if (!next) return;
    const key = initial.startsWith(id + '/') ? initial : `${id}/${next.ideas[0].id}`;
    void choose({ key, action: 'topic' });
  }
  const [topic] = selection.split('/');
  const subject = subjects.find(item => item.id === topic) ?? subjects[0];
  const intro = introductions[subject.id];
  const fix = selection === 'sandboxes/fix-a-test';
  const sample = fix && result;
  // The patch is output, not an editor control. Inserting it in the fieldset can collapse
  // the workbench in Chromium when a reader switches back to this example.
  return <>
    <fieldset className="company-examples" data-example={selection} aria-label="Code examples" aria-busy={!ready || loading} disabled={!ready}>
      <header className="quickstart-heading">
        <h2 id="quickstart-title">{fix ? 'Fix a failing build.' : intro.title}</h2>
        <div>
          <p>{fix ? 'Claude Code fixes three bugs in a copy of the repo. The script reruns the tests and saves a patch for you to review.' : intro.description}</p>
          <a className="quickstart-link" href={`https://docs.tangle.tools/${intro.path}`}>{intro.link} <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <nav className="ce-topics" aria-label="Example topics">
        {subjects.map(item => <Button variant="ghost" size="sm" type="button" key={item.id} aria-pressed={item.id === subject.id} onClick={() => void chooseSubject(item.id)}>{item.label}</Button>)}
      </nav>
      <div className="ce-pickers">
        <Picker label="Topic" value={subject.id} options={subjects} choose={id => void chooseSubject(id)} />
      </div>
      {loading && <p role="status" className="ce-feedback">Loading example…</p>}
      {failed && <div className="ce-feedback" role="alert">
        That example didn’t load. <Button variant="outline" type="button" size="sm" onClick={() => void choose(failed)}>Try again</Button>
      </div>}
      <ExampleWorkbench
        key={entry.revision}
        subjects={[subject]}
        value={selection}
        initial={initial}
        onSelect={key => void choose({ key, action: 'example' })}
        playOnView
        playOnSelect={entry.play}
        showReceipt={false}
      />
    </fieldset>
    {sample && <div className="ce-result">
      <span><strong>{sample.tests} tests passed</strong> · {sample.duration}-second run
        {sample.cost != null && <> · ${sample.cost.toFixed(2)} for the agent call</>}</span>
      {sample.timeline && <figure className="ce-timeline" aria-label="Where the run's seconds went, with each test run's result"
        dangerouslySetInnerHTML={{ __html: sample.timeline }} />}
      <details>
        <summary>View patch</summary>
        <a download="fix.patch" href={`data:text/plain;charset=utf-8,${encodeURIComponent(sample.patch)}`}>Download fix.patch</a>
        <pre tabIndex={0} aria-label="Changes made by Claude Code"><code>{sample.patch.trimEnd().split('\n').map((line, index) =>
          <span key={index} className={line.startsWith('+') ? 'added' : line.startsWith('-') ? 'removed' : undefined}>{line}{'\n'}</span>
        )}</code></pre>
      </details>
    </div>}
  </>;
}
