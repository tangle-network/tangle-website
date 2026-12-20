import { useEffect, useState } from 'react';
import type { StoryClip } from '../../data/agent-story';

// Every pane opens on its own step. Copy always takes the whole runnable file.
function line(source: string, pattern: string) {
  const index = source.split('\n').findIndex(value => value.includes(pattern));
  if (index < 0) throw new Error(`Agent program no longer includes ${pattern}`);
  return index + 1;
}

export function programs(id: string, clip: Pick<StoryClip, 'typescript' | 'python'>, ts: string, py: string) {
  return {
    typescript: { source: clip.typescript, filename: `${id}.mts`, focusLine: line(clip.typescript, ts) },
    python: { source: clip.python, filename: `${id}.py`, focusLine: line(clip.python, py) },
  };
}

export type EditorState = { language: 'typescript' | 'python'; keys: Record<string, number> };
const panes = ['profile', 'sandbox', 'run', 'watch'];

export function useEditorLanguage() {
  const [state, setState] = useState<EditorState>({ language: 'typescript', keys: {} });
  useEffect(() => {
    // ProgramEditor owns its tabs and exposes only initialLanguage. Observe the selected
    // tab for keyboard and pointer changes. Reopen just the other panes to preserve focus.
    const observer = new MutationObserver(changes => {
      for (const change of changes) {
        const tab = change.target as HTMLElement;
        if (!tab.matches('[role="tab"][aria-selected="true"]')) continue;
        const pane = tab.closest('article')?.id;
        const language = tab.textContent === 'Python' ? 'python' : 'typescript';
        setState(prev => {
          if (language === prev.language) return prev;
          const keys = { ...prev.keys };
          for (const id of panes) if (id !== pane) keys[id] = (keys[id] ?? 0) + 1;
          return { language, keys };
        });
      }
    });
    for (const id of panes) {
      const root = document.getElementById(id);
      if (root) observer.observe(root, { subtree: true, attributeFilter: ['aria-selected'] });
    }
    return () => observer.disconnect();
  }, []);
  return state;
}
