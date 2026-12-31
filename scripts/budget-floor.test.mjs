import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';

// The article imports these two files as text. Run each against the six settlements in Figure 1.
const cwd = new URL('./examples-typecheck/guides/', import.meta.url);
for (const [language, command, args] of [
  ['TypeScript', process.execPath, ['--experimental-strip-types', 'budget-floor.mts']],
  ['Python', 'python3', ['budget-floor.py']],
]) {
  test(`The ${language} example raises a 20,000-token budget to the smallest settlement`, () => {
    const output = execFileSync(command, args, { cwd, encoding: 'utf8' });
    assert.equal(output.trim(), '31211');
  });
}
