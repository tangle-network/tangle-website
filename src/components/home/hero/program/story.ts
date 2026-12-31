import { hash } from '../kit';
import { V, climb, steps, type Reading, type Run } from '../run';

/* An invented run: a file of prices, a paper that shrank it from 100 MB to 40, and a fleet that starts from the paper. */
/** The versions that found a smaller program, and the size it packs the file to. */
const FOUND: [v: number, mb: number][] = [[1, 100], [3, 90], [5, 78], [8, 70], [10, 61], [13, 55], [16, 48], [19, 44], [22, 40], [27, 35], [31, 33], [35, 32], [40, 31]];
export const PAPER = 40, BITS = 64;
const undone: Record<number, number> = { 7: 86, 18: 57, 29: 41 };
export const sizeAt = (v: number) => FOUND.reduce((a, [at, mb]) => (at <= v ? mb : a), 100);
/** What the program does by then, in words. */
const IDEAS: [number, string][] = [[1, 'Stores every price in full.'], [5, 'Stores each price as a whole number.'], [10, 'Packs small numbers into fewer bits.'], [22, 'Keeps the odd ones separately.'], [27, 'Most prices end in 99. Stores only the ones that don’t.'], [40, 'Picks the best method for each block.']];
export const idea = (v: number) => IDEAS.reduce((a, [at, text]) => (at <= v ? text : a), '');

export const prices = [19.99, 4.99, 129.99, 7.25, 24.99, 248000, 9.99, 59.99, 12.4, 349.99, 2.99, 89.99, 15.05, 39.99];
const ends99 = (p: number) => Math.round(p * 100) % 100 === 99, odd = (p: number) => p > 1e4;
/** The bits a row takes at a size. Rows are even until the odd price is kept apart, and then until the 99s are left out. */
export function bits(row: number, mb: number): number {
  const p = prices[row], mean = mb / 100 * BITS, n = prices.length;
  if (mb > PAPER) return Math.round(mean);
  if (mb === PAPER) return Math.round(odd(p) ? mean + 20.4 : mean - 20.4 / (n - 1));
  const few = prices.filter((q) => !ends99(q)).length, extra = 15; return Math.round(ends99(p) ? mean - extra * few / n : mean + extra * (n - few) / n);
}
const raw = prices.map((p) => { const b = new DataView(new ArrayBuffer(8)); b.setFloat64(0, p); return b.getBigUint64(0).toString(2).padStart(64, '0'); });
export const content = (row: number, mb: number) => { const p = prices[row], n = bits(row, mb); return mb > 90 ? raw[row] : (mb < PAPER && ends99(p) ? Math.floor(p) : Math.round(p * 100)).toString(2).padStart(n, '0').slice(-n); };

/* Every program the fleet tried is one square, and the squares are the Tangle mark. */
const MARK = ['3ffff8', 'fffffc', 'e1c00e', '1c0e007', '1806003', '1807003', '1c03007', 'f0381e', '7ffffc', 'fffe0', '3800', '3800', 'fffe0', '7ffffc', 'f8383e', '1c01807', '1801c03', '1801c03', '1c00e07', 'e0070e', 'fffffe', '3ffff8'];
export const COLS = 25, ROWS = MARK.length;
export interface Try { x: number; y: number; v: number; mb: number; exact: boolean; best: boolean; read: Reading }
const spots = MARK.flatMap((hex, y) => [...parseInt(hex, 16).toString(2).padStart(COLS, '0')].flatMap((on, x) => (on === '1' ? [[x, y]] : [])));
const when = (i: number) => 1 + Math.floor(i / spots.length * V);
export const tries: Try[] = spots.map(([x, y], i) => {
  const v = when(i), found = FOUND.some(([at]) => at === v), best = found && when(i + 1) !== v || i === spots.length - 1, was = best ? sizeAt(v) : sizeAt(v - (found ? 1 : 0)), lost = !best && hash(i * 7 + 3) < .17;
  const mb = best ? was : lost ? Math.max(24, Math.round(was * (.7 + .2 * hash(i)))) : Math.round(was + 1 + hash(i * 3) * 14), cents = prices[Math.floor(hash(i * 5) * 5)], near = (cents - .01).toFixed(2);
  return { x, y, v, mb, best, exact: !lost, read: { label: lost ? 'Lost a digit.' : best ? 'Kept.' : 'Exact, but larger.', text: lost ? `${cents.toFixed(2)} came back as ${near}.` : best ? idea(v) : 'Every digit came back.', facts: [{ name: 'File size', value: String(mb), unit: 'MB' }], tone: lost ? 'bad' : best && mb < PAPER ? 'best' : 'good' } };
});
export const lost = (v: number) => tries.filter((t) => t.v <= v && !t.exact).length;
/** The most programs tried under one version: one agent each. */
const AT_ONCE = Math.max(...Array.from({ length: V }, (_, k) => tries.filter((t) => t.v === k + 1).length));

export const programRun: Run = {
  goal: 'Shrink this 100 MB file without losing\na digit. The paper got it to 40.', low: true, range: [25, 102],
  target: { at: PAPER, label: 'The paper, 40 MB', beaten: 'Beats the paper’s 40 MB' },
  steps: steps([
    '[Scale] Packs the file and weighs it.', 'Reads the paper before it starts.', '[Exact check] Unpacks every file and compares each digit.', 'Changes one thing at a time.', 'Gives each agent its own computer.',
    'Shows every agent the best program so far.', '-Checks only the first thousand prices.', 'Tests on a slice, then on the whole file.', 'Keeps the best three programs, not one.', '[Waste map] Shows where the file still wastes space.',
    'Writes down why each program failed.', 'Never tries the same failure twice.', 'Splits hard cases between two agents.', 'Finds the prices that break a program.', 'Lets two agents merge their programs.',
    '[Stopwatch] Rejects a program too slow to use.', 'Retires a test that never failed.', '-Lets agents pass their own programs.', 'Rewrites its own instructions.', 'Reads the code the paper’s authors wrote.',
    'Asks for five ideas nobody has tried.', '[Paper reviewer] Compares each program with the paper’s.', 'Checks that the paper’s size is real.', 'Shares each good idea with the whole fleet.', 'Gives the hard blocks to three agents.',
    'Counts which digits come up most.', '[Pattern finder] Tells agents what the prices have in common.', 'Checks the pattern on other files.', '-Drops the exact check to save an hour.', 'Puts the exact check back, twice.',
    'Weighs each block, not only the file.', 'Settles ties by speed.', '[Second reviewer] Tries to break each program.', 'Feeds it prices with typing mistakes.', 'Tests a million files that never existed.',
    'Throws out rules nobody uses.', 'Asks two reviewers to agree.', 'Runs the program on an old computer.', 'Reads every rejected program again.', 'Repacks the whole file from a clean start.',
  ], (v) => undone[v] ?? sizeAt(v)),
  gain: (v, was) => (v === 22 ? 'Matches the paper.' : v === 27 ? 'Beats the paper.' : `${sizeAt(was) - sizeAt(v)} MB smaller.`),
  facts: (v) => [{ name: 'Current\nfile size', value: String(sizeAt(v)), unit: 'MB', wide: '100', note: 'from 100 MB' }],
  crew: (v) => [{ name: 'Agents\nat work', value: String(AT_ONCE) }, { name: 'Programs\nrejected', value: String(tries.filter((t) => t.v <= v && !t.best).length), wide: '251', note: `${lost(v)} lost a digit` }],
  read: (i) => tries[i]?.read ?? null,
};
export const crossed = climb(programRun).cross;
