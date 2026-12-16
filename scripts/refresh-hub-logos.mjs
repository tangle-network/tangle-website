// Store a logo for every app in the home page's Hub picker. Run with "node scripts/refresh-hub-logos.mjs"
// after scripts/refresh-hub.mjs changes src/data/hub-connectors.json. Needs network access and ffmpeg built
// with libwebp and librsvg. Writes public/hub-logos/ and src/data/hub-logos.json, and prints each app that
// has no logo and why.
//
// Source: Hub's own Integrations page (id.tangle.tools) picks each app's logo by rule, in agent-container
// products/platform/web/src/client/components/HubProviderIcon.tsx (copied from origin/develop 82b06096ef8,
// file last changed in 689e29c16b2). The rules below are Hub's, in Hub's order:
//   1. an inline brand mark: Hub's provider-marks.ts, whose artwork this site keeps in src/data/hub-marks.json;
//   2. Hub's per-app logo addresses (PROVIDER_LOGO_URLS, GOOGLE_PROVIDER_LOGO_URLS, Google's favicon);
//   3. apps Hub knows have no logo (NO_LOGO_IDS);
//   4. otherwise the catalog's own logo, https://cdn.activepieces.com/pieces/<id>.png.
// When Hub changes those tables, copy them here again so the site shows what the product shows.
//
// The logos are trademarks of the companies that own them, shown only to identify each integration, the
// same use Hub makes of them. Each file is fetched here once and stored with the site, so a visitor's browser
// never asks a third party for it. Raster and remote SVG logos become 48 px WebP files, which also strips
// anything a remote SVG could run; Hub's inline marks are written as SVG from this site's own data. An app
// whose logo is missing or will not load gets no file, and the picker draws the first letter of its name.
import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const SIZE = 48;
const root = new URL('..', import.meta.url).pathname;
const outDir = join(root, 'public/hub-logos');
const connectors = JSON.parse(await readFile(join(root, 'src/data/hub-connectors.json'), 'utf8'));
const marks = JSON.parse(await readFile(join(root, 'src/data/hub-marks.json'), 'utf8'));

// ---- Hub's rules, copied from HubProviderIcon.tsx ----
const MARK_ALIASES = {
  'whatsapp-business': 'whatsapp', 'jira-cloud': 'jira', 'jira-data-center': 'jira', 'slack-inbound': 'slack',
  'notion-database': 'notion', 'twilio-sms': 'twilio', 'apple-messages': 'imessage', 'google-gmail': 'gmail',
  googlecalendar: 'google-calendar', twitter: 'x',
};
const favicon = domain => 'https://www.google.com/s2/favicons?sz=64&domain_url=https://' + domain;
const pieces = file => 'https://cdn.activepieces.com/pieces/' + file;
const PROVIDER_LOGO_URLS = {
  'meta-ads': favicon('meta.com'), 'x-ads': favicon('x.com'), 'tiktok-ads': favicon('tiktok.com'),
  'linkedin-ads': favicon('linkedin.com'), 'microsoft-ads': favicon('ads.microsoft.com'),
  'reddit-ads': favicon('reddit.com'), 'pinterest-ads': favicon('pinterest.com'),
  'snapchat-ads': favicon('snapchat.com'), 'amazon-ads': favicon('advertising.amazon.com'),
  'cal-com': pieces('cal.com.png'), 'customer-io': pieces('customerio.png'), anthropic: pieces('claude.png'),
  telegram: pieces('telegram_bot.png'), 'twilio-sms': pieces('twilio.png'), 'amazon-sqs': pieces('aws-sqs.png'),
  frame: pieces('frameio.png'), 'jira-cloud': pieces('jira.png'), 'jira-data-center': pieces('jira.png'),
  'stripe-pack': pieces('stripe.png'), gemini: pieces('google-gemini.png'), 'google-gemini': pieces('google-gemini.png'),
  emailit: pieces('emailit.svg'), cloutly: pieces('cloutly.svg'), gistly: pieces('gistly.svg'),
  jotform: pieces('jotform.svg'), supadata: pieces('supadata.svg'), 'hugging-face': pieces('huggingface.svg'),
  huggingface: pieces('huggingface.svg'), heygen: pieces('heygen.jpg'), instasent: pieces('instasent.jpg'),
  'chainalysis-api': pieces('chainalysis-api.jpg'), scrapegraphai: pieces('scrapegraphai.jpg'),
  localai: pieces('localai.jpeg'), talkable: 'https://www.talkable.com/wp-content/uploads/2021/12/talkable-favicon.svg',
  'facebook-leads': pieces('facebook.png'), 'facebook-pages': pieces('facebook.png'),
  'whatsapp-business': pieces('whatsapp.png'), onedrive: pieces('oneDrive.png'), 'microsoft-onedrive': pieces('oneDrive.png'),
  'outlook-mail': pieces('microsoft-outlook.png'), 'microsoft-calendar': pieces('microsoft-outlook.png'),
  'microsoft-outlook-calendar': pieces('microsoft-outlook.png'), sharepoint: pieces('microsoft-sharepoint.png'),
  'notion-database': pieces('notion.png'), 'slack-inbound': pieces('slack.png'), helpscout: pieces('help-scout.png'),
  figjam: pieces('figma.png'), webhook: pieces('new-core/webhooks.svg'),
  ...Object.fromEntries('make n8n zapier auth0 basecamp ebay gusto miro sanity sentry opsgenie adp brex clerk etsy neon paychex redis similarweb tiktok'
    .split(' ').map(id => [id, 'https://cdn.simpleicons.org/' + id])),
  'instagram-business': 'https://cdn.simpleicons.org/instagram', kafka: 'https://cdn.simpleicons.org/apachekafka',
  phony: favicon('ph0ny.com'), docuseal: favicon('docuseal.com'), braze: favicon('braze.com'),
  pipedream: favicon('pipedream.com'), weaviate: favicon('weaviate.io'), 'adobe-creative-cloud': favicon('adobe.com'),
  clio: favicon('clio.com'), marketo: favicon('marketo.com'), rippling: favicon('rippling.com'),
  'microsoft-graph': favicon('graph.microsoft.com'),
};
const GOOGLE_PROVIDER_LOGO_URLS = Object.fromEntries(
  'gmail google-calendar google-contacts google-docs google-drive google-forms google-sheets google-slides google-tasks googlechat'
    .split(' ').map(id => [id, pieces(id + '.png')]));
const NO_LOGO = new Set(('adobe-sign amazon-eventbridge amplemarket amplitude autobound avalara aws-cloudwatch aws-lambda azure-event-grid '
  + 'azure-service-bus bettercontact bill-com brightdata builtwith cloudbeds cognism common-room contactout crustdata csv-files dialpad '
  + 'excel-files factors-ai findymail fullenrich gong gtm-agent heyreach hightouch inkbox justcall lagrowthmachine leadfeeder leadmagic '
  + 'linq-whatsapp linq modjo mycase nooks ocean-io onespan-sign parquet-files ping-identity plaid polytomic pricelabs ramp redshift '
  + 'sage-intacct saleshandy scim seamless-ai sendblue serper signwell snov-io taxjar theirstack treg usergems warmly wiza zenrows zoominfo')
  .split(' '));

function resolve(id) {
  const mark = MARK_ALIASES[id] ?? id;
  if (marks[mark]) return { mark };
  if (NO_LOGO.has(id)) return { none: 'Hub lists no logo for it' };
  return {
    url: PROVIDER_LOGO_URLS[id] ?? GOOGLE_PROVIDER_LOGO_URLS[id]
      ?? (id.startsWith('google') || id === 'gmail' ? favicon('google.com') : null)
      ?? pieces(encodeURIComponent(id) + '.png'),
  };
}

// ---- Files ----
const attr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// The same drawing as HubMark.astro; single-ink marks (GitHub, X, Notion…) are black on the logo's white chip.
function markSvg({ viewBox, gradients, paths }) {
  const defs = gradients.length ? '<defs>' + gradients.map(({ id, stops }) => '<linearGradient id="' + attr(id) + '">'
    + stops.map(([offset, color]) => '<stop offset="' + attr(offset) + '" stop-color="' + attr(color) + '"/>').join('')
    + '</linearGradient>').join('') + '</defs>' : '';
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + attr(viewBox) + '" fill="#000">' + defs
    + paths.map(({ d, fill }) => '<path d="' + attr(d) + '"' + (fill ? ' fill="' + attr(fill) + '"' : '') + '/>').join('') + '</svg>\n';
}

const scratch = await mkdtemp(join(tmpdir(), 'hub-logos-'));
async function rasterize(url, name) {
  const response = await fetch(url, {
    headers: { 'user-agent': 'tangle-website-logo-refresh/1', accept: 'image/*' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) return { error: 'HTTP ' + response.status };
  const type = response.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) return { error: 'not an image (' + type + ')' };
  const body = Buffer.from(await response.arrayBuffer());
  if (body.length > 5_000_000) return { error: 'larger than 5 MB' };
  const source = join(scratch, name + '.src');
  await writeFile(source, body);
  // Render SVG at 4x before scaling down, so a 24-unit icon is not drawn at 24 px and blown up.
  const svg = type.includes('svg') ? ['-width', String(SIZE * 4), '-height', String(SIZE * 4)] : [];
  // Keep whichever is smaller: lossless suits flat marks, lossy (quality 90) suits shaded ones.
  const encodings = { lossless: ['-lossless', '1', '-compression_level', '6'], lossy: ['-q:v', '90', '-pix_fmt', 'yuva420p'] };
  const sizes = [];
  try {
    for (const [kind, options] of Object.entries(encodings)) {
      const file = join(scratch, name + '.' + kind + '.webp');
      await run('ffmpeg', ['-v', 'error', '-y', ...svg, '-i', source, '-frames:v', '1', '-vf',
        `format=rgba,scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease:flags=lanczos,pad=${SIZE}:${SIZE}:-1:-1:color=black@0`,
        '-c:v', 'libwebp', ...options, file]);
      sizes.push([(await stat(file)).size, file]);
    }
  } catch (error) {
    return { error: 'ffmpeg could not read it (' + String(error.stderr || error.message).trim().split('\n')[0] + ')' };
  }
  await copyFile(sizes.sort((a, b) => a[0] - b[0])[0][1], join(outDir, name + '.webp'));
  return { file: name + '.webp' };
}

async function pool(items, limit, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) { const i = next++; results[i] = await work(items[i]); }
  }));
  return results;
}

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const ids = Object.keys(connectors);
const plan = ids.map(id => ({ id, ...resolve(id) }));
const logos = {};
const missing = [];
for (const { id, mark, none } of plan) {
  if (none) missing.push([id, none]);
  if (!mark) continue;
  const file = mark + '.svg';
  await writeFile(join(outDir, file), markSvg(marks[mark]));
  logos[id] = file;
}
// One fetch per address: several apps share a logo (Facebook pages and leads, Google's favicon). Each file is
// named after its address: pieces/oneDrive.png -> onedrive, a favicon of x.com -> x-com, simpleicons/n8n -> n8n.
const fileName = url => {
  const { hostname, pathname, searchParams } = new URL(url);
  const base = hostname === 'www.google.com' ? new URL(searchParams.get('domain_url')).hostname
    : pathname.split('/').pop().replace(/\.(png|svg|jpe?g)$/i, '');
  return base.toLowerCase().replace(/[^a-z0-9]+/g, '-');
};
const urls = new Map();
for (const { url } of plan) if (url) urls.set(url, fileName(url));
const names = [...urls.values()];
if (new Set(names).size !== names.length) throw new Error('Two logo addresses share a file name: ' + names.filter((n, i) => names.indexOf(n) !== i));
const fetched = new Map(await pool([...urls], 8, async ([url, name]) => {
  try { return [url, await rasterize(url, name)]; }
  catch (error) { return [url, { error: error.name === 'TimeoutError' ? 'no answer in 20 s' : error.message }]; }
}));
for (const { id, url } of plan.filter(p => p.url)) {
  const result = fetched.get(url);
  if (result.file) logos[id] = result.file;
  else missing.push([id, result.error + ' from ' + url]);
}
await rm(scratch, { recursive: true, force: true });

const sorted = Object.fromEntries(Object.entries(logos).sort(([a], [b]) => (a < b ? -1 : 1)));
await writeFile(join(root, 'src/data/hub-logos.json'),
  '{\n' + Object.entries(sorted).map(([id, file]) => '  ' + JSON.stringify(id) + ': ' + JSON.stringify(file)).join(',\n') + '\n}\n');
let bytes = 0;
const files = await readdir(outDir);
for (const file of files) bytes += (await stat(join(outDir, file))).size;
console.log(`${Object.keys(sorted).length} of ${ids.length} apps have a logo (${files.length} files, ${bytes} bytes); ${missing.length} draw a letter:`);
for (const [id, why] of missing.sort()) console.log('  ' + id + ': ' + why);
