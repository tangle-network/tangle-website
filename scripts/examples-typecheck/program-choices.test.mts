// The home page's programs, beyond their types: what a reader types stays text, a profile is offered only to an agent
// that takes it, and a loop keeps the better version, goes back from a worse one and stops at its limit.
import assert from 'node:assert/strict';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { validateProfileForCreate } from '@tangle-network/sandbox/profile-create-verdict';
import { WIDTH, accepts, compose, type LoopId, type ProgramId } from '../../src/components/home/programs/compose.ts';
import { HOSTILE, agents, every, everyProfile } from './program-choices.mts';

type Tests = { exitCode: number; stdout: string };
type Client = Record<string, any>;

/** Runs a composed program with its SDK replaced, and returns what it printed. */
async function run(source: string, client: Client, printed: unknown[][] = []) {
  const body = stripTypeScriptTypes(source.replace(/^import [^;]*;\n/, ''));
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
  await new AsyncFunction('Sandbox', 'process', 'console', body)(function () { return client; }, { env: {} }, { log: (...words: unknown[]) => printed.push(words), error: (...words: unknown[]) => printed.push(words) });
  return printed;
}

/** A sandbox whose files are one number: which entry of `results` its tests report. */
function sandbox(results: Tests[], replies: { success?: boolean; error?: string }[] = []) {
  const prompts: string[] = [], created: Client[] = [];
  let deleted = 0;
  let files = 0, tried = 0, stopped = false;
  const stored = new Set<string>();
  const box = {
    prompt: async (text: string, options?: object) => {
      prompts.push(text);
      if (!options || text.includes('Fix nothing yet')) return { success: true }; // the test writer's turn, before the rounds
      files = ++tried;
      return { success: true, response: `reply ${tried}`, ...replies[tried - 1] };
    },
    exec: async (command: string) => {
      if (stopped) throw new Error('INVALID_STATE');
      return /npm test|node --test/.test(command) ? results[Math.min(files, results.length - 1)] : { exitCode: 0, stdout: command.includes('git diff') ? `diff of ${files}` : 'abc123' };
    },
    read: async () => 'the tests', write: async (_: string, text: string) => { assert.equal(text, 'the tests'); },
    // The Free plan stores three.
    snapshot: async () => { if (stored.size === 3) throw new Error('SNAPSHOT_LIMIT_REACHED'); stored.add(String(files)); return { snapshotId: String(files) }; },
    deleteSnapshot: async (id: string) => { assert.ok(stored.delete(id)); },
    revertToSnapshot: async (id: string) => { if (stopped) throw new Error('INVALID_STATE'); assert.ok(stored.has(id)); files = Number(id); },
    process: { spawn: async () => {} }, delete: async () => { deleted++; },
    previewLinks: { create: async () => ({ previewId: 'p' }), waitUntilReady: async () => ({ url: 'link' }) },
  };
  const fleet = {
    agent: (id: string) => ({ machineId: id }), sandbox: async () => box, delete: async () => { deleted++; },
    runAll: async (text: string) => { const result = await box.prompt(text, {}); return [{ status: result.success ? 'completed' : 'budget_exhausted', error: result.error, result }]; },
  };
  return { prompts, created, files: () => files, deleted: () => deleted, stop: () => { stopped = true; }, client: { create: async (o: Client) => { created.push(o); return box; }, fleets: { create: async (o: Client) => { created.push(o); return fleet; } } } };
}
const text = (printed: unknown[][]) => printed.map((line) => line.join(' ')).join('\n');
const node = (pass: number, fail: number): Tests => ({ exitCode: fail ? 1 : 0, stdout: `# tests ${pass + fail}\n# pass ${pass}\n# fail ${fail}\n# cancelled 0\n` });
const program = (id: ProgramId, loop: LoopId, prompt = 'Do it.') => compose(id, { agent: 'codex', prompt, loop, repo: id === 'app' ? undefined : { name: 'a/b', packages: ['one'] } });

test('text a reader types reaches the agent unchanged', async () => {
  for (const id of ['fix', 'app', 'docker'] as const) {
    const box = sandbox([node(1, 0)]);
    await run(compose(id, { agent: 'codex', prompt: HOSTILE, loop: 'once', profile: { instructions: HOSTILE } }), box.client);
    assert.ok(box.prompts[0].startsWith(HOSTILE), id);
    assert.equal(box.created[0].backend.profile.prompt.instructions[0], HOSTILE);
  }
});

test('no line of any program is wider than the editor', () => {
  const wide = new Set<string>();
  // Only a single word or link in quotes that cannot be broken may be longer; the editor wraps it.
  for (const { source } of every()) for (const line of source.split('\n')) if (line.length > WIDTH && !/["\s][^"\s]{42,}\s?(\\n)?"/.test(line)) wide.add(line);
  assert.deepEqual([...wide], []);
});

test('a profile is offered exactly to the agents the SDK accepts it for', () => {
  assert.ok(agents.length > 5);
  for (const agent of agents) for (const { id, profile } of everyProfile) {
    if (!profile) continue;
    const { instructions, docs, skill } = profile;
    const verdict = validateProfileForCreate({
      ...(instructions && { prompt: { instructions: [instructions] } }),
      ...(docs && { mcp: { [docs.name]: { transport: 'http', url: docs.url } } }),
      // A turn fetches a GitHub skill before its own check, so the check sees the text.
      ...(skill && { resources: { skills: [{ kind: 'inline', name: 'skill', content: '# Skill' }] } }),
    }, agent);
    assert.equal(accepts(agent, profile), verdict.ok, `${agent} with ${id}`);
  }
});

for (const id of ['review', 'fix', 'app'] as const) {
  test(`${id}: keeps the better version, undoes the worse and tells the next round`, async () => {
    const box = sandbox([node(5, 4), node(7, 2), node(1, 8), node(9, 0)]);
    const printed = await run(program(id, 'three'), box.client);
    const rounds = box.prompts.slice(-3);
    assert.match(rounds[1], /Round 1 was kept\. reply 1[\s\S]*fail 2/);
    assert.match(rounds[2], /Round 2 was undone\. reply 2[\s\S]*fail 8/);
    assert.equal(box.files(), 3);
    assert.ok(/9 pass(\none)? 0 fail/.test(text(printed)));
  });
  test(`${id}: a worse last round is not what you get`, async () => {
    const box = sandbox([node(5, 4), node(7, 2), node(6, 3), node(6, 3)]);
    await run(program(id, 'three'), box.client);
    assert.equal(box.files(), 1);
  });
  test(`${id}: a round that removes a failing test is undone`, async () => {
    const box = sandbox([node(5, 4), node(5, 0)]);
    await run(program(id, 'three'), box.client);
    assert.equal(box.files(), 0);
  });
  test(`${id}: a build that breaks the tests is undone, however few it reports`, async () => {
    for (const broken of [{ exitCode: 1, stdout: 'Test Suites: 1 failed, 1 total\nTests:       0 total' }, node(0, 1), { exitCode: 0, stdout: '' }]) {
      const box = sandbox([node(96, 4), broken]);
      await run(program(id, 'three'), box.client);
      assert.equal(box.files(), 0);
    }
  });
  test(`${id}: work that keeps every test passing is kept`, async () => {
    const box = sandbox([node(20, 0)]);
    await run(program(id, 'three'), box.client);
    assert.equal(box.files(), 3);
  });
  test(`${id}: ten better rounds fit in the snapshots a plan stores`, async () => {
    const box = sandbox(Array.from({ length: 11 }, (_, round) => node(round, 20)));
    await run(program(id, 'pass'), box.client);
    assert.equal(box.files(), 10);
  });
  test(`${id}: stops when the tests pass, and after ten rounds when they never do`, async () => {
    const done = sandbox([node(5, 4), node(7, 2), node(9, 0)]), never = sandbox([node(5, 4)]);
    await run(program(id, 'pass'), done.client); await run(program(id, 'pass'), never.client);
    const extra = id === 'fix' ? 0 : 1; // the test writer's turn
    assert.equal(done.prompts.length, 2 + extra); assert.equal(never.prompts.length, 10 + extra);
  });
  test(`${id}: a spent budget ends the loop on the best version`, async () => {
    const box = sandbox([node(5, 4), node(7, 2), node(9, 0)], [{}, { success: false, error: 'out of budget' }]);
    const printed = await run(program(id, 'pass'), box.client);
    assert.match(text(printed), /out of budget/);
    if (id === 'app') assert.equal(box.files(), 1);
    else { assert.ok(text(printed).includes('diff of 1')); assert.equal(box.deleted(), 1); }
    assert.ok(box.created[0].maxSpendUsd > 0 || box.created[0].budgetUsd > 0);
  });
}

for (const id of ['review', 'fix'] as const) test(`${id}: a sandbox that stops early still gives its best patch or is deleted`, async () => {
  const box = sandbox([node(5, 4), node(7, 2)]);
  const printed: unknown[][] = [];
  let turns = 0;
  const original = box.prompts.push.bind(box.prompts);
  box.prompts.push = (...words: string[]) => { if (++turns === (id === 'fix' ? 2 : 3)) box.stop(); return original(...words); };
  await run(program(id, 'three'), box.client, printed).catch(() => {});
  assert.equal(box.deleted(), 1);
  assert.ok(text(printed).includes('diff of 1'));
});

test('a review that fails is an error, never a clean bill', async () => {
  const box = sandbox([node(5, 4)]);
  const create = box.client.fleets.create;
  box.client.fleets.create = async (o: Client) => ({ ...await create(o), runAll: async () => [{ status: 'failed', error: 'no room' }] });
  assert.match(text(await run(program('review', 'three'), box.client)), /one: no room/);
  assert.equal(box.deleted(), 1);
});

test('a single turn that fails says why and leaves no sandbox', async () => {
  for (const id of ['fix', 'app', 'docker'] as const) {
    const box = sandbox([node(1, 0)]);
    const create = box.client.create;
    box.client.create = async (o: Client) => ({ ...await create(o), prompt: async () => ({ success: false, error: 'no credit' }) });
    await assert.rejects(run(program(id, 'once'), box.client), /no credit/, id);
    assert.equal(box.deleted(), 1, id);
  }
  const box = sandbox([node(1, 0)]);
  const create = box.client.fleets.create;
  box.client.fleets.create = async (o: Client) => ({ ...await create(o), runAll: async () => [{ agentId: 'one', status: 'failed', error: 'no credit' }] });
  assert.match(text(await run(program('review', 'once'), box.client)), /one no credit/);
  assert.equal(box.deleted(), 1);
});

test('tests that cannot start before the app exists are failures, not an unreadable result', async () => {
  const cancelled = { exitCode: 1, stdout: '# tests 3\n# pass 0\n# fail 0\n# cancelled 3\n' };
  const box = sandbox([cancelled, node(3, 0)]);
  await run(program('app', 'pass'), box.client);
  assert.equal(box.files(), 1);
});

test('the app program ends when no tests were written', async () => {
  const box = sandbox([node(1, 0)]);
  const create = box.client.create;
  box.client.create = async (o: Client) => ({ ...await create(o), prompt: async () => ({ success: false, error: 'no' }) });
  await assert.rejects(run(program('app', 'pass'), box.client), /no/);
  assert.equal(box.deleted(), 1);
});

test('the score reads the common test runners, and stops when it cannot', async () => {
  const outputs: [string, string][] = [
    ['✖ 5 failed logins lock the account\nℹ pass 5\nℹ fail 2\nℹ cancelled 0', 'node'], ['# pass 5\n# fail 2', 'tap from node'],
    ['Test Suites: 1 failed, 3 passed, 4 total\nTests:       2 failed, 5 passed, 7 total\nSnapshots:   1 passed, 1 total', 'jest'],
    [' Test Files  1 failed | 3 passed (4)\n      Tests  2 failed | 5 passed (7)\n', 'vitest'], ['  5 passing (8ms)\n  2 failing\n', 'mocha'],
    ['  2 failed\n    a.spec.ts:3 › fails 9 times\n  5 passed (3.1s)\n', 'playwright'], ['ℹ pass 2\nℹ fail 2\nℹ pass 3\nℹ fail 0\n', 'two workspaces'],
  ];
  for (const [stdout, name] of outputs) {
    const printed = await run(program('fix', 'three'), sandbox([{ exitCode: 1, stdout }]).client);
    assert.deepEqual(printed[0], [5, 'pass', 2, 'fail'], name);
  }
  const box = sandbox([{ exitCode: 127, stdout: 'vitest: not found' }, node(1, 0)]);
  await assert.rejects(run(program('fix', 'pass'), box.client), /vitest: not found/);
  assert.equal(box.deleted(), 1); assert.equal(box.prompts.length, 0);
});

test('new passing tests are kept while an older failure remains', async () => {
  const box = sandbox([node(6, 3), node(8, 3)]);
  await run(program('fix', 'three', 'Add tests.'), box.client);
  assert.equal(box.files(), 1);
});
