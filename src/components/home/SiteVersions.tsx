import { useEffect, useState } from 'react';
import { AgentProductsGrid, type ProductRun } from '@tangle-network/ui/story';
import record from '../../data/midnight-broth.json';

// One prompt, four sandboxes, four versions of the same site. Each card is a real Claude Code run on production Tangle
// (19 Dec 2026, Sonnet 5.5 on a Claude plan, the be-ambitious skill from dotfiles 8d61ec9 on its profile): the page it
// wrote (drawn in a frame that runs no scripts), how long the run took and its machine bill from getSpendCap(). Every
// sandbox was deleted after the run. The agent is named once, over the grid. The program that made them:
// growth-runs/story-code-1218/work/versions5.ts on drew-gtr-pro.
//
// The grid plays as a time-lapse: each card's page fills in as its run goes and is done 2 to 4 s after the grid comes into
// view, 0.6 s apart, in the order the runs finished. The line under each page gives the run's real length.

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const cost = (usd: number) => `$${(Math.ceil(usd * 10_000) / 10_000).toFixed(4)}`;
const byEnd = [...record.runs].sort((a, b) => a.endMs - b.endMs);
const claude = { id: 'claude-code', name: 'Claude Code', logo: '/images/harness/claude-code.svg', model: { name: 'Sonnet 5.5' } };
const runs: ProductRun[] = record.runs.map((r, i) => {
  const endMs = 2000 + byEnd.indexOf(r) * 600;
  return {
    id: r.id, agent: claude, sandboxId: r.sandboxId, startMs: 0, endMs, outcome: 'done' as const, lines: [],
    label: `Version ${i + 1}`, note: `${clock(r.endMs - r.startMs)} · ${cost(r.machineUsd)}`,
    result: { html: r.html, title: `Midnight Broth, version ${i + 1}` },
  };
});

export default function SiteVersions() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted
    ? <AgentProductsGrid compact prompt={record.prompt} byline="Claude Code · Sonnet 5.5 · on the Claude plan" runs={runs} holdMs={24_000} />
    : <div className="sv-wait" />;
}
