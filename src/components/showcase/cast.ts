// An asciinema v2 recording, fetched once per URL and kept: the output events only, in milliseconds.

export type Cast = { cols: number; rows: number; out: { atMs: number; text: string }[] };

const casts = new Map<string, Promise<Cast>>();

/** An asciinema v2 file: a JSON header line, then `[seconds, code, data]` lines. */
export function loadCast(src: string): Promise<Cast> {
  let hit = casts.get(src);
  if (!hit) {
    hit = fetch(src).then(async (response) => {
      if (!response.ok) throw new Error(`${src} returned ${response.status}`);
      const [head, ...lines] = (await response.text()).split('\n').filter((line) => line.trim());
      const header = JSON.parse(head ?? '{}');
      const out: Cast['out'] = [];
      for (const line of lines) {
        const [at, kind, data] = JSON.parse(line);
        if (kind === 'o') out.push({ atMs: at * 1000, text: String(data) });
      }
      return { cols: header.width ?? 80, rows: header.height ?? 24, out };
    });
    hit.catch(() => casts.delete(src));
    casts.set(src, hit);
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
