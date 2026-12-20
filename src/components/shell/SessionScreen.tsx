import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { TerminalStage } from '@tangle-network/ui/story';
import type { Harness } from '../../data/harnesses';
import type { Recording, Poster } from '../../data/session-frames';
import { story } from '../../data/agent-story';

const films = new Map<string, Promise<Recording>>();
function load(id: string) {
  if (!films.has(id)) {
    const pending = fetch('/recordings/sessions/' + id + '.json').then(res => {
      if (!res.ok) throw new Error('Missing recording');
      return res.json() as Promise<Recording>;
    });
    films.set(id, pending);
    pending.catch(() => films.delete(id));
  }
  return films.get(id)!;
}

export default function SessionScreen({agent, poster}: {agent: Harness; poster: Poster}) {
  const ref = useRef<HTMLPreElement>(null);
  const [frame, show] = useState(poster);
  const clip = story[agent.id];
  useEffect(() => {
    let disposed = false;
    let visible = false;
    let film: Recording | undefined;
    let next = 0;
    let timer: number | undefined;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const play = () => {
      clearTimeout(timer);
      if (disposed || !film || !visible || document.hidden || motion.matches) return;
      const shot = film.shots[next];
      show({ms:shot.ms, lines:shot.rows.map(n => film!.lines[n]), cursor:shot.cursor});
      next++;
      const end = next >= film.shots.length;
      if (end) next = film.shots.findIndex(s => s.ms === poster.ms);
      timer = window.setTimeout(play, end ? 2200 : film.shots[next].ms - shot.ms);
    };
    load(agent.id).then(data => {
      if (disposed) return;
      film = data;
      next = Math.max(0, data.shots.findIndex(s => s.ms >= poster.ms));
      play();
    }).catch(() => {});
    const observer = new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; play();});
    observer.observe(ref.current!);
    document.addEventListener('visibilitychange', play);
    motion.addEventListener('change', play);
    return () => {
      disposed = true;
      observer.disconnect();
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', play);
      motion.removeEventListener('change', play);
    };
  }, [agent.id, poster]);
  useLayoutEffect(() => {
    const viewport = ref.current!;
    if (viewport.matches(':hover,:focus')) return;
    const line = viewport.children[frame.cursor] as HTMLElement | undefined;
    if (line) viewport.scrollTop = Math.max(0,line.offsetTop - viewport.clientHeight * .65);
  }, [frame]);
  return <TerminalStage clock={false} clockMs={frame.ms} sandbox="tangle" runs={[{
    id: agent.id, agent:{...agent, model:{name:clip.model}}, sandboxId:clip.sandboxId,
    status:'working', startMs:0, terminal:{kind:'live',node:
      <pre className="studio-transcript" tabIndex={0} role="region" aria-label={agent.name + ' terminal output'} ref={ref}>
        {frame.lines.map((line,i) => <span key={i} data-accent={line.accent || undefined}>{line.text || ' '}</span>)}
      </pre>},
  }]} />;
}
