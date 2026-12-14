// The same production run as RunHero, drawn as the race it was: nine machines on one clock in the kit's trace
// waterfall (FlowWaterfall, agents view), each lane growing as its agent works and ending in its result and ledger
// cost. The open agent's session sits below. Every span is a recorded step: a tool call from its start to its
// result, a model turn from its first streamed text to its last. Time and cost come from the record.
import { FlowWaterfall } from '@tangle-network/charts/react';
import '@tangle-network/charts/react/flow-waterfall.css';
import { useMemo, useRef } from 'react';
import { AGENTS, LOGO, Session, itemsSig, secs, sessionItems, spentAt, usd, useFollow, useReplay, type Agent } from './RunHero';
import run from './wall5-run.json';
import './run-hero.css';

type Part = { id: string; kind: 'tool' | 'model'; name: string; s: number; e: number; failed: boolean };

function toolName(call: { type: string; label: string }) {
  if (call.type === 'bash') {
    const w = call.label.trim().split(/\s+/);
    return ['npm', 'pnpm', 'npx', 'node', 'git', 'yarn'].includes(w[0]) && w[1] ? `${w[0]} ${w[1]}` : w[0];
  }
  return `${call.type} ${call.label.split('/').pop()}`;
}

// Each agent's recorded steps as intervals, computed once.
const PARTS = new Map<string, Part[]>(AGENTS.map((a: Agent) => {
  const seen = new Map<string, Part>();
  for (const { t, item } of a.steps) {
    const p = seen.get(item.id);
    if (item.kind === 'tool') {
      if (!p) seen.set(item.id, { id: item.id, kind: 'tool', name: toolName(item.call), s: t, e: item.call.status === 'running' ? Infinity : t + 0.2, failed: item.call.status === 'error' });
      else if (item.call.status !== 'running') { p.e = Math.max(t, p.s + 0.2); p.failed = item.call.status === 'error'; }
    } else if (item.kind === 'message') {
      if (!p) seen.set(item.id, { id: item.id, kind: 'model', name: 'model', s: t, e: t + 0.3, failed: false });
      else p.e = Math.max(t, p.s + 0.3);
    }
  }
  // A tool call the record never closed ends with its agent.
  for (const p of seen.values()) if (!Number.isFinite(p.e)) p.e = a.end;
  return [a.key, [...seen.values()]];
}));

function traceAt(t: number) {
  const spans: any[] = [];
  for (const a of AGENTS) {
    const fin = t >= a.end;
    spans.push({
      kind: 'pipeline', id: a.key, name: a.agent, icon: a.harness, startMs: 0, endMs: Math.min(a.end, t) * 1000,
      status: fin ? (a.outcome === 'done' ? 'done' : 'failed') : 'running',
      costUsd: fin ? a.costUsd : undefined,
      outcome: fin ? (a.outcome === 'done' ? { tone: 'ok', label: `${a.testsAfter.pass} passing` } : { tone: 'failed', label: 'error' }) : undefined,
    });
    for (const p of PARTS.get(a.key)!) {
      if (p.s > t) continue;
      const open = p.e > t;
      spans.push({ kind: p.kind, id: p.id, parentId: a.key, name: p.name, startMs: p.s * 1000, endMs: (open ? t : p.e) * 1000, status: open ? 'running' : p.failed ? 'failed' : 'done' });
    }
  }
  return { spans, totalMs: Math.max(1, t) * 1000, costUsd: spentAt(t), costBasis: 'billed' as const };
}

export default function RaceHero() {
  const root = useRef<HTMLDivElement>(null);
  const t = useReplay(root);
  const [sel, pick] = useFollow(t);
  const trace = useMemo(() => traceAt(t), [t]);
  const a = AGENTS.find((x) => x.key === sel)!;
  const items = sessionItems(a, t);
  const finished = AGENTS.filter((x) => t >= x.end).length;
  const started = (a.steps[0]?.t ?? 0) <= t;

  return (
    <div ref={root} className="rh rc" aria-label={`A production run replayed: ${AGENTS.length} coding agents given the same task at once, each on its own machine.`}>
      <div className="rh-bar">
        <span className="rh-mono rh-repo">{run.repo.replace('https://github.com/', '').replace('@', ' @ ')}</span>
        <span className="rh-bar-right rh-mono">
          <span>{finished} of {AGENTS.length} done</span>
          <span>{usd(spentAt(t))}</span>
          <span className="rh-clock">{secs(t)}</span>
        </span>
      </div>
      <div className="rc-race">
        <FlowWaterfall
          trace={trace as any}
          live={false}
          defaultView="agents"
          summary={false}
          frameless
          agentFill="outcome"
          label="Nine agents on one clock"
          selectedId={sel}
          onSelect={(span: any) => { const k = span.parentId ?? span.id; if (AGENTS.some((x) => x.key === k)) pick(k); }}
          renderIcon={(span: any) => (span.icon && LOGO[span.icon] ? <img src={LOGO[span.icon]} alt="" width={14} height={14} /> : null)}
        />
      </div>
      <div className="rc-session">
        <Session a={a} sig={itemsSig(items)} items={items} done={t >= a.end} running={started && t < a.end} />
      </div>
    </div>
  );
}
