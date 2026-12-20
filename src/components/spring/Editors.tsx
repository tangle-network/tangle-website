import { useEffect, useState } from 'react';
import { ProgramEditor, Wire } from '@tangle-network/ui/story';
import { Button, SegmentedControl } from '@tangle-network/ui/primitives';
import { writeClipboard } from '@tangle-network/ui/code-presentation';
import { Box, Check, Link2, Radio, Send, SlidersHorizontal } from 'lucide-react';
import { story, STORY_INSTALL } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

// Each window looks into the same executable file. Copy always includes imports, credentials
// references and teardown, even when the reader starts at the watch link.
const windows = [
  { title: 'Define the profile', Icon: SlidersHorizontal, typescript: 'const profile:', python: 'profile =' },
  { title: 'Create a sandbox', Icon: Box, typescript: 'const box =', python: 'box =' },
  { title: 'Send the prompt', Icon: Send, typescript: 'const tui =', python: 'tui =' },
  { title: 'Print a watch link', Icon: Radio, typescript: 'console.log("Watch', python: 'print(' },
] as const;

function PatchLead({ index }: { index: number }) {
  return <svg className={`patch-lead lead-${index}`} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" data-circuit="">
    {[0, 1, 2].map(i => <Wire key={i} variant="bundle" pathLength={100}
      d={`M0 ${12 + i * 7} C73 ${12 + i * 7} 27 ${74 + i * 7} 100 ${74 + i * 7}`} />)}
  </svg>;
}

function Share({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState('');
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);
  async function share() {
    const link = new URL('/?run=' + encodeURIComponent(id) + '#agents', location.origin).href;
    try {
      await writeClipboard(link);
      setCopied(true);
    } catch { setManual(link); }
  }
  return <div className="share-run">
    <Button variant="outline" size="lg" onClick={share} aria-label={copied ? 'Link copied' : 'Copy replay link'}>
      {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
      <span aria-live="polite">{copied ? 'Link copied' : 'Copy replay link'}</span>
    </Button>
    {manual && <a href={manual}>{manual}</a>}
  </div>;
}

export default function Editors({ agent }: { agent: Harness }) {
  const [language, setLanguage] = useState<'typescript' | 'python'>('typescript');
  const source = story[agent.id][language];
  const filename = agent.id + (language === 'typescript' ? '.mts' : '.py');
  return <div className="blueprint" id="program">
    <h2 className="display">From profile to watch link.</h2>
    <div className="file-heading">
      <span className="sp-agent"><img src={agent.logo} alt="" />{agent.name}</span>
      <code>{filename}</code>
      <SegmentedControl aria-label="Program language" value={language} onValueChange={setLanguage}
        options={[{ value: 'typescript', label: 'TypeScript' }, { value: 'python', label: 'Python' }]} />
    </div>
    <div className="sp-editor-grid">
      {windows.map((step, i) => {
        const focusLine = 1 + source.split('\n').findIndex(s => s.trimStart().startsWith(step[language]));
        if (!focusLine) throw new Error('Missing ' + step.title + ' in ' + filename);
        return <div className={`step step-${i}`} key={step.title}>
          <h3><step.Icon aria-hidden="true" />{step.title}</h3>
          <ProgramEditor key={filename} programs={{ [language]: { source, focusLine } }}
            install={i === 0 ? STORY_INSTALL : undefined} />
          {i < 3 ? <PatchLead index={i} /> : <div className="sp-share">
            <p>Your live terminal is private. Share <a href="#terminal">this replay</a> with anyone.</p>
            <Share key={agent.id} id={agent.id} />
          </div>}
        </div>;
      })}
    </div>
  </div>;
}
