import type { Check, Days, History } from './status-history';

const day = 86_400_000;
const week = 7 * day;
type Entry = [string, number, number, number | null, number, string?];
type Index = { generatedAt: string; times: number[]; weeks: string[] };
type Batch = { at: number; entries: Entry[] };
type Page = { batches: Batch[]; cursor: string | null };
let lastWindow: { date: string; days: Days; history: History } | undefined;
const completeWeeks = new Map<string, Batch[]>();

async function json<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch('/status/feed/' + path, { signal });
  if (!response.ok) throw new Error('Scheduled check history is unavailable');
  return response.json();
}
async function readWeek(date: string, signal: AbortSignal) {
  const cached = completeWeeks.get(date);
  if (cached) return cached;
  const batches: Batch[] = [];
  let cursor: string | null = null;
  do {
    const query: string = cursor ? '?cursor=' + encodeURIComponent(cursor) : '';
    const page: Page = await json('weeks/' + date + '.json' + query, signal);
    batches.push(...page.batches);
    cursor = page.cursor;
  } while (cursor);
  if (Date.now() > Date.parse(date) + week + day) completeWeeks.set(date, batches);
  return batches;
}

export async function readWorkerHistory(days: Days, signal: AbortSignal) {
  const index = await json<Index>('index.json', signal);
  if (lastWindow?.date === index.generatedAt && lastWindow.days === days) return lastWindow.history;
  const end = Date.parse(index.generatedAt), start = end - days * day;
  const weeks = index.weeks.filter(date => Date.parse(date) + week > start && Date.parse(date) <= end);
  const chunks = await Promise.all(weeks.map(date => readWeek(date, signal)));
  const samples: Record<string, Check[]> = {};
  let lastBatch = 0;
  for (const batches of chunks) {
    for (const batch of batches) {
      if (batch.at > end) continue;
      lastBatch = Math.max(lastBatch, batch.at);
      for (const [id, at, ok, httpStatus, latencyMs, reason] of batch.entries) {
        if (at >= start && at <= end) (samples[id] ??= []).push({
          checkedAt: new Date(at).toISOString(), ok: ok === 1, httpStatus, latencyMs, reason
        });
      }
    }
  }
  if (lastBatch !== end) throw new Error('The newest check has not reached this feed yet');
  const gaps = index.times.slice(1).map((t, i) => index.times[i] - t).sort((a, b) => a - b);
  const mid = Math.floor(gaps.length / 2);
  const interval = gaps.length ? { seconds: Math.round((gaps[mid] + gaps[(gaps.length - 1) >> 1]) / 2000), count: gaps.length + 1 } : undefined;
  const history = { samples, generatedAt: index.generatedAt, interval };
  lastWindow = { date: index.generatedAt, days, history };
  for (const date of completeWeeks.keys()) if (!index.weeks.includes(date)) completeWeeks.delete(date);
  return history;
}

export function combineHistory(archive: History, live: History, days: Days): History {
  const generatedAt = live.generatedAt > archive.generatedAt ? live.generatedAt : archive.generatedAt;
  const cutoff = Date.parse(generatedAt) - days * day;
  const samples: History['samples'] = {};
  for (const id of new Set([...Object.keys(archive.samples), ...Object.keys(live.samples)])) {
    const rows = [...(archive.samples[id] ?? []), ...(live.samples[id] ?? [])];
    const seen = new Set<string>();
    samples[id] = rows.filter(row => {
      const key = JSON.stringify([row.checkedAt, row.ok, row.httpStatus, row.latencyMs, row.reason]);
      if (Date.parse(row.checkedAt) < cutoff || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => a.checkedAt.localeCompare(b.checkedAt));
  }
  return { generatedAt, samples, interval: live.interval };
}
