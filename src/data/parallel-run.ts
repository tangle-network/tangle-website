// The recorded run on /guides/run-coding-agents-in-parallel/ and in /parallel-agents.json: twelve agents at once on production,
// each in its own sandbox. The amounts are the billing record's own lines, which the recording names as its source.
import fleet from '../components/home/runs/fleet-12.json';
import { harnessLogoFiles } from './harnesses';

const names: Record<string, string> = { 'claude-code': 'Claude Code', opencode: 'OpenCode' };
const sum = (key: 'machineUsd' | 'modelUsd') => fleet.rows.reduce((total, row) => total + row[key], 0);
const before = fleet.testBaseline.pass;

export const RUN = {
  recordedAt: fleet.recordedAt,
  day: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(fleet.recordedAt)),
  seconds: Math.round(fleet.totalMs / 1000),
  repo: fleet.repo,
  modelId: fleet.model,
  model: 'DeepSeek V4.1 Flash',
  before,
  failing: fleet.testBaseline.fail,
  machineUsd: sum('machineUsd'),
  modelUsd: sum('modelUsd'),
  rows: fleet.rows.map((row) => {
    const agent = names[row.agent], logo = harnessLogoFiles[row.agent];
    if (!agent || !logo) throw new Error(`parallel-run: no name or logo for "${row.agent}"`);
    if (row.outcome !== 'success') throw new Error(`parallel-run: "${row.label}" did not finish, and the page says every agent did`);
    return {
      task: row.label, agent, logo: `/images/harness/${logo}`, seconds: (row.end - row.start) / 1000,
      changedCode: !row.answer, passing: row.tests.pass, failing: row.tests.fail, machineUsd: row.machineUsd, modelUsd: row.modelUsd,
    };
  }).sort((a, b) => a.seconds - b.seconds),
};
