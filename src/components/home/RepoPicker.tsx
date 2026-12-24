import { useEffect, useId, useState } from 'react';
import { Button, Input, Popover, PopoverContent, PopoverTrigger } from '@tangle-network/ui/primitives';
import { Check, ChevronDown, CircleSlash2 } from 'lucide-react';
import { DEMO, type Repo } from './programs/compose';

export type Chosen = Repo & { picture: string };
export const demo: Chosen = { ...DEMO, picture: '/images/brand/tangle-mark.png' };
type Found = { name: string; picture: string };

const API = 'https://api.github.com';
const PAUSE = 450, PER_MINUTE = 8; // GitHub allows ten searches a minute without a sign-in
const answers = new Map<string, Found[]>();
let asked: number[] = [];
let quietUntil = 0;
let lookup = 0; // the newest folder lookup; it outlives the picker, which a change of tab replaces

async function ask(path: string, signal: AbortSignal, search = false) {
  const now = Date.now();
  asked = asked.filter((at) => now - at < 60_000);
  if (now < quietUntil || (search && asked.length >= PER_MINUTE)) throw new Error('busy');
  if (search) asked.push(now);
  const response = await fetch(API + path, { signal, headers: { accept: 'application/vnd.github+json' } });
  if (response.status === 403 || response.status === 429) { quietUntil = now + 60_000; throw new Error('busy'); }
  return response;
}

const PART = '[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})', REPO = '[A-Za-z0-9._-]{1,100}';
const PAGES = /^(orgs|topics|users|collections|search|settings|sponsors|marketplace|features|apps|enterprise|login|explore|trending)$/i; // GitHub's own, never an owner
/** owner/name out of a link, an SSH address or the name itself. */
export function readRepo(text: string): string | undefined {
  const found = new RegExp(`^(?:(?:https?://)?(?:www\\.)?github\\.com/|(?:ssh://)?git@github\\.com[:/])?(${PART})/(${REPO}?)(?:\\.git)?(?:[/?#].*)?$`).exec(text.trim());
  return found && !/^\.+$/.test(found[2]) && !PAGES.test(found[1]) ? `${found[1]}/${found[2]}` : undefined;
}
const pictureOf = (name: string) => `https://github.com/${name.split('/')[0]}.png?size=64`;

const ASIDE = /^(assets|bench(marks?)?|bin|build|coverage|dist|docs?|examples?|fixtures|images?|media|node_modules|public|scripts|static|tests?|test-d|vendor)$/i;
/** The folders a review can split: what is under packages/, else the code at the top. */
async function folders(name: string): Promise<Pick<Repo, 'folder' | 'packages'>> {
  const signal = AbortSignal.timeout(4000);
  try {
    for (const folder of ['packages', '']) {
      const response = await ask(`/repos/${name}/contents/${folder}`, signal);
      if (!response.ok) continue;
      const entries = await response.json() as { type: string; name: string }[];
      const packages = entries.filter((e) => e.type === 'dir' && !ASIDE.test(e.name) && /^[a-z0-9][a-z0-9_-]{0,40}$/i.test(e.name)).slice(0, 5).map((e) => e.name);
      if (packages.length) return { folder: folder && `${folder}/`, packages };
    }
  } catch { /* the program then asks the reader to name the folders */ }
  return {};
}

const Picture = ({ src }: { src: string }) => <img className="picker-mark" src={src} width="24" height="24" alt="" decoding="async" />;
const none = <><CircleSlash2 className="picker-mark" aria-hidden="true" /><span>None</span></>;

/** Type a name and choose from GitHub's public search, or paste a link. */
export default function RepoPicker({ id, value, onChange, optional, split }: { id: string; value?: Chosen; onChange: (repo?: Chosen) => void; optional: boolean; split: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [state, setState] = useState<'idle' | 'asking' | 'busy' | 'empty'>('idle');
  const [at, setAt] = useState(0);
  const list = useId();
  const typed = readRepo(text), query = text.trim().toLowerCase(), other = !typed && /:\/\/|^www\.|^git@/.test(query);

  useEffect(() => {
    setAt(0);
    if (query.length < 2 || typed || other) { setFound([]); setState('idle'); return; }
    const kept = answers.get(query);
    if (kept) { setFound(kept); setState(kept.length ? 'idle' : 'empty'); return; }
    const stop = new AbortController();
    setFound([]); setState('asking'); // an older answer must not be chosen for a newer question
    const wait = setTimeout(async () => {
      try {
        const response = await ask(`/search/repositories?per_page=6&q=${encodeURIComponent(`${query} in:name`)}`, AbortSignal.any([stop.signal, AbortSignal.timeout(8000)]), true);
        if (!response.ok) throw new Error(String(response.status));
        const { items } = await response.json() as { items: { full_name: string; owner: { avatar_url: string } }[] };
        const next = items.map((item) => ({ name: item.full_name, picture: `${item.owner.avatar_url}&s=64` }));
        answers.set(query, next); setFound(next); setState(next.length ? 'idle' : 'empty');
      } catch { if (!stop.signal.aborted) { setFound([]); setState('busy'); } }
    }, PAUSE);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [query, typed, other]);

  const options: (Found | undefined)[] = typed ? [{ name: typed, picture: pictureOf(typed) }] : query.length < 2 ? [...(optional ? [undefined] : []), demo] : found;
  const pick = async (repo?: Found) => {
    const turn = split ? ++lookup : 0;
    setOpen(false);
    if (!repo || repo.name === demo.name) { onChange(repo && demo); return; }
    onChange(repo);
    if (!split) return;
    const more = await folders(repo.name);
    if (turn === lookup && more.packages) onChange({ ...repo, ...more });
  };
  const keys = (event: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step && options.length) { event.preventDefault(); setAt((at + step + options.length) % options.length); }
    if (event.key === 'Enter' && at < options.length) { event.preventDefault(); void pick(options[at]); }
  };
  const say = other ? 'Paste a link to a GitHub repository.' : state === 'asking' ? 'Searching GitHub.' : state === 'busy' ? 'Search is paused. Paste a link to the repository.' : state === 'empty' ? 'No public repository has that name.' : '';

  return (
    <Popover open={open} onOpenChange={(next) => { setOpen(next); if (next) setText(''); }}>
      <PopoverTrigger asChild>
        <Button id={id} type="button" variant="outline" size="lg" className="picker-repo" aria-labelledby={`${id}-label ${id}`}>
          <span className="picker-value">{value ? <><Picture src={value.picture} /><span>{value.name}</span></> : none}</span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="picker-search" aria-label="Choose a repository">
        <Input id={`${id}-search`} size="lg" role="combobox" aria-expanded={options.length > 0} aria-controls={list} aria-autocomplete="list" aria-activedescendant={options.length ? `${list}-${at}` : undefined}
          aria-label="Search GitHub or paste a link" placeholder="Search GitHub or paste a link" autoComplete="off" spellCheck={false} maxLength={200}
          value={text} onChange={(event) => setText(event.target.value)} onKeyDown={keys} />
        <div id={list} role="listbox" aria-label="Repositories" aria-busy={state === 'asking'}>
          {options.map((repo, i) => (
            <div key={repo?.name ?? 'none'} id={`${list}-${i}`} role="option" aria-selected={repo?.name === value?.name} data-at={i === at || undefined}
              onPointerMove={() => setAt(i)} onClick={() => void pick(repo)}>{repo ? <><Picture src={repo.picture} /><span>{repo.name}</span></> : none}{repo?.name === value?.name && <Check aria-hidden="true" />}</div>
          ))}
        </div>
        <p role="status">{say}</p>
      </PopoverContent>
    </Popover>
  );
}
