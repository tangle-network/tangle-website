import type { CreateSandboxOptions } from '@tangle-network/sandbox';
import { highlightCode } from '@tangle-network/ui/code-presentation';

export const DISK = 50;

type Create = Omit<CreateSandboxOptions, 'backend'> & { backend?: { type: string } };
type Tokens = [text: string, color?: string][];
/** Coloured lines for each option, by plate and choice. */
export type OptionCode = Record<string, Tokens[]>;

/** One property a line, one list item a line. */
const print = (value: unknown, pad = ''): string => {
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const inner = `${pad}  `, list = Array.isArray(value);
  const rows = list ? value.map((item) => print(item, inner)) : Object.entries(value).map(([key, item]) => `${key}: ${print(item, inner)}`);
  return `${list ? '[' : '{'}\n${rows.map((row) => `${inner}${row},\n`).join('')}${pad}${list ? ']' : '}'}`;
};

const color = async (source: string) => (await highlightCode(source, 'ts')).map((line) => line.map(({ content, style }): Tokens[number] => [content, style?.color as string]));

/** The create option each choice sets, checked against the published SDK's types and coloured at build time. */
export async function optionCode(agents: { id: string }[], sizes: { name: string; cpu: number; memory: number }[]): Promise<OptionCode> {
  const options: Record<string, Create> = {
    ...Object.fromEntries(agents.map(({ id }) => [`agent-${id}`, { backend: { type: id } }])),
    ...Object.fromEntries(sizes.map(({ name, cpu, memory }) => [`size-${name}`, { resources: { cpuCores: cpu, memoryMB: memory * 1024, diskGB: DISK } }])),
    terminal: { webTerminalEnabled: true },
    'runtime-firecracker': { runtime: 'firecracker' },
    'runtime-docker': { runtime: 'docker' },
    'net-open': { egressPolicy: { mode: 'open' } },
    'net-strict': { egressPolicy: { mode: 'strict', allowDomains: ['github.com', 'registry.npmjs.org'] } },
    'net-blocked': { egressPolicy: { mode: 'blocked' } },
  };
  const lines = await Promise.all(Object.entries(options).map(async ([id, option]) => {
    // Highlighted inside the object it belongs to, then shown without that object's braces.
    const body = (await color(`(${print(option)})`)).slice(1, -1).map(([[first, ...rest], ...line]): Tokens => [[first.slice(2), ...rest], ...line]);
    body.at(-1)!.pop(); // the comma after the last property
    return [id, body] as const;
  }));
  return { ...Object.fromEntries(lines), files: await color('await box.snapshot()') };
}
