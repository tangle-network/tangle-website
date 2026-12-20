import { memo, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, ChevronDown, ChevronUp, Copy, RotateCcw } from 'lucide-react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { codePreStyle, codeTextStyle, createCopyFeedback, highlightCode } from '@tangle-network/ui/code-presentation';
import type { Harness } from '../../data/harnesses';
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
  return <Button type="button" variant="ghost" size="sm" aria-label={'Copy ' + label} onClick={() => void feedback.copy(text)}>
    {status === 'Copied' ? <Check /> : <Copy />}<span aria-live="polite">{status || 'Copy'}</span>
  </Button>;
}

// Use the same grammar as the full files in Docs. A late Python load cannot
// apply stale tokens to a different example after a quick language switch.
type Lines = Awaited<ReturnType<typeof highlightCode>>;
const tokens = new Map<string, Promise<Lines>>();
const Source = memo(function Source({ source, language, line }: {
  source: string; language: Language; line: number;
}) {
  const [result, setResult] = useState<{ key: string; lines: Lines }>();
  const key = language + '\n' + source;
  useEffect(() => {
    let current = true;
    if (!tokens.has(key)) tokens.set(key, highlightCode(source, language));
    tokens.get(key)!.then(lines => {
      if (current) setResult({ key, lines });
    }).catch(() => tokens.delete(key));
    return () => { current = false; };
  }, [key, language, source]);
  const lines = result?.key === key ? result.lines : source.split('\n').map(content => [{ content, style: undefined }]);
  return <code style={codeTextStyle}>{lines.map((row, i) =>
    <span key={i} className="source-line" data-number={i + line}>
      {row.map(({ content, style }, j) => <span style={style} key={j}>{content}</span>)}{i < lines.length - 1 && '\n'}
    </span>)}</code>;
});

export default function SourcePane({ title, agents, initial, file, revision }: Props) {
  const [picked, select] = useState<string>();
  const [language, switchTo] = useState<Language>('typescript');
  const [expanded, expand] = useState(false);
  const region = useRef<HTMLPreElement>(null);
  const id = useId();
  const agent = agents.find(a => a.id === picked) ?? initial;
  const { path, source, focus, end, command } = file(agent.id, language);
  const all = source.trimEnd().split('\n');
  const from = all.findIndex(line => focus.test(line));
  if (from < 0) throw new Error('Missing ' + focus + ' in ' + path);
  const last = end ? all.findIndex((line, i) => i > from && end.test(line)) : -1;
  const snippet = all.slice(from, last < 0 ? undefined : last).join('\n').trimEnd();
  const url = 'https://github.com/tangle-network/tangle-website/blob/' + revision + '/' + path + '#L' + (from + 1);
  const rewind = () => region.current?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  const reset = () => { expand(false); select(undefined); switchTo('typescript'); rewind(); };
  return <section className="source-pane light" aria-label={title} data-expanded={expanded}>
    <div className="source-heading">
      <Select value={agent.id} onValueChange={value => { select(value); rewind(); }}>
        <SelectTrigger aria-label={'Choose a coding agent for ' + title} size="lg"><AgentLabel agent={agent} /></SelectTrigger>
        <SelectContent className="light">{agents.map(a =>
          <SelectItem key={a.id} value={a.id} textValue={a.name}><AgentLabel agent={a} /></SelectItem>)}
        </SelectContent>
      </Select>
      <div className="source-languages" role="group" aria-label={'Language for ' + title}>
        {(Object.keys(languages) as Language[]).map(lang =>
          <Button key={lang} variant="ghost" type="button" aria-pressed={language === lang} aria-label={languages[lang]}
            onClick={() => { switchTo(lang); rewind(); }}>
            <img src={'/images/languages/' + lang + '.svg'} width="19" height="19" alt="" />
            <span>{languages[lang]}</span>
          </Button>)}
      </div>
    </div>
    {command && <div className="source-command"><code>{command}</code><CopySource key={command} text={command} label="run command" /></div>}
    <pre id={id} ref={region} role="region" tabIndex={0} aria-label={languages[language] + ' snippet'} style={codePreStyle}
      data-language={language}><Source source={snippet} language={language} line={from + 1} /></pre>
    <div className="source-actions">
      <Button type="button" size="sm" variant="ghost" aria-controls={id} aria-expanded={expanded}
        onClick={() => { if (expanded) rewind(); expand(!expanded); }}>
        {expanded ? <ChevronUp /> : <ChevronDown />}{expanded ? 'Collapse' : 'Expand'}
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={reset}><RotateCcw /> Reset</Button>
      <CopySource key={snippet} text={snippet} label="snippet" />
      <a href={url} target="_blank" rel="noreferrer">Full file <ArrowUpRight aria-hidden size={16} /></a>
    </div>
  </section>;
}
