import { memo, useId, useState, useEffect } from 'react';
import { ProgramEditor } from '@tangle-network/ui/story';
import { Button, Select, SelectContent, SelectItem, SelectTrigger } from '@tangle-network/ui/primitives';
import { ArrowUpRight, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { story, STORY_INSTALL } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

const sourceRoot = 'https://github.com/tangle-network/tangle-website/blob/';
const steps = [
  { title: 'Define the profile', typescript: 'const profile:', python: 'profile =' },
  { title: 'Start a sandbox', typescript: 'const box =', python: 'box =' },
  { title: 'Send the prompt', typescript: 'const sessionId =', python: 'tui =' },
  { title: 'Open the web terminal', typescript: 'const target =', python: 'target = urlencode(' },
] as const;
type Language = 'typescript' | 'python';
type PickerProps = { revision: string; agent: Harness; agents: Harness[]; select: (id: string) => void };

function Agent({ agent }: { agent: Harness }) {
  return <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span>;
}

function LanguageLogo({ language }: { language: Language }) {
  return language === 'typescript'
    ? <svg aria-hidden="true" viewBox="0 0 24 24"><rect width="24" height="24" rx="4" fill="#2769b7" />
        <text x="4" y="20" fill="white" fontFamily="Arial,sans-serif" fontWeight={800} fontSize="14">TS</text>
      </svg>
    : <svg aria-hidden="true" viewBox="0 0 24 24">
        <path fill="#326d9c" d="M6 7V4q0-3 6-3t6 3v4q0 3-3 3H9q-4 0-4 4v2H4q-3 0-3-5t3-5h8V6H6z"/>
        <path fill="#ffca34" d="M18 17v3q0 3-6 3t-6-3v-4q0-3 3-3h6q4 0 4-4V7h1q3 0 3 5t-3 5h-8v1h6z"/>
        <circle cx="9" cy="4" r="1" fill="white"/><circle cx="15" cy="20" r="1" fill="white"/>
      </svg>;
}

function snippet(file: string, index: number, language: Language) {
  const lines = file.trimEnd().split('\n');
  const start = lines.findIndex(line => line.trimStart().startsWith(steps[index][language]));
  if (start < 0) throw new Error('Missing step in ' + language + ' program: ' + steps[index].title);
  // A contiguous excerpt of the checked program, including the closing bracket.
  const endings = language === 'typescript'
    ? [/^};/, /^\s*\}\);/, /start\) \}\);/, /target\}.\);/] : [/^}/, /^\)/, /^    \)/, /^    \)/];
  const end = lines.findIndex((line, i) => i > start && endings[index].test(line));
  return { source: lines.slice(start, end > start ? end + 1 : start + 12).join('\n'), start: start + 1 };
}

const Pane = memo(function Pane({ index, agents, agent, select, revision }: PickerProps & { index: number }) {
  const [language, choose] = useState<Language>('typescript');
  const [expanded, expand] = useState(false);
  const [version, reset] = useState(0);
  const file = story[agent.id][language];
  const part = snippet(file, index, language);
  const filename = agent.id + (language === 'typescript' ? '.mts' : '.py');
  const title = steps[index].title;
  const id = useId();
  return <section className={'step step-' + index} data-expanded={expanded} data-theme="light" aria-label={title}>
    <div className="step-head">
      <h3>{title}</h3>
      <Button variant="ghost" size="md" aria-label={'Reset ' + title} title="Reset this pane"
        onClick={() => { reset(n => n + 1); expand(false); }}><RotateCcw aria-hidden />Reset</Button>
    </div>
    <div className="step-tools">
      <Select value={agent.id} onValueChange={select}>
        <SelectTrigger aria-label={'Coding agent for ' + title} size="md"><Agent agent={agent} /></SelectTrigger>
        <SelectContent className="light">
          {agents.map(h => <SelectItem key={h.id} value={h.id} textValue={h.name}>
            <span className="inline-flex items-center gap-2"><img width="20" height="20" src={h.logo} alt="" />{h.name}</span>
          </SelectItem>)}
        </SelectContent>
      </Select>
      <div className="languages" role="group" aria-label={title + ' language'}>
        {(['typescript', 'python'] as const).map(lang => {
          const name = lang === 'typescript' ? 'TypeScript' : 'Python';
          return <Button key={lang} variant="ghost" size="md" aria-label={name} title={name}
            aria-pressed={lang === language} onClick={() => choose(lang)}>
            <LanguageLogo language={lang} /><span>{name}</span>
          </Button>;
        })}
      </div>
    </div>
    <div id={id} className="step-body">
      <ProgramEditor key={filename + version} initialLanguage={language}
        programs={{ [language]: expanded
          ? { source: file, focusLine: part.start }
          : { source: part.source, focusLine: 1 } }}
        install={index === 0 ? STORY_INSTALL : undefined} />
    </div>
    <div className="step-actions">
      <a
        aria-label={`Full file, ${filename}, line ${part.start}`}
        href={sourceRoot + revision + '/scripts/examples-typecheck/agents/' + filename + '#L' + part.start}
        target="_blank" rel="noreferrer">Full file <ArrowUpRight aria-hidden /></a>
      <Button variant="ghost" size="md" aria-expanded={expanded} aria-controls={id} onClick={() => {
          expand(!expanded);
          if (expanded) {
            // Keep the same control within reach after folding the file.
            document.getElementById(id)?.parentElement?.scrollIntoView({ block: 'nearest' });
          }
        }}>
        {expanded ? <><ChevronUp aria-hidden />Collapse</> : <><ChevronDown aria-hidden />Expand</>}
      </Button>
    </div>
  </section>;
});

export default memo(function Editors({ agent, agents, revision }: Omit<PickerProps, 'select'>) {
  const [chosen, select] = useState(agent.id);
  useEffect(() => {
    // Switching a recording should only draw what the reader can see.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      select(agent.id);
      observer.disconnect();
    }, { rootMargin: '40px' });
    observer.observe(document.querySelector('.sp-editor-grid')!);
    return () => observer.disconnect();
  }, [agent.id]);
  const current = agents.find(h => h.id === chosen) ?? agent;
  return <section className="blueprint" id="program" aria-labelledby="program-title">
    <h2 className="display" id="program-title">From profile to live terminal<span>.</span></h2>
    <p className="setup-tip">Use your own plan login and put the skills you want to send in <code>./skills</code>.</p>
    <div className="sp-editor-grid">
      {steps.map(({ title }, index) => <Pane key={title} revision={revision} agent={current} agents={agents} index={index} select={select} />)}
    </div>
  </section>;
});
