// The sitemap's lastmod for a page without an authored date is the day its visible text last changed. The record of
// each page's text hash and date is served at /sitemap-dates.json, so every build reads the previous deploy's record
// and a page's date moves only when what a reader sees on it changes. A rebuild never moves it: search engines ignore
// a lastmod that changes on every deploy.
import { createHash } from 'node:crypto';

export const DATES_FILE = 'sitemap-dates.json';

/** @typedef {{ hash: string, date: string | null }} PageEntry */
/** @typedef {{ state: 'known' | 'first' | 'unavailable', pages: Record<string, PageEntry> }} PriorDates */

/**
 * The text a reader sees in a built page's <main>. The nav, footer, scripts, styles and hashed asset names are left
 * out, so a shared-chrome or bundle change does not date every page.
 * @param {string} html
 */
export function pageText(html) {
  const main = html.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? html;
  return main
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** @param {string} html */
export const pageHash = (html) => createHash('sha256').update(pageText(html)).digest('hex').slice(0, 16);

/**
 * The previous deploy's record. `first` when the site has none yet. `unavailable` when it could not be read after
 * three tries: no page then gets a new date and nothing is announced, so a network failure never dates every page.
 * @param {string} origin
 * @param {{ fetchImpl?: typeof fetch, timeoutMs?: number }} [options]
 * @returns {Promise<PriorDates>}
 */
export async function priorDates(origin, { fetchImpl = fetch, timeoutMs = 8000 } = {}) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetchImpl(`${origin}/${DATES_FILE}`, { signal: AbortSignal.timeout(timeoutMs) });
      if (response.status === 404) return { state: 'first', pages: {} };
      if (response.ok) {
        const doc = await response.json();
        if (doc?.version === 1 && doc.pages && typeof doc.pages === 'object') return { state: 'known', pages: doc.pages };
      }
    } catch {
      // A timeout, a refused connection or a body that is not the record: try again.
    }
  }
  return { state: 'unavailable', pages: {} };
}

/**
 * One page's new entry, and whether to announce it to IndexNow. An authored date (a blog post's `updated` or `date`)
 * is always the lastmod. Otherwise an unchanged page keeps its date, and a changed or new page is dated `today` when
 * the previous record was read. On the first deploy nothing has a known date, so no date is claimed and every page
 * is announced once.
 * @param {PriorDates} prior
 * @param {string} path
 * @param {string} hash
 * @param {string} today YYYY-MM-DD
 * @param {string | undefined} [authored]
 * @returns {{ entry: PageEntry, announce: boolean }}
 */
export function datePage(prior, path, hash, today, authored) {
  const before = prior.pages[path];
  const changed = !before || before.hash !== hash;
  const date = authored ?? (!changed ? before.date ?? null : prior.state === 'known' ? today : null);
  return { entry: { hash, date }, announce: prior.state === 'first' || (prior.state === 'known' && changed) };
}
