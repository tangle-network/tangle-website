// The workflow templates the home page's integrations section offers, and the graph of each.
//
// A template's id is the one the platform opens in its editor (cloud.tangle.tools/workflows/new?template=<id>); the ids
// and the recorded runs come from public/usecases.json. The graph is read from the workflow definition of that template's
// recorded run (public/runs/usecases/<run>.json), so a step on the page is a step the run really had.
import { readFileSync } from 'node:fs';

export const EDITOR = 'https://cloud.tangle.tools/workflows/new';
export const editorHref = (id: string) => `${EDITOR}?template=${encodeURIComponent(id)}`;

type Kind = 'trigger' | 'agent' | 'script' | 'approval';
export type Node = { id: string; label: string; kind: Kind; needs: string[]; column: number; row: number };
export type Template = { id: string; name: string; run: string; nodes: Node[]; columns: number; rows: number };

/** What each template shows: the run record it is drawn from, and plain names for its steps and trigger. */
const sources: { id: string; run: string; trigger: string; steps?: Record<string, string> }[] = [
  { id: 'engineering-audit', run: 'engineering-audit', trigger: 'Run on demand', steps: { synthesize: 'Write the ranked report' } },
  { id: 'release-notes-to-x', run: 'release-notes-to-x', trigger: 'A release ships', steps: { release: 'Get the release notes', draft: 'Draft the post', approve: 'Approve or discard' } },
  { id: 'gtm-on-release', run: 'gtm-agent-from-workflow', trigger: 'A release ships', steps: { release: 'Get the release notes', gtm: 'GTM agent writes the launch angle' } },
  { id: 'open-prs-slack-digest', run: 'open-prs-slack-morning', trigger: 'Weekdays at 08:00 UTC', steps: { prs: 'List open pull requests' } },
];

const sentence = (id: string) => { const text = id.replace(/-/g, ' '); return text[0].toUpperCase() + text.slice(1); };

/** The steps of a workflow definition: each step's id, its kind and what it waits for. */
export function parseSteps(definition: string) {
  const steps: { id: string; kind: Kind; needs: string[] }[] = [];
  const lines = definition.split('\n');
  const start = lines.findIndex((line) => /^do:\s*$/.test(line));
  if (start < 0) throw new Error('templates: a workflow definition has no `do:` list');
  let listing = false;
  for (const line of lines.slice(start + 1)) {
    if (line && !line.startsWith(' ') && !line.startsWith('#')) break;
    const id = /^ {2}- id:\s*(\S+)/.exec(line);
    if (id) { steps.push({ id: id[1], kind: 'script', needs: [] }); listing = false; continue; }
    const step = steps.at(-1);
    if (!step) continue;
    const inline = /^ {4}needs:\s*\[(.*)\]\s*$/.exec(line);
    if (inline) { step.needs = inline[1].split(',').map((n) => n.trim()).filter(Boolean); listing = false; continue; }
    if (/^ {4}needs:\s*$/.test(line)) { listing = true; continue; }
    const wrapped = /^ {6}\[(.*)\]\s*$/.exec(line);
    if (listing && wrapped) { step.needs.push(...wrapped[1].split(',').map((n) => n.trim()).filter(Boolean)); listing = false; continue; }
    const item = /^ {6}- (\S+)\s*$/.exec(line);
    if (listing && item) { step.needs.push(item[1]); continue; }
    if (listing && line.trim() && !line.startsWith('      ')) listing = false;
    const kind = /^ {4}(agent\.run|script\.run|decision):/.exec(line);
    if (kind) step.kind = kind[1] === 'agent.run' ? 'agent' : kind[1] === 'decision' ? 'approval' : 'script';
  }
  if (!steps.length) throw new Error('templates: a workflow definition has no steps');
  return steps;
}

function build({ id, run, trigger, steps: names = {} }: (typeof sources)[number]): Template {
  const record = JSON.parse(readFileSync(`public/runs/usecases/${run}.json`, 'utf8')) as { title: string; definition: string };
  const steps = parseSteps(record.definition);
  const ids = new Set(steps.map((s) => s.id));
  for (const step of steps) for (const need of step.needs) if (!ids.has(need)) throw new Error(`templates: step "${step.id}" of ${run} needs "${need}", which it does not have`);
  // A step sits one column right of the furthest step it waits for; one that waits for nothing follows the trigger.
  const column = new Map<string, number>();
  const place = (stepId: string): number => {
    const known = column.get(stepId);
    if (known !== undefined) return known;
    const step = steps.find((s) => s.id === stepId)!;
    const at = 1 + Math.max(0, ...step.needs.map(place));
    column.set(stepId, at);
    return at;
  };
  steps.forEach((step) => place(step.id));
  const rows = new Map<number, number>();
  const nodes: Node[] = [{ id: 'trigger', label: trigger, kind: 'trigger', needs: [], column: 0, row: 0 }];
  for (const step of steps) {
    const c = column.get(step.id)!;
    const row = rows.get(c) ?? 0;
    rows.set(c, row + 1);
    nodes.push({ id: step.id, label: names[step.id] ?? sentence(step.id), kind: step.kind, needs: step.needs.length ? step.needs : ['trigger'], column: c, row });
  }
  const columns = 1 + Math.max(...column.values());
  return { id, name: record.title, run, nodes, columns, rows: Math.max(...rows.values()) };
}

export const templates: Template[] = sources.map(build);
