// One production run replayed in the product's own parts: nine agents given the same task at the same moment,
// each on its own machine, shown as the kit's run rows (RunRowShell) in the order they finished, with one agent
// open in its session (AgentTimeline). Time is the recording's; each cost is that machine's billing-ledger rows.
// The first frame is the finished run; it then replays at real speed. Reduced motion keeps the finished run.
import { AgentTimeline, type AgentTimelineItem } from '@tangle-network/ui/chat';
import { RunRowShell } from '@tangle-network/ui/run';
import { TextShimmer } from '@tangle-network/ui/primitives';
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import run from './wall5-run.json';
import './run-hero.css';

type Step = { t: number; item: any };
type Agent = (typeof run.agents)[number] & { steps: Step[] };

const AGENTS = (run.agents as Agent[]).slice().sort((a, b) => a.end - b.end);
const END = Math.max(...AGENTS.map((a) => a.end));
// No agent prints before its CLI is up (about 8 s in), so the replay starts just before the first recorded step.
const START = Math.max(0, Math.min(...AGENTS.map((a) => a.steps[0]?.t ?? 0)) - 0.6);
const FIRST = 'p9';
const LOGO: Record<string, string> = {
  'claude-code': '/images/harness/claude-code.svg',
  codex: '/images/harness/codex.png',
  opencode: '/images/harness/opencode.svg',
  pi: '/images/harness/pi.svg',
};
const usd = (n: number) => `$${n.toFixed(4)}`;
const secs = (n: number) => `${n < 10 ? n.toFixed(1) : n.toFixed(0)} s`;
const TASK = run.task;

function stepsAt(a: Agent, t: number) {
  const byId = new Map<string, any>();
  for (const s of a.steps) if (s.t <= t) byId.set(s.item.id, s.item);
  return [...byId.values()];
}

function latestLine(a: Agent, t: number): string {
  for (let i = a.steps.length - 1; i >= 0; i--) {
    const s = a.steps[i];
    if (s.t > t) continue;
    if (s.item.kind === 'tool') return s.item.call.label;
  }
  return 'reading the repo';
}

function resultLine(a: Agent) {
  if (a.outcome !== 'done') return 'stopped with an error';
  return `${a.testsAfter.pass} tests pass · ${a.diffStat.replace(' in 3 files', '')}`;
}

// The open session: the task as the user's message, then the agent's own recorded steps, newest at the bottom.
const Session = memo(function Session({ a, items, done, running }: { a: Agent; sig: string; items: AgentTimelineItem[]; done: boolean; running: boolean }) {
  const body = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  useLayoutEffect(() => {
    const el = body.current;
    if (el && follow.current) el.scrollTop = el.scrollHeight;
  });
  return (
    <section className="rh-session" aria-label={`${a.agent} session`}>
      <header className="rh-session-head">
        <img src={LOGO[a.harness]} alt="" width={16} height={16} />
        <b>{a.agent}</b>
        <span className="rh-mono rh-dim">{a.machine}</span>
        <span className="rh-mono rh-dim rh-model">{a.model}</span>
      </header>
      <div
        className="rh-session-body"
        ref={body}
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        <AgentTimeline items={items} isThinking={running && !done} />
      </div>
    </section>
  );
}, (p, n) => p.sig === n.sig && p.done === n.done && p.running === n.running && p.a === n.a);

export default function RunHero() {
  const [t, setT] = useState(END);
  const [sel, setSel] = useState(FIRST);
  const picked = useRef(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Hold the finished run for 2 s on first view, then replay from the first output at real speed.
    const HOLD = 2000, TAIL = 5000;
    const LOOP = (END - START) * 1000 + TAIL;
    let raf = 0, last = 0, elapsed = -HOLD, visible = false;
    const tick = (now: number) => {
      if (last) elapsed = elapsed < 0 ? elapsed + now - last : (elapsed + now - last) % LOOP;
      last = now;
      // State moves in fifths of a second: a step lands within 0.2 s of its recorded time, at five renders a second.
      const next = elapsed < 0 ? END : Math.min(END, Math.floor((START * 1000 + elapsed) / 200) / 5);
      setT((cur) => (cur === next ? cur : next));
      raf = requestAnimationFrame(tick);
    };
    const sync = () => {
      const on = visible && !document.hidden;
      if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); }
      if (!on && raf) { cancelAnimationFrame(raf); raf = 0; }
      if (root.current) root.current.dataset.state = on ? 'playing' : 'paused';
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { threshold: 0.05 });
    if (root.current) io.observe(root.current);
    document.addEventListener('visibilitychange', sync);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', sync); cancelAnimationFrame(raf); };
  }, []);

  // Until the reader picks an agent, the open session follows the work: when the open agent has been finished
  // for 6 s, it moves to the next agent still working that went on to finish (failed runs stay one click away).
  useEffect(() => {
    if (picked.current) return;
    if (t >= END || t < START + 0.5) { if (sel !== FIRST) setSel(FIRST); return; }
    const cur = AGENTS.find((a) => a.key === sel)!;
    if (t < cur.end + 6) return;
    const next = AGENTS.find((a) => a.outcome === 'done' && a.end > t);
    if (next && next.key !== sel) setSel(next.key);
  }, [t, sel]);

  const a = AGENTS.find((x) => x.key === sel)!;
  const done = t >= a.end;
  const started = (a.steps[0]?.t ?? 0) <= t;
  const items: AgentTimelineItem[] = [{ id: 'task', kind: 'message', role: 'user', content: TASK } as AgentTimelineItem, ...stepsAt(a, t)];
  if (done) {
    items.push(a.outcome === 'done'
      ? { id: 'result', kind: 'artifact', title: `Changes ready: ${a.diffStat}`, description: `npm test: ${a.testsAfter.pass} passing, ${a.testsAfter.fail} failing`, meta: <span className="rh-mono">{usd(a.costUsd)} · {secs(a.end)}</span>, tone: 'success' }
      : { id: 'result', kind: 'status', label: 'Stopped with an error', detail: a.error, tone: 'error' });
  }
  const sig = items.map((i: any) => `${i.id}:${i.call?.status ?? (i.content?.length ?? i.kind)}`).join('|');
  const spent = run.agents.reduce((sum, x) => sum + (t >= x.end ? x.costUsd : 0), 0);
  const finished = AGENTS.filter((x) => t >= x.end).length;

  return (
    <div ref={root} className="rh" aria-label={`A production run replayed: ${AGENTS.length} coding agents given the same task at once on ${run.repo.split('@')[0].replace('https://github.com/', '')}, each on its own machine.`}>
      <div className="rh-bar">
        <span className="rh-mono rh-repo">{run.repo.replace('https://github.com/', '').replace('@', ' @ ')}</span>
        <span className="rh-bar-right rh-mono">
          <span>{finished} of {AGENTS.length} done</span>
          <span>{usd(spent)}</span>
          <span className="rh-clock">{t.toFixed(1)} s</span>
        </span>
      </div>
      <div className="rh-main">
        <ol className="rh-rail" aria-label="Agents, in the order they finished">
          {AGENTS.map((x) => {
            const fin = t >= x.end;
            const going = !fin && (x.steps[0]?.t ?? 99) <= t;
            const status = fin ? (x.outcome === 'done' ? 'success' : 'error') : going ? 'running' : 'idle';
            return (
              <li key={x.key}>
                <button
                  type="button"
                  className={`rh-row${x.key === sel ? ' on' : ''}`}
                  aria-pressed={x.key === sel}
                  onClick={() => { picked.current = true; setSel(x.key); }}
                >
                  <RunRowShell
                    icon={<img src={LOGO[x.harness]} alt="" width={14} height={14} />}
                    title={going ? <TextShimmer>{x.agent}</TextShimmer> : x.agent}
                    description={fin ? resultLine(x) : going ? latestLine(x, t) : 'starting'}
                    descriptionMono
                    status={status as any}
                    actions={<span className="rh-mono rh-row-meta">{fin ? <>{usd(x.costUsd)} · {secs(x.end)}</> : going ? secs(t) : ''}</span>}
                  />
                </button>
              </li>
            );
          })}
        </ol>
        <Session a={a} sig={sig} items={items} done={done} running={started && !done} />
      </div>
    </div>
  );
}
