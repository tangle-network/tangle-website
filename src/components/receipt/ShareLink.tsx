import { useEffect, useMemo, useState } from 'react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';
import { Button } from '@tangle-network/ui/primitives';

// Only share the public inputs. Never carry a sandbox token, tracking
// parameters or another part of the current URL into the copied link.
export default function ShareLink({ href, subject }: { href: string; subject: string }) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  const feedback = useMemo(() => createCopyFeedback(state => {
    setCopied(state.copied);
    if (!state.pending && state.status) setFailed(!state.copied);
  }), []);
  useEffect(() => () => feedback.dispose(), [feedback]);
  return failed
    ? <a className="quiet" href={href}>Open {subject} ↗</a>
    : <Button type="button" variant="bare" className="quiet" aria-live="polite"
        onClick={() => void feedback.copy(new URL(href, location.origin).href)}>
        {copied ? 'Link copied' : 'Copy ' + subject + ' link'}
      </Button>;
}
