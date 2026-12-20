import { TerminalReplay } from '@tangle-network/ui/marketing';
import { TerminalStage, terminalTheme, type AgentRun } from '@tangle-network/ui/story';

type Props = { run: AgentRun; clockMs: number; rows?: number };

// Feed the original cast to the shared wrapping replay. Its offscreen xterm keeps the recording's
// native columns for cursor movement while the reader's view wraps at the available width.
function focus(run: AgentRun, time: number) {
  // Some full-screen apps park the cursor in a status bar well below the output.
  if (run.id === 'opencode') return time >= 7800 && time < 9900 ? 'PERFECT' : '┃';
  if (run.id === 'opencode-evolve') return '┃';
  if (run.id === 'pi') return time < 24000 ? 'box' : 'pixel';
  if (run.id === 'codex' && time < 6400) return 'time travel';
}

export default function Replay({ run, clockMs, rows = 32 }: Props) {
  if (run.terminal?.kind !== 'cast') return null;
  const { src } = run.terminal;
  const screen = <TerminalReplay key={src} title={run.agent.name + ' in ' + run.sandboxId}
    src={src} positionMs={Math.min(clockMs, run.endMs ?? Infinity)}
    revealText={focus(run, clockMs)}
    fontSize={rows === 30 ? 14 : 15} readable theme={terminalTheme} />;
  return <TerminalStage clock={false} sandbox="tangle" rows={rows} clockMs={clockMs}
    runs={[{ ...run, terminal: { kind: 'live', node: screen } }]} />;
}
