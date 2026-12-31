import { useRef, useState, type ReactNode } from 'react';
import { Field, Input, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Textarea } from '@tangle-network/ui/primitives';
import { ArrowRight, ArrowUpFromLine, BookOpen, Bug, CheckCheck, CircleSlash2, FlaskConical, Gauge, ListTodo, ListTree, Palette, PencilLine, ReceiptText, Repeat, ShieldAlert, ShieldCheck, Unplug, Vote } from 'lucide-react';
import ProgramTabs from '../site/ProgramTabs';
import RepoPicker, { demo, type Chosen } from './RepoPicker';
import { accepts, compose, profiles, programs, type LoopId, type Profile, type ProgramId } from './programs/compose';
import type { Agent } from './SandboxOptions';
import './programs.css';

const icon = (Icon: typeof Repeat) => <Icon className="picker-mark" aria-hidden="true" />;
const profileMarks: Record<string, ReactNode> = { none: icon(CircleSlash2), careful: icon(ShieldCheck), docs: icon(BookOpen), design: icon(Palette) };
const promptMarks: Record<string, ReactNode> = {
  promises: icon(Unplug), input: icon(ShieldAlert), untested: icon(FlaskConical), cause: icon(Bug), missing: icon(FlaskConical), upgrade: icon(ArrowUpFromLine),
  todo: icon(ListTodo), split: icon(ReceiptText), poll: icon(Vote), slowest: icon(Gauge), index: icon(ListTree),
};
const loops: Option[] = [
  { id: 'once', name: 'Once', mark: icon(ArrowRight) },
  { id: 'three', name: '3 times', mark: icon(Repeat) },
  { id: 'pass', name: 'Until the tests pass', mark: icon(CheckCheck) },
];
const OWN = 'own';
type Option = { id: string; name: string; mark: ReactNode; off?: string };

/** `box` is where the reader writes their own; choosing that moves them into it. */
function Choice({ id, label, value, options, box, onChange }: { id: string; label: string; value: string; options: Option[]; box?: string; onChange: (id: string) => void }) {
  const write = useRef(false);
  const chosen = options.find((option) => option.id === value)!;
  return (
    <Field label={label} htmlFor={id} size="lg">
      <Select value={value} onValueChange={(next) => { write.current = next === OWN; onChange(next); }}>
        <SelectTrigger><SelectValue><span className="picker-value">{chosen.mark}<span>{chosen.name}</span></span></SelectValue></SelectTrigger>
        <SelectContent className="picker-list" onCloseAutoFocus={(event) => {
          const into = write.current && box ? document.getElementById(box) : null; write.current = false;
          if (into) { event.preventDefault(); into.focus({ preventScroll: true }); into.scrollIntoView({ block: 'nearest' }); }
        }}>
          {options.map(({ id: key, name, mark, off }) => <SelectItem key={key} value={key} disabled={!!off}><span className="picker-value">{mark}<span>{name}{off && <small>{off}</small>}</span></span></SelectItem>)}
        </SelectContent>
      </Select>
    </Field>
  );
}

/** A folder on GitHub that holds a skill: https://github.com/owner/name/tree/main/skills/thing */
function readSkill(link: string): Profile['skill'] {
  const found = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:tree|blob)\/([\w./-]+?)(?:\/SKILL\.md)?\/?(?:[?#].*)?$/.exec(link.trim());
  const parts = found?.[2].split('/') ?? [], at = Math.max(1, parts.indexOf('skills')); // a branch's name may hold a slash
  return found && parts.length > at && !parts.includes('..') ? { repository: found[1], ref: parts.slice(0, at).join('/'), path: parts.slice(at).join('/') } : undefined;
}

/** Whole programs. Each choice rewrites only the lines it owns (programs/compose.ts). */
export default function Programs({ agents }: { agents: Agent[] }) {
  const [agent, setAgent] = useState('codex');
  const [who, setWho] = useState('none');
  const [rules, setRules] = useState('');
  const [link, setLink] = useState('');
  const [loop, setLoop] = useState<LoopId>('once');
  const [repos, setRepos] = useState<Partial<Record<ProgramId, Chosen>>>({ review: demo, fix: demo });
  const [picked, setPicked] = useState<Partial<Record<ProgramId, string>>>({});
  const [writes, setWrites] = useState<Partial<Record<ProgramId, boolean>>>({});
  const [words, setWords] = useState<Partial<Record<ProgramId, string>>>({});

  const skill = readSkill(link);
  const own: Profile = { instructions: rules.trim() || undefined, skill };
  const profile = who === OWN ? own : profiles.find((p) => p.id === who)!.profile;
  const name = agents.find((a) => a.id === agent)!.name;
  const sources = programs.map(({ id, name, prompts, loops }) => {
    // The chosen example stays in the program until the reader writes something.
    const prompt = (writes[id] && words[id]?.trim()) || (prompts.find((p) => p.id === picked[id]) ?? prompts[0]).text;
    return { id, name, source: compose(id, { agent, profile, repo: repos[id], prompt, loop: loops ? loop : 'once' }) };
  });

  return (
    <ProgramTabs label="Programs" lines={25} programs={sources}>
      {(open) => {
        const program = programs.find((p) => p.id === open.id)!, { id, prompts } = program;
        const prompt = writes[id] ? OWN : picked[id] ?? prompts[0].id;
        return (
          <div className="pickers">
            <Choice id="program-agent" label="Agent" value={agent} onChange={setAgent}
              options={agents.map((a) => ({ id: a.id, name: a.name, mark: <img className="picker-mark" src={a.logo} width="24" height="24" alt="" loading="lazy" />, off: accepts(a.id, profile) ? undefined : 'Cannot use this profile' }))} />
            <Choice id="program-profile" label="Profile" box="program-rules" value={who} onChange={setWho}
              options={[...profiles.map((p) => ({ id: p.id, name: p.name, mark: profileMarks[p.id], off: accepts(agent, p.profile) ? undefined : `Not for ${name}` })),
                { id: OWN, name: 'Add your own', mark: icon(PencilLine), off: accepts(agent, own) ? undefined : `Not for ${name}` }]} />
            {who === OWN && (
              <div className="picker-own">
                <Field label="Instructions" htmlFor="program-rules" size="lg"><Textarea rows={2} maxLength={1000} value={rules} onChange={(e) => setRules(e.target.value)} placeholder="For example: keep every function under forty lines." /></Field>
                {accepts(agent, { skill: { repository: '', path: '' } }) && (
                  <Field label="Skill on GitHub" htmlFor="program-skill" size="lg" error={link.trim() && !skill ? 'Paste a link to a folder on GitHub.' : undefined}>
                    <Input type="url" autoComplete="off" spellCheck={false} maxLength={300} value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a link to its folder" />
                  </Field>
                )}
              </div>
            )}
            <Field label="Repository" htmlFor="program-repo" size="lg">
              <RepoPicker key={id} id="program-repo" value={repos[id]} optional={!program.needsRepo} split={id === 'review'} onChange={(repo) => setRepos((was) => ({ ...was, [id]: repo }))} />
            </Field>
            <Choice id="program-prompt" label="Prompt" box="program-words" value={prompt} onChange={(next) => { setWrites((was) => ({ ...was, [id]: next === OWN })); if (next !== OWN) setPicked((was) => ({ ...was, [id]: next })); }}
              options={[...prompts.map((p) => ({ id: p.id, name: p.name, mark: promptMarks[p.id] })), { id: OWN, name: 'Write your own', mark: icon(PencilLine) }]} />
            {prompt === OWN && (
              <div className="picker-own">
                <Textarea size="lg" rows={2} maxLength={2000} id="program-words" aria-label="Your prompt" value={words[id] ?? ''} onChange={(e) => setWords((was) => ({ ...was, [id]: e.target.value }))} placeholder={`For example: ${prompts[1].text}`} />
              </div>
            )}
            {program.loops && <Choice id="program-loop" label="Loop" value={loop} onChange={(next) => setLoop(next as LoopId)} options={loops} />}
          </div>
        );
      }}
    </ProgramTabs>
  );
}
