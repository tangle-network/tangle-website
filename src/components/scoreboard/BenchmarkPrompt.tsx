import { useEffect, useRef, useState } from 'react';
import {
  Button, Checkbox, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger, Field, Input, Textarea,
} from '@tangle-network/ui/primitives';
import { ArrowLeft, ArrowRight, Check, Copy } from 'lucide-react';
import type { Harness } from '../../data/harnesses';
import { setupLink } from '../../data/start-now.mjs';
import { useCopy } from './useCopy';
import '../home/quick-start.css';

function Review({ prompt, edit }: { prompt: string; edit: () => void }) {
  const { copy, status } = useCopy(prompt);
  const text = useRef<HTMLParagraphElement>(null);
  useEffect(() => { text.current?.focus(); }, []);
  useEffect(() => {
    if (status === 'select' && text.current) {
      const range = document.createRange();
      range.selectNodeContents(text.current);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }, [status]);
  return <>
    <div className="qs-body">
      <p ref={text} className="qs-prompt" tabIndex={0}>{prompt}</p>
    </div>
    {status === 'select' && <p className="qs-status" role="status">Copy the selected text.</p>}
    <DialogFooter className="qs-actions">
      <Button variant="outline" size="lg" onClick={edit}><ArrowLeft /> Edit task</Button>
      <Button size="lg" onClick={copy} data-cta="copy-benchmark" aria-live="polite">
        {status === 'copied' ? <><Check /> Copied</> : <><Copy /> Copy prompt</>}
      </Button>
    </DialogFooter>
  </>;
}

export default function BenchmarkPrompt({ agents }: { agents: Harness[] }) {
  const [task, setTask] = useState('Speed up search without changing the results.');
  const [criterion, setCriterion] = useState('Lowest median response time on the same queries.');
  const [selected, setSelected] = useState(['claude-code', 'codex']);
  const [review, setReview] = useState(false);
  const names = agents.filter(a => selected.includes(a.id)).map(a => a.name);
  const ready = task.trim() && criterion.trim() && names.length >= 2;
  const prompt = [
    'Compare ' + names.join(', ') + ' on my project in Tangle Sandbox.',
    'Give each agent this task\n' + task.trim(),
    'Score each attempt by this rule\n' + criterion.trim(),
    'Follow ' + setupLink('home') + ' for access. Confirm the repository, revision, scoring command, round limit and budget with me before uploading code or spending money.',
    'Start a separate sandbox per agent at the same commit. Run them in parallel with the same resources. Measure the baseline and score each round independently. Keep failed attempts in the report.',
    'Show me the scores by round, the patches and the cost of each run. List compute and model charges separately. Save the results and stop the sandboxes. Ask before publishing or merging anything.',
  ].join('\n\n');

  return <Dialog onOpenChange={open => { if (open) setReview(false); }}>
    <DialogTrigger asChild>
      <Button variant="bare" className="mk-btn mk-ghost" data-open-benchmark="" data-cta="hero-benchmark" data-track="hero-benchmark">
        Benchmark your task
      </Button>
    </DialogTrigger>
    <DialogContent className="qs light" id="benchmark-prompt" data-theme="light">
      <DialogHeader className="qs-head">
        <DialogTitle className="qs-title">{review ? 'Your benchmark prompt' : 'Benchmark your task'}</DialogTitle>
        <DialogDescription className="qs-help">
          {review ? 'Paste this into your coding agent with your project open. You approve the budget before it runs.'
            : 'Write one prompt for all the agents you want to compare. You can review it before you run anything.'}
        </DialogDescription>
      </DialogHeader>
      {review ? <Review prompt={prompt} edit={() => setReview(false)} /> : <>
        <div className="qs-body">
          <Field label="What should each agent do?" htmlFor="bench-task">
            <Textarea id="bench-task" value={task} onChange={event => setTask(event.currentTarget.value)} />
          </Field>
          <Field label="How will you score the result?" htmlFor="bench-criterion">
            <Input value={criterion} onChange={event => setCriterion(event.currentTarget.value)} />
          </Field>
          <fieldset>
            <legend className="bench-legend">Choose at least two agents</legend>
            <div className="bench-choices">{agents.map(({ id, name, logo }) =>
              <label key={id} className="qs-row" htmlFor={'bench-' + id}>
                <Checkbox id={'bench-' + id} checked={selected.includes(id)} onCheckedChange={checked =>
                  setSelected(ids => checked ? [...ids, id] : ids.filter(i => i !== id))} />
                <span className="qs-apps"><img src={logo} alt="" width={20} height={20} /></span>
                <span className="qs-name">{name}</span>
              </label>)}</div>
          </fieldset>
        </div>
        <DialogFooter className="qs-actions">
          <Button size="lg" disabled={!ready} onClick={() => setReview(true)}>Review prompt <ArrowRight /></Button>
        </DialogFooter>
      </>}
    </DialogContent>
  </Dialog>;
}
