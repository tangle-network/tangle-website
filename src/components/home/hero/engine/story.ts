import { hash } from '../kit';
import { steps, type Reading, type Run } from '../run';

/* An invented run. The fleet improves its own tools forty times; twenty of those versions find a better engine. */
/** The versions that found a better engine, with its weight in kilograms and its hottest wall in degrees. */
const FOUND: [v: number, kg: number, hot: number][] = [[1, 118, 1140], [3, 112, 1140], [5, 105, 1130], [7, 101, 1055], [9, 95, 1000], [11, 90, 975], [13, 86, 950], [15, 82, 930], [16, 78, 915], [17, 75, 900], [19, 71, 870], [20, 69, 850], [21, 67, 830], [23, 64, 785], [25, 62, 765], [27, 57, 725], [30, 54, 700], [33, 51, 675], [36, 48, 655], [40, 46, 640]];
export const STAGES = FOUND.length, EACH = 6;
/** The first stage to beat the target. From here on the engine is gold. */
export const WON = 15;
export const bestAt = (v: number) => { let k = 0; while (k + 1 < STAGES && FOUND[k + 1][0] <= v) k++; return k; };
export const stageOf = (v: number) => FOUND.findIndex((f) => f[0] === v);

/** What one agent tried and what a simulator said about it, by the way it fails. Then how much heavier and hotter that makes it. */
const WAYS: Record<number, [text: string, kg: number, hot: number]> = {
  0: ['Kept the thick wall. Too heavy.', 1.5, 1.02], 1: ['Took metal from the throat. In simulation it burns through.', 1.02, 1.85], 2: ['Thinned every joint. In simulation it cracks under load.', .97, 1.1],
  3: ['Leaned out too far. In simulation the print fails halfway.', 1.04, 1.06], 4: ['Shaved the bell. In simulation it buckles.', .96, 1.16], 6: ['Stacked it in rings. In simulation the layers slip.', 1.06, 1.09],
  7: ['Made the channels finer. In simulation they clog.', 1.04, 1.26], 8: ['Cut holes to save weight. In simulation it leaks.', .92, 1.22], 9: ['Left out the pipes. Nothing cools the wall.', .84, 1.4], 10: ['Twisted the channels tighter. They close up.', 1.05, 1.24],
  11: ['Stretched the whole engine. Too tall for the rocket.', 1.12, 1.05], 12: ['Halved the cooling. In simulation the wall overheats.', .97, 1.8], 13: ['Copied the last winner. No lighter.', 1.05, 1.02],
};
/** Five designs thrown away at every stage, as [picture, way it fails]. */
const THROWN: [number, number][][] = [[[0, 1], [1, 0], [3, 3], [4, 8], [5, 2]], [[0, 2], [1, 12], [2, 4], [3, 7], [4, 6]], [[0, 11], [2, 13], [3, 9], [4, 1], [5, 0]], [[0, 0], [2, 3], [3, 8], [4, 2], [5, 12]], [[0, 12], [1, 4], [2, 7], [3, 6], [4, 11]], [[1, 13], [2, 9], [3, 1], [4, 0], [6, 3]], [[1, 3], [2, 8], [3, 2], [4, 12], [5, 4]], [[0, 4], [1, 7], [2, 6], [3, 11], [4, 1]], [[0, 13], [1, 9], [2, 1], [3, 0], [5, 3]], [[0, 3], [1, 8], [2, 2], [3, 12], [4, 4]], [[0, 7], [1, 6], [2, 11], [3, 10], [4, 13]], [[0, 9], [1, 1], [2, 0], [4, 3], [5, 8]], [[0, 8], [1, 2], [2, 12], [3, 4], [4, 7]], [[0, 6], [1, 11], [2, 10], [3, 13], [5, 1]], [[0, 1], [1, 0], [3, 3], [4, 8], [5, 2]], [[0, 2], [1, 12], [2, 4], [3, 7], [4, 6]], [[0, 11], [1, 10], [2, 13], [3, 7], [4, 1]], [[0, 0], [2, 3], [3, 8], [4, 2], [5, 12]], [[0, 12], [1, 4], [2, 7], [3, 6], [4, 11]], [[0, 10], [1, 13], [3, 1], [4, 0], [6, 3]]];
export interface Design { stage: number; kept: boolean; picture: string | null; read: Reading }
const numbers = (kg: number, hot: number) => [{ name: 'Weight', value: String(kg), unit: 'kg' }, { name: 'Peak\nwall temperature', value: hot.toLocaleString('en-US'), unit: '°C' }];
/** Every design on the wall, in the order it was tried: five thrown away, then the one the fleet kept. */
export const designs: Design[] = FOUND.flatMap(([v, kg, hot], k) => Array.from({ length: EACH }, (_, n): Design => {
  const name = `Design ${k * EACH + n + 1}`; if (n === EACH - 1) return { stage: k, kept: true, picture: null, read: { label: name, text: `Kept. The best engine from version ${v}.`, facts: numbers(kg, hot), tone: k < WON ? 'good' : 'best' } };
  const [picture, way] = THROWN[k][n], [text, a, b] = WAYS[way], drift = .985 + .03 * hash(k * 17 + n), heavy = Math.round(kg * a * drift);
  return { stage: k, kept: false, picture: `r/${k}-${picture}`, read: { label: name, text, facts: numbers(way === 13 ? kg + 3 : heavy, Math.round(hot * b * drift / 5) * 5), tone: 'bad' } };
}));

/** Versions that found nothing better keep the last best; the three that were undone came out heavier. */
const undone: Record<number, number> = { 8: 111, 18: 88, 29: 71 };
export const engineRun: Run = {
  goal: 'Make it as light as you can\nwithout melting the metal.', link: { href: '/case-studies/rocket-engine/#over', text: 'See what a real fleet drew' }, low: true, range: [40, 120], rewinds: true,
  target: { at: 60, label: 'Target, 60 kg', beaten: 'Under 60 kg' },
  steps: steps([
    '[CAD tool] Draws an engine and weighs it.', 'Weighs every bolt, not just the whole.', 'Marks the metal that does no work.', 'Reads each drawing back to check it.', 'Keeps the best three, not the best one.',
    'Gives each agent its own computer.', '[Heat check] Simulates how hot the wall gets.', '-Skips the heat check to go faster.', 'Maps the hottest spots for every agent.', 'Checks the heat in half the time.',
    'Shows agents what the last ten tried.', 'Tries four metals for every drawing.', '[Crack check] Finds the load that cracks each joint.', 'Lets two agents merge their designs.', 'Drops the rule that pipes must be straight.',
    'Shares each good idea with the whole fleet.', 'Asks for ten shapes nobody has drawn.', '-Lets agents grade their own engines.', '[Print check] Tests whether a printer could build it.', 'Stops asking for parts a drill can make.',
    'Rewrites its own instructions.', 'Retires two checks that never failed.', '[Flow simulator] Follows the fuel down every channel.', 'Checks the simulator against itself.', 'Grades each channel, not the average.',
    'Gives the hard cases to three agents.', '[Failure memory] Never draws the same failure twice.', 'Sorts failures by what caused them.', '-Drops the crack check to save an hour.', 'Adds a reviewer for the throat alone.',
    'Doubles the detail near the throat.', 'Reads the notes of every rejected design.', '[Second reviewer] Tries to break each engine before it counts.', 'Settles ties by the cooler wall.', 'Splits the bell from the chamber.',
    'Tests ten times as many shapes a minute.', 'Repeats each test with rougher metal.', 'Throws out rules nobody uses.', 'Asks two reviewers to agree.', 'Reruns every check on the winner.',
  ], (v) => undone[v] ?? FOUND[bestAt(v)][1]),
  gain(v, was) { const [, a, x] = FOUND[bestAt(v)], [, b, y] = FOUND[bestAt(was)]; return y - x > 40 ? `${y - x} °C cooler.` : `${b - a} kg lighter.`; },
  facts(v) { const [, kg, hot] = FOUND[bestAt(v)], [w, t] = numbers(kg, hot); return [{ ...w, name: 'Current\nweight', wide: '177', note: `from ${FOUND[0][1]} kg` }, { ...t, name: 'Current peak\nwall temperature', wide: '2,125' }]; },
  crew: (v) => [{ name: 'Agents\nat work', value: String(EACH) }, { name: 'Designs\nrejected', value: String((bestAt(v) + 1) * (EACH - 1)), wide: '100' }],
  read: (i) => designs[i]?.read ?? null,
};
