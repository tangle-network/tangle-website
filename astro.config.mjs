// @ts-check
import { defineConfig } from 'astro/config';

import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';
import { satteri, satteriHighlightPlugin } from '@astrojs/markdown-satteri';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { notesFirst, sideNotes, units } from './scripts/lib/side-notes.mjs';
import { DATES_FILE, datePage, pageHash, priorDates } from './scripts/lib/page-dates.mjs';

// Pass the original fence to the blog's MDX pre component. Brand highlights it once, using the
// same grammar and presentation as the verified examples embedded in the article.
const codeFences = satteriHighlightPlugin(async (source, language) => ({
  type: 'element', tagName: 'pre', properties: { source, language }, children: [],
}), undefined);

const buildRevision = process.env.TANGLE_BUILD_REVISION?.trim();

if (buildRevision && !/^[0-9a-f]{40}$/i.test(buildRevision)) {
  throw new Error('TANGLE_BUILD_REVISION must be a full 40-character Git SHA');
}

// Real dates only: a blog post's frontmatter `updated`, else `date`; any other page, the day its visible text last changed
// (scripts/lib/page-dates.mjs). A build-time stamp would change on every deploy, and search engines then ignore the field.
const postDates = new Map();
for (const file of readdirSync('./src/content/blog').filter((name) => /\.mdx?$/.test(name))) {
  const front = readFileSync(`./src/content/blog/${file}`, 'utf8').split(/^---\s*$/m)[1] ?? '';
  /** @param {string} key */
  const field = (key) => front.match(new RegExp(`^${key}:\\s*['"]?(\\d{4}-\\d{2}-\\d{2})`, 'm'))?.[1];
  const slug = front.match(/^slug:\s*['"]?([^'"\s]+)/m)?.[1];
  const date = field('updated') ?? field('date');
  if (slug && date) postDates.set(slug, date);
}

const SITE = 'https://tangle.tools';
/** @type {import('./scripts/lib/page-dates.mjs').PriorDates} Read once a build starts (the sitemap-dates hook below). */
let prior = { state: 'unavailable', pages: {} };
const today = new Date().toISOString().slice(0, 10);
/** @type {Record<string, import('./scripts/lib/page-dates.mjs').PageEntry>} */
const pageDates = {};
/** @type {string[]} */
const changedUrls = [];
/** The guides' numbers as plain data, each at an address that stays. */
const DATA_FILES = ['/coding-agents.json', '/parallel-agents.json', '/customer-agents.json', '/key-budget.json', '/sandbox-prices.json'];
/** @param {string} pathname */
const builtPage = (pathname) => readFileSync(`./dist/client${pathname.replace(/\/$/, '')}/index.html`, 'utf8');

// https://astro.build/config
export default defineConfig({
  site: SITE,
  output: 'static',
  // Every page is prerendered; Pages serves this directory as-is. The path
  // stays dist/client so the deploy, status and check scripts read one place.
  outDir: './dist/client',
  // Hide the dev toolbar so it doesn't leak into design-audit screenshots.
  // The toolbar's Inspect/Audit/Settings buttons were being flagged as
  // "internal controls visible in marketing flow" on /sandbox, /browser-agent,
  // /brand-kit. Re-enable with ASTRO_DEV_TOOLBAR=1.
  devToolbar: { enabled: process.env.ASTRO_DEV_TOOLBAR === '1' },
  integrations: [react(), mdx({
    syntaxHighlight: false,
    processor: satteri({ hastPlugins: [sideNotes, notesFirst, units, codeFences] }),
  }), sitemap({
    serialize: (item) => {
      const pathname = new URL(item.url).pathname;
      const slug = pathname.match(/^\/blog\/([^/]+)\/?$/)?.[1];
      const { entry, announce } = datePage(prior, pathname, pageHash(builtPage(pathname)), today, slug && postDates.get(slug));
      pageDates[pathname] = entry;
      if (announce) changedUrls.push(item.url);
      return entry.date ? { ...item, lastmod: entry.date } : item;
    },
    filter: (page) => {
      const pathname = new URL(page).pathname.replace(/\/$/, '') || '/';
      return !pathname.includes('/preview/') && pathname !== '/research' && !/\.(json|md)$/.test(pathname);
    },
  }), {
    // After the sitemap: serve this deploy's record for the next build, and leave the changed pages, outside the served
    // directory, for the deploy's IndexNow step (scripts/indexnow-ping.mjs).
    name: 'sitemap-dates',
    hooks: {
      // SITEMAP_DATES_PRIOR names a local record for tests; a build otherwise compares against the served one.
      'astro:build:start': async () => {
        prior = process.env.SITEMAP_DATES_PRIOR
          ? { state: 'known', pages: JSON.parse(readFileSync(process.env.SITEMAP_DATES_PRIOR, 'utf8')).pages }
          : await priorDates(SITE);
      },
      'astro:build:done': () => {
        // The data files beside the guides are not in the sitemap, so they are dated and announced here.
        for (const pathname of DATA_FILES) {
          const { entry, announce } = datePage(prior, pathname, pageHash(readFileSync(`./dist/client${pathname}`, 'utf8')), today);
          pageDates[pathname] = entry;
          if (announce) changedUrls.push(SITE + pathname);
        }
        writeFileSync(`./dist/client/${DATES_FILE}`, JSON.stringify({ version: 1, pages: pageDates }));
        writeFileSync('./dist/indexnow-urls.json', JSON.stringify({ prior: prior.state, urls: changedUrls }));
        console.log(`sitemap-dates: ${Object.keys(pageDates).length} pages, ${changedUrls.length} changed (previous record: ${prior.state})`);
      },
    },
  }],

  vite: {
    plugins: [tailwindcss()],
    ssr: {
      noExternal: ['astro:content'],
    },
    optimizeDeps: {
      exclude: ['astro:content'],
    },
  },
});
