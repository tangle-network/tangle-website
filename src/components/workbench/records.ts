import { readFile } from 'node:fs/promises';
import { story } from '../../data/agent-story';

// The green marks on a tab are a histogram of terminal output, not a progress estimate.
export async function recordingActivity() {
  const entries = await Promise.all(Object.entries(story).map(async ([id, clip]) => {
    const source = await readFile(`public${clip.cast}`, 'utf8');
    const bars = Array<number>(32).fill(0);
    for (const line of source.trim().split('\n').slice(1)) {
      const [seconds, event] = JSON.parse(line);
      if (event === 'o') bars[Math.min(bars.length - 1, Math.floor(seconds * 1000 / clip.durationMs * bars.length))]++;
    }
    const max = Math.max(...bars);
    return [id, bars.map(value => Math.sqrt(value / max))] as const;
  }));
  return Object.fromEntries(entries);
}

export type Measurement = { task: string; agent: string; round: number; score: number; cost_usd?: number };
export type BenchmarkData = {
  tasks: Record<string, string>;
  agents: Record<string, string>;
  runs: Measurement[];
  source?: string;
};

type Label = string | { id: string; label?: string; name?: string; title?: string; prompt?: string };
const names = (rows: Label[]) => Object.fromEntries(rows.map(item => typeof item === 'string'
  ? [item, item] : [item.id, item.label ?? item.name ?? item.title ?? item.prompt ?? item.id]));

export async function readBenchmark(): Promise<BenchmarkData | null> {
  // Measure each prompt separately. The recorded OpenCode climb is independent of this file.
  const file = await readFile('src/data/harness-benchmark.json', 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!file) return null;
  const data = JSON.parse(file);
  const runs = data.runs.filter((r: Measurement) => r.agent && r.task && Number.isFinite(r.round) && Number.isFinite(r.score));
  return runs.length ? { tasks: names(data.tasks), agents: names(data.agents), runs, source: data.source } : null;
}
