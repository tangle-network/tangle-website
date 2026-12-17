import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { hubApps } from '../src/data/hub-apps.mjs';
import { CLAIMS } from './check-public.mjs';

const check = CLAIMS.find(c => c.id === 'hub-app-count');
const connectors = JSON.parse(readFileSync('src/data/hub-connectors.json', 'utf8'));
const { appCount } = hubApps(connectors);

test('one displayed app can have several usable connectors', () => {
  const { apps, appCount } = hubApps({ a: ['One'], b: ['One'], c: ['Two'] });
  assert.equal(appCount, 2);
  assert.deepEqual(apps.map(app => app.id), ['a', 'b', 'c']);
});

test('home names the distinct total at both entry points', async () => {
  const html = readFileSync('dist/client/index.html', 'utf8');
  for (const prefix of ['Connects to', 'Browse all']) {
    const copy = prefix + ' ' + appCount + ' apps';
    assert.ok(html.includes(copy), copy);
    const broken = html.replace(copy, prefix + ' ' + (appCount + 1) + ' apps');
    const result = await check.run({ html: broken });
    assert.equal(result.mismatches.length, 1, prefix);
  }
});

test('check app counts on other pages and in machine-readable copy', async () => {
  const wrong = ' ' + (appCount + 1) + ' apps';
  const stale = await check.run({ html: '<p>Connect to' + wrong + '</p><meta name="description" content="Use' + wrong + '">' });
  assert.equal(stale.mismatches.length, 2);
  for (const path of readdirSync('dist/client', { recursive: true })) {
    if (!/\.(md|txt)$/.test(path) || /^(?:_|recordings\/)/.test(path)) continue;
    const html = readFileSync('dist/client/' + path, 'utf8').replace(/[*_\x60]/g, '');
    const { mismatches } = await check.run({ html });
    assert.deepEqual(mismatches, [], path);
  }
});
