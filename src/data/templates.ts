// The workflow templates the home page's integrations frame offers: three steps each, and the apps they use.
//
// A template's id is the one the platform opens in its editor (id.tangle.tools/app/workflows/new?template=<id>); the ids
// and the recorded runs come from public/usecases.json. A step the page draws from a recorded run is checked against the
// workflow definition of that run (public/runs/usecases/<run>.json), so it is a step the run really had.
import { readFileSync } from 'node:fs';

export const EDITOR = 'https://id.tangle.tools/app/workflows/new';
export const editorHref = (id: string) => `${EDITOR}?template=${encodeURIComponent(id)}`;

type Kind = 'trigger' | 'agent' | 'script' | 'approval';
/** One of a template's three steps, as the integrations frame draws it: what it is, what it does, and the app it uses. */
export type Step = { kind: Kind | 'delivery'; label: string; app?: string };
export type Template = { id: string; name: string; run: string; apps: string[]; steps: [Step, Step, Step] };

/**
 * What each template shows: the run record it is drawn from, and its three steps in plain words. A step that names a
 * recorded step (`recorded`) must exist in that run's workflow definition, with the kind written here; the delivery
 * step of the Slack digest is the one the recording says needs a Slack connection, so it has no record. `app` is a Hub
 * connector id, so the integrations map can light the apps a template uses.
 */
const sources: { id: string; run: string; steps: [Step & { recorded?: string }, Step & { recorded?: string }, Step & { recorded?: string }] }[] = [
  { id: 'open-prs-slack-digest', run: 'open-prs-slack-morning', steps: [
    { kind: 'trigger', label: 'Every weekday at 08:00 UTC' },
    { kind: 'script', label: 'List the open pull requests', app: 'github', recorded: 'prs' },
    { kind: 'delivery', label: 'Post the digest to Slack', app: 'slack' },
  ] },
  { id: 'release-notes-to-x', run: 'release-notes-to-x', steps: [
    { kind: 'script', label: 'Get the release notes', app: 'github', recorded: 'release' },
    { kind: 'agent', label: 'Draft the post for X', app: 'twitter', recorded: 'draft' },
    { kind: 'approval', label: 'Approve it or discard it', recorded: 'approve' },
  ] },
  { id: 'engineering-audit', run: 'engineering-audit', steps: [
    { kind: 'agent', label: 'Five auditors read the repository', app: 'github', recorded: 'audit-architecture' },
    { kind: 'agent', label: 'Five verifiers check each finding', recorded: 'verify-architecture' },
    { kind: 'agent', label: 'Write the ranked report', recorded: 'synthesize' },
  ] },
];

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

function build({ id, run, steps }: (typeof sources)[number]): Template {
  const record = JSON.parse(readFileSync(`public/runs/usecases/${run}.json`, 'utf8')) as { title: string; definition: string };
  const recorded = parseSteps(record.definition);
  for (const step of steps) {
    if (!step.recorded) continue;
    const found = recorded.find((r) => r.id === step.recorded);
    if (!found) throw new Error(`templates: "${step.label}" names the step "${step.recorded}", which the recorded run ${run} does not have`);
    if (found.kind !== step.kind) throw new Error(`templates: "${step.label}" is a ${step.kind} step, and the recorded run ${run} has it as ${found.kind}`);
  }
  const apps = [...new Set(steps.flatMap((step) => (step.app ? [step.app] : [])))];
  return { id, name: record.title, run, apps, steps: steps.map(({ kind, label, app }) => ({ kind, label, app })) as Template['steps'] };
}

export const templates: Template[] = sources.map(build);
