// The shape every case study fills with its own recording. The page holds the small part (who worked with whom, and when the
// pictures were made); the record itself loads when the reader reaches it.
import { atom } from 'nanostores';

export interface TeamAgent { id: string; name: string; role: string }
export type Link = [from: string, to: string, messages: number];
export interface Picture { at: string; src: string; caption: string; w: number; h: number }
export interface Team {
  key: string; name: string; from: string; to: string;
  /** Where the record opens, a moment with a lot going on. */
  open: string;
  /** What the recording does not hold, in one sentence. */
  after: string;
  /** The recording stops well before the team did. */
  early?: boolean;
  agents: TeamAgent[]; links: Link[];
  /** Pairs where one agent wrote to another and the message was turned away. */
  refused: [from: string, to: string][];
  /** Whoever ran the team, and when they first asked its lead for something new. */
  asked: string;
  pictures: Picture[];
}
/** Whoever ran the team is not one of its agents. Messages name them by this id. */
export const ASKER = 'operator';
/** The chosen team, shared by the map and the record. */
export const chosen = atom<string>('');

const hour = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' });
/** One clock for the whole page: Pacific time, such as 2:17 am. */
export const clock = (at: number | string) => hour.format(new Date(at)).replace(/\s*([AP])M$/, (_, half: string) => ` ${half.toLowerCase()}m`);

export interface Spot { x: number; y: number; side: 'left' | 'right' | 'middle' | 'top' }
/** The first agent sits in the middle and the rest stand round it in the order they started, clockwise from the top, spaced so
 *  every name has a line of its own. Whoever ran the team stands above. Positions are shares of the box, 0 to 1, and `inset` is
 *  the room each side keeps for names. */
export function places(agents: TeamAgent[], inset: number): Map<string, Spot> {
  const [hub, ...rim] = agents, out = new Map<string, Spot>([[hub.id, { x: .5, y: .5, side: 'middle' }], [ASKER, { x: .5, y: .01, side: 'top' }]]), right = Math.ceil(rim.length / 2);
  rim.forEach((agent, i) => {
    const onRight = i < right, n = onRight ? right : rim.length - right, k = onRight ? i : rim.length - 1 - i;
    const y = n === 1 ? .5 : .025 + .95 * (k / (n - 1)), lean = Math.sqrt(Math.max(0, 1 - ((y - .5) / .5) ** 2)), reach = (.5 - inset) * lean;
    out.set(agent.id, { x: onRight ? .5 + reach : .5 - reach, y, side: onRight ? 'right' : 'left' });
  });
  return out;
}
const straight = (a: Spot, b: Spot) => a.side === 'middle' || b.side === 'middle';
/** A line between two agents on the rim bends towards the middle, so it is told apart from a line to the lead. */
export const bend = (a: Spot, b: Spot, w: number, h: number) => straight(a, b)
  ? `M${a.x * w} ${a.y * h}L${b.x * w} ${b.y * h}`
  : `M${a.x * w} ${a.y * h}Q${(.5 + (a.x + b.x - 1) * .22) * w} ${(.5 + (a.y + b.y - 1) * .22) * h} ${b.x * w} ${b.y * h}`;
/** The point `k` of the way along the same line. */
export const along = (a: Spot, b: Spot, k: number): [number, number] => {
  if (straight(a, b)) return [a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k];
  const cx = .5 + (a.x + b.x - 1) * .22, cy = .5 + (a.y + b.y - 1) * .22, u = 1 - k;
  return [u * u * a.x + 2 * u * k * cx + k * k * b.x, u * u * a.y + 2 * u * k * cy + k * k * b.y];
};
export const ROLES: Record<string, string> = {
  lead: 'Runs the team', builder: 'Builds a part', critic: 'Attacks the result', 'independent checker': 'Checks work it had no hand in', 'explanations and records': 'Explains the work and keeps the records',
  'checks and sums': 'Does the sums and the checks', 'films and pictures': 'Makes the pictures', assembly: 'Works out how it goes together', study: 'Studies real examples first',
};
