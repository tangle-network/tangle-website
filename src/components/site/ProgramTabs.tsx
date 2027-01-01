import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import './program-tabs.css';

export interface Program { id: string; name: string; source: string; language?: 'typescript' | 'python' }

/** Marks the lines a choice changed, in the editor's own colours, and brings the first long run of them into view. */
function useMarkedLines(on: boolean, id: string, source: string) {
  const box = useRef<HTMLDivElement>(null), touched = useRef(0), shown = useRef({ id, source }), settled = useRef(source);
  useLayoutEffect(() => {
    const was = shown.current; shown.current = { id, source };
    const body = box.current?.querySelector<HTMLElement>('.sc-editor-body');
    if (!on || !body || was.id !== id) { settled.current = source; return; }
    // Choices made in quick succession stay lit together; the view follows the newest.
    const lines = [...body.querySelectorAll<HTMLElement>('.sc-line')], text = source.split('\n');
    const since = (earlier: string) => { const old = new Set(earlier.split('\n')); return lines.map((_, i) => !!text[i]?.trim() && !old.has(text[i])); };
    const fresh = since(was.source), all = since(settled.current), lit = all.map((on, i) => on || fresh[i]);
    lines.forEach((line) => line.removeAttribute('data-changed'));
    void body.offsetWidth; // so the same line can light again
    lines.forEach((line, i) => lit[i] && line.setAttribute('data-changed', ''));
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let first = -1, most = 0;
    for (let i = 0, run = 0; i < fresh.length; i++) { run = fresh[i] ? run + 1 : 0; if (run > most) { most = run; first = i - run + 1; } }
    const line = lines[first];
    if (line) {
      const top = line.getBoundingClientRect().top - body.getBoundingClientRect().top, end = top + Math.min(most, 6) * line.offsetHeight;
      if (top < 0 || end > body.clientHeight) body.scrollTo({ top: body.scrollTop + top - 2 * line.offsetHeight, behavior: still ? 'auto' : 'smooth' });
    }
    // On a phone the choices sit under the program: bring it back if they were scrolled past it, unless they are typing or have moved on.
    const typing = document.activeElement?.matches('input, textarea');
    if (!typing && performance.now() - touched.current < 300 && matchMedia('(max-width: 860px)').matches && body.getBoundingClientRect().top < 64) box.current?.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    const done = setTimeout(() => { settled.current = source; lines.forEach((line) => line.removeAttribute('data-changed')); }, 2300);
    return () => clearTimeout(done);
  }, [on, id, source]);
  return { box, touch: () => { touched.current = performance.now(); } };
}

/** Whole programs under plain tabs, in the product's own editor, with something to choose or read beside the open one. */
export default function ProgramTabs({ label, programs, lines: fixed, children }: { label: string; /** A window of this many lines, for programs that change while the reader watches. */ lines?: number; programs: Program[]; children: (open: Program) => ReactNode }) {
  const [at, setAt] = useState(0);
  const go = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: programs.length - 1 }[e.key]; if (to === undefined) return;
    e.preventDefault(); const next = (to + programs.length) % programs.length; setAt(next); document.getElementById(`program-${programs[next].id}`)?.focus({ preventScroll: true });
  };
  const lines = fixed ?? Math.max(...programs.map((p) => p.source.trim().split('\n').length)); // the longest sets the height, so a tab never moves the page
  const open = programs[at], { id, source, language = 'typescript' } = open;
  const { box: editor, touch } = useMarkedLines(fixed !== undefined, id, source);
  return (
    <div className="programs" onPointerUpCapture={touch} onKeyDownCapture={touch}>
      <div className="site-tabs" role="tablist" aria-label={label} onKeyDown={go}>
        {programs.map((p, i) => <button key={p.id} id={`program-${p.id}`} type="button" role="tab" aria-selected={i === at} aria-controls="program-source" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{p.name}</button>)}
      </div>
      <div ref={editor} className="programs-source" style={{ '--lines': lines } as CSSProperties} id="program-source" role="tabpanel" aria-labelledby={`program-${id}`}><ProgramEditor key={id} programs={{ [language]: { source, filename: `${id}.${language === 'python' ? 'py' : 'mts'}` } }} initialLanguage={language} /></div>
      <div className="programs-aside">{children(open)}</div>
    </div>
  );
}

/** One choice that changes the program, drawn as names with their marks. */
export function ProgramChoice({ label, options, value, onChange }: { label: string; options: { id: string; name: string; note?: string; mark: ReactNode }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="programs-choice" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div>{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.mark}<span>{o.name}{o.note && <> <small>{o.note}</small></>}</span></button>)}</div>
    </div>
  );
}
