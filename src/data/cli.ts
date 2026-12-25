// What /cli/ says about the commands. `prints` was printed by CLI 0.23.559 on 25 December 2026 with nobody signed in.
import { help } from './cli-help.json';

export const looks = [
  {
    id: 'price', name: 'What a test costs', command: 'tangle sandbox try',
    text: 'The price of five minutes on a computer with 2 vCPU, 4 GiB of memory and 2 GiB of disk.',
    prints: [
      'Command: echo hello from tangle && uname -s',
      'Five minutes of compute: $0.0041',
      'Price source: https://sandbox.tangle.tools/v1/pricing/sandboxes',
      'To spend personal credit, repeat with --run and the same account.',
    ],
  },
  {
    id: 'products', name: 'What an agent can use', command: 'tangle explore sandbox',
    text: 'Where the guide is, and how an agent asks for access. Leave out the name to see every product.',
    prints: [
      'sandbox              Tangle Sandbox · owner approval',
      '  Access    sandbox',
      '  Guide     https://sandbox.tangle.tools/agent-setup.md',
      '  Estimate  tangle sandbox try --json',
      '  Request   tangle signup sandbox --budget-usd 1 --json',
    ],
  },
  {
    id: 'research', name: 'What people published', command: 'tangle explore disco --query "wind turbine" | head -3',
    text: 'Public work on Disco that answers a question of yours.',
    prints: [
      'Fly around a running wind turbine, then into it. https://disco.tangle.tools/posts/2ec322796d6cfb217388b8ee01947520',
      'Ride the tip of a 117-metre wind turbine blade into a gust. https://disco.tangle.tools/posts/9130abdec3c0316bf1c53ad6034f32d8',
      'Inside a hand-wound watch, a steel tooth lands on a ruby five times a second. That is the tick. Win… https://disco.tangle.tools/posts/a1d24a9f13f68a8c47968f68a26c07f4',
    ],
  },
];

// One plain line for each command whose help the page prints. A new topic in cli-help.json needs its line here.
const lines: Record<string, string> = {
  '': 'Every command in one list.',
  explore: 'Browse Tangle’s products, or search the public research on Disco.',
  signup: 'Ask for a key for your agent, with a spending limit you approve.',
  login: 'Sign in with a browser, a device code or a key.',
  sandbox: 'Create, stop, resume, share and delete sandboxes.',
  'sandbox try': 'See what five minutes cost, then run them.',
  usage: 'See your balance and what you have spent.',
  exec: 'Run a command in a sandbox.',
  'lane run': 'Give several agents the same job, each in a sandbox of its own.',
  supervise: 'Let one agent hire others, within a budget you set.',
  fleet: 'Run many sandboxes as one group.',
  agent: 'Send an agent a prompt and read what it answers.',
  batch: 'Work through a list of jobs side by side.',
};
const topics = Object.entries(help).map(([topic, body]) => {
  if (!lines[topic]) throw new Error(`cli: no line for "tangle ${topic}" in src/data/cli.ts`);
  // The CLI wraps a description under its second column. Joined again, it can sit under its flag on a phone.
  const rows = body.trimEnd().replace(/\n {4,}/g, ' ').split('\n').map((row) => { const pair = /^  (\S.*?) {2,}(.+)$/.exec(row); return pair ? { text: pair[1], description: pair[2] } : { text: row }; });
  return { topic, id: topic.replaceAll(' ', '-') || 'all', command: `tangle ${topic}`.trim(), line: lines[topic], rows };
});

// The order the page shows them in. Every topic stands in one group.
export const groups = [
  { name: 'Find your way', topics: ['', 'explore', 'login', 'signup', 'usage'] },
  { name: 'Work in one sandbox', topics: ['sandbox try', 'sandbox', 'exec', 'agent'] },
  { name: 'Work in many at once', topics: ['lane run', 'fleet', 'batch', 'supervise'] },
].map((group) => ({ name: group.name, topics: group.topics.map((name) => topics.find(({ topic }) => topic === name)!) }));
const missing = topics.filter((topic) => !groups.some((group) => group.topics.includes(topic)));
if (missing.length) throw new Error(`cli: "${missing[0].command}" stands in no group in src/data/cli.ts`);
