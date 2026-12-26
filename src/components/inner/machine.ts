// The computer Tangle gives an agent, cut open: files and a terminal on the walls, the agent on its loop in the middle,
// apps on one side, models on the other, and the record of its run coming out of the front. The numbers on it are those
// of one recorded run. `part` names what a list beside the drawing can light up (data-for on its links).
import run from '../../data/runs/sandboxes/fix-a-test.json';
import { at, box, image, line, on, poly, text, under } from './iso';

const took = (label: string) => (run.events.find((event) => event.label === label)!.durationMs! / 1000).toFixed(1);
const printed = run.events.filter((event) => event.label === 'box.exec').map((event) => (event.result as { stdout: string }).stdout)[0];
const count = (name: string) => new RegExp(`^# ${name} (\\d+)$`, 'm').exec(printed)![1];

const WALL = 180, FLOOR = 340;
const terminal = ['$ npm test', `# tests ${count('tests')}`, `# pass ${count('pass')}`, `# fail ${count('fail')}`];
const files = ['packages/', 'src/', 'test/', 'package.json'];
const record = [`ready in ${took('client.create')} s`, `fixed in ${took('box.prompt')} s`, `${count('pass')} tests pass`];

const wire = (from: [number, number], to: [number, number]) => { const path = [[...from, -16], [...to, -16]] as [number, number, number][]; return line(path, 'class="wire"') + line(path, 'class="dot" pathLength="100"'); };
const service = (side: 1 | -1, name: string, door: [number, number], tiles: string[]) => {
  const hub = under(side * 424, 172), spots = [[588, 44], [596, 172], [588, 300]].map(([X, Y]) => under(side * X, Y));
  return spots.map((spot) => wire(hub, spot)).join('') + wire(door, hub)
    + spots.map(([x, y], i) => { const [cx, cy] = at(x, y, 8); return box(x - 39, y - 39, -16, 78, 78, 24) + image(tiles[i], cx - 21, cy - 21, 42); }).join('')
    + box(hub[0] - 66, hub[1] - 42, -16, 132, 84, 36, 'soft') + on('left', [hub[0] - 66, hub[1] + 42, 20], `<g text-anchor="middle">${text(name, 66, 25, 20.5)}</g>`);
};
const loop = ([[92, 118], [92, 232], [118, 258], [232, 258], [258, 232], [258, 118], [232, 92], [118, 92]] as [number, number][]).map(([x, y]) => [x, y, 0] as [number, number, number]);
const part = (names: string, inner: string) => `<g class="part" data-part="${names}">${inner}</g>`;

export const machine = [
  part('router', service(1, 'Router', [340, 24], ['/images/models/anthropic.svg', '/images/models/openai.svg', '/images/models/google.svg'])),
  part('integrations', service(-1, 'Integrations', [24, 340], ['/images/logos/github.svg', '/images/logos/slack-colored.svg', '/images/logos/linear.svg'])),
  part('sandbox', box(-14, -14, -16, 14, FLOOR + 14, WALL + 16) + box(0, -14, -16, FLOOR, 14, WALL + 16) + box(0, 0, -16, FLOOR, FLOOR, 16)
    + on('left', [40, 0, WALL - 18], `<rect width="258" height="136" class="screen"/>${terminal.map((words, i) => text(words, 16, 33 + i * 29, 20.5, i ? 'mono dim' : 'mono lit')).join('')}`)
    + on('right', [0, 300, WALL - 18], `<rect width="238" height="136" class="sheet"/>${files.map((words, i) => `<rect x="14" y="${20 + i * 29}" width="11" height="13" class="file"/>${text(words, 34, 33 + i * 29, 20.5, 'mono')}`).join('')}`)
    + box(286, 24, 0, 40, 40, 11, 'soft') + box(286, 76, 0, 40, 40, 11, 'soft') + on('top', [16, 336, 0], text('Sandbox', 0, 0, 24))),
  part('runtime', poly(loop, 'class="track"') + poly(loop, 'class="dot" pathLength="100"') + on('top', [118, 264, 0], text('Runtime', 14, 26, 21))),
  part('sandbox runtime', box(130, 130, 0, 92, 92, 44) + on('top', [130, 130, 44], image('/images/harness/claude-code.svg', 14, 14, 64))),
  part('runtime',poly([[212, 340, -16], [316, 340, -16], [316, 552, -16], [212, 552, -16]], 'class="record"')
    + on('top', [212, 552, -16], `<g transform="rotate(-90)">${record.map((words, i) => text(words, 16, 32 + i * 28, 20.5, 'mono')).join('')}</g>`)),
].join('');
