import { setupLink } from '../start-now.mjs';

export const guide = 'https://tangle.tools/benchmarks/first-command.md';
export const script = 'https://tangle.tools/benchmarks/first-command.mjs';
export const setup = setupLink('benchmarks');
export const estimateCommand = `curl -fsSLO ${script}
node first-command.mjs`;
export const execute = `npm install @tangle-network/sandbox@1.0.1133
node first-command.mjs --run`;
export const prompt = `Time my first Tangle Sandbox command from this machine using ${guide}. Show the estimate first. Ask me before spending. Use one sandbox, report startup and command times separately, and confirm deletion.`;
