import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compare, cssRules, expiryProblem, lowered, rolesUsed, scan, scanFile } from './check-code-surfaces.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('a planted page with its own code look, theme and clipboard turns every count red', () => {
  const page = `---
import { Code } from 'astro:components';
---
<Code code="ls" lang="bash" theme="github-dark" />
<pre class="out">ls</pre>
<button type="button" class="copy">Copy</button>
<script>
  document.querySelector('.copy').addEventListener('click', () => navigator.clipboard.writeText('ls'));
</script>
<style>
  pre { background: #24292e; border-radius: 10px; }
  .copy { border: 1px solid #403d72; }
  :root { --code-surface: #0d1117; }
</style>`;
  assert.deepEqual(scanFile('src/pages/fixture.astro', page), { clipboard: 1, theme: 3, codeRule: 1, block: 0, role: 1 });
  const { problems } = compare(scan([{ path: 'src/pages/fixture.astro', text: page }]), {});
  assert.equal(problems.length, 4);
  assert.match(problems.join('\n'), /fixture\.astro: 1 clipboard \(0 allowed\)/);
});

test('removing the three plants turns it green', () => {
  const page = `<CommandRow command="ls" />\n<style>\n  .note { color: var(--text-secondary); }\n</style>`;
  assert.deepEqual(compare(scan([{ path: 'src/pages/fixture.astro', text: page }]), {}), { problems: [], notes: [] });
});

test('code selectors are told apart from class names, and media blocks are read', () => {
  const css = '.code-command { background: red } @media (max-width: 40rem) { .x :global(code) { font-size: 12px } } kbd { margin: 0 } .a > pre:hover { color: blue }';
  assert.equal(cssRules(css).length, 4);
  assert.equal(scanFile('src/x.css', css).codeRule, 2);
});

test('the shared pieces may style code, but hold no style or script block', () => {
  assert.equal(scanFile('src/components/code/code.css', '.code-terminal-body pre { color: var(--code-output) }').codeRule, 0);
  assert.equal(scanFile('src/components/code/X.astro', '<div /><style>.x{}</style><script>1</script>').block, 2);
});

test('only the temporary roles file defines code roles, and a terminal may not type its own colours', () => {
  assert.equal(scanFile('src/styles/code-roles.css', ':root { --code-text: #eeeef0; }').role, 0);
  assert.equal(scanFile('src/styles/other.css', ':root { --syntax-keyword: #f97583; --terminal-bg: #000; }').role, 2);
  assert.equal(scanFile('src/components/T.tsx', "import { Terminal } from '@xterm/xterm'; const theme = { background: '#0c0c0e' };").role, 1);
  assert.equal(scanFile('src/styles/other.css', '.x { color: var(--code-text); }').role, 0);
});

test('the baseline only shrinks: above it fails, a fall is a note and never a failure, and --update never raises', () => {
  const baseline = { 'src/a.astro': { clipboard: 2 } };
  assert.deepEqual(compare({ 'src/a.astro': { clipboard: 2 } }, baseline), { problems: [], notes: [] });
  assert.match(compare({ 'src/a.astro': { clipboard: 3 } }, baseline).problems[0], /3 clipboard \(2 allowed\)/);
  const fell = compare({ 'src/a.astro': { clipboard: 1 } }, baseline);
  assert.deepEqual(fell.problems, []);
  assert.match(fell.notes[0], /fell from 2 to 1/);
  assert.match(compare({ 'src/a.astro': { clipboard: 2 }, 'src/b.astro': { theme: 1 } }, baseline).problems.join('\n'), /b\.astro: 1 theme \(0 allowed\)/);
  assert.deepEqual(lowered({ 'src/a.astro': { clipboard: 5 }, 'src/b.astro': { theme: 1 } }, baseline), baseline);
  assert.deepEqual(lowered({}, baseline), {});
});

test('once Brand defines the roles, the temporary file fails and every role the site reads must be a Brand name', () => {
  assert.equal(expiryProblem({ rolesFileExists: true, brandCss: ':root { --code-header-bg: red; }' }), null);
  assert.match(expiryProblem({ rolesFileExists: true, brandCss: ':root { --code-surface: light-dark(#fff, #06070d); }' }), /Delete this file/);
  assert.equal(expiryProblem({ rolesFileExists: false, brandCss: ':root { --code-surface: #fff; }' }), null);
  assert.match(expiryProblem({ rolesFileExists: false, brandCss: ':root { --code-surface: #fff; --code-edge: #000; }', used: ['--code-edge', '--code-chip'] }), /reads --code-chip/);
});

test('the shared code look reads only role names Brand defines', () => {
  const brand = ['surface', 'edge', 'edge-active', 'rule', 'text', 'output', 'dim', 'prompt', 'done', 'selection',
    'copy-fill', 'copy-fill-active', 'copy-edge', 'copy-edge-active', 'copy-text', 'copy-icon', 'inline-fill', 'inline-edge',
    'token-keyword', 'token-string', 'token-function', 'token-number', 'token-comment'].map((name) => `--code-${name}`);
  const used = rolesUsed(read('src/components/code/code.css'));
  assert.ok(used.length > 0);
  assert.deepEqual(used.filter((role) => !brand.includes(role)), []);
});

test('the CLI page is off the list and at zero', () => {
  const baseline = JSON.parse(read('scripts/code-surfaces-baseline.json')).files;
  assert.equal(baseline['src/pages/cli.astro'], undefined);
  assert.deepEqual(scanFile('src/pages/cli.astro', read('src/pages/cli.astro')), { clipboard: 0, theme: 0, codeRule: 0, block: 0, role: 0 });
});

test('the repository passes its own check', () => {
  execFileSync(process.execPath, [new URL('./check-code-surfaces.mjs', import.meta.url).pathname], { stdio: 'pipe' });
});
