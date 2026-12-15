import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { checkService } from './check-status-service.mjs';

const directory = process.argv[2];
if (!directory) throw new Error('Pass the checked-out status-data directory.');
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
const manifestPath = join(directory, 'index.json');
const weekPath = (week) => join(directory, 'weeks', week + '.json');
const weekStart = (time) => {
  const date = new Date(time);
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
};
const config = await readJson(new URL('../src/data/status-services.json', import.meta.url));
const snapshot = await readJson(new URL('../public/status/history.json', import.meta.url));

let previous;
try {
  previous = await readJson(manifestPath);
  if (previous.version !== 1) throw new Error('Unknown status feed version');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  previous = { weeks: {} };
}

const checks = await Promise.all(config.map(async (service) => [service.id, await checkService(service)]));
const generatedAt = new Date().toISOString();
const oldestWeek = weekStart(Date.parse(generatedAt) - 90 * 86_400_000);
const updates = new Map();

// Each row stores the exact millisecond offset from the start of the UTC week and the observed result.
// Reimporting a website snapshot is idempotent, including a snapshot from a retried job.
function include(id, record) {
  const time = Date.parse(record.checkedAt);
  const week = weekStart(time);
  if (week < oldestWeek) return;
  const offset = time - Date.parse(week + 'T00:00:00Z');
  const row = [offset, Number(record.ok), record.httpStatus, record.latencyMs];
  if (record.reason) row.push(record.reason);
  if (!updates.has(week)) updates.set(week, new Map());
  const byService = updates.get(week);
  if (!byService.has(id)) byService.set(id, []);
  byService.get(id).push(row);
}

if (snapshot.generatedAt !== previous.snapshotAt) {
  for (const service of snapshot.services) {
    include(service.id, service.current);
    for (const day of service.history) {
      for (const sample of day.samples ?? []) include(service.id, sample);
    }
  }
}
for (const [id, result] of checks) {
  include(id, result);
  console.log(id, result.checkedAt, result.httpStatus ?? 'No response', result.latencyMs + 'ms', result.status);
}

await mkdir(join(directory, 'weeks'), { recursive: true });
const weeks = { ...previous.weeks };
for (const [week, byService] of updates) {
  const chunk = weeks[week] ? await readJson(weekPath(week)) : {};
  for (const [id, rows] of byService) {
    const entries = chunk[id] ?? [];
    const keys = new Set(entries.map((row) => JSON.stringify(row)));
    for (const row of rows) {
      const key = JSON.stringify(row);
      if (!keys.has(key)) {
        entries.push(row);
        keys.add(key);
      }
    }
    chunk[id] = entries.sort((a, b) => a[0] - b[0]);
  }

  // One row per line keeps Git's deltas small as a week grows.
  const lines = Object.entries(chunk).map(([id, rows]) =>
    JSON.stringify(id) + ':[' + rows.map((row) => JSON.stringify(row)).join(',\n') + ']'
  );
  const body = '{\n' + lines.join(',\n') + '\n}\n';
  const revision = createHash('sha256').update(body).digest('hex').slice(0, 16);
  if (revision !== weeks[week]) {
    await writeFile(weekPath(week), body);
    weeks[week] = revision;
  }
}
for (const week of Object.keys(weeks)) {
  if (week < oldestWeek) {
    await rm(weekPath(week));
    delete weeks[week];
  }
}
await writeFile(manifestPath, JSON.stringify({ version: 1, generatedAt, snapshotAt: snapshot.generatedAt, weeks }) + '\n');
