import { canonicalCandidateDigest } from '@tangle-network/agent-interface';

// A board is one VerticalBench campaign's record, written by the runner (`vb-publish --board`) only when its
// publication decision allowed it. The runner rechecks its sealed evidence before exporting; this consumer checks
// that the committed bytes are the record the runner signed (its digest) and that the rates it prints are the
// counts it carries. It runs no second statistical model.
export interface BoardInterval { lower: number; upper: number; level: number; method: 'task-cluster-bootstrap' }
// A suite whose own grader defines no pass (Frontier-CS ranks by mean score) carries nativeScore and no rate.
export interface BoardScore { mean: number; interval: BoardInterval }
export interface BoardProfile {
  id: string; rank: number | null; label: string; harness: string; model: string;
  attempts: number; solved: number | null; rate: number | null; interval: BoardInterval | null;
  nativeScore?: BoardScore;
  cost: { totalUsd: number; meanUsd: number; perSolvedUsd: number | null; basis: 'receipts'; receipts: number };
  medianWallMs: number;
  estimate: 'none' | 'insufficient' | 'descriptive' | 'bootstrap';
  tiers: Record<'F' | 'C' | 'B' | 'A' | 'S', number> | null;
  onFront: boolean | null;
}
export interface BoardRecord {
  version: 3;
  mode: 'ranked' | 'descriptive';
  digest: string;
  suite: { id: string; name: string; description: string; metric?: { label: string; min: number; max: number } };
  campaign: { id: string; completedAt: string; repetitions: number; shots: number };
  grader: { kind: 'app-grade'; passTier: string; graderCommit: string } | { kind: 'verification'; pass: string };
  tasks: Array<{ label: string; digest: string }>;
  profiles: BoardProfile[];
  cells: Array<{ task: string; setup: string; attempts: number; solved: number | null; costUsd: number; tiers?: Record<'F' | 'C' | 'B' | 'A' | 'S', number>; mean?: number | null }>;
}

const close = (a: number, b: number) => Math.abs(a - b) <= 2e-6; // the record rounds to six decimals
const within = (v: number, i: BoardInterval) => v >= i.lower - 2e-6 && v <= i.upper + 2e-6;

/** Every reason a parsed record is not the board the runner published, or none. */
export function boardRecordProblems(value: unknown): string[] {
  const board = value as BoardRecord;
  const problems: string[] = [];
  if (board?.version !== 3 || !['ranked', 'descriptive'].includes(board.mode)) problems.push('not a version 3 ranked or descriptive board');
  if (typeof board?.digest !== 'string') return [...problems, 'no digest'];
  const { digest, ...body } = board;
  if (canonicalCandidateDigest(body) !== digest) problems.push(`digest ${digest} does not match the record`);
  const tasks = new Set(board.tasks.map((t) => t.label));
  if (new Set(board.profiles.map((p) => p.rate === null)).size > 1) problems.push('board mixes rated and score-only profiles');
  for (const p of board.profiles) {
    const own = board.cells.filter((c) => c.setup === p.id);
    const attempts = own.reduce((n, c) => n + c.attempts, 0);
    if (own.length !== tasks.size || attempts !== p.attempts) problems.push(`profile ${p.id} counts do not match its cells`);
    const score = p.nativeScore;
    if (score) {
      const means = own.map((c) => c.mean);
      if (means.some((m) => typeof m !== 'number')) problems.push(`profile ${p.id} has a cell without a mean score`);
      else if (!close(score.mean, (means as number[]).reduce((n, m) => n + m, 0) / means.length)) problems.push(`profile ${p.id} mean score is not the mean of its cells`);
      if (!within(score.mean, score.interval)) problems.push(`profile ${p.id} interval does not contain its mean score`);
    }
    if (p.rate === null) {
      if (!score || p.interval !== null || p.solved !== null || own.some((c) => c.solved !== null)) problems.push(`profile ${p.id} has no rate and is not a score-only profile`);
    } else {
      const solved = own.reduce((n, c) => n + (c.solved ?? NaN), 0);
      if (solved !== p.solved) problems.push(`profile ${p.id} counts do not match its cells`);
      if (!close(p.rate, solved / attempts)) problems.push(`profile ${p.id} rate is not solved over attempts`);
      if (!p.interval || !within(p.rate, p.interval)) problems.push(`profile ${p.id} interval does not contain its rate`);
    }
    if (!close(p.cost.totalUsd, own.reduce((n, c) => n + c.costUsd, 0)) && Math.abs(p.cost.totalUsd - own.reduce((n, c) => n + c.costUsd, 0)) > own.length * 1e-6) problems.push(`profile ${p.id} cost is not the sum of its cells`);
  }
  return problems;
}

export function verifyBoardRecord(value: unknown, path: string): BoardRecord {
  const problems = boardRecordProblems(value);
  if (problems.length) throw new Error(`benchmark board ${path} is not a published board:\n  ${problems.join('\n  ')}`);
  return value as BoardRecord;
}
