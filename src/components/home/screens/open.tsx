import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';

/** The job in the recordings, in the product's own panels. Each one brings its part and its data only when it is opened. */
const panels: Record<string, () => Promise<{ default: (view: HTMLElement) => ReactNode | Promise<ReactNode> }>> = {
  terminal: () => import('./terminal'),
  files: () => import('./files'),
  preview: () => import('./preview'),
};

/** Puts the working panel where the recording was. The recording stays until the panel is ready. */
export async function open(view: HTMLElement, name: string, label: string) {
  const { default: draw } = await panels[name]();
  const content = await draw(view), panel = Object.assign(document.createElement('div'), { className: 'site-screen-panel', tabIndex: -1 });
  panel.setAttribute('role', 'region');
  panel.setAttribute('aria-label', label);
  view.replaceChildren(panel);
  panel.focus({ preventScroll: true });
  createRoot(panel).render(content);
}
