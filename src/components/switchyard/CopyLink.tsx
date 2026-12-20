import { useState } from 'react';
import { Link2 } from 'lucide-react';
import { Button } from '@tangle-network/ui/primitives';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';

// Share only the selected public recording, benchmark or estimate.
// Reset the confirmation as soon as the user changes what will be copied.
type Props = {
  href: string;
  label: string;
  caption?: string;
  className?: string;
  disabled?: boolean;
};

function LinkButton({href, label, caption, className, disabled}: Props) {
  const [message, setMessage] = useState('');
  const [feedback] = useState(() => createCopyFeedback(state => {
    setMessage(state.copied ? 'Link copied' : state.status && !state.pending ? 'Copy failed' : '');
  }));
  return <Button type="button" variant="bare" className={className} disabled={disabled}
    aria-live="polite" aria-label={message || label} title={label}
    onClick={() => void feedback.copy(new URL(href, location.origin).href)}>
    <Link2 size={16} aria-hidden="true"/>{message || caption || label}
  </Button>;
}

export default function CopyLink(props: Props) {
  return <LinkButton key={props.href} {...props}/>;
}
