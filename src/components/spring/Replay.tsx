import { TerminalReplay } from '@tangle-network/ui/marketing';
import { TerminalStage, terminalTheme, type AgentRun } from '@tangle-network/ui/story';

type Props = { run: AgentRun; clockMs: number; rows?: number };

// Feed the original cast to the shared wrapping replay. Its offscreen xterm keeps the recording's
// native columns for cursor movement while the reader's view wraps at the available width.
export default function Replay({ run, clockMs, rows = 32 }: Props) {
  if (run.terminal?.kind !== 'cast') return null;
  const { src } = run.terminal;
  const screen = <TerminalReplay key={src} title={run.agent.name + ' in ' + run.sandboxId}
    src={src} positionMs={Math.min(clockMs, run.endMs ?? Infinity)}
    revealText={run.agent.id === 'codex' && clockMs < 6400 ? 'time travel' : undefined}
    fontSize={rows === 30 ? 14 : 15} readable theme={terminalTheme} />;
  return <TerminalStage clock={false} sandbox="tangle" rows={rows} clockMs={clockMs}
    runs={[{ ...run, terminal: { kind: 'live', node: screen } }]} />;
}
