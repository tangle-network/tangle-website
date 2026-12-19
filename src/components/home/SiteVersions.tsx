import { useEffect, useState } from 'react';
import { AgentProductsGrid, type ProductRun } from '@tangle-network/ui/story';
import record from '../../data/midnight-broth.json';

// One prompt, four sandboxes, four versions of the same site. Each card is a real Claude Code run on production Tangle
// (18 Dec 2026): its own words and tool calls as they arrived, the page it wrote (drawn in a frame that runs no scripts)
// and its machine bill from getSpendCap(). Every sandbox was deleted after the run. Each card plays from its own start.

const claude = { id: 'claude-code', name: 'Claude Code', logo: '/images/harness/claude-code.svg', model: { name: 'Sonnet 5.5' } };
const runs: ProductRun[] = record.runs.map((r, i) => ({
  id: r.id, agent: claude, sandboxId: r.sandboxId, startMs: r.startMs, endMs: r.endMs, outcome: 'done' as const, lines: r.lines,
  result: { html: r.html, title: `Midnight Broth, version ${i + 1}` },
  bill: { machineUsd: r.machineUsd, modelNote: 'on the Claude plan' },
}));

export default function SiteVersions() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? <AgentProductsGrid prompt={record.prompt} runs={runs} speed={2} /> : <div className="sv-wait" />;
}
