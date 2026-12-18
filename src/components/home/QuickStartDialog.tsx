import { useEffect, useRef, useState } from 'react';
import { Copy, Route, SquareTerminal } from 'lucide-react';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, RadioGroup, RadioGroupItem,
} from '@tangle-network/ui/primitives';
import './quick-start.css';

// The "Start with a prompt" dialog. QuickStart.astro reads the prompts and the Hub logos at build time and loads this
// island with client:load: the dialog renders nothing until a link marked data-open-start is clicked. Before this
// hydrates, and with JavaScript off, those links are ordinary links to /agent/, which shows the setup prompt on its own.
//
// Brand's Dialog owns the frame, the close button, focus and Escape. The prompts are radio rows, each with the logos of
// the apps it touches. Copy prompt and Create account sit in the footer at one size. The rows and the prompt scroll
// between the title and the footer when the screen is short, so Copy prompt is always in view.

export type Brief = { id: string; name: string; text: string; apps: { name: string; logo: string }[] };
type Props = {
  briefs: Brief[];
  /** The setup guide as the visitor reads it. */
  setupUrl: string;
  /** The same guide tagged with this page (utm_medium), which the copied prompt carries. */
  guide: string;
  signUp: string;
  tag: string;
};

// The Tangle prompts touch no outside app, so they show what they run on.
const ICONS: Record<string, typeof SquareTerminal> = { sandbox: SquareTerminal, router: Route };
const guideLine = (url: string) => `Follow ${url} for access.`;

export default function QuickStartDialog({ briefs, setupUrl, guide, signUp, tag }: Props) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState(briefs[0].id);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState('');
  const prompt = useRef<HTMLPreElement>(null);
  // A copy that finishes after the visitor picked another prompt or closed the dialog must not report on it.
  const revision = useRef(0);
  const brief = briefs.find((b) => b.id === chosen) ?? briefs[0];

  function choose(id: string) {
    revision.current++;
    setChosen(briefs.some((b) => b.id === id) ? id : briefs[0].id);
    setCopied(false);
    setStatus('');
  }

  // Every link marked data-open-start opens the dialog, wherever it sits on the page. Modified clicks keep the link.
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const trigger = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-open-start]') : null;
      if (!trigger) return;
      event.preventDefault();
      choose(trigger.dataset.openStart || briefs[0].id);
      setOpen(true);
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [briefs]);

  async function copy() {
    const request = ++revision.current;
    try {
      await navigator.clipboard.writeText(`${brief.text}\n\n${guideLine(guide)}`);
      if (revision.current !== request) return;
      setCopied(true);
      setStatus('');
    } catch {
      if (revision.current !== request || !prompt.current) return;
      const range = document.createRange();
      range.selectNodeContents(prompt.current);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      setStatus('Copy the selected text.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) revision.current++; setOpen(next); }}>
      <DialogContent id="quick-start" className="qs light" data-theme="light">
        <DialogHeader className="qs-head">
          <DialogTitle className="qs-title">Start with a prompt</DialogTitle>
          <DialogDescription className="qs-help">
            Pick a task. Paste the prompt into Claude Code, Codex or Cursor. You approve every key it asks for.
          </DialogDescription>
        </DialogHeader>
        <div className="qs-body">
          <RadioGroup value={brief.id} onValueChange={choose} aria-label="Choose a task">
            {briefs.map(({ id, name, apps }) => {
              const Icon = ICONS[id];
              return (
                <label key={id} className="qs-row" htmlFor={`qs-${id}`}>
                  <RadioGroupItem id={`qs-${id}`} value={id} />
                  <span className="qs-name">{name}</span>
                  <span className="qs-apps">
                    {apps.map((app) => <img key={app.logo} src={app.logo} alt={app.name} width={20} height={20} />)}
                    {Icon && <Icon aria-hidden="true" />}
                  </span>
                </label>
              );
            })}
          </RadioGroup>
          <pre ref={prompt} className="qs-prompt" tabIndex={0} aria-label="Prompt">
            {`${brief.text}\n\n${guideLine(setupUrl)}`}
          </pre>
        </div>
        {status && <p className="qs-status" role="status">{status}</p>}
        <DialogFooter className="qs-actions">
          <Button variant="outline" size="lg" asChild>
            <a href={signUp} data-cta="hero-start" data-track="hero-start">Create account</a>
          </Button>
          <Button type="button" size="lg" onClick={copy} data-start-now-copy="" data-project={brief.id}
            data-track={'start-now:' + tag} data-cta="quick-start-copy">
            <Copy aria-hidden="true" />
            <span aria-live="polite">{copied ? 'Copied' : 'Copy prompt'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
