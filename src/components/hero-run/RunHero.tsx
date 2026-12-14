// One production run replayed in the product's own parts: nine agents given the same task at the same moment,
// each on its own machine, shown as the kit's run rows (RunRowShell) in the order they finished, with one agent
// open in its session (AgentTimeline). Time is the recording's; each cost is that machine's billing-ledger rows.
// The first frame is the finished run; it then replays at real speed. Reduced motion keeps the finished run.
// Data: ./wall5-run.json, converted from growth-publish's wall5 record (production, 2026-12-14 08:53 UTC).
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
// Which model each agent ran is named where the eye lands first (Agent Container lead, 11:04 UTC): every agent in
// this record ran the same one, so the window's header names it once and the agent is the only difference.
const MODEL_NAMES: Record<string, string> = { 'deepseek/deepseek-v4.1-flash': 'DeepSeek V4.1 Flash' };
const MODELS = [...new Set(AGENTS.map((a) => a.model))];
const modelName = (id: string) => MODEL_NAMES[id] ?? id.split('/').pop()!;
const SHARED_MODEL = MODELS.length === 1 ? modelName(MODELS[0]) : null;
const usd = (n: number) => `$${n.toFixed(4)}`;
const secs = (n: number) => `${n < 10 ? n.toFixed(1) : n.toFixed(0)} s`;
// The billing ledger's rows as they were written (machine time and model calls); the finished run sums to the bill.
const spentAt = (t: number) => (run.charges as number[][]).reduce((sum, [ct, u]) => sum + (ct <= t ? u : 0), 0);

// How a failed agent stopped, from its recorded error: both Codex runs ended "truncated (finish_reason=length)
// before any visible answer was emitted", which is a reply cut off.
const cutOff = (a: Agent) => /finish_reason=length|truncated/.test(a.error);
const stopLabel = (a: Agent) => (cutOff(a) ? 'stopped: reply cut off' : 'stopped with an error');
const stopDetail = (a: Agent) => a.error.replace(/\\u2014/g, '—').split(' — ')[0];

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
  if (a.outcome !== 'done') return stopLabel(a);
  return `npm test ${a.testsAfter.pass} passing · ${a.diffStat}`;
}

// The open session's items at time t: the task as the user's message, the newest 16 recorded steps (the pane shows
// about ten, and a short list keeps each update's layout small), then the agent's result once it ends.
function sessionItems(a: Agent, t: number): AgentTimelineItem[] {
  const items: AgentTimelineItem[] = [{ id: 'task', kind: 'message', role: 'user', content: run.task } as AgentTimelineItem, ...stepsAt(a, t).slice(-16)];
  if (t >= a.end) {
    items.push(a.outcome === 'done'
      ? { id: 'result', kind: 'artifact', title: `Changes ready: ${a.diffStat}`, description: `npm test: ${a.testsAfter.pass} passing, ${a.testsAfter.fail} failing`, meta: <span className="rh-mono">{usd(a.costUsd)} · {secs(a.end)}</span>, tone: 'success' }
      : { id: 'result', kind: 'status', label: stopLabel(a).replace(/^s/, 'S'), detail: stopDetail(a), tone: 'error' });
  }
  return items;
}

// Inline code never breaks inside an identifier (run-hero.css), so a line breaks between chips instead. A chip
// longer than its whole line has nowhere else to break; it alone becomes a box that wraps inside itself.
function markLongChips(root: HTMLElement) {
  for (const c of root.querySelectorAll<HTMLElement>('.tangle-prose :not(pre) > code:not([data-long])')) {
    const block = c.closest('p, li, td, th, h1, h2, h3, h4, h5, h6, blockquote');
    if (block && c.getBoundingClientRect().right > block.getBoundingClientRect().right + 0.5) c.dataset.long = '';
  }
}

// The open session follows the newest step while the agent works. Once it has finished, it opens at the top of
// the agent's final answer (the step before its result), so the first line is a whole sentence. A reader who
// scrolls takes over until the session changes.
const Session = memo(function Session({ a, items, done, running }: { a: Agent; sig: string; items: AgentTimelineItem[]; done: boolean; running: boolean }) {
  const body = useRef<HTMLDivElement>(null);
  const follow = useRef(true);
  const shown = useRef('');
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    const ro = new ResizeObserver(() => markLongChips(el));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(() => {
    const el = body.current;
    if (el) markLongChips(el);
    // A new agent, or the same agent moving between working and finished, starts following again.
    const key = `${a.key}:${done}`;
    if (shown.current !== key) { shown.current = key; follow.current = true; }
    if (!el || !follow.current) return;
    const steps = el.querySelectorAll<HTMLElement>('[data-timeline-step]');
    const answer = done && a.outcome === 'done' && steps.length > 2 ? steps[steps.length - 2] : null;
    if (answer && answer.dataset.timelineStep !== 'tool') {
      el.scrollTop += answer.getBoundingClientRect().top - el.getBoundingClientRect().top - 8;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  });
  return (
    <section className="rh-session" aria-label={`${a.agent} session`}>
      <header className="rh-session-head">
        <img src={LOGO[a.harness]} alt="" width={16} height={16} />
        <b>{a.agent}</b>
        <span className="rh-mono rh-dim rh-machine">{a.machine}</span>
        <span className="rh-mono rh-dim rh-model">{a.model.split('/').pop()}</span>
      </header>
      <div
        className="rh-session-body"
        ref={body}
        onWheel={() => { follow.current = false; }}
        onTouchMove={() => { follow.current = false; }}
      >
        <AgentTimeline items={items} isThinking={running && !done} />
      </div>
    </section>
  );
}, (p, n) => p.sig === n.sig && p.done === n.done && p.running === n.running && p.a === n.a);

export default function RunHero() {
  const root = useRef<HTMLDivElement>(null);
  const [t, setT] = useState(END);
  const [sel, setSel] = useState(FIRST);
  const picked = useRef(false);
  const pick = (key: string) => { picked.current = true; setSel(key); };

  // The replay clock: the finished run for 2 s on first view, then the recording at real speed from the first
  // output, looping. State moves in half seconds, so React renders at most twice a second (51.1 fps at 2 Hz against
  // 34.9 at 5 Hz, measured at 1440 on a loaded host). Paused off screen and in hidden tabs.
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const HZ = 2, HOLD = 2000, TAIL = 5000;
    const LOOP = (END - START) * 1000 + TAIL;
    let raf = 0, last = 0, elapsed = -HOLD, visible = false;
    const tick = (now: number) => {
      if (last) elapsed = elapsed < 0 ? elapsed + now - last : (elapsed + now - last) % LOOP;
      last = now;
      const next = elapsed < 0 ? END : Math.min(END, Math.floor(((START * 1000 + elapsed) / 1000) * HZ) / HZ);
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
  const items = sessionItems(a, t);
  const sig = items.map((i: any) => `${i.id}:${i.call?.status ?? (i.content?.length ?? i.kind)}`).join('|');
  const finished = AGENTS.filter((x) => t >= x.end).length;
  const repo = run.repo.replace('https://github.com/', '');

  return (
    <div ref={root} className="rh" aria-label={`A production run replayed: ${AGENTS.length} coding agents${SHARED_MODEL ? ` on ${SHARED_MODEL}` : ''} given the same task at once on ${repo.split('@')[0]}, each on its own machine.`}>
      <div className="rh-bar">
        <span className="rh-title">{AGENTS.length} agents{SHARED_MODEL && <> · {SHARED_MODEL}</>}</span>
        <span className="rh-mono rh-repo">{repo.replace('@', ' @ ')}</span>
        <span className="rh-bar-right rh-mono">
          <span className="rh-done">{finished} of {AGENTS.length} done</span>
          <span>{usd(spentAt(t))}</span>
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
                    title={going ? <TextShimmer>{x.agent}</TextShimmer> : x.agent}
                    status={status as any}
                    actions={fin ? <span className="rh-mono rh-row-meta">{secs(x.end)} · {usd(x.costUsd)}</span> : undefined}
                  />
                  {/* The agent's latest command while it works; its recorded result once it ends. */}
                  <span className={`rh-line rh-mono${fin && x.outcome !== 'done' ? ' bad' : ''}${fin && x.outcome === 'done' ? ' ok' : ''}`}>
                    {fin ? resultLine(x) : going ? latestLine(x, t) : 'starting'}
                  </span>
                  {!SHARED_MODEL && <span className="rh-line rh-mono">{modelName(x.model)}</span>}
                </div>
              </li>
            );
          })}
        </ol>
        <Session a={a} sig={sig} items={items} done={done} running={started && !done} />
      </div>
    </div>
  );
}
