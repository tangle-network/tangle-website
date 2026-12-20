import { useEffect, useRef, useState } from 'react';
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';

// Dispose pending feedback when the value (agent, task or link) changes.
export function useCopy(value: string) {
  const [status, setStatus] = useState<'idle' | 'copied' | 'select'>('idle');
  const ref = useRef<ReturnType<typeof createCopyFeedback> | null>(null);
  useEffect(() => {
    setStatus('idle');
    const feedback = createCopyFeedback(state => {
      if (!state.pending) setStatus(state.copied ? 'copied' : state.status ? 'select' : 'idle');
    });
    ref.current = feedback;
    return () => feedback.dispose();
  }, [value]);
  return { status, copy: () => ref.current?.copy(value) };
}
