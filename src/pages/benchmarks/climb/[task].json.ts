import { readFileSync } from 'node:fs';
import benchmark from '../../../data/harness-benchmark.json';

type Turn = { round: number; score: number | null; prompt: string; output: string | null; feedback: string };
type Log = { sandbox: string; turns: Turn[] };

// Only fetch the prompts and decisions when a reader opens a task. Omit
// pilots, service diagnostics, setup metadata and any private watch URLs.
function climbTaskPaths() {
  const raw = readFileSync('src/data/harness-benchmark/climb/records.jsonl', 'utf8');
  const records = new Map(raw.trim().split('\n').map(line => {
    const { sandbox, turns }: Log = JSON.parse(line);
    return [sandbox, turns] as const;
  }));
  return benchmark.climb.tasks.map(({ id }) => {
    const turns = benchmark.climb.trajectories.filter(row => row.task === id).map(({ sandbox, scores }) => {
      const history = records.get(sandbox);
      if (!history || history.length !== scores.length) throw new Error('Missing turns for ' + sandbox);
      return [sandbox, history.map(({ round, score, prompt, output, feedback }, i) => {
        if (round !== i + 1 || score !== scores[i]) throw new Error('Score mismatch for ' + sandbox);
        return { prompt, output: output?.trim() ?? null, feedback };
      })];
    });
    return { params: { task: id }, props: { turns: Object.fromEntries(turns) } };
  });
}

export function GET({ props }: { props: { turns: unknown } }) {
  return Response.json(props.turns);
}

export { climbTaskPaths as getStaticPaths };
