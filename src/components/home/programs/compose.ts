// The four programs of the home page, written from the reader's choices. Every line on screen comes from here, and
// scripts/examples-typecheck typechecks every combination of the listed choices against the published SDK.

export type ProgramId = 'review' | 'fix' | 'app' | 'docker';
export type LoopId = 'once' | 'three' | 'pass';
export type Repo = { name: string; folder?: string; packages?: string[] };
export type Profile = { instructions?: string; skill?: { repository: string; path: string; ref?: string }; docs?: { name: string; url: string } };
export type Choices = { agent: string; profile?: Profile; repo?: Repo; prompt: string; loop: LoopId };

export const DEMO: Repo = { name: 'tangle-network/sandbox-demo', folder: 'packages/', packages: ['api', 'web', 'worker', 'cli', 'shared'] };

export const programs: { id: ProgramId; name: string; loops: boolean; needsRepo: boolean; prompts: { id: string; name: string; text: string }[] }[] = [
  { id: 'review', name: 'Review your packages at once', loops: true, needsRepo: true, prompts: [
    { id: 'promises', name: 'Unhandled promises', text: 'Find every promise whose rejection nobody handles.' },
    { id: 'input', name: 'Unchecked input', text: 'Find input that reaches a shell, a query or a file path unchecked.' },
    { id: 'untested', name: 'Untested code', text: 'Find the branches no test runs, and say which one is most likely to break.' },
  ] },
  { id: 'fix', name: 'Fix a failing test', loops: true, needsRepo: true, prompts: [
    { id: 'cause', name: 'Find the cause', text: '`npm test` fails. Find the cause and fix it.' },
    { id: 'missing', name: 'Add missing tests', text: 'Add tests for code this repository does not cover, then fix what they catch.' },
    { id: 'upgrade', name: 'Upgrade and repair', text: 'Upgrade every dependency to its latest version and repair what breaks.' },
  ] },
  { id: 'app', name: 'Build an app and share it', loops: true, needsRepo: false, prompts: [
    { id: 'todo', name: 'To-do list', text: 'Build a small to-do list app in plain Node, with no dependencies.' },
    { id: 'split', name: 'Split a bill', text: 'Build a web app in plain Node that splits a dinner bill between friends and shows who owes whom.' },
    { id: 'poll', name: 'Live poll', text: 'Build a poll in plain Node: ask one question, take votes and show the bars move as they come in.' },
  ] },
  { id: 'docker', name: 'Run a database in Docker', loops: false, needsRepo: false, prompts: [
    { id: 'slowest', name: 'Find the slowest query', text: 'Run Postgres in Docker, load ten thousand sample orders and find the slowest query.' },
    { id: 'index', name: 'Choose an index', text: 'Run Postgres in Docker, load a million sample events and find the one index that speeds up the most queries.' },
    { id: 'upgrade', name: 'Rehearse an upgrade', text: 'Run Postgres 16 in Docker, load sample orders, move them to Postgres 18 and check that every row arrived.' },
  ] },
];

export const profiles: { id: string; name: string; profile?: Profile }[] = [
  { id: 'none', name: 'None' },
  { id: 'careful', name: 'Careful engineer', profile: { instructions: 'Make the smallest change that works. Run the tests before you finish.' } },
  { id: 'docs', name: 'Reads the docs', profile: { instructions: 'Look up a library before you use it.', docs: { name: 'context7', url: 'https://mcp.context7.com/mcp' } } },
  { id: 'design', name: 'Frontend designer', profile: { skill: { repository: 'anthropics/skills', path: 'skills/frontend-design' } } },
];

/** What some agents cannot take from a profile. program-choices.test.mts compares this list with the SDK's own answer for every agent. */
const NO_SERVERS = ['openclaw', 'prime'], NO_SKILLS = ['hermes'];
export const accepts = (agent: string, profile?: Profile) => !(profile?.docs && NO_SERVERS.includes(agent)) && !(profile?.skill && NO_SKILLS.includes(agent));

/** No line of a program is longer, so none leaves the editor; only a word or a link that cannot be broken may be. */
export const WIDTH = 60;

/** A string literal any text survives, broken between words, or between `words` if given. `first` is what its line already holds. */
export function quote(text: string, indent = '  ', first = 0, words: string[] = text.match(/\s*\S+\s*$|\s*\S+/g) ?? [text]): string {
  const whole = JSON.stringify(text);
  if (whole.length + first < WIDTH) return whole;
  const most = WIDTH - indent.length - 2;
  const wrap = (width: number) => words.reduce<string[]>((parts, word) => {
    const last = parts.at(-1);
    return last !== undefined && JSON.stringify(last + word).length <= width ? [...parts.slice(0, -1), last + word] : [...parts, word];
  }, []);
  let parts = wrap(most);
  for (let width = most - 2; width > 24; width -= 2) { const even = wrap(width); if (even.length > parts.length) break; parts = even; } // no word left alone on a line
  return parts.map((part) => `\n${indent}${JSON.stringify(part)}`).join(' +');
}

/** `open` and `close` around items: on one line when it fits, else one item a line. */
function group(pad: string, open: string, items: string[], close: string, end = ','): string {
  const gap = open.endsWith('{') ? ' ' : '', line = `${pad}${open}${gap}${items.join(', ')}${gap}${close}${end}`;
  return line.length <= WIDTH && !line.includes('\n') ? line : [`${pad}${open}`, ...items.map((item) => `${pad}  ${item},`), `${pad}${close}${end}`].join('\n');
}

function backend({ agent, profile }: Choices, pad: string) {
  const type = `type: ${JSON.stringify(agent)}`;
  if (!profile || !(profile.instructions || profile.skill || profile.docs)) return group(pad, 'backend: {', [type], '}');
  const { instructions, skill, docs } = profile, at = `${pad}    `;
  return [
    `${pad}backend: {`, `${pad}  ${type},`, `${pad}  profile: {`,
    ...(instructions ? [`${at}prompt: {`, group(`${at}  `, 'instructions: [', [quote(instructions, `${at}      `, at.length + 19).trimStart()], ']'), `${at}},`] : []),
    ...(docs ? [`${at}mcp: {`, group(`${at}  `, `${docs.name}: {`, ['transport: "http"', `url: ${JSON.stringify(docs.url)}`], '}'), `${at}},`] : []),
    ...(skill ? [`${at}resources: {`, `${at}  skills: [{`, `${at}    kind: "inline",`, `${at}    name: ${JSON.stringify(skill.path.split('/').at(-1))},`, `${at}    content: await skill.text(),`,
      `${at}  }],`, `${at}},`] : []),
    `${pad}  },`, `${pad}},`,
  ].join('\n');
}

const head = (fleet = false) => `${fleet ? 'import {\n  Sandbox,\n  type SandboxInstance,\n}' : 'import { Sandbox }'} from "@tangle-network/sandbox";

const client = new Sandbox({
  apiKey: process.env.TANGLE_API_KEY!,
});
`;
const git = ({ repo }: Choices, pad = '  ') => (repo ? [group(pad, 'git: {', [`url: ${JSON.stringify(`https://github.com/${repo.name}`)}`], '}')] : []);
/** The program sends the skill's text, because a turn refuses a skill named by its place on GitHub. */
const load = ({ repository, path, ref = 'main' }: NonNullable<Profile['skill']>) => {
  const url = `https://raw.githubusercontent.com/${repository}/${ref}/${path}/SKILL.md`;
  return `
const skill = await fetch(${quote(url, '  ', 0, url.match(/[^/]+\/*/g)!)},
);
if (!skill.ok) throw new Error("No skill at that link.");
`;
};
const task = ({ prompt, profile }: Choices) => `const task = ${quote(prompt, '  ', 14)};\n`.replace('= \n', '=\n') + (profile?.skill ? load(profile.skill) : '');
const LIMIT: Record<LoopId, number> = { once: 1, three: 3, pass: 10 };

/** The totals of node:test, whose format the program chooses. */
const NODE_TOTALS = `  const count = (word: string) => {
    const total = RegExp(\`^# \${word} (\\\\d+)\`, "m");
    return Number(run.stdout.match(total)?.[1] ?? 0);
  };
`;
/** Any repository's `npm test`: a workspace prints several totals, so they add up. */
const ANY_TOTALS = `  const count = (word: string) => {
    const totals = RegExp([
      // node:test
      \`^\\\\W*\${word} (\\\\d+)$\`,
      // Jest, Vitest
      \`^ *Tests:? .*?(\\\\d+) \${word}ed\`,
      // Mocha, Playwright
      \`^ *(\\\\d+) \${word}(?:ed|ing)(?: \\\\(.*)?$\`,
    ].join("|"), "gm");
    const found = [...run.stdout.matchAll(totals)];
    return found.reduce(
      (sum, [, a, b, c]) => sum + Number(a ?? b ?? c),
      0,
    );
  };
`;
/** How a round is measured: the same tests before the first round and after every one. */
const score = (command: string, count: string, takes: string[] = [], before = '') => `
// The score: how many tests pass and how many fail.
// A result nobody can read is the worst.
${group('', 'async function score(', takes, ') {', '')}
${before}  const run = await box
    .exec(
      ${command},
      { timeoutMs: 600_000 },
    )
    .catch((error) => ({
      exitCode: 1,
      stdout: String(error),
    }));
${count}  const passed = count("pass");
  // node:test cancels a test whose setup failed.
  const failed = count("fail") + count("cancelled");
  const read = run.exitCode === 0 ? passed : failed;
  return {
    passed,
    failed: read ? failed : Infinity,
    output: run.stdout.slice(-2000),
  };
}
`;

/** The rounds: run, measure, keep the better version or go back, and tell the next round what happened. */
function rounds(loop: LoopId, { run, done, reply, box = '', keep = [] }: { run: string[]; done: string[]; reply: string; box?: string; keep?: string[] }) {
  return [
    `let best = await score(${box});`, 'if (best.failed === Infinity) {', '  throw new Error(best.output);', '}', 'let kept = await box.snapshot();', 'let learned = best.output;', '',
    `for (let round = 1; round <= ${LIMIT[loop]}; round++) {`, ...run.map((line) => `  ${line}`), ...done.map((line) => `  ${line}`),
    `  const now = await score(${box});`,
    '  // Better: more pass and no more fail.', '  // Once all pass, they must stay so.',
    '  const better = now.failed <= best.failed &&', '    (best.failed === 0', '      ? now.passed >= best.passed', '      : now.passed > best.passed);',
    '  if (better) {', '    best = now;', '    const old = kept.snapshotId;', '    kept = await box.snapshot();', ...keep.map((line) => `    ${line}`),
    '    // A plan stores only so many snapshots.', '    await box.deleteSnapshot(old).catch(console.error);', '  } else {', '    await box.revertToSnapshot(kept.snapshotId);', '  }',
    ...(loop === 'pass' ? ['  if (best.failed === 0) break;'] : []),
    '  learned += `\\nRound ${round} was ` +', '    `${better ? "kept" : "undone"}. ` +', `    \`\${${reply} ?? ""}\\n\${now.output}\`;`, '}',
  ];
}
const inside = (lines: string[], pad: string) => lines.map((line) => (line ? pad + line : line)).join('\n');
/** What changed since the clone, new files and the agent's own commits included. */
const START = ['const head = await box.exec("git rev-parse HEAD");', 'const start = head.stdout.trim();', 'let patch = "";'];
const PATCH = ['const diff = await box.exec(', '  `git add -N . && git diff ${start}`,', ');', 'patch = diff.stdout;'];

function review(c: Choices) {
  const repo = c.repo ?? DEMO, looped = c.loop !== 'once', where = `${repo.folder ?? ''}\${name}`;
  const list = repo.packages?.length ? group('', 'const packages = [', repo.packages.map((name) => JSON.stringify(name)), ']', ';') : 'const packages = ["src"]; // name your folders';
  const start = `${head(looped)}
${list}
${task(c)}
const fleet = await client.fleets.create({
  agents: packages.map((name) => ({
    agentId: name,
    task: \`In ${where}: \${task}\`,
  })),
  placement: "dedicated", // a computer for each agent
  defaults: {
${[...git({ ...c, repo }, '    '), backend(c, '    ')].join('\n')}
  },
  budgetUsd: ${looped ? 10 : 3},
});
`;
  if (!looped) return `${start}
try {
  for (const run of await fleet.runAll()) {
    const said = run.error ?? run.result?.response;
    console.log(run.agentId, said);
  }
} finally {
  await fleet.delete();
}
`;
  return `${start}${score('`node --test --test-reporter=tap ${file}`', NODE_TOTALS, ['box: SandboxInstance', 'file: string', 'tests: string'], '  // Nobody can weaken the tests.\n  await box.write(file, tests);\n')}
// Every agent works on its own computer, at once.
async function climb(name: string) {
  const { machineId } = fleet.agent(name);
  const box = await fleet.sandbox(machineId);
  const root = (await box.exec("pwd")).stdout.trim();
  const file = \`\${root}/${where}/review.test.mjs\`;
${inside(START, '  ')}

  const ask = async (text: string) => {
    const to = { agents: [name] };
    const [run] = await fleet.runAll(text, to);
    return run;
  };

  // First the review: a failing test for each problem.
  const review = await ask(
    \`In ${where}: \${task}\\n\` +
      "Prove each problem with a failing test in " +
      \`\${file}, using node:test. Fix nothing yet.\`,
  );
  if (review.status !== "completed") {
    throw new Error(\`\${name}: \${review.error}\`);
  }
  console.log(name, review.result?.response);
  const wrote = await box.exec(\`test -f \${file}\`);
  if (wrote.exitCode !== 0) return; // nothing to fix
  const tests = await box.read(file);

  try {
${inside(rounds(c.loop, {
    run: ['const run = await ask(', '  `Fix the code until ${file} passes.\\n` +', '    learned,', ');'],
    done: ['if (run.status !== "completed") {', '  // Out of budget, or an error.', '  console.error(name, run.error);', '  break;', '}'], reply: 'run.result?.response', box: 'box, file, tests', keep: PATCH,
  }), '    ')}
    console.log(name, best.passed, "pass");
    console.log(name, best.failed, "fail");
  } finally {
    // Run your own tests on it before you merge.
    console.log(patch);
  }
}
try {
  const all = packages.map(climb);
  for (const one of await Promise.allSettled(all)) {
    if (one.status === "fulfilled") continue;
    console.error(one.reason);
  }
} finally {
  await fleet.delete();
}
`;
}

const create = (c: Choices, extra: string[] = []) => `const box = await client.create({
${[...extra.slice(0, 1), ...git(c), backend(c, '  '), ...extra.slice(1), ...(c.loop === 'once' ? [] : ['  maxSpendUsd: 5,'])].filter(Boolean).join('\n')}
});
`;
/** A turn that failed says why, and the best version stays. */
const STOP = ['if (!run.success) {', '  // Out of budget, or an error.', '  console.error(run.error);', '  break;', '}'];
const again = (say: string) => ['const run = await box.prompt(', '  `${task}\\n` +', `    \`${say}\\n\${learned}\`,`, '  { sessionId: `round-${round}` },', ');'];

function fix(c: Choices) {
  const repo = c.repo ?? DEMO, start = `${head()}
${task(c)}
${create({ ...c, repo })}`;
  if (c.loop === 'once') return `${start}
try {
  const run = await box.prompt(task);
  if (!run.success) throw new Error(run.error);

  // Run the tests yourself, then keep the change.
  const tests = await box.exec("npm test", {
    timeoutMs: 600_000,
  });
  // New files count too.
  const patch = await box.exec("git add -N . && git diff");
  console.log(
    tests.exitCode === 0 ? patch.stdout : tests.stdout,
  );
} finally {
  await box.delete();
}
`;
  return `${start}${START.join('\n')}
${score('"npm test 2>&1"', ANY_TOTALS)}
try {
  await box.exec("npm install --no-package-lock", {
    timeoutMs: 600_000,
  });
${inside(rounds(c.loop, { run: again('Never remove or weaken a test.'), done: STOP, reply: 'run.response', keep: PATCH }), '  ')}
  console.log(best.passed, "pass", best.failed, "fail");
} finally {
  // Read what it did to the tests before you merge.
  console.log(patch);
  await box.delete();
}
`;
}

/** The one program that leaves its sandbox on, because the link needs it. Visits do not count as activity, and the default is five idle minutes. */
const LEFT_ON = `  // In an hour the sandbox stops, and its link too.
  // \`await box.delete()\` stops both now.
} catch (error) {
  await box.delete();
  throw error;
}
`;
const SHARE = `// Anyone with this link can open the app.
const link = await box.previewLinks.create(3000);
const ready = await box.previewLinks.waitUntilReady(
  link.previewId,
);
console.log(ready.url);
`;
function app(c: Choices) {
  const start = `${head()}
${task(c)}
${create(c, ['  idleTimeoutSeconds: 3_600, // an hour for the link'])}`;
  if (c.loop === 'once') return `${start}
try {
  const run = await box.prompt(
    \`\${task} Start it on port 3000 with setsid \` +
      "and nohup, so it keeps running after you finish.",
  );
  if (!run.success) throw new Error(run.error);

${inside(SHARE.trimEnd().split('\n'), '  ')}
${LEFT_ON}`;
  return `${start}
let tests = "";
${score('"node --test --test-reporter=tap app.test.mjs"', NODE_TOTALS, [], '  // The builder cannot change the tests.\n  await box.write("app.test.mjs", tests);\n')}
try {
  // One agent writes the tests before the app exists.
  const writer = await box.prompt(
    \`\${task}\\nDo not build it yet. Write its tests \` +
      "in app.test.mjs with node:test. They start " +
      "the app with \`npm start\` on the port in PORT, " +
      "and stop it.",
  );
  if (!writer.success) throw new Error(writer.error);
  tests = await box.read("app.test.mjs");

${inside(rounds(c.loop, { run: again('Make app.test.mjs pass.'), done: [...STOP.slice(0, 3), '  await box.revertToSnapshot(kept.snapshotId);', ...STOP.slice(3)], reply: 'run.response' }), '  ')}
  console.log(best.passed, "pass", best.failed, "fail");
  await box.process.spawn("npm start", {
    env: { PORT: "3000" },
  });

${inside(SHARE.trimEnd().split('\n'), '  ')}
${LEFT_ON}`;
}

function docker(c: Choices) {
  return `${head()}
${task(c)}
${create({ ...c, loop: 'once' }, ['  runtime: "firecracker",', '  resources: { cpuCores: 4, memoryMB: 8192, diskGB: 20 },'])}
try {
  const run = await box.prompt(task);
  if (!run.success) throw new Error(run.error);
  console.log(run.response);

  const running = await box.exec("docker ps");
  console.log(running.stdout);
} finally {
  await box.delete();
}
`;
}

export const compose = (id: ProgramId, choices: Choices) => ({ review, fix, app, docker })[id](choices);
