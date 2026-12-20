import { readFileSync } from 'node:fs';

type RecordedTurn = { round: number; score: number | null; prompt: string; output: string | null; feedback: string };
type Recording = { sandbox: string; turns: RecordedTurn[] };

let histories: Map<string, RecordedTurn[]> | undefined;

export function recordedClimbTurns(sandbox: string, scores: (number | null)[]) {
  if (!histories) {
    const raw = readFileSync('src/data/harness-benchmark/climb/records.jsonl', 'utf8');
    histories = new Map(raw.trim().split('\n').map(line => {
      const record: Recording = JSON.parse(line);
      return [record.sandbox, record.turns] as const;
    }));
  }
  const history = histories.get(sandbox);
  if (!history || history.length !== scores.length) throw new Error('Missing turns for ' + sandbox);
  return history.map(({ round, score, prompt, output, feedback }, i) => {
    if (round !== i + 1 || score !== scores[i]) throw new Error('Score mismatch for ' + sandbox);
    return { prompt, output: output?.trim() ?? null, feedback };
  });
}
