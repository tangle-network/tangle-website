import { combineHistory, readWorkerHistory } from './worker-status';

export type Check = {
  checkedAt: string;
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  reason?: string;
};

export type Days = 7 | 90;
export type History = { generatedAt: string; samples: Record<string, Check[]>; interval?: { seconds: number; count: number } };
export const DAY = 86_400_000;

type Snapshot = {
  generatedAt: string;
  services: { id: string; current: Check; history: { samples?: Check[] }[] }[];
};

export function readSnapshot(snapshot: Snapshot, days: Days): History {
  const cutoff = Date.parse(snapshot.generatedAt) - days * DAY;
  const samples: History['samples'] = {};
  for (const service of snapshot.services) {
    const rows = service.history.flatMap(day => day.samples ?? []);
    if (!rows.some(row => row.checkedAt === service.current.checkedAt)) rows.push(service.current);
    samples[service.id] = rows.filter(row => Date.parse(row.checkedAt) >= cutoff)
      .sort((a, b) => a.checkedAt.localeCompare(b.checkedAt));
  }
  return { generatedAt: snapshot.generatedAt, samples };
}

export async function loadSnapshotHistory(days: Days, signal: AbortSignal): Promise<History> {
  const response = await fetch('/status/history.json', { signal });
  if (!response.ok) throw new Error('Status history is unavailable');
  return readSnapshot(await response.json(), days);
}

const raw = 'https://raw.githubusercontent.com/tangle-network/tangle-website';
const WEEK = 7 * DAY;
type Manifest = { version: number; generatedAt: string; snapshotAt: string; revision: string; weeks: Record<string, string> };
type PackedRow = [offsetMs: number, ok: 0 | 1, httpStatus: number | null, latencyMs: number, reason?: string];
type Chunk = Record<string, PackedRow[]>;
const weekCache = new Map<string, { digest: string; chunk: Chunk }>();

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Check feed returned HTTP ' + response.status);
  return await response.json();
}

async function loadArchive(days: Days, initial: History, signal: AbortSignal): Promise<History> {
  const manifest = await getJson<Manifest>(raw + '/status-data/index.json', signal);
  if (manifest.version !== 1 || !/^[a-f0-9]{40}$/.test(manifest.revision)) throw new Error('Unknown check feed');
  // A site deploy can publish its snapshot before the next feed writer imports it.
  let snapshot: History | undefined;
  if (initial.generatedAt > manifest.snapshotAt) {
    snapshot = days === 7 ? initial : await loadSnapshotHistory(days, signal);
  }
  const generatedAt = snapshot && snapshot.generatedAt > manifest.generatedAt ? snapshot.generatedAt : manifest.generatedAt;
  const end = Date.parse(generatedAt), start = end - days * DAY;
  const samples: History['samples'] = {};
  const weeks = Object.entries(manifest.weeks).filter(([date]) => {
    const monday = Date.parse(date + 'T00:00:00Z');
    return monday <= end && monday + WEEK > start;
  }).sort(([a], [b]) => a.localeCompare(b));

  const chunks = await Promise.all(weeks.map(async ([date, digest]) => {
    const hit = weekCache.get(date);
    if (hit?.digest === digest) return hit.chunk;
    const chunk = await getJson<Chunk>(raw + '/' + manifest.revision + '/weeks/' + date + '.json', signal);
    weekCache.set(date, { digest, chunk });
    return chunk;
  }));
  chunks.forEach((chunk, index) => {
    const monday = Date.parse(weeks[index][0] + 'T00:00:00Z');
    for (const [id, rows] of Object.entries(chunk)) {
      const service = samples[id] ??= [];
      for (const [offset, ok, httpStatus, latencyMs, reason] of rows) {
        const time = monday + offset;
        if (time >= start && time <= end) {
          service.push({ checkedAt: new Date(time).toISOString(), ok: ok === 1, httpStatus, latencyMs, reason });
        }
      }
    }
  });
  for (const date of weekCache.keys()) if (!(date in manifest.weeks)) weekCache.delete(date);

  if (snapshot) {
    for (const [id, rows] of Object.entries(snapshot.samples)) {
      const service = samples[id] ??= [];
      const recorded = new Set(service.map(row => row.checkedAt));
      for (const row of rows) {
        if (Date.parse(row.checkedAt) >= start && !recorded.has(row.checkedAt)) service.push(row);
      }
      service.sort((a, b) => a.checkedAt.localeCompare(b.checkedAt));
    }
  }
  return { generatedAt, samples };
}

export async function loadStatusHistory(days: Days, initial: History, signal: AbortSignal, previous?: History) {
  const [archive, worker] = await Promise.allSettled([
    loadArchive(days, initial, signal), readWorkerHistory(days, signal)
  ]);
  // Keep the last complete window when either publisher is down. A failed archive
  // read must not throw away fresh checks from the scheduler (or vice versa).
  if (worker.status === 'rejected') {
    if (archive.status === 'rejected') throw archive.reason;
    const history = previous ? combineHistory(previous, archive.value, days) : archive.value;
    return { ...history, unavailable: 'worker' };
  }
  const base = archive.status === 'fulfilled' ? archive.value : previous ?? initial;
  return {
    ...combineHistory(base, worker.value, days),
    unavailable: archive.status === 'rejected' ? 'archive' : null,
  };
}
