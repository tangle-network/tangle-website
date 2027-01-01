// The script served at /compare/runloop/scan.mjs: one file with no packages to install. It reads a project, writes
// nothing and sends nothing. It prints the matched words only, never the rest of a line, because a line can hold a key.
import { CHECKED, GROUPS, missing } from './runloop-move.mjs';

/**
 * Runs in the reader's Node, so it uses nothing from this module: its text goes into the served file.
 * @param {{ label: string, find: string[], ts?: string, py?: string, none?: string, note?: string, docs?: string }[]} calls
 * @param {{ fs: typeof import('node:fs'), join: typeof import('node:path').join, relative: typeof import('node:path').relative }} node
 */
function scan(calls, { fs, join, relative }) {
  const [, , root = '.', ...flags] = process.argv;
  const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.venv', 'venv', '__pycache__', 'vendor', 'target']);
  const READ = /(?:\.(?:[cm]?[jt]sx?|py|ipynb|sh|ya?ml|toml|json|md)|(?:^|[\\/])(?:Dockerfile[^\\/]*|\.env[^\\/]*|requirements[^\\/]*\.txt))$/;
  const LOCK = /(?:package-lock\.json|pnpm-lock\.yaml|yarn\.lock|uv\.lock|poetry\.lock)$/;
  const files = [];
  const walk = (path) => {
    const stat = fs.statSync(path);
    if (stat.isFile()) { if (READ.test(path) && !LOCK.test(path) && stat.size < 2_000_000) files.push(path); return; }
    if (!stat.isDirectory()) return;
    for (const entry of fs.readdirSync(path, { withFileTypes: true })) {
      if (!SKIP.has(entry.name) && !entry.isSymbolicLink()) walk(join(path, entry.name));
    }
  };
  walk(root);

  const found = calls.map((call) => ({ ...call, at: [] }));
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    if (!/runloop|devbox/i.test(text)) continue;
    text.split('\n').forEach((line, i) => {
      for (const call of found) {
        for (const pattern of call.find) {
          const hit = new RegExp(pattern).exec(line);
          if (hit) { call.at.push({ file: relative(process.cwd(), file), line: i + 1, text: hit[0].trim() }); break; }
        }
      }
    });
  }
  const used = found.filter((call) => call.at.length);
  if (flags.includes('--json')) {
    console.log(JSON.stringify(used.map(({ find, ...call }) => call), null, 2));
    return;
  }
  const show = (call) => {
    console.log(`\n${call.label}${call.docs ? `  ${call.docs}` : ''}`);
    for (const { file, line, text } of call.at.slice(0, 8)) console.log(`  ${file}:${line}  ${text}`);
    if (call.at.length > 8) console.log(`  and ${call.at.length - 8} more; --json prints all`);
    const python = call.at.some(({ file }) => file.endsWith('.py'));
    const answer = call.none ?? (python ? call.py : call.ts);
    console.log(answer.split('\n').map((line) => `    ${line}`).join('\n'));
    if (call.note) console.log(`    ${call.note}`);
  };
  const change = used.filter((call) => !call.none), none = used.filter((call) => call.none);
  const places = used.reduce((n, call) => n + call.at.length, 0);
  const touched = new Set(used.flatMap((call) => call.at.map(({ file }) => file))).size;
  console.log(`${places} ${places === 1 ? 'place' : 'places'} in ${touched} ${touched === 1 ? 'file' : 'files'}. Kinds of call to change: ${change.length}. Without a match on Tangle: ${none.length}.`);
  if (change.length) { console.log('\nCHANGE'); change.forEach(show); }
  if (none.length) { console.log('\nNO MATCH ON TANGLE'); none.forEach(show); }
  if (used.length) console.log('\nA call that goes through your own wrapper, or is put together while the program runs, is not in this list.');
}

const plain = (text) => text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)').replace(/`/g, '');

/** @param {{ memoryGB: number, snapshots: string }} limits */
export function runloopScan(limits) {
  const calls = [
    ...GROUPS.flatMap((group) => group.moves).filter((move) => move.find.length)
      .map(({ label, ts, py, note, docs, find }) => ({ label, ts: ts[1], py: py[1], ...(note && { note: plain(note) }), docs, find })),
    ...missing(limits).filter((item) => item.find.length).map(({ label, text, find }) => ({ label, none: plain(text), find })),
  ];
  return [
    '// Lists the Runloop calls in a project and what replaces each one on Tangle.',
    '//   node scan.mjs <folder> [--json]',
    '// It reads files, writes nothing and sends nothing.',
    `// Checked ${CHECKED}. The same list as a page: https://tangle.tools/compare/runloop/`,
    "import fs from 'node:fs';",
    "import { join, relative } from 'node:path';",
    '',
    `const calls = ${JSON.stringify(calls, null, 1)};`,
    '',
    `(${scan.toString()})(calls, { fs, join, relative });`,
    '',
  ].join('\n');
}
