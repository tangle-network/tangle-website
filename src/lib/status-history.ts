export type Check = {
  checkedAt: string;
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  reason?: string;
};

export type Days = 7 | 90;
export type History = { generatedAt: string; samples: Record<string, Check[]> };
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

export async function loadStatusHistory(days: Days): Promise<History> {
  const response = await fetch('/status/history.json');
  if (!response.ok) throw new Error('Status history is unavailable');
  return readSnapshot(await response.json(), days);
}
