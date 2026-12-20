import { Button } from '@tangle-network/ui/primitives';
import { Wire } from '@tangle-network/ui/story';
import { story } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';

const titles: Record<string, string> = {
  codex: 'Ship time travel',
  'claude-code': 'Build a company',
  prime: 'Fix my microwave',
  opencode: 'Perfect the toast',
  pi: 'Center a div',
  hermes: 'Find π’s last digit',
};

type Props = { agents: Harness[]; active: Harness; choose: (id: string) => void };

function route(i: number, count: number) {
  const from = 845 + i * 11;
  const to = (i + .5) * 1200 / count + (i / (count - 1) - .5) * 14;
  const y = 32 + i * 8;
  const r = Math.min(24, Math.abs(from - to) / 2) * Math.sign(to - from);
  return 'M' + from + ' 0 V' + (y - Math.abs(r)) +
    ' Q' + from + ' ' + y + ' ' + (from + r) + ' ' + y + ' H' + (to - r) +
    ' Q' + to + ' ' + y + ' ' + to + ' ' + (y + Math.abs(r)) + ' V104';
}

// The two-column bank returns the selected output along a separate strand
// down the central aisle. The joins stay behind the cards as they narrow.
function branch(i: number, out = false) {
  const y = 90 + Math.floor(i / 2) * 138;
  const x = i % 2 ? 230 : 130;
  return out
    ? 'M' + x + ' ' + (y + 10) + ' H' + (i % 2 ? 192 : 168) + ' Q184 ' + (y + 10) + ' 184 ' + (y + 24) + ' V430'
    : 'M176 ' + (y - 32) + ' V' + (y - 16) + ' Q176 ' + (y - 5) + ' ' + (i % 2 ? 188 : 164) + ' ' + (y - 5) + ' H' + x;
}

export default function AgentRack({ agents, active, choose }: Props) {
  return (
    <div className="al-rack" role="group" aria-label="Choose an agent and task">
      <svg className="al-fan wide" viewBox="0 0 1200 104" preserveAspectRatio="none" data-circuit="" aria-hidden="true">
        {agents.map(({ id }, i) => <Wire key={id} d={route(i, agents.length)} data-picked={active.id === id || undefined}
          onClick={() => choose(id)} />)}
      </svg>
      <svg className="al-fan narrow" viewBox="0 0 360 430" preserveAspectRatio="none" data-circuit="" aria-hidden="true">
        <Wire d="M176 0 V352" />
        {agents.map(({ id }, i) => <Wire key={id} d={branch(i)} data-picked={active.id === id || undefined} onClick={() => choose(id)} />)}
        <Wire d={branch(agents.indexOf(active), true)} data-picked="" />
      </svg>
      {agents.map(agent => {
        const { sandboxId, prompt } = story[agent.id];
        const selected = active.id === agent.id;
        // The stock run card adds a time to its accessible name even with clock=false.
        // Use the same run styles with the complete assignment as the button description.
        return (
          <Button variant="bare" key={agent.id} className="sr-card" data-status="working" aria-pressed={selected}
            onClick={() => choose(agent.id)} aria-description={prompt}>
            <span className="sr-card-h">
              <img src={agent.logo} alt="" width="32" height="32" />
              <strong>{agent.name}</strong>
              <span className="sr-lamp" aria-hidden="true" />
            </span>
            <span className="sr-card-line">{titles[agent.id]}</span>
            <span className="sr-bar" data-busy="" aria-hidden="true"><i /></span>
            <span className="sr-card-f">Tangle · {sandboxId.split('-')[1]}</span>
          </Button>
        );
      })}
    </div>
  );
}
