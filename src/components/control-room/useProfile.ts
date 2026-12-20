import { useSyncExternalStore } from 'react';
import { STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

// The wall and the editors hydrate independently. A replay URL also restores
// the matching task, launch link and program when opened in a fresh tab.
const change = 'control-room:profile';
const subscribe = (update: () => void) => {
  window.addEventListener(change, update);
  window.addEventListener('popstate', update);
  return () => {
    window.removeEventListener(change, update);
    window.removeEventListener('popstate', update);
  };
};
const current = () => new URL(location.href).searchParams.get('watch') || 'codex';
const choose = (id: string) => {
  const url = new URL(location.href);
  url.searchParams.set('watch', id);
  history.replaceState(history.state, '', url);
  window.dispatchEvent(new Event(change));
};

export function useProfile(harnesses: Harness[]) {
  const id = useSyncExternalStore(subscribe, current, () => null);
  const agents = STORY_ORDER.map(key => harnesses.find(h => h.id === key)).filter((h): h is Harness => !!h);
  const active = agents.find(h => h.id === (id ?? 'codex')) ?? agents[0];
  return { agents, active, opening: id === null, choose };
}
