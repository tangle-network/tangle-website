// After a deploy, tells IndexNow which pages changed, from the build's dist/indexnow-urls.json
// (scripts/lib/page-dates.mjs). IndexNow reaches Bing, which feeds ChatGPT search and Copilot. Google does not take
// IndexNow; it reads the sitemap's lastmod.
//
// The key is public by IndexNow's design: an engine verifies a submission by fetching https://tangle.tools/<key>.txt.
// This script still prints only counts and HTTP statuses. It never fails the deploy, which has already gone live.
//
//   node scripts/indexnow-ping.mjs [--dry-run]
import { readFileSync, readdirSync } from 'node:fs';

const HOST = 'tangle.tools';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH = 10_000; // the protocol's per-request limit

/** @param {string} text */
const warn = (text) => console.log(`::warning title=IndexNow::${text}`);

async function main() {
  const keyFile = readdirSync('public').find((name) => /^[0-9a-f]{32}\.txt$/.test(name));
  if (!keyFile) return warn('no key file in public/');
  const key = readFileSync(`public/${keyFile}`, 'utf8').trim();
  const { prior, urls } = JSON.parse(readFileSync('dist/indexnow-urls.json', 'utf8'));
  if (!urls.length) return console.log(`indexnow: no changed pages (previous record: ${prior})`);
  if (process.argv.includes('--dry-run')) return console.log(`indexnow: would announce ${urls.length} page(s) (previous record: ${prior})`);

  // An engine rejects every URL when it cannot read the key, so check the served key file first.
  const served = await fetch(`https://${HOST}/${keyFile}`, { signal: AbortSignal.timeout(15_000) });
  if (!served.ok || (await served.text()).trim() !== key) return warn(`the served key file answered HTTP ${served.status} or a different key; nothing announced`);

  for (let start = 0; start < urls.length; start += BATCH) {
    const urlList = urls.slice(start, start + BATCH);
    const response = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: HOST, key, keyLocation: `https://${HOST}/${keyFile}`, urlList }),
      signal: AbortSignal.timeout(30_000),
    });
    // 200: accepted. 202: accepted while the engine verifies the key, which a first submission gets.
    console.log(`indexnow: announced ${urlList.length} changed page(s), HTTP ${response.status} (previous record: ${prior})`);
    if (response.status !== 200 && response.status !== 202) warn(`IndexNow answered HTTP ${response.status} for ${urlList.length} page(s)`);
  }
}

main().catch((error) => warn(`not announced: ${error instanceof Error ? error.name : 'error'}`));
