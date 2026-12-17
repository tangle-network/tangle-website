// An asciinema v2 recording, fetched once per URL and kept: the output events only, in milliseconds.

export type Cast = { cols: number; rows: number; out: { atMs: number; text: string }[] };

const casts = new Map<string, Promise<Cast>>();

/**
 * An asciinema v2 file: a JSON header line, then `[seconds, code, data]` lines. With `maxGapMs`, a wait between two
 * outputs longer than that is shortened to it, so a run that sat silent for half a minute does not look stuck.
 */
export function loadCast(src: string, maxGapMs = Infinity): Promise<Cast> {
  const key = Number.isFinite(maxGapMs) ? `${src}#${maxGapMs}` : src;
  let hit = casts.get(key);
  if (!hit) {
    hit = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error(`${src} returned ${response.status}`);
      const [head, ...lines] = (await response.text()).split('\n').filter((line) => line.trim());
      const header = JSON.parse(head ?? '{}');
      const out: Cast['out'] = [];
      let saved = 0;
      for (const line of lines) {
        const [at, kind, data] = JSON.parse(line);
        if (kind !== 'o') continue;
        const atMs = at * 1000;
        const gap = atMs - (out.length ? out[out.length - 1].atMs + saved : 0);
        if (gap > maxGapMs) saved += gap - maxGapMs;
        out.push({ atMs: atMs - saved, text: String(data) });
      }
      return { cols: header.width ?? 80, rows: header.height ?? 24, out };
    });
    hit.catch(() => casts.delete(key));
    casts.set(key, hit);
  }
  return hit;
}

/** How many output events are due at `positionMs`, given how many were written before. Lower than `written` means seek back. */
export function dueAt(out: Cast['out'], written: number, positionMs: number) {
  let due = written;
  while (due < out.length && out[due].atMs <= positionMs) due++;
  while (due > 0 && out[due - 1].atMs > positionMs) due--;
  return due;
}
