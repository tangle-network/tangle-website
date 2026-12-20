import { readFileSync } from 'node:fs';
import dataset from './harness-benchmark.json';
import type { Harness } from './harnesses';
import { evolveRun } from './benchmark';
import { story } from './agent-story';

type Point = [round: number, score: number];
type Entry = string | { id: string; name?: string; title?: string; label?: string; prompt?: string; harness?: string };
type Observation = {
  task: string; agent: string; round: number; score: number;
  sandbox?: string; cost_usd?: number; seconds?: number;
};
type Campaign = {
  tasks: Entry[];
  agents: Entry[];
  runs: Observation[];
  measured: string;
  source: string;
};

export type Track = {
  name: string;
  logo: string;
  points: Point[];
  slices?: Record<number, { heat: string; color: string }>;
  timing?: Record<number, string>;
  stopped?: boolean;
  observation?: Observation;
};
export type Task = {
  id: string;
  title: string;
  prompt?: string;
  sandbox?: string;
  agents: { name: string; logo: string }[];
  tracks: Track[];
  metric: 'Score' | 'Toast score' | 'Speedup';
  href: string;
  action: string;
};

const idOf = (entry: Entry) => typeof entry === 'string' ? entry : entry.id;
const label = (entry: Entry) => typeof entry === 'string' ? entry : entry.name ?? entry.title ?? entry.label ?? entry.id;

function campaignTasks(campaign: Campaign, registry: Harness[]): Task[] {
  return campaign.tasks.map((task): Task => {
    const id = idOf(task);
    const runs = campaign.runs.filter(run => run.task === id);
    const tracks = campaign.agents.flatMap(agent => {
      const key = idOf(agent);
      const history = runs.filter(run => run.agent === key).sort((a, b) => a.round - b.round);
      const points = history.map(({ round, score }): Point => [round, score]);
      if (!points.length) return [];
      if (points.some(([round, score], i) => !Number.isFinite(score) || !Number.isInteger(round) || round === points[i - 1]?.[0])) {
        throw new Error(`Invalid score history for ${id} / ${key}`);
      }
      const harness = typeof agent === 'string' ? key : agent.harness ?? key;
      const match = registry.find(h => h.id === harness || h.name.toLowerCase() === harness.toLowerCase());
      if (!match) throw new Error(`Unregistered coding agent in harness-benchmark.json: ${harness}`);
      const name = label(agent) === match.id ? match.name : label(agent);
      return [{ name, logo: match.logo, points, observation: history.length === 1 ? history[0] : undefined }];
    });
    if (tracks.reduce((count, track) => count + track.points.length, 0) !== runs.length) {
      throw new Error(`Unknown agent in harness-benchmark.json for ${id}`);
    }
    return {
      id, title: label(task), prompt: typeof task === 'string' ? undefined : task.prompt,
      agents: tracks.map(({ name, logo }) => ({ name, logo })), tracks, metric: 'Score',
      href: '/examples/?example=evals%2Fcompare-harnesses#quickstart-title', action: 'Open benchmark code',
    };
  }).filter(task => task.tracks.length);
}

// These are the two contiguous histories printed in the same terminal. Limit the
// comparison to their common prefix. The rest of seed 7 was folded by OpenCode.
function toastTask(registry: Harness[]): Task {
  const { name, logo } = registry.find(h => h.id === 'opencode')!;
  const clip = story.opencode;
  const seeds: Track[] = [];
  for (const line of readFileSync('public' + clip.cast, 'utf8').trim().split('\n').slice(1)) {
    const [, , output] = JSON.parse(line) as [number, string, string];
    const plain = output.replace(/\x1b\[[?\d;:]*[@-~]/g, '');
    const seed = plain.match(/(?:hill climbing\s+\(seed = |worst seed: )(\d+)/)?.[1];
    if (!seed) continue;
    const points: Point[] = [];
    const slices: Track['slices'] = {};
    const row = /(\d+)\s+P=\s*[\d.]+W\s+t=\s*[\d.]+s\s+d=\s*[\d.]+cm\s+f=\d+\s+([\d.]+)\s+([\d.]+)C\s+(\w+)/g;
    for (const [, round, score, heat, color] of plain.matchAll(row)) {
      if (Number(round) !== points.length + 1) break;
      points.push([Number(round), Number(score)]);
      slices[Number(round)] = { heat, color };
    }
    if (points.length) seeds.push({ name: 'Seed ' + seed, logo, points, slices });
  }
  const common = Math.min(...seeds.map(s => s.points.length));
  if (seeds.length !== 2 || !common) throw new Error('The simulator recording no longer contains both climbs');
  return {
    id: 'toast', title: 'Make the perfect toast', sandbox: clip.sandboxId,
    prompt: 'Write a toast simulator. Find the right heat and timing from different starting points.',
    agents: [{ name, logo }], metric: 'Toast score',
    tracks: seeds.map(track => ({ ...track, points: track.points.slice(0, common) })),
    href: '/?agent=opencode#terminal', action: 'Watch the run',
  };
}

function parserTask(): Task {
  // Speed relative to the same sandbox's starting point. Only the two
  // recorded endpoints are plotted. The interim estimate was never graded.
  return {
    id: 'parser', title: 'Speed up a log parser', prompt: evolveRun.task.text,
    agents: evolveRun.runs.map(({ agent: { name, logo } }) => ({ name, logo })),
    metric: 'Speedup', href: '#workbench', action: 'Inspect the patch',
    tracks: evolveRun.outcomes.map(({ agent, measure, outcome }) => {
      const speed = measure?.after === 'unchanged' ? 1 : Number.parseFloat(measure!.result);
      return {
        name: agent.name, logo: agent.logo, stopped: outcome === 'stopped', points: [[0, 1], [1, speed]],
        timing: { 0: measure!.before, 1: outcome === 'stopped' ? 'Stopped' : measure!.after },
      };
    }),
  };
}

export function scoreboard(registry: Harness[]): Task[] {
  const measured = campaignTasks(dataset, registry);
  // Prefer a comparative climb as soon as there is one. A single pass is a
  // result to inspect, never a second point on a curve.
  const climbs = measured.filter(task => task.tracks.some(t => t.points.length > 1));
  const results = measured.filter(task => !climbs.includes(task));
  return [...climbs, toastTask(registry), parserTask(), ...results];
}
