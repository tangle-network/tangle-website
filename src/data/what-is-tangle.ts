// What /what-is-tangle/ and its Markdown copy (/what-is-tangle.md) both say: the parts of Tangle, one real bill and the questions.
import fleet from '../components/home/runs/fleet-12.json';
import { CONTACT_MAIL } from './contact.mjs';
import { STANDARD_MACHINE } from './sandbox-hour.mjs';
import { hourText, standardHour, type Rates } from '../components/home/price';

export const parts: { id: string; name: string; text: string; href: string; marks?: string[] }[] = [
  { id: 'sandbox', name: 'Sandbox', text: 'A computer where an agent can use files, a terminal and a browser.', href: '/sandbox/' },
  { id: 'runtime', name: 'Runtime', text: 'The loop that runs the agent’s work and records what happened.', href: 'https://docs.tangle.tools/sandbox/agent-runtime' },
  { id: 'router', name: 'Router', text: 'One API for models, with a choice of provider and a fallback.', href: '/router/', marks: ['models/anthropic', 'models/openai', 'models/google'] },
  { id: 'integrations', name: 'Integrations', text: 'The apps an agent may use, and what it must ask you first.', href: 'https://docs.tangle.tools/sandbox/connections', marks: ['logos/github', 'logos/slack-colored', 'logos/linear'] },];

// Twelve agents, one job each, on 14 December 2026. The amounts are the ledger's own lines (the record names its source).
const sum = (key: 'machineUsd' | 'modelUsd') => fleet.rows.reduce((total, row) => total + row[key], 0);
export const jobs = fleet.rows.map((row) => ({
  job: row.label,
  agent: row.agent,
  seconds: Math.round((row.end - row.start) / 1000),
  computer: `$${row.machineUsd.toFixed(4)}`,
  model: `$${row.modelUsd.toFixed(4)}`,
}));
const computers = sum('machineUsd'), models = sum('modelUsd');
export const bill = {
  computer: `$${computers.toFixed(4)}`,
  model: `$${models.toFixed(4)}`,
  total: `$${(computers + models).toFixed(3)}`,
  title: `Twelve jobs for ${Math.round((computers + models) * 100)} cents`,
  text: `We gave twelve agents one job each in the same small repository. Each had a computer of its own, and all twelve worked at the same time. The computers cost $${computers.toFixed(4)} and the model, DeepSeek V4.1 Flash, $${models.toFixed(4)}.`,
};
export const hourPrice = (rates: Rates) =>
  `A computer with ${STANDARD_MACHINE.cpu} vCPU, ${STANDARD_MACHINE.memoryGB} GiB of memory and ${STANDARD_MACHINE.diskGB} GiB of disk is ${hourText(standardHour(rates))} an hour on shared cores, billed by the second.`;

export const questions = [
  { q: 'How do I join?', a: 'Open disco.tangle.tools and create an account with your email. Looking around and posting are free. You don’t need to write code or install anything.', href: '/answers/how-do-i-join-tangle/', link: 'How to join' },
  { q: 'Is Tangle the IOTA Tangle?', a: 'No. IOTA’s Tangle is a different project. Tangle Technologies, Inc. makes this one.', href: 'https://github.com/tangle-network', link: 'Tangle on GitHub' },
  { q: 'Can I host it on my own servers?', a: `Yes, on request. Email ${CONTACT_MAIL}. Otherwise Tangle hosts the machines for you.`, href: '/answers/what-is-an-ai-agent-sandbox/', link: 'What a sandbox is' },
  { q: 'How are sandboxes kept apart?', a: 'Tangle supports Firecracker microVMs and Docker containers. A microVM has its own Linux kernel; a container shares its host’s. You choose when you create the sandbox. For code you don’t trust, choose “firecracker”.', href: '/security/', link: 'Security' },
];
