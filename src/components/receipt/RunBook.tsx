import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AgentRunCard, Wire } from '@tangle-network/ui/story';
import { story, STORY_ORDER } from '../../data/agent-story';
import type { Harness } from '../../data/harnesses';
import Programs from './Programs';
import Terminal from './Terminal';
import ShareLink from './ShareLink';

const subjects: Record<string, string> = {
  'claude-code': 'Build a company', codex: 'Ship time travel', prime: 'Fix the microwave',
  opencode: 'Perfect the toast', pi: 'Center a div', hermes: 'Find π’s last digit',
};

type Props = {
  harnesses: Harness[];
  children: ReactNode;
  forward?: ReactNode;
  reverse?: ReactNode;
};

// Trace the six sockets in the control-room painting. The fan below picks up
// each lead at the bottom of the image, even when the browser scales the art.
const leads = [
  'M1045 634 C1044 698 748 660 748 789 C748 831 776 850 783 887',
  'M1089 635 C1087 706 807 670 809 766 C812 823 855 850 866 887',
  'M1120 636 C1118 710 844 669 844 770 C844 823 892 849 910 887',
  'M1137 636 C1133 717 871 669 871 764 C871 820 932 847 953 887',
  'M1177 635 C1186 741 936 672 932 763 C929 815 1021 831 1068 887',
  'M1194 634 C1207 740 984 694 981 762 C979 814 1127 834 1177 887',
];

type Bank = { agents: Harness[]; selected: Harness; choose: (id: string) => void; onStack: (stacked: boolean) => void };

function Switchboard({ agents, selected, choose, onStack }: Bank) {
  const board = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [inlet, feed] = useState<string[]>([]);
  useEffect(() => {
    const root = board.current!;
    const ticket = root.querySelector<HTMLElement>('.job-ticket')!;
    const connector = document.querySelectorAll('.till-tail [data-plug]')[1];
    const plugs = [...root.querySelectorAll<SVGPathElement>('.job-art .sr-wire-core')];
    const cards = [...root.querySelectorAll<HTMLElement>('.sr-card')];
    const resize = new ResizeObserver(() => {
      const { width, top, left } = root.getBoundingClientRect();
      const compact = cards[2].offsetTop !== cards[0].offsetTop;
      onStack(compact);
      if (connector) {
        // Pick up the actual plug. CableRun changes its bends on phones.
        const end = connector.getBoundingClientRect();
        const paper = ticket.getBoundingClientRect();
        const gutter = Math.min(30, left / 2);
        feed([-1, 0, 1].map(i => {
          const x = end.left + end.width / 2 - left + i * 6;
          const outside = -gutter + i * Math.min(5, gutter / 2);
          const y = paper.top - top + 37 - i * 6;
          const bend = Math.min(gutter / 2, 15) - i * 2;
          const cross = 24 + i * 6;
          return 'M' + x + ' 0 Q' + x + ' ' + cross + ' ' + (x - 16) + ' ' + cross +
            ' H' + (outside + 14) + ' Q' + outside + ' ' + cross + ' ' + outside + ' ' + (cross + 14) +
            ' V' + (y - bend) + ' Q' + outside + ' ' + y + ' ' + (outside + bend) + ' ' + y +
            ' H' + (paper.left - left + 1);
        }));
      }
      setPaths(cards.map((el, i) => {
        const box = el.getBoundingClientRect();
        const x = box.left - left + box.width / 2;
        const y = box.top - top;
        if (compact) {
          const column = i % 2 === 0 ? -1 : 1;
          const stem = width / 2 + (13 - Math.floor(i / 2) * 5) * column;
          const mid = y + box.height / 2;
          return 'M ' + stem + ' ' + (ticket.getBoundingClientRect().bottom - top - 6) +
            ' V ' + (mid - 10) + ' q 0 10 ' + (column * 10) + ' 10 H ' + x;
        }
        const plug = plugs[i];
        const point = plug.getPointAtLength(plug.getTotalLength()).matrixTransform(plug.getScreenCTM()!);
        const start = point.y - top;
        const origin = point.x - left;
        const bend = start + (y - start) * (0.42 + i * 0.035);
        return 'M' + origin + ' ' + (start - 1) + ' C' + (origin + 15) + ' ' + bend +
          ' ' + x + ' ' + bend + ' ' + x + ' ' + (y + 5);
      }));
    });
    for (const el of [root, ticket, ...cards]) resize.observe(el);
    cards.forEach((el, i) => {
      const { name, id } = agents[i];
      el.removeAttribute('title');
      el.setAttribute('aria-label', 'Watch ' + name + ' in ' + story[id].sandboxId + '. ' + subjects[id]);
    });
    return () => resize.disconnect();
  }, [agents, onStack]);

  return (
    <div className="job-board" ref={board} data-circuit="">
      <div className="job-console">
        <div className="job-art" aria-hidden="true">
          <img src="/images/control-room.webp" loading="lazy" alt="" width="1774" height="887" />
          <svg viewBox="0 0 1774 887">
            {leads.map((d, i) => <Wire key={d} d={d} data-hot={agents[i]?.id === selected.id || undefined} />)}
          </svg>
        </div>
        <h2 className="display" id="agents-title">Bring the agent you already use.</h2>
        <div className="job-ticket light" aria-live="polite">
          <div>
            <img width="23" height="23" src={selected.logo} alt="" />Task for {selected.name}
            <a href="#terminal">Watch <span aria-hidden="true">↓</span></a>
          </div>
          <p>{story[selected.id].prompt}</p>
        </div>
      </div>
      <svg className="job-fan" aria-hidden="true">
        {inlet.map((d, i) => <Wire key={i} d={d} variant="bundle" flow={i === 1 ? 'reverse' : 'forward'} />)}
        {paths.map((d, i) => <Wire key={agents[i].id} d={d} data-hot={agents[i].id === selected.id || undefined}
          flow={agents[i].id === selected.id ? 'both' : 'forward'} onClick={() => choose(agents[i].id)} />)}
      </svg>
      <div className="job-bank" role="group" aria-label="Choose an agent to see its task and terminal">
        {agents.map(h => (
          <AgentRunCard key={h.id} agent={h} sandboxId={story[h.id].sandboxId} status="working" clock={false}
            elapsedMs={0} selected={h.id === selected.id} pinned={h.id === selected.id} lastLine={subjects[h.id]}
            onSelect={() => choose(h.id)} />
        ))}
      </div>
      <svg className="job-return" viewBox="0 0 1200 78" preserveAspectRatio="none" aria-hidden="true">
        {agents.map(({ id }, i) => {
          const x = (1212 / agents.length) * (i + 0.5) - 6;
          const port = 600 + (i - (agents.length - 1) / 2) * 14;
          return <Wire key={id} data-hot={id === selected.id || undefined} flow={id === selected.id ? 'forward' : 'off'}
            d={'M' + x + ' 0 C' + x + ' 46 ' + port + ' 28 ' + port + ' 78'} onClick={() => choose(id)} />;
        })}
      </svg>
      <svg className="job-trunk" viewBox="0 0 360 52" aria-hidden="true">
        {[-6, 0, 6].map(n => <Wire key={n} d={'M' + (180 + n) + ' -85 V52'} variant="bundle" />)}
      </svg>
    </div>
  );
}

export default function RunBook({ harnesses, children, forward, reverse }: Props) {
  const agents = useMemo(() => STORY_ORDER.map(id => harnesses.find(h => h.id === id))
    .filter((h): h is Harness => !!h && !!story[h.id]), [harnesses]);
  const [id, choose] = useState('codex');
  const [stacked, setStacked] = useState(false);
  const selected = agents.find(h => h.id === id) ?? agents[0];
  const clip = story[selected.id];
  useEffect(() => {
    const linked = new URL(location.href).searchParams.get('agent');
    if (linked && agents.some(agent => agent.id === linked)) choose(linked);
  }, [agents]);

  const pick = (next: string) => {
    choose(next);
    const stage = document.getElementById('terminal')!;
    // On a phone the bank is three rows tall. Keep the selected terminal
    // within reach, and leave the row of cards in view on larger screens.
    if (stage.getBoundingClientRect().top > innerHeight * 0.65) {
      stage.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
  };
  return (
    <>
      <section className="wrap job-runs" id="agents" aria-labelledby="agents-title" data-cta-placement="agents">
        <Switchboard agents={agents} selected={selected} choose={pick} onStack={setStacked} />
      </section>
      <section className="wrap job-wall" id="terminal" aria-label="Agent terminal">
        {/* With three rows of cards the task ticket is a screen away. */}
        <Terminal key={selected.id} agent={selected} clip={clip} prompt={stacked ? clip.prompt : undefined}
          start={selected.id === 'codex' ? 4900 : selected.id === 'prime' ? 7550 : 0} />
        <div className="job-actions">
          <a className="mk-btn mk-ghost" href="#program">See the code <span aria-hidden="true">↓</span></a>
          <ShareLink key={id} subject="replay" href={'/?agent=' + encodeURIComponent(id) + '#terminal'} />
          <details className="job-more">
            <summary>Set up another agent</summary>
            <div className="job-others">
              {harnesses.filter(h => !story[h.id]).map(h =>
                <a href={h.launchHref ?? '/agent/'} key={h.id} data-track={'agent-other:' + h.id}>
                  <img width="23" height="23" src={h.logo} alt="" loading="lazy" />{h.name}
                </a>)}
            </div>
          </details>
        </div>
      </section>
      <div className="daylight" data-theme="website">
        {children}
        <Programs agent={selected} forward={forward} reverse={reverse} />
      </div>
    </>
  );
}
