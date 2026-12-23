import { useState, type CSSProperties, type ReactNode } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import './program-tabs.css';

export interface Program { id: string; name: string; source: string; language?: 'typescript' | 'python' }

/** Whole programs under plain tabs, in the product's own editor, with something to choose or read beside the open one. */
export default function ProgramTabs({ label, programs, children }: { label: string; programs: Program[]; children: (open: Program) => ReactNode }) {
  const [at, setAt] = useState(0);
  const go = (e: React.KeyboardEvent) => {
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: programs.length - 1 }[e.key]; if (to === undefined) return;
    e.preventDefault(); const next = (to + programs.length) % programs.length; setAt(next); document.getElementById(`program-${programs[next].id}`)?.focus({ preventScroll: true });
  };
  const lines = Math.max(...programs.map((p) => p.source.trim().split('\n').length)); // the longest sets the height, so a tab never moves the page
  const open = programs[at], { id, source, language = 'typescript' } = open;
  return (
    <div className="programs">
      <div className="site-tabs" role="tablist" aria-label={label} onKeyDown={go}>
        {programs.map((p, i) => <button key={p.id} id={`program-${p.id}`} type="button" role="tab" aria-selected={i === at} aria-controls="program-source" tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}>{p.name}</button>)}
      </div>
      <div className="programs-source" style={{ '--lines': lines } as CSSProperties} id="program-source" role="tabpanel" aria-labelledby={`program-${id}`}><ProgramEditor key={id} programs={{ [language]: { source, filename: `${id}.${language === 'python' ? 'py' : 'mts'}` } }} initialLanguage={language} /></div>
      <div className="programs-aside">{children(open)}</div>
    </div>
  );
}

/** One choice that changes the program, drawn as names with their marks. */
export function ProgramChoice({ label, options, value, onChange }: { label: string; options: { id: string; name: string; mark: ReactNode }[]; value: string; onChange: (id: string) => void }) {
  return (
    <div className="programs-choice" role="group" aria-label={label}>
      <h3>{label}</h3>
      <div>{options.map((o) => <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.mark}{o.name}</button>)}</div>
    </div>
  );
}
