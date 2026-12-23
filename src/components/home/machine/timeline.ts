import { COMMANDS, FRAMES, LINES } from './recording';

/* Play time (what you watch) against recorded time (what the clock says). Every recorded time below is read from the recordings. */
const MAP: [play: number, real: number][] = [
  [0, 0], [0.15, 0.09], [0.35, 1.9], [1.45, 4.62], [2.6, 5.4], [2.8, 9.245], [3.5, 20.38], [4.2, 23.836], [4.3, 24.137], [4.5, 25.286], [4.6, 25.683],
  [6.2, 25.822], [7.9, 25.836], [8.8, 25.843], [8.9, 25.966], [9.05, 26.158], [9.06, 27.269], [9.5, 27.493],
  // the second recording has its own clock and is kept 100 s away
  [9.51, 100], [10.2, 100.148], [10.85, 100.351], [11.25, 100.371], [12, 100.371],
];
export const END = 12;
/** The second recording begins here: the short list is switched on and three sites are tried. */
export const NET = 9.51;
export const CHAPTERS: { name: string; at: number }[] = [
  { name: 'Build', at: 0.16 }, { name: 'Start', at: 2.7 }, { name: 'Test', at: 4.5 }, { name: 'Network', at: 9.52 },
];
export const recordedAt = (p: number) => {
  for (let i = 1; i < MAP.length; i++) if (p <= MAP[i][0]) {
    const [a, x] = MAP[i - 1], [b, y] = MAP[i];
    return x + ((y - x) * (p - a)) / (b - a);
  }
  return MAP[MAP.length - 1][1];
};
export const playAt = (t: number) => {
  for (let i = 2; i < MAP.length; i++) if (t <= MAP[i][1]) {
    const [a, x] = MAP[i - 1], [b, y] = MAP[i];
    return a + ((b - a) * (t - x)) / (y - x || 1);
  }
  return END;
};

/* ---------- the terminal ---------- */
export type Seg = [style: string, text: string];
const segs = LINES.map((l): Seg[] => l ? l.split('\x01').map((s) => {
  const [k, v] = s.split('\x02');
  return [k, v.replace(/\x03(.)/g, (_, c: string) => ' '.repeat(c.charCodeAt(0) - 48))];
}) : []);
// Commands that only inspect the machine, and counts of nothing, stay in the full log and off the small screen.
const ASIDE = /^docker (compose logs|image|history|network)/, NOTHING = /^. (suites|cancelled|skipped|todo) 0$/;
const aside = COMMANDS.map(([, text, row], i) => [ASIDE.test(text), row, COMMANDS[i + 1]?.[2] ?? Infinity] as const).filter(([hide]) => hide);
const small = (line: Seg[], row: number) => !aside.some(([, from, to]) => row >= from && row < to) && !NOTHING.test(line.map((seg) => seg[1]).join('').trim());
let doc: number[] = [], seen = 0;
/** The terminal as it stood at a recorded time, oldest line first. `whole` keeps every recorded line. */
export const terminal = (t: number, whole = false): { lines: Seg[][]; key: number } => {
  if (seen && FRAMES[seen - 1][0] > t) { doc = []; seen = 0; }
  while (seen < FRAMES.length && FRAMES[seen][0] <= t) {
    const c = FRAMES[seen++][1];
    for (let i = 0; i < c.length; i += 2) doc[c[i]] = c[i + 1];
  }
  const lines: Seg[][] = [];
  for (let i = 0; i < doc.length; i++) { const line = doc[i] === undefined ? [] : segs[doc[i]]; if (whole || small(line, i)) lines.push(line); }
  while (lines.length && !lines[lines.length - 1].length) lines.pop();
  return { lines, key: seen };
};

/* ---------- the image, from `docker history` ---------- */
export type Layer = { name: string; made: string; size: string; mb: number; from: number; land: number; yours?: boolean };
export const LAYERS: Layer[] = [
  { name: 'Alpine Linux', made: 'ADD alpine-minirootfs-3.25.1', size: '9.12 MB', mb: 9.12, from: 2.142, land: 2.426 },
  { name: 'Node 22.24.0', made: 'RUN addgroup -g 1000 node && …', size: '163 MB', mb: 163, from: 2.43, land: 4.771 },
  { name: 'Yarn', made: 'RUN apk add --no-cache --virtual …', size: '5.48 MB', mb: 5.48, from: 4.5, land: 4.895 },
  { name: 'docker-entrypoint.sh', made: 'COPY docker-entrypoint.sh', size: '20.5 kB', mb: 0.0205, from: 4.62, land: 4.98 },
  { name: 'WORKDIR /app', made: 'WORKDIR /app', size: '8.19 kB', mb: 0.00819, from: 4.7, land: 5.05, yours: true },
  { name: 'package.json', made: 'COPY package.json ./', size: '12.3 kB', mb: 0.0123, from: 4.78, land: 5.076, yours: true },
  { name: 'node_modules', made: 'COPY node_modules ./node_modules', size: '5.96 MB', mb: 5.96, from: 4.86, land: 5.188, yours: true },
  { name: 'server.js', made: 'COPY server.js ./', size: '12.3 kB', mb: 0.0123, from: 4.98, land: 5.367, yours: true },
];

/* ---------- the containers, from `docker compose up`, `ps` and `network inspect` ---------- */
export type Box = 'app' | 'redis' | 'postgres';
export const BOXES: Record<Box, { image: string; ip: string; port: string; pull: [number, number]; made: number; up: number; size: string }> = {
  redis: { image: 'redis:7-alpine', ip: '172.18.0.2', port: '6379', pull: [9.889, 13.578], made: 20.679, up: 21.178, size: '58.5MB' },
  postgres: { image: 'postgres:17-alpine', ip: '172.18.0.3', port: '5432', pull: [9.889, 20.378], made: 20.679, up: 23.677, size: '439MB' },
  app: { image: 'orders-app', ip: '172.18.0.4', port: '3000', pull: [20.4, 20.778], made: 20.778, up: 23.836, size: '245MB' },
};

/* ---------- the three recorded requests; the hops follow server.js line by line ---------- */
export type Hop = { from: Box | 'terminal'; to: Box | 'terminal'; text: string; a: number; b: number; req: number };
export const REQUESTS = [
  { name: 'POST /orders', log: 'POST /orders 201 #1 oak table x2', took: '139 ms', at: 4.6, end: 6.2 },
  { name: 'GET /orders', log: 'GET /orders 200 1 rows from postgres 3.4ms', took: '15.7 ms', at: 6.2, end: 7.9 },
  { name: 'GET /orders', log: 'GET /orders 200 1 rows from redis 0.0ms', took: '8.0 ms', at: 7.9, end: 8.8 },
];
export const HOPS: Hop[] = [];
{
  const T = 'terminal' as const, A = 'app' as const, R = 'redis' as const, P = 'postgres' as const;
  const add = (req: number, hops: [Hop['from'], Hop['to'], string, number][]) => {
    let t = REQUESTS[req].at;
    for (const [from, to, text, d] of hops) { HOPS.push({ from, to, text, a: t, b: t + d, req }); t += d; }
  };
  add(0, [[T, A, 'POST /orders', 0.32], [A, P, 'insert into orders', 0.4], [P, A, '#1 oak table', 0.32], [A, R, 'del orders', 0.28], [A, T, '201', 0.28]]);
  add(1, [[T, A, 'GET /orders', 0.25], [A, R, 'get orders', 0.27], [R, A, 'nothing', 0.22], [A, P, 'select id, item, qty', 0.32], [P, A, '1 row', 0.24], [A, R, 'set orders', 0.22], [A, T, '200', 0.18]]);
  add(2, [[T, A, 'GET /orders', 0.25], [A, R, 'get orders', 0.25], [R, A, '1 row', 0.22], [A, T, '200', 0.18]]);
}
/* ---------- the three sites, from the second recording ---------- */
export const TRIES = [
  { host: 'registry.npmjs.org', code: '200', took: '0.15 s', a: 9.55, b: 10.25 },
  { host: 'github.com', code: '200', took: '0.20 s', a: 10.2, b: 10.9 },
  { host: 'pastebin.com', code: '403', took: '0.02 s', a: 10.85, b: 11.95 },
];
