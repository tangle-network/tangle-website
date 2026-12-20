import { memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Copy, RotateCcw } from 'lucide-react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { codePreStyle, codeTextStyle, createCopyFeedback, highlightCode } from '@tangle-network/ui/code-presentation';
import type { Harness } from '../../data/harnesses';
import { onApproach } from '../receipt/on-approach';
import './source-pane.css';

export type Language = 'typescript' | 'python';
type File = {
  source: string;
  path: string;
  focus: RegExp;
  end?: RegExp;
  command?: string;
};
type Props = {
  title: string;
  agents: Harness[];
  initial: Harness;
  file: (id: string, language: Language) => File;
  revision: string;
};

const languages = { typescript: 'TypeScript', python: 'Python' } as const;

function AgentLabel({ agent }: { agent: Harness }) {
  return <span className="source-agent"><img src={agent.logo} alt="" width="22" height="22" />{agent.name}</span>;
}

export function CopySource({ text, label }: { text: string; label: string }) {
  const [status, show] = useState('');
  const feedback = useMemo(() => createCopyFeedback(state => show(state.copied ? 'Copied' : state.status)), []);
  useEffect(() => () => feedback.dispose(), [feedback]);
  return <Button type="button" variant="ghost" size="md" aria-label={'Copy ' + label} onClick={() => void feedback.copy(text)}>
    {status === 'Copied' ? <Check /> : <Copy />}<span aria-live="polite">{status || 'Copy'}</span>
  </Button>;
}

// Use the same grammar as the full files in Docs. A late Python load cannot
// apply stale tokens to a different example after a quick language switch.
type Lines = Awaited<ReturnType<typeof highlightCode>>;
const tokens = new Map<string, Promise<Lines>>();
export const Source = memo(function Source({ source, language, line = 1, focus }: {
  source: string; language: Language | 'bash'; line?: number; focus?: number;
}) {
  const code = useRef<HTMLElement>(null);
  const [result, setResult] = useState<{ key: string; lines: Lines }>();
  const key = language + '\n' + source;
  useEffect(() => {
    let current = true;
    const cancel = onApproach(code.current!, () => {
      if (!tokens.has(key)) tokens.set(key, highlightCode(source, language));
      tokens.get(key)!.then(lines => {
        if (current) setResult({ key, lines });
      }).catch(() => tokens.delete(key));
    });
    return () => { current = false; cancel?.(); };
  }, [key, language, source]);
  const lines = result?.key === key ? result.lines : source.split('\n').map(content => [{ content, style: undefined }]);
  return <code ref={code} style={codeTextStyle}>{lines.map((row, i) =>
    <span key={i} className="source-line" data-number={i + line} data-focus={i + line === focus || undefined}>
      {row.map(({ content, style }, j) => <span style={style} key={j}>{content}</span>)}{i < lines.length - 1 && '\n'}
    </span>)}</code>;
});

export default function SourcePane({ title, agents, initial, file, revision }: Props) {
  const [picked, select] = useState<string>();
  const [language, switchTo] = useState<Language>('typescript');
  const [expanded, expand] = useState(false);
  const region = useRef<HTMLPreElement>(null);
  const scrolled = useRef(false);
  const id = useId();
  const agent = agents.find(a => a.id === picked) ?? initial;
  const { path, source, focus, end, command } = file(agent.id, language);
  const all = source.trimEnd().split('\n');
  const from = all.findIndex(line => focus.test(line));
  if (from < 0) throw new Error('Missing ' + focus + ' in ' + path);
  const last = end ? all.findIndex((line, i) => i > from && end.test(line)) : -1;
  const snippet = all.slice(from, last < 0 ? undefined : last).join('\n').trimEnd();
  const displayed = expanded ? source.trimEnd() : snippet;
  // Expand around the working line, so a short snippet grows into the
  // surrounding program. Touching scrollTop forces a layout even if the
  // pane is off screen. Leave untouched snippets alone during agent changes.
  useLayoutEffect(() => {
    if (!expanded && !scrolled.current) return;
    const pre = region.current!;
    const start = pre.querySelector<HTMLElement>('[data-focus]');
    const top = expanded && start ? Math.max(0, start.offsetTop - parseFloat(getComputedStyle(pre).paddingTop)) : 0;
    pre.scrollTo({ top, left: 0, behavior: 'instant' });
    scrolled.current = top > 0;
  }, [expanded, from, displayed]);
  const url = 'https://github.com/tangle-network/tangle-website/blob/' + revision + '/' + path + '#L' + (from + 1);
  const reset = () => {
    expand(false);
    select(undefined);
    switchTo('typescript');
    region.current!.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };
  return <section className="source-pane light" aria-label={title} data-expanded={expanded}>
    <div className="source-grip" title="Drag this code pane" aria-hidden="true" />
    <div className="source-heading">
      <Select value={agent.id} onValueChange={select}>
        <SelectTrigger aria-label={'Choose a coding agent for ' + title} size="lg"><AgentLabel agent={agent} /></SelectTrigger>
        <SelectContent className="light">{agents.map(a =>
          <SelectItem key={a.id} value={a.id} textValue={a.name}><AgentLabel agent={a} /></SelectItem>)}
        </SelectContent>
      </Select>
      <div className="source-languages" role="group" aria-label={'Language for ' + title}>
        {(Object.keys(languages) as Language[]).map(lang =>
          <Button key={lang} variant="ghost" type="button" aria-pressed={language === lang} aria-label={languages[lang]}
            onClick={() => switchTo(lang)}>
            <img src={'/images/languages/' + lang + '.svg'} width="19" height="19" alt="" />
            <span className="source-lang-full">{languages[lang]}</span>
            <span className="source-lang-short">{lang === 'typescript' ? 'TS' : 'Py'}</span>
          </Button>)}
      </div>
    </div>
    {command && <div className="source-command"><code>{command}</code><CopySource key={command} text={command} label="run command" /></div>}
    <pre id={id} ref={region} role="region" tabIndex={0} style={codePreStyle}
      onScroll={e => { scrolled.current = e.currentTarget.scrollTop !== 0 || e.currentTarget.scrollLeft !== 0; }}
      aria-label={languages[language] + (expanded ? ' file' : ' snippet')}
      data-language={language}><Source source={displayed} language={language} line={expanded ? 1 : from + 1} focus={from + 1} /></pre>
    <div className="source-actions">
      <Button type="button" size="md" variant="ghost" aria-controls={id} aria-expanded={expanded}
        onClick={() => expand(!expanded)}>
        {expanded ? <ChevronUp /> : <ChevronDown />}{expanded ? 'Collapse' : 'Expand'}
      </Button>
      <Button type="button" size="md" variant="ghost" onClick={reset}><RotateCcw /> Reset</Button>
      <CopySource key={displayed} text={displayed} label={expanded ? "file" : "snippet"} />
      <a href={url} target="_blank" rel="noreferrer">Full file <ArrowUpRight aria-hidden size={16} /></a>
    </div>
  </section>;
}
