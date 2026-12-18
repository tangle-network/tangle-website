// The one Copy wiring for the shared code surfaces (src/components/code: CommandRow and Terminal). BaseLayout calls
// bindCodeSurfaces() once per page, so no page writes to the clipboard itself (scripts/check-code-surfaces.mjs).
//
// The clipboard writer and the 2000 ms feedback timer are Brand's (createCopyFeedback in
// @tangle-network/ui/code-presentation). This file only turns that state into data-copy-state="idle|pending|done|failed"
// on the button, which src/components/code/code.css draws: "Copy" becomes "Copied" and the "$" becomes a tick, with no
// change of width. Once Brand's bindCopyButton sets data-copy-state itself, this file shrinks to that one call.
import { createCopyFeedback } from '@tangle-network/ui/code-presentation';

const FAILED = 'Copy failed. Text selected.';

function select(element: Element | null) {
  const selection = window.getSelection();
  if (!element || !selection) return;
  const range = document.createRange();
  range.selectNodeContents(element);
  selection.removeAllRanges();
  selection.addRange(range);
}

export function bindCodeSurfaces(root: ParentNode = document) {
  for (const button of root.querySelectorAll<HTMLButtonElement>('button.code-copy')) {
    if (button.dataset.copyState) continue;
    const surface = button.closest<HTMLElement>('[data-code-surface]');
    if (!surface) continue;
    const row = button.closest<HTMLElement>('.code-command') ?? surface;
    const status = row.querySelector<HTMLElement>('[data-code-status]');
    const source = () => surface.querySelector<HTMLElement>('[data-copy-source]');
    const text = () => button.dataset.codeCopy || source()?.textContent?.trim() || '';
    button.dataset.copyState = 'idle';
    const feedback = createCopyFeedback((state) => {
      const next = state.pending ? 'pending' : state.copied ? 'done' : state.status ? 'failed' : 'idle';
      // A failure stays on screen, with its text selected, until the next click.
      if (next === 'idle' && button.dataset.copyState === 'failed') return;
      button.dataset.copyState = next;
      if (status) status.textContent = next === 'done' ? 'Copied' : next === 'failed' ? FAILED : '';
      if (next === 'failed') select(source());
    }, undefined, button);
    button.addEventListener('click', () => void feedback.copy(text()));
    // The rest of the row copies too, unless the reader is selecting text or using a control inside it.
    row.addEventListener('click', (event) => {
      if (!(event.target instanceof Element) || event.target.closest('button, a, summary, nav')) return;
      if (window.getSelection()?.isCollapsed === false) return;
      button.click();
    });
  }
}
