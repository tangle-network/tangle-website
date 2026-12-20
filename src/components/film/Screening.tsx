import { useEffect, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { Button } from '@tangle-network/ui/primitives';
import { TerminalStage, useRunClock, type AgentRun } from '@tangle-network/ui/story';
import { TerminalReplay, terminalTheme } from '@tangle-network/ui/marketing';

type Props = { run: AgentRun; duration: number; columns?: number; playMs?: number; from?: number; prompt?: string };

/** The original cast keeps its dimensions. Replay mirrors it onto a wrapping
 * terminal for narrow screens, so the cursor moves still land on the right row. */
export default function Screening({ run, duration, columns = 120, from = 0, playMs = duration - from, prompt }: Props) {
  const [paused, pause] = useState<number>();
  const { ref, clockMs, still } = useRunClock<HTMLDivElement>({ endMs: playMs, atMs: paused });
  const [width, resize] = useState(0);
  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => resize(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref]);

  if (run.terminal?.kind !== 'cast') return null;
  const position = from + clockMs * (duration - from) / playMs;
  const font = Math.max(13, Math.min(17, Math.floor((width - 44) / (columns * .61))));
  const wrap = width < 44 + columns * 7.9;
  const node = width > 0 && <TerminalReplay key={run.id + font + wrap} src={run.terminal.src}
    fontSize={font} positionMs={position} theme={terminalTheme} readable={wrap}
    title={run.agent.name + ' in ' + run.sandboxId} />;
  return <div className="screening" ref={ref} data-recording={run.id}>
    <TerminalStage sandbox="tangle" clock={false} clockMs={position} prompt={prompt}
      runs={[{ ...run, terminal: { kind: 'live', node } }]} />
    {!still && <Button className="transport" variant="ghost" size="icon" aria-label={paused == null ? 'Pause recording' : 'Resume recording'}
      onClick={() => pause(paused == null ? clockMs : undefined)}>
      {paused == null ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
    </Button>}
  </div>;
}
