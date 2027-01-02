// What the blog's overview and its series pages show of an article: the topic it is filed under, one plain sentence from the
// article, and a drawing of the thing it is about. Every word and number in a drawing is in the article. An article
// without an entry shows its own summary. Colours are classes, painted in styles/blog.css.
import { box, on, poly } from '../inner/iso';

type Tone = 'violet' | 'deep' | 'pale' | 'mid' | 'ink' | 'white' | 'wrong' | 'wrong-ink' | 'grey';
interface Card { topic: Topic; said: string; art: string }

export const TOPICS = ['Sandboxes and models', 'Running agents', 'Testing agents', 'Improving agents', 'APIs for agents', 'Things to build'] as const;
export type Topic = (typeof TOPICS)[number];

const rect = (x: number, y: number, w: number, h: number, tone: Tone, edge = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" class="${tone} ${edge}"/>`;
const text = (x: number, y: number, size: number, words: string, cls = '') => `<text x="${x}" y="${y}" font-size="${size}" class="${cls}">${words}</text>`;
const path = (d: string, tone: Tone, width: number, cls = '') => `<path d="${d}" class="stroke ${tone} ${cls}" stroke-width="${width}"/>`;
const dot = (x: number, y: number, r: number, tone: Tone) => `<circle cx="${x}" cy="${y}" r="${r}" class="${tone}"/>`;
const range = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join('');
const iso = (x: number, y: number, scale: number, inner: string) => `<g transform="translate(${x} ${y}) scale(${scale})" class="iso">${inner}</g>`;
const lock = (x: number, open: boolean) => {
  const tone = open ? 'violet' : 'wrong';
  return path(open ? `M${x + 9} 116V88a14 14 0 0 1 28 0v6` : `M${x + 9} 116V96a14 14 0 0 1 28 0v20`, tone, 8) + rect(x, 112, 46, 42, tone) + dot(x + 23, 131, 5, 'white');
};

export const cards: Record<string, Card> = {
  'rerun-the-loser': {
    topic: 'Improving agents', said: 'Twelve copies of one coin. The best beats the first by 24 points, and nothing improved.',
    // The twelve scores that coin.py prints, out of 100.
    art: [52, 60, 54, 42, 70, 64, 56, 62, 62, 66, 76, 68].map((score, i) => rect(26 + i * 25.4, 186 - score * 2, 19, score * 2, i === 0 ? 'ink' : i === 10 ? 'violet' : 'mid')).join('')
      + text(26, 208, 20, 'the baseline') + text(238, 26, 20, 'the winner'),
  },
  'tangle-browser-agent-vs-browserbase-browser-use': {
    topic: 'Running agents', said: 'One gives your agent a browser to drive. The other is an agent that drives it.',
    // The same page twice: one command on the left, a few lines of Python on the right.
    art: range(2, (i) => rect(26 + i * 158, 34, 140, 96, 'white') + rect(26 + i * 158, 34, 140, 18, 'ink') + rect(44 + i * 158, 70, 72, 9, 'mid') + rect(44 + i * 158, 92, 54, 22, 'violet'))
      + text(26, 160, 19, 'click @e1', 'strong') + text(184, 160, 19, 'Python', 'strong') + text(26, 186, 18, 'your agent') + text(184, 186, 18, 'its own, or yours'),
  },
  'week-2026-12-31': {
    topic: 'Running agents', said: 'We killed a real Claude Code process. Less than four seconds later it was back at work.',
    // One turn: it breaks off, and goes on.
    art: path('M26 118H132', 'violet', 22) + path('M150 98l40 40m0-40l-40 40', 'wrong', 12) + path('M208 118H302', 'violet', 22) + '<path d="M298 92l34 26-34 26z" class="violet"/>'
      + text(26, 84, 20, 'agent works') + text(208, 84, 20, 'turn goes on') + text(170, 176, 20, 'process killed', 'mid-text'),
  },
  'agent-fixed-the-test-not-the-bug': {
    topic: 'Testing agents', said: 'Tests an agent can edit prove nothing. Grade its patch on a second, clean machine it never touched.',
    art: rect(30, 44, 132, 132, 'white') + text(48, 74, 18, 'its machine') + path('M52 124l18 18 36-40', 'wrong', 12) + path('M176 110H200m-9-9l9 9-9 9', 'ink', 4)
      + rect(214, 44, 108, 132, 'white', 'edge') + text(230, 74, 18, 'a clean one') + path('M242 104l44 44m0-44l-44 44', 'violet', 12),
  },
  'agent-runtime-budget-floor': {
    topic: 'Running agents', said: 'The cheapest of six runs used 31,211 input tokens. The largest budget any of them got was 20,000.',
    // What a run spent, poured into the budget its parent gave it.
    art: rect(38, 54, 112, 52, 'wrong') + rect(38, 106, 112, 88, 'violet') + path('M34 102V198H154V102', 'ink', 7)
      + text(172, 80, 30, '31,211', 'big') + text(172, 100, 18, 'tokens used') + text(172, 156, 30, '20,000', 'big') + text(172, 176, 18, 'in the budget'),
  },
  'ai-agent-evaluation-output-decay-noise': {
    topic: 'Testing agents', said: 'Three numbers in random order keep falling about one time in six. Ask for five before you call it a finding.',
    art: iso(104, 112, 1, box(0, 0, 0, 88, 88, 88) + on('top', [0, 0, 88], dot(44, 44, 9, 'ink')) + on('left', [0, 88, 88], dot(22, 22, 8, 'ink') + dot(66, 66, 8, 'ink'))
      + on('right', [88, 88, 88], dot(20, 20, 8, 'ink') + dot(44, 44, 8, 'ink') + dot(68, 68, 8, 'ink'))) + rect(218, 60, 30, 124, 'violet') + rect(258, 104, 30, 80, 'violet') + rect(298, 146, 30, 38, 'violet'),
  },
  'when-best-of-five-sampling-pays': {
    topic: 'Testing agents', said: 'Three cheap attempts cost about a third of one strong attempt, and every one of them fixed the bug.',
    // Areas are the prices.
    art: rect(34, 40, 140, 140, 'violet') + text(104, 118, 27, '$0.0819', 'big mid-text on-violet') + range(3, (i) => rect(206, 40 + i * 47.7, 42.7, 42.7, 'violet')) + text(264, 106, 19, 'three for') + text(264, 128, 19, '$0.0286', 'strong'),
  },
  'agent-runtime-generic-executor-deletion': {
    topic: 'Running agents', said: 'Get a runtime when a run has to survive your process dying, or spends money while nobody watches.',
    // The loop dies with its process. The record beside it does not.
    art: path('M146 50A66 66 0 1 0 178 96', 'violet', 20) + path('M158 42l26 26m0-26l-26 26', 'wrong', 9) + text(112, 107, 21, 'your', 'mid-text') + text(112, 130, 21, 'loop', 'mid-text')
      + rect(222, 24, 104, 172, 'white') + range(9, (i) => rect(236, 42 + i * 16.5, [76, 52, 66, 40, 70, 48, 76, 58, 34][i], 7, i === 4 ? 'wrong' : 'mid')),
  },
  'codetracebench-benchmark-measured-wrong-capability': {
    topic: 'Testing agents', said: 'It grades the tool that finds the step where a run went wrong. It does not rank coding agents.',
    art: [[24, 190], [44, 92], [70, 120], [118, 66], [150, 130], [196, 74], [226, 100]].map(([x, w], i) => rect(x, 22 + i * 26, w, 16, i === 3 ? 'wrong' : i % 2 ? 'mid' : 'violet')).join('')
      + '<circle cx="150" cy="108" r="40" class="stroke ink" stroke-width="8"/>' + path('M179 137l34 34', 'ink', 12),
  },
  'agent-readiness-index-methodology': {
    topic: 'APIs for agents', said: 'Agents do better with a few tools shaped around your users’ jobs than with one for every endpoint.',
    art: range(12, (i) => rect(28, 22 + i * 15.4, 78, 8, 'mid') + path(`M106 ${26 + i * 15.4}C170 ${26 + i * 15.4} 170 ${44 + Math.floor(i / 4) * 66} 232 ${44 + Math.floor(i / 4) * 66}`, 'mid', 2)) + range(3, (i) => rect(232, 22 + i * 66, 92, 44, 'violet')),
  },
  'openai-compatible-routers-for-agents': {
    topic: 'Sandboxes and models', said: 'Your agent asks for one model, and another may answer. Check the name on every call.',
    art: path('M88 110H136', 'ink', 5) + path('M200 100C234 100 230 40 262 40', 'ink', 5, 'dashed') + path('M200 120C234 120 230 140 262 140', 'ink', 5)
      + rect(24, 78, 64, 64, 'white') + path('M40 98l12 12-12 12M56 124h16', 'violet', 6) + rect(136, 78, 64, 64, 'violet') + text(168, 122, 36, '?', 'big mid-text on-violet')
      + rect(262, 8, 64, 64, 'white') + text(294, 50, 30, 'A', 'big mid-text') + text(294, 92, 18, 'asked for', 'mid-text') + rect(262, 108, 64, 64, 'white', 'edge') + text(294, 150, 30, 'B', 'big mid-text') + text(294, 198, 18, 'answered', 'mid-text'),
  },
  'ai-agent-sandbox': {
    topic: 'Sandboxes and models', said: 'An agent runs code nobody has read. Give it a machine of its own, limit its network and keep your keys out.',
    art: iso(176, 84, 0.82, box(0, 0, -18, 150, 150, 18, 'soft') + box(8, 8, 0, 134, 134, 18, 'full') + poly([[8, 8, 18], [142, 8, 18], [142, 8, 104], [8, 8, 104]], 'class="glass"') + poly([[8, 8, 18], [8, 142, 18], [8, 142, 104], [8, 8, 104]], 'class="glass"') + box(46, 46, 18, 58, 58, 58, 'dark')),
  },
  'ai-accountant-complex-tax-returns': {
    topic: 'Things to build', said: 'One model scored 89.8% by line and 62.8% by whole return. One wrong line spoils everything below it.',
    art: rect(92, 17, 168, 186, 'white', 'edge-wrong') + rect(110, 34, 74, 11, 'ink') + range(9, (i) => rect(110, 60 + i * 15, [74, 60, 82, 54, 70, 80, 58, 66, 76][i], 6, 'pale') + rect(206, 58 + i * 15, 38, 9, i === 5 ? 'wrong' : 'violet')),
  },
  'ai-e2e-testing-browser-agents': {
    topic: 'Things to build', said: 'The agent says it added a backpack and a bike light. Read the cart before you believe it.',
    art: rect(18, 34, 150, 152, 'white') + rect(184, 34, 150, 152, 'white') + text(32, 64, 17, 'The agent said', 'grey') + text(198, 64, 17, 'In the cart', 'grey') + path('M32 78h122M198 78h122', 'ink', 3)
      + text(32, 112, 22, 'Backpack') + text(32, 152, 22, 'Bike light') + text(198, 112, 22, 'Backpack') + rect(190, 128, 92, 34, 'wrong') + text(198, 152, 22, 'T-shirt', 'on-violet'),
  },
  'browser-automation-ai-evidence-loop': {
    topic: 'Things to build', said: 'The agent clicks a button under a cookie banner and assumes it worked. Check the page after every step.',
    art: rect(40, 20, 272, 180, 'white') + rect(58, 40, 128, 12, 'pale') + rect(58, 62, 176, 12, 'pale') + rect(58, 84, 96, 12, 'pale') + rect(178, 104, 116, 46, 'violet') + text(236, 126, 20, 'Checkout', 'mid-text on-violet')
      + rect(40, 132, 272, 68, 'ink') + text(58, 173, 20, 'Cookies', 'on-violet') + '<path d="M222 138l0 40 10-9 7 16 9-4-7-15h14z" class="pointer" stroke-width="3"/>',
  },
  'self-improving-stack-harness-evolution': {
    topic: 'Improving agents', said: 'Turn a failed run into a fix, and keep the version before it, so you can go back.',
    art: path('M40 138H282', 'ink', 5) + dot(66, 138, 22, 'violet') + dot(174, 138, 22, 'violet') + dot(282, 138, 26, 'wrong') + path('M273 129l18 18m0-18l-18 18', 'white', 5) + path('M282 100C274 38 186 38 176 100', 'ink', 5) + path('M162 88l14 16 14-15', 'ink', 5),
  },
  'how-ai-agents-discover-products': {
    topic: 'APIs for agents', said: 'Once a README in the sandbox linked llms.txt, three of six agents fetched it. Before, none did.',
    art: rect(24, 34, 134, 84, 'white') + text(38, 62, 20, 'README') + rect(38, 76, 92, 7, 'pale') + rect(38, 92, 60, 7, 'violet') + path('M98 95.5H206m-10-9l10 9-10 9', 'violet', 4) + rect(212, 50, 116, 84, 'white') + text(226, 80, 20, 'llms.txt')
      + rect(226, 94, 84, 7, 'pale') + rect(226, 109, 60, 7, 'pale') + range(6, (i) => i < 3 ? rect(62 + i * 40, 160, 28, 28, 'violet') : `<rect x="${64 + i * 40}" y="162" width="24" height="24" class="stroke mid" stroke-width="4"/>`),
  },
  'ai-vulnerability-scanner-vs-agent-audit': {
    topic: 'Things to build', said: 'Xint wrote an attack by hand for each of its scanner’s worst findings. About one in five failed.',
    art: range(5, (i) => lock(23 + i * 65, i < 4)),
  },
  'self-improving-stack-post-training': {
    topic: 'Improving agents', said: 'Training moves the change into the model itself. The data, the release and the way back all get harder.',
    art: iso(176, 14, 1, box(0, 0, -24, 174, 174, 24, 'full') + on('top', [0, 0, 0], range(64, (i) => rect(12 + (i % 8) * 19.4, 12 + Math.floor(i / 8) * 19.4, 15, 15, (['white', 'pale', 'violet', 'deep', 'white'] as const)[(i * 7 + (i >> 2) * 3) % 5])))),
  },
  'self-improving-stack-prompt-optimization': {
    topic: 'Improving agents', said: 'A rewritten prompt gained 5 points on the questions it trained on and lost 10 on the ones it never saw.',
    art: rect(26, 28, 132, 164, 'white') + range(3, (i) => rect(42, 48 + i * 18, [98, 80, 90][i], 7, 'pale')) + path('M36 105h104M36 123h78', 'wrong', 7) + range(3, (i) => rect(42, 140 + i * 15, [98, 70, 86][i], 8, 'violet'))
      + text(184, 82, 50, '+5', 'big violet') + text(184, 102, 18, 'on old questions') + text(184, 168, 50, '−10', 'big wrong-ink') + text(184, 188, 18, 'on new questions'),
  },
};
