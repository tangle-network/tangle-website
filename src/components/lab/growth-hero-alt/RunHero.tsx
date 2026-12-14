// One production run replayed in the product's own parts: nine agents given the same task at the same moment,
// each on its own machine, shown as the kit's run rows (RunRowShell) in the order they finished, with one agent
// open in its session (AgentTimeline). Time is the recording's; each cost is that machine's billing-ledger rows.
// The first frame is the finished run; it then replays at real speed. Reduced motion keeps the finished run.
import { AgentTimeline, type AgentTimelineItem } from '@tangle-network/ui/chat';
import { RunRowShell } from '@tangle-network/ui/run';
import { TextShimmer } from '@tangle-network/ui/primitives';
import { memo, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import run from './wall5-run.json';
import './run-hero.css';

type Step = { t: number; item: any };
export type Agent = (typeof run.agents)[number] & { steps: Step[] };

export const AGENTS = (run.agents as Agent[]).slice().sort((a, b) => a.end - b.end);
export const END = Math.max(...AGENTS.map((a) => a.end));
// No agent prints before its CLI is up (about 8 s in), so the replay starts just before the first recorded step.
export const START = Math.max(0, Math.min(...AGENTS.map((a) => a.steps[0]?.t ?? 0)) - 0.6);
export const FIRST = 'p9';
export const LOGO: Record<string, string> = {
  'claude-code': '/images/harness/claude-code.svg',
  codex: '/images/harness/codex.png',
  opencode: '/images/harness/opencode.svg',
  pi: '/images/harness/pi.svg',
};
export const usd = (n: number) => `$${n.toFixed(4)}`;
export const secs = (n: number) => `${n < 10 ? n.toFixed(1) : n.toFixed(0)} s`;
const TASK = run.task;
// The billing ledger's rows as they were written (machine time and model calls); the finished run sums to the bill.
export const spentAt = (t: number) => (run.charges as number[][]).reduce((sum, [ct, u]) => sum + (ct <= t ? u : 0), 0);

// The replay clock: the finished run for 2 s on first view, then the recording at real speed from the first output,
// looping. It redraws twice a second (a step lands within 0.5 s of its recorded time; 51.1 fps at 2 Hz against 34.9
// at 5 Hz in round r5 at 1440). Paused off screen and in hidden tabs; reduced motion keeps the finished run.
export function useReplay(root: RefObject<HTMLElement | null>) {
  const [t, setT] = useState(END);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const hz = Math.max(1, Math.min(10, Number(new URLSearchParams(location.search).get('hz')) || 2));
    const HOLD = 2000, TAIL = 5000;
    const LOOP = (END - START) * 1000 + TAIL;
    let raf = 0, last = 0, elapsed = -HOLD, visible = false;
    const tick = (now: number) => {
      if (last) elapsed = elapsed < 0 ? elapsed + now - last : (elapsed + now - last) % LOOP;
      last = now;
      const next = elapsed < 0 ? END : Math.min(END, Math.floor(((START * 1000 + elapsed) / 1000) * hz) / hz);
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
  return t;
}

// The open session's items at time t: the task as the user's message, the newest 16 recorded steps (the pane shows
// about ten, and a short list keeps each update's layout small), then the agent's result once it ends.
export function sessionItems(a: Agent, t: number): AgentTimelineItem[] {
  const items: AgentTimelineItem[] = [{ id: 'task', kind: 'message', role: 'user', content: TASK } as AgentTimelineItem, ...stepsAt(a, t).slice(-16)];
  if (t >= a.end) {
    items.push(a.outcome === 'done'
      ? { id: 'result', kind: 'artifact', title: `Changes ready: ${a.diffStat}`, description: `npm test: ${a.testsAfter.pass} passing, ${a.testsAfter.fail} failing`, meta: <span className="rh-mono">{usd(a.costUsd)} · {secs(a.end)}</span>, tone: 'success' }
      : { id: 'result', kind: 'status', label: 'Stopped with an error', detail: a.error, tone: 'error' });
  }
  return items;
}
export const itemsSig = (items: AgentTimelineItem[]) => items.map((i: any) => `${i.id}:${i.call?.status ?? (i.content?.length ?? i.kind)}`).join('|');

// Until the reader picks an agent, the open session follows the work: when the open agent has been finished for
// 6 s, it moves to the next agent still working that went on to finish (failed runs stay one click away).
export function useFollow(t: number) {
  const [sel, setSel] = useState(FIRST);
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current) return;
    if (t >= END || t < START + 0.5) { if (sel !== FIRST) setSel(FIRST); return; }
    const cur = AGENTS.find((a) => a.key === sel)!;
    if (t < cur.end + 6) return;
    const next = AGENTS.find((a) => a.outcome === 'done' && a.end > t);
    if (next && next.key !== sel) setSel(next.key);
  }, [t, sel]);
  return [sel, (key: string) => { picked.current = true; setSel(key); }] as const;
}

export function stepsAt(a: Agent, t: number) {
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
  return `npm test ${a.testsAfter.pass} passing · ${a.diffStat}`;
}

// The open session: the task as the user's message, then the agent's own recorded steps, newest at the bottom.
export const Session = memo(function Session({ a, items, done, running }: { a: Agent; sig: string; items: AgentTimelineItem[]; done: boolean; running: boolean }) {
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
  const root = useRef<HTMLDivElement>(null);
  const t = useReplay(root);
  const [sel, pick] = useFollow(t);
  // Lab measurement only: ?calm draws running rows without the shimmer and the session without the thinking dots.
  const [calm, setCalm] = useState(false);
  useEffect(() => { setCalm(new URLSearchParams(location.search).has('calm')); }, []);

  const a = AGENTS.find((x) => x.key === sel)!;
  const done = t >= a.end;
  const started = (a.steps[0]?.t ?? 0) <= t;
  const items = sessionItems(a, t);
  const sig = itemsSig(items);
  const spent = spentAt(t);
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
                {/* RunRowShell draws its own (disabled) button, and buttons cannot nest, so the row is a div with button semantics. */}
                <div
                  role="button"
                  tabIndex={0}
                  className={`rh-row${x.key === sel ? ' on' : ''}`}
                  aria-pressed={x.key === sel}
                  onClick={() => pick(x.key)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(x.key); } }}
                >
                  <RunRowShell
                    icon={<img src={LOGO[x.harness]} alt="" width={14} height={14} />}
                    title={going && !calm ? <TextShimmer>{x.agent}</TextShimmer> : x.agent}
                    status={status as any}
                    actions={fin ? <span className="rh-mono rh-row-meta">{secs(x.end)} · {usd(x.costUsd)}</span> : undefined}
                  />
                  {/* The agent's latest command while it works; its recorded result once it ends. */}
                  <span className={`rh-line rh-mono${fin && x.outcome !== 'done' ? ' bad' : ''}${fin && x.outcome === 'done' ? ' ok' : ''}`}>
                    {fin ? resultLine(x) : going ? latestLine(x, t) : 'starting'}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
        <Session a={a} sig={sig} items={items} done={done} running={started && !done && !calm} />
      </div>
    </div>
  );
}
