import { ExampleWorkbench, type ExampleSubject } from '@tangle-network/ui/marketing';
import {
  Button, DropdownMenu, DropdownMenuContent,
  DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from '@tangle-network/ui/primitives';
import { useCallback, useEffect, useRef, useState } from 'react';
import './company-examples.css';

// `subjects` is the page's shell: every topic and title, and the opening example in full.
// `src` is the full set (src/data/examples.ts homeExamples), fetched as the editor starts; a choice made
// before it arrives waits for it.
interface Props {
  firstTopup: string;
  subjects: ExampleSubject[];
  initial: string;
  src: string;
}
type Choice = { key: string; action: 'topic' | 'example' | 'history' };

const guides: Record<string, string> = {
  sandboxes: 'sandbox/sdk-typescript',
  integrations: 'sandbox/workflows',
  router: 'gateway/getting-started',
  evals: 'sandbox/evaluation',
  products: 'sandbox/examples/products',
  fleets: 'sandbox/agents-fleet',
  runtime: 'sandbox/other-providers',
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

export default function CompanyExamples({ firstTopup, subjects: shell, initial, src }: Props) {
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
      if (url.searchParams.get('example') !== key) {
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
  const [topic, file] = selection.split('/');
  const subject = subjects.find(item => item.id === topic) ?? subjects[0];
  const sandbox = topic === 'sandboxes';
  const guide = sandbox ? 'SDK guide' : 'Guide';
  return (
    <fieldset className="company-examples" data-example={selection} aria-label="Code examples" aria-busy={!ready || loading} disabled={!ready}>
      {/* The page above titles the editor (src/pages/examples/index.astro, #quickstart-title). */}
      <div className="ce-resources">
        <div className="ce-links">
          <a className="quickstart-link" href={`https://docs.tangle.tools/${guides[subject.id]}`} aria-label={sandbox ? 'Sandbox SDK guide' : `${subject.label} guide`}>
            {guide} <span aria-hidden="true">↗</span>
          </a>
          <a className="quickstart-link" href="/examples/apps/">Demo apps</a>
        </div>
        {sandbox && (
          <details className="ce-setup">
            <summary>How to run <span aria-hidden="true">+</span></summary>
            <ol>
              <li>Copy the code below into <code>{file}.mts</code>.</li>
              <li>In the same folder, install the TypeScript SDK and tsx.
                <code className="ce-command">{subject.install} tsx</code>
              </li>
              <li>
                Set <code>TANGLE_API_KEY</code> in your terminal to a <a href="https://id.tangle.tools/app/keys/new?for=sandbox">Sandbox key</a>.{' '}
                Running the code uses <a href="/pricing/">prepaid credit</a>. The first top-up starts at {firstTopup}.
              </li>
              <li>Run the file with Node.js and tsx.
                <code className="ce-command">npx tsx {file}.mts</code>
              </li>
            </ol>
          </details>
        )}
      </div>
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
  );
}
