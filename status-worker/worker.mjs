import services from '../src/data/status-services.json' with { type: 'json' };
import { checkService } from '../scripts/check-status-service.mjs';

const day = 86_400_000;
const reverseTime = time => String(9_999_999_999_999 - time).padStart(13, '0');
function weekStart(time) {
  const date = new Date(time);
  return Math.floor(time / day) * day - ((date.getUTCDay() + 6) % 7) * day;
}
const weekPrefix = week => 'batches/' + reverseTime(week) + '/';

// Each write owns one immutable key. A delayed or repeated invocation cannot
// overwrite another batch. Both the publication clock and all probe clocks are real.
export async function publish(checks, entries, now = Date.now()) {
  const week = weekStart(now);
  const metadata = { at: now };
  const body = JSON.stringify(entries);
  // List calls can return typical seven-probe batches in one read. Larger
  // failure descriptions stay intact in the value and are fetched on demand.
  if (new TextEncoder().encode(JSON.stringify({ at: now, entries })).length <= 1024) metadata.entries = entries;
  const key = weekPrefix(week) + reverseTime(now) + '/' + crypto.randomUUID();
  const marker = 'weeks/' + reverseTime(week);
  const date = new Date(week).toISOString().slice(0, 10);
  if (!await checks.get(marker)) await checks.put(marker, date, { metadata: { date } });
  await checks.put(key, body, { metadata });
}
async function recent(checks) {
  const page = await checks.list({ prefix: 'batches/', limit: 25 });
  const times = page.keys.map(k => k.metadata.at).sort((a, b) => b - a);
  if (!times.length) return Response.json({ error: 'Awaiting the first check' }, { status: 503 });
  const markers = await checks.list({ prefix: 'weeks/', limit: 15 });
  const weeks = new Set(markers.keys.map(k => k.metadata.date));
  weeks.add(new Date(weekStart(times[0])).toISOString().slice(0, 10));
  return Response.json({ generatedAt: new Date(times[0]).toISOString(), times, weeks: [...weeks] }, {
    headers: { 'Cache-Control': 'no-store' }
  });
}
async function listWeek(checks, week, cursor) {
  const page = await checks.list({ prefix: weekPrefix(week), limit: 250, cursor: cursor || undefined });
  const batches = await Promise.all(page.keys.map(async ({name, metadata}) => {
    const entries = metadata.entries ?? await checks.get(name, 'json');
    if (!entries) throw new Error('A published batch is unavailable');
    return { at: metadata.at, entries };
  }));
  return Response.json({ batches, cursor: page.list_complete ? null : page.cursor }, {
    headers: { 'Cache-Control': Date.now() >= week + 8 * day ? 'public, max-age=86400' : 'no-store' }
  });
}
export default {
  async scheduled(_event, env) {
    const entries = await Promise.all(services.map(async service => {
      const { checkedAt, ok, httpStatus, latencyMs, reason } = await checkService(service);
      return [service.id, Date.parse(checkedAt), Number(ok), httpStatus, latencyMs, ...(reason ? [reason] : [])];
    }));
    await publish(env.CHECKS, entries);
  },
  async fetch(request, env) {
    if (request.method !== 'GET') return new Response(null, { status: 405, headers: { Allow: 'GET' } });
    const url = new URL(request.url);
    if (url.pathname === '/status/feed/index.json') return recent(env.CHECKS);
    const match = /^\/status\/feed\/weeks\/(\d{4}-\d{2}-\d{2})\.json$/.exec(url.pathname);
    const week = match ? Date.parse(match[1] + 'T00:00:00Z') : NaN;
    if (!Number.isFinite(week) || weekStart(week) !== week) return new Response(null, { status: 404 });
    return listWeek(env.CHECKS, week, url.searchParams.get('cursor'));
  }
};
