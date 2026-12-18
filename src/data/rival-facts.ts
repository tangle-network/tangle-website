// Session limits checked on 18 December 2026. A sandbox session and a coding-agent run have different clocks.
// https://e2b.dev/pricing and https://www.daytona.com/pricing (v2)
export const E2B_SESSION = '1 hour on Hobby, 24 hours on Pro per sandbox session';
export const E2B_PRO_INCLUDED = 100;
export const DAYTONA_STARTER_CONCURRENT = 100;
export const DAYTONA_TEAM_SESSION = '48 hours';
export const DAYTONA_SESSION = `24 hours on Starter, ${DAYTONA_TEAM_SESSION} on Team per sandbox session`;

export interface Cell { v: string; src?: string }

export const SANDBOX_ROWS = [
  ['cpu', 'Rate per vCPU-hour'],
  ['memory', 'Hourly memory rate'],
  ['plan', 'Plan fee'],
  ['credit', 'Free credit'],
  ['concurrency', 'Sandboxes at once'],
  ['session', 'Longest session'],
  ['isolation', 'Default isolation'],
  ['egress', 'Default egress'],
  ['cap', 'Spend cap, and what it does to running work'],
  ['regions', 'Regions'],
  ['byoc', 'Bring your own cloud'],
  ['bench', 'Published startup figure'],
] as const;
export type SandboxRow = (typeof SANDBOX_ROWS)[number][0];

export const ROUTER_ROWS = [
  ['price', 'Price of model tokens'],
  ['plan', 'Plan fee'],
  ['credit', 'Free credit'],
  ['cost', 'Cost of each request'],
  ['api', 'OpenAI-compatible'],
  ['cap', 'Spend cap, and what happens at it'],
  ['hosting', 'Hosting'],
  ['data', 'Data retention'],
] as const;
export type RouterRow = (typeof ROUTER_ROWS)[number][0];
