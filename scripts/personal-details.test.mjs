import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { personalDetails, personalFiles } from './personal-details.mjs';

// Put together here, so that this file holds no address itself.
const address = ['ada.l99', 'gmail.com'].join('@'), folder = ['', 'Users', 'ada'].join('/');

test('a git author in a recorded run is found, also behind an escaped line break', () => {
  for (const text of [`Author: Ada <${address}>`, JSON.stringify({ result: `x\n${address}\nDate` }), `mailto:${address.replace('@', '%40')}`]) {
    assert.deepEqual(personalDetails(text), ['1 e-mail address']);
  }
});

test('somebody\'s home folder is found', () => {
  assert.deepEqual(personalDetails(`cd ${folder}/code && ls "${folder}"`), ['2 home folders']);
});

test('a page may print the contact address and no other', () => {
  const contact = ['ada', 'personal.name'].join('@');
  assert.deepEqual(personalDetails(`Write to ${contact}.`, contact), []);
  assert.deepEqual(personalDetails(`Write to ${contact} or ${address}.`, contact), ['1 e-mail address']);
});

test('an address is found whatever its domain ends in', () => {
  for (const domain of ['personal.name', 'personal.design', 'mail.personal.photography', 'personal.xn--p1ai']) {
    assert.deepEqual(personalDetails(`Author: Ada <${['ada', domain].join('@')}>`), ['1 e-mail address'], domain);
  }
});

test('a home folder is exempt only when its whole name is on the list', () => {
  for (const name of ['user-smith', 'runner.jones', 'agent-two']) assert.deepEqual(personalDetails(`cd /home/${name}/private`), ['1 home folder'], name);
  for (const text of ['cd /home/user/private', 'It is in /home/agent.', '"/home/sandbox"']) assert.deepEqual(personalDetails(text), [], text);
});

test('public addresses, sandbox folders and program code pass', () => {
  for (const text of ['hello@tangle.tools', 'security@tangle.tools', 'you@mail.example.org', 'logo@2x.png', 'AA@np.array([1])', 'Author: A <1+a@users.noreply.github.com>', 'you@example.com', 'cd /home/agent/work', "from '../components/home/price'",
    JSON.stringify('x = 1\n@functools.lru_cache\ndef f(): return V@s.at(0)'), 'git@github.com:tangle-network/docs.git', 'npm i @tangle-network/sandbox@1.0.1140']) {
    assert.deepEqual(personalDetails(text), [], text);
  }
});

test('a published file is named with the kind and never the value', () => {
  const dir = mkdtempSync(join(tmpdir(), 'published-'));
  try {
    mkdirSync(join(dir, 'example-runs'));
    writeFileSync(join(dir, 'example-runs/run.json'), JSON.stringify({ result: address }));
    writeFileSync(join(dir, 'index.html'), 'hello@tangle.tools');
    assert.deepEqual(personalFiles(dir), ['example-runs/run.json: 1 e-mail address']);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('no recorded run names a person', () => {
  assert.deepEqual(personalFiles('src/data/runs'), []);
});
