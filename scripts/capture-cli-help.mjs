// Run manually with the public CLI installed, then review the captured help before committing.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const read = (...args) => execFileSync('tangle', args, {
  env: { ...process.env, NO_COLOR: '1' },
  encoding: 'utf8',
});
const topics = ['', 'explore', 'signup', 'login', 'sandbox', 'sandbox try', 'usage', 'exec', 'lane run', 'supervise', 'fleet', 'agent', 'batch'];
const version = read('--version').trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Expected a release version');
const help = Object.fromEntries(topics.map(topic => {
  const flags = topic ? topic.split(' ') : [];
  const text = read(...flags, '--help');
  if (!text.startsWith(['Usage: tangle', ...flags].join(' ')) || text.includes('\x1b')) {
    throw new Error('Unexpected command output for ' + topic);
  }
  return [topic, text];
}));
if (version !== read('--version').trim()) throw new Error('CLI changed during capture');
writeFileSync(new URL('../src/data/cli-help.json', import.meta.url), JSON.stringify({ version, help }, null, 2) + '\n');
