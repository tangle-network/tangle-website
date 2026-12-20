import { useEffect, useState } from 'react';
import { ChevronUp, PanelBottomClose, PanelBottomOpen, Pause, Play } from 'lucide-react';
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@tangle-network/ui/primitives';
import { Cast } from './Cast';
import { useRunClock } from '@tangle-network/ui/story';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

// The bottom rows in each TUI hold input shortcuts and status controls. Keep the most
// recent line of actual output in view. The entire screen is available by scrolling.
const footer: Record<string, number> = { 'claude-code': 24, codex: 25, opencode: 20, pi: 26, hermes: 28, prime: 23 };

function Screen({ agent, paused, folded }: { agent: Harness; paused: boolean; folded: boolean }) {
  const clip = story[agent.id];
  // Open on the first commands instead of the waiting screen at the start of the Codex take.
  const start = agent.id === 'codex' ? 12_900 : 0;
  const [held, hold] = useState<number>();
  const { ref, clockMs } = useRunClock<HTMLDivElement>({
    endMs: clip.durationMs - start, holdMs: 3800, atMs: held,
  });
  useEffect(() => {
    if (paused !== (held != null)) hold(paused ? clockMs : undefined);
  }, [paused, clockMs, held]);

  // Batch adjacent writes from the same TUI refresh. The replay still applies every recorded byte.
  const time = start + Math.floor(clockMs / 100) * 100;
  return <div ref={ref} className="wb-screen" hidden={folded}>
    <Cast src={clip.cast} positionMs={time} title={`${agent.name} terminal on Tangle`}
      footer={footer[agent.id]} />
  </div>;
}

type Props = { agent: Harness; agents: Harness[]; choose: (index: number) => void; compact?: boolean };

export function Recording({ agent, agents, choose, compact = false }: Props) {
  const [paused, pause] = useState(false);
  const [folded, setFolded] = useState(false);
  const action = paused ? 'Resume replay' : 'Pause replay';
  return <div className={`wb-terminal${compact ? ' wb-drawer' : ''}`} data-code-scheme="dark" data-folded={folded}>
    <div className="wb-term-head">
      <Select value={agent.id} onValueChange={id => choose(agents.findIndex(item => item.id === id))}>
        <SelectTrigger size="sm" aria-label={compact ? 'Agent in dock' : 'Agent in terminal'}>
          <SelectValue><img src={agent.logo} alt="" width="23" height="23" />{agent.name}</SelectValue>
        </SelectTrigger>
        <SelectContent data-theme="website">
          {agents.map(({ id, name, logo }) => <SelectItem value={id} key={id} textValue={name}>
            <span className="inline-flex items-center gap-2"><img src={logo} alt="" width="20" height="20" />{name}</span>
          </SelectItem>)}
        </SelectContent>
      </Select>
      <span className="wb-location"><img src="/images/providers/price/tangle-knot.svg" alt="Tangle" width="18" height="18" />{story[agent.id].sandboxId}</span>
      <div className="wb-term-actions">
        {!folded && <Button variant="bare" className="wb-pause" type="button" aria-label={action} title={action} onClick={() => pause(!paused)}>
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </Button>}
        {compact && <>
          <a href="#use-cases" aria-label="Open full terminal" title="Open full terminal"><ChevronUp size={19} /></a>
          <Button variant="bare" type="button" onClick={() => setFolded(!folded)}
            aria-label={folded ? 'Show terminal' : 'Hide terminal'} title={folded ? 'Show terminal' : 'Hide terminal'} aria-expanded={!folded}>
            {folded ? <PanelBottomOpen size={18} /> : <PanelBottomClose size={18} />}
          </Button>
        </>}
      </div>
    </div>
    <Screen key={agent.id} agent={agent} paused={paused} folded={folded} />
  </div>;
}
