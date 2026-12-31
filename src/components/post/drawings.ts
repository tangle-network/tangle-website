// The drawing at the top of an article, by the article's slug. Drawn with components/inner/iso.ts.
import { at, box, image, line, on, poly, text } from '../inner/iso';

type Point = [number, number, number];
/** `wide`: says nothing without its words, so a phone leaves it out. */
interface Drawing { viewBox: string; label: string; svg: string; wide?: boolean }

/** A room without a roof: its floor, two walls at the back and two kerbs in front, around what stands in it. */
const room = (x: number, y: number, w: number, d: number, wall: number, t: number, inside: string, door?: [number, number]) =>
  box(x, y, -t, w, d, t)
  + box(x - t, y - t, -t, t, d + t, wall + t)
  + (door ? box(x, y - t, -t, door[0] - x, t, wall + t) + box(door[1], y - t, -t, x + w - door[1], t, wall + t) : box(x, y - t, -t, w, t, wall + t))
  + inside
  + box(x - t, y + d, -t, w + t * 2, t, t * 2) + box(x + w, y - t, -t, t, d + t, t * 2);
const cable = (...path: Point[]) => line(path, 'class="cable"');
const folders = (x: number, y: number) => [0, 1, 2, 3].map((i) => { const at = y + i * 17; return poly([[x, at, 0], [x + 62, at, 0], [x + 62, at, 46], [x + 28, at, 46], [x + 22, at, 54], [x, at, 54]], 'class="left"'); }).join('');
const coins = (x: number, y: number) => [0, 1, 2, 3, 4].map((i) => box(x, y, i * 9, 44, 44, 9)).join('') + on('top', [x, y, 45], text('$', 10, 35, 38));
/** Words with a line down (or up) to the thing they name. */
const name = (words: string, [x, y]: [number, number], ...path: [number, number][]) =>
  `<polyline points="${path.map((p) => p.join(',')).join(' ')}" class="lead"/><circle cx="${path.at(-1)![0]}" cy="${path.at(-1)![1]}" r="5"/>${text(words, x, y, 29)}`;

const W = 300, D = 280;
const branch = (y: number) => room(440, y, 104, 104, 46, 8, box(474, y + 34, 0, 36, 36, 24, 'soft'));
const wallTop = at(-10, 150, 112), gate = at(222, -4, 34), kernel = at(150, D + 22, -30), copy = at(492, 326, 0);

const agent = (x: number, y: number, z = 0) => box(x, y, z, 76, 76, 38, 'soft') + on('top', [x, y, z + 38], image('/images/harness/claude-code.svg', 12, 12, 52));
/** A sheet of paper that lies flat, with lines of writing. */
const paper = (x: number, y: number, z = 0, mark = '') => box(x, y, z, 58, 74, 5) + on('top', [x, y, z + 5], '<path d="M10 16h38M10 28h38M10 40h24" class="lines"/>' + mark);
const tick = '<path d="M22 56l9 9 18-22" class="mark"/>', cross = '<path d="M26 46l20 20M46 46l-20 20" class="mark"/>';
/** A screen that stands up and faces down to the left, with rows of words on it. */
const screen = (x: number, y: number, title: string, rows: string[], marks: string[] = []) =>
  box(x, y, 0, 226, 12, 172) + on('left', [x, y + 12, 172], '<rect x="9" y="9" width="208" height="154" class="top"/><path d="M9 52h208" class="lines"/>'
    + text(title, 22, 40, 27) + rows.map((words, i) => (marks[i] ? `<g transform="translate(2 ${28 + i * 44})">${marks[i]}</g>` : '') + text(words, marks[i] ? 62 : 22, 92 + i * 44, 27, 'said')).join(''));

export const drawings: Record<string, Drawing> = {
  'ai-agent-sandbox': {
    viewBox: '-374 -196 878 700',
    label: 'A sandbox cut open. The agent stands inside four walls with its files and its credit, on a kernel of its own. One gate in the wall leads to the sites you list, and two smaller copies stand beside it.',
    svg: `<g class="drawn">${[
      box(-50, -48, -76, W + 100, D + 96, 32), box(-22, -20, -44, W + 44, D + 40, 26, 'soft'),
      box(176, -246, -14, 92, 84, 14), box(190, -234, 0, 64, 58, 36), on('top', [222, -205, 36], '<circle r="20" class="sheet"/><path d="M-20 0h40M0-20v40M-14-14c9 9 9 19 0 28M14-14c-9 9-9 19 0 28" class="lines"/>'),
      cable([222, 0, 6], [222, -160, 6]), cable([W, 78, -4], [386, 78, -4], [386, 42, -4], [440, 42, -4]), cable([W, 224, -4], [386, 224, -4], [386, 262, -4], [440, 262, -4]),
      room(0, 0, W, D, 112, 12, [folders(214, 40), box(112, 104, 0, 84, 84, 42, 'soft'), on('top', [112, 104, 42], image('/images/harness/claude-code.svg', 14, 14, 56)), coins(44, 196)].join(''), [192, 252]),
      box(192, -10, -12, 60, 8, 22, 'soft'), branch(-8), branch(212),
    ].join('')}</g><g class="names">${[
      name('The agent’s code runs in here', [-372, -130], [-200, -116], [-200, wallTop[1]], wallTop),
      name('You list the sites it reaches', [84, -168], [gate[0], -154], gate),
      name('A Linux kernel of its own', [-372, 452], [-246, 424], [-246, kernel[1]], kernel),
      name('Branches copy its files', [160, 494], [copy[0], 466], copy),
    ].join('')}</g>`,
  },
  'agent-fixed-the-test-not-the-bug': {
    viewBox: '-250 -262 850 562',
    label: 'Two machines. The agent and the tests it can change are on the first. Only its patch goes across to the second, where untouched tests run.',
    svg: `<g class="drawn">${[
      room(230, -230, 200, 200, 84, 10, paper(262, -186, 0, tick) + paper(344, -160, 0, tick)),
      room(0, 0, 200, 200, 84, 10, paper(112, 16, 0, cross) + agent(50, 98)),
      cable([210, 100, -4], [330, 100, -4], [330, -20, -4]), paper(300, 62, 2),
    ].join('')}</g><g class="names">${[
      name('The agent can change these tests', [-250, -140], [at(141, 36)[0], -126], at(141, 36, 5)),
      name('Only its patch goes across', [20, 288], [at(330, 110)[0], 260], at(330, 110, 7)),
      name('Untouched tests decide', [226, -228], [at(291, -166)[0], -214], at(291, -166, 5)),
    ].join('')}</g>`,
  },
  'agent-runtime-generic-executor-deletion': {
    viewBox: '-250 -262 850 562',
    label: 'Your process starts a run and can end. The agent goes on in a sandbox, and a record of the run stays.',
    svg: `<g class="drawn">${[
      room(230, -230, 200, 200, 84, 10, folders(350, -210) + agent(270, -150)),
      box(10, 30, -14, 160, 140, 14), box(48, 60, 0, 84, 80, 40), on('top', [48, 60, 40], '<path d="M60 28a21 21 0 1 0 3 22M63 14v15h-15" class="mark"/>'),
      line([[170, 100, -8], [330, 100, -8]], 'class="cable cut"'), cable([330, 100, -8], [330, -20, -8]), [0, 1, 2, 3].map((i) => paper(300, 62, i * 7)).join(''),
    ].join('')}</g><g class="names">${[
      name('Your process can end', [-250, -66], [at(56, 88)[0], -52], at(56, 88, 40)),
      name('The record stays', [96, 288], [at(330, 110)[0], 260], at(330, 110, 26)),
      name('The agent works on', [226, -228], [at(296, -124)[0], -214], at(296, -124, 38)),
    ].join('')}</g>`,
  },
  'ai-e2e-testing-browser-agents': {
    viewBox: '-255 -232 800 482',
    wide: true,
    label: 'The agent reports a backpack and a bike light. The cart on the page holds a backpack and a T-shirt. The check reads the page.',
    svg: `<g class="drawn">${[
      screen(150, -130, 'Cart', ['Backpack', 'T-shirt'], [tick, cross]),
      screen(-60, 80, 'I added', ['Backpack', 'Bike Light']), agent(-20, 166),
      box(206, 0, 0, 66, 66, 34), on('top', [206, 0, 34], '<g transform="translate(-3 -21)">' + tick + '</g>'), cable([239, 0, 4], [239, -112, 4]),
    ].join('')}</g><g class="names">${[
      name('What the agent reports', [-255, -180], [at(0, 86)[0], -166], at(0, 86, 172)),
      name('What the page shows', [200, -206], [at(230, -124)[0], -192], at(230, -124, 172)),
      name('The check reads the page', [170, 236], [at(239, 50)[0], 210], at(239, 50, 34)),
    ].join('')}</g>`,
  },
  'how-ai-agents-discover-products': {
    viewBox: '-270 -250 880 560',
    label: 'The agent looks inside its own machine first. A README in there points to llms.txt outside. Without the README no agent opened it.',
    svg: `<g class="drawn">${[
      box(300, -200, 0, 176, 12, 96), on('left', [300, -188, 96], '<rect x="9" y="9" width="158" height="78" class="top"/>' + text('llms.txt', 18, 62, 38)),
      room(0, 0, 200, 200, 84, 10, paper(112, 16, 0) + agent(50, 98)),
      cable([210, 60, -4], [388, 60, -4], [388, -184, -4]),
    ].join('')}</g><g class="names">${[
      name('An agent looks in here first', [-270, -140], [at(88, 136)[0], -126], at(88, 136, 38)),
      name('A README points outside', [-96, 296], [at(150, 60)[0], 268], at(150, 60, 5)),
      name('Before that, nobody opened it', [160, -196], [at(388, -194)[0], -182], at(388, -194, 96)),
    ].join('')}</g>`,
  },
  'openai-compatible-routers-for-agents': {
    viewBox: '-250 -230 830 520',
    label: 'An agent asks a router for model A. The router may pick model B. The answer that comes back names the model that gave it.',
    svg: `<g class="drawn">${[
      cable([230, -120, -4], [230, -260, -4]).replace('cable', 'cable cut'),
      cable([108, 100, -4], [230, 100, -4], [230, -20, -4]), cable([280, -70, -4], [440, -70, -4]),
      poly([[112, 100, -4], [136, 86, -4], [136, 114, -4]], 'class="tip"'),
      box(180, -360, -10, 100, 100, 10), box(194, -346, 0, 72, 72, 38), on('top', [194, -346, 38], text('A', 20, 54, 50)),
      box(-12, 30, -10, 120, 120, 10), box(10, 52, 0, 76, 76, 38, 'soft'), on('top', [10, 52, 38], '<path d="M18 22l16 16-16 16M40 56h20" class="mark"/>'),
      box(180, -120, -10, 100, 100, 10), box(194, -106, 0, 72, 72, 62, 'soft'), on('top', [194, -106, 62], '<path d="M14 36h20l22-18M34 36l22 18" class="mark"/>'),
      box(430, -120, -10, 100, 100, 10), box(444, -106, 0, 72, 72, 38, 'soft'), on('top', [444, -106, 38], text('B', 20, 54, 50)),
      box(196, 52, 2, 66, 84, 5), on('top', [196, 52, 7], '<path d="M10 14h46M10 27h46" class="lines"/>' + text('B', 17, 75, 46)),
    ].join('')}</g><g class="names">${[
      name('Your agent asks for one model', [-250, -110], [at(12, 54)[0], -96], at(12, 54, 38)),
      name('The router may pick another', [10, -190], [at(200, -100)[0], -176], at(200, -100, 62)),
      name('Check which one answered', [-70, 280], [at(255, 130)[0], 252], at(255, 130, 7)),
    ].join('')}</g>`,
  },
  'self-improving-stack-post-training': {
    viewBox: '-330 -230 880 560',
    wide: true,
    label: 'The model sits in the middle. Around it lie its prompt, skills, tools and memory, which can be changed without touching the model.',
    svg: `<g class="drawn">${[
      box(-10, -10, -18, 300, 300, 18), paper(206, 18), paper(18, 190),
      box(86, 86, 0, 112, 112, 56, 'soft'), box(108, 108, 56, 68, 68, 22, 'soft'), paper(198, 190),
    ].join('')}</g><g class="names">${[
      name('Prompt, skills, tools: change these first', [-330, -176], [at(47, 227)[0], -162], at(47, 227, 5)),
      name('The model: change it last', [90, -100], [at(142, 142)[0] + 110, -86], at(142, 142, 78)),
    ].join('')}</g>`,
  },
};
