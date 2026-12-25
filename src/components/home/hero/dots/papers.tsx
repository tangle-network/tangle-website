import { choose, hash, say, stream, weigh } from '../kit';
import { V, steps, type Run } from '../run';
import { dots } from './Dots';
import { N, tally, type Mark } from './kit';

/* Every paper is invented. The field is teaching AI from less data: four things to do with examples, across six kinds of data.
   A cell holds the papers that tried one on the other. One cell stays empty. */
const lines = [
  'Reads the abstracts.', '[Sorter] Files papers by method and data.', 'Reads the whole paper, not the abstract.', '[Rerunner] Runs each paper as published.', 'Follows every citation, both ways.',
  'Finds the code.', 'Reads tables out of scanned pages.', 'Records every setting it had to guess.', '[Repeat runs] Runs each test five times, not once.', 'Tunes the old method just as hard.',
  'Finds theses and workshop papers.', 'Rebuilds missing code from the text.', '-Skips papers nobody cites.', 'Hunts test items in training data.', '[Citation check] Asks what rests on a failed result.',
  'Reads the appendix for the real settings.', 'Measures the noise before the gain.', 'A second agent repeats each run blind.', 'Spots one paper posted under two titles.', '[Translator] Searches in Japanese, Korean and German.',
  'Reads curves off the figures.', 'Checks the metric against people.', 'Reruns on data collected later.', '-Trusts a paper its authors reran.', 'Tries the batch sizes left out.',
  'Compares at equal cost, not equal steps.', 'Reads the reviews of rejected drafts.', 'Tracks which test split was used.', '[Referee] Reruns whatever two agents dispute.', 'Tests outside the paper’s own settings.',
  'Flags a score better than its labels.', 'Splits each claim into parts.', 'Quotes the table behind each number.', '-Stops after the first good run.', 'Repairs code written for old libraries.',
  'Marks what cannot be rerun, and why.', 'Rereads its own fifty worst.', 'Two reviewers must agree.', 'Searches again under older names.', '[Gap finder] Looks for what nobody has tried.',
];

const methods = ['Remove examples', 'Easy to hard', 'Learn from a bigger model', 'Make new examples'], data = ['Text', 'Images', 'Speech', 'Video', 'Touch', 'Proteins'];
const things = [['pages', 'page'], ['photos', 'photo'], ['recordings', 'recording'], ['clips', 'clip'], ['grasps', 'grasp'], ['sequences', 'sequence']];
/** Papers in each cell, and how many of them hold up. Rows are methods. */
const size = [[400, 420, 214, 236, 112, 156], [392, 330, 214, 138, 0, 146], [424, 398, 282, 226, 74, 150], [412, 424, 270, 284, 112, 186]];
const firm = [[.5, .62, .6, .66, .86, .7], [.24, .42, .62, .86, 0, .88], [.66, .7, .55, .6, .88, .5], [.3, .44, .5, .58, .72, .52]];
/** Cells that look empty until the fleet finds the papers in them: the version that fills them. */
const hidden: Record<string, number> = { '2,4': 11, '3,5': 20 };
const gap = { row: 1, col: 4 };

/** A claim, what a rerun finds when it holds, and the version and wording that undo it when it does not.
    $T and $O name the examples, $P is a percentage, $K a count, $X and $Y a claimed and a measured gain. */
const tries: [claim: string, holds: string, why: string, falls: string][][] = [
  [
    ['Dropping the easiest $P percent of $T costs nothing.', 'It costs 0.1 points, over five seeds.', 'seeds', 'Costs $Y points. A lucky seed hid it.'],
    ['Rare ones plus one $O in $K will do.', 'Enough on 11 of 12 tasks.', 'tuned', 'Random ones do as well.'],
    ['Removing near-copies, $P percent of the $T, helps.', 'Error falls by a tenth, as claimed.', 'leak', 'The gain came from copies in the test set.'],
    ['A small model can choose the large one’s $T.', 'One $K times smaller does as well.', 'cost', 'Choosing costs more than it saves.'],
    ['Keep the $T that people label differently.', 'Holds when the labels are collected again.', 'metric', 'Most of those labels were mistakes.'],
    ['Keeping the hardest $T beats keeping typical ones.', 'True above 50,000 $T, and false below.', 'stop', 'Only if training stops at the test peak.'],
    ['Drop any $O the model gets right twice.', 'Saves $P percent at the same accuracy.', 'noise', 'It gets them wrong again a week later.'],
    ['Choosing $T by variety gains $X points.', '$Y points, over five seeds.', 'split', 'The gain is on one test split of four.'],
    ['Accuracy falls with the log of $T dropped.', 'The curve fits three new models too.', 'batch', 'The curve bends at any other batch size.'],
  ],
  [
    ['Easy $T before hard cuts training $P percent.', 'By less than that, but it holds.', 'tuned', 'Gone once the baseline is tuned.'],
    ['Hard $T first gains $X points over easy first.', 'By $Y points, on every seed.', 'seeds', 'The better order flips with the seed.'],
    ['Random order wins once the schedule is right.', 'Wins on nine schedules of ten.', 'tuned', 'Only the random run had a tuned schedule.'],
    ['Repeating missed $T $K times cuts errors a fifth.', 'It cuts them by 18 percent.', 'leak', 'The repeated $T came from the test set.'],
    ['Order matters only in the first tenth of training.', 'Shuffling the other nine tenths changes nothing.', 'batch', 'True at one batch size, the paper’s.'],
    ['Grouping similar $T saves $P percent of the compute.', 'It saves most of that, at the same accuracy.', 'cost', 'It counts steps, and each step costs double.'],
    ['A model that picks its next $O learns faster.', 'It gets there in $P percent less time.', 'stop', 'Faster early, and level by the end.'],
    ['Mixing old $T back in stops the model forgetting.', 'One old $O in $K is enough.', 'metric', 'It forgets the ones nobody tested.'],
    ['Rare $T belong at the end of training.', 'Worth $Y points on the rare ones.', 'noise', 'The gain is smaller than the seed-to-seed spread.'],
  ],
  [
    ['A tenth the size matches its teacher on $T.', 'Within 0.4 points, over five seeds.', 'leak', 'The teacher had seen the test set.'],
    ['A teacher’s mistakes teach more than its answers.', 'By $Y points. The paper says $X.', 'cost', 'It needs three times the teacher calls.'],
    ['Two weak teachers beat one strong one on $T.', 'By $Y points. The paper says $X.', 'tuned', 'The strong teacher was never tuned.'],
    ['One soft label is worth $K hard ones.', 'Closer to three, and it holds.', 'noise', 'Anywhere from one to nine, by seed.'],
    ['A student passes its teacher after three rounds.', 'After four rounds, not three.', 'stop', 'Training stopped where the test score peaked.'],
    ['A teacher that admits doubt needs $P percent fewer $T.', 'Holds on $T collected two years later.', 'metric', 'This teacher is surest when it is wrong.'],
    ['Copy the teacher’s first layers, not its last.', 'Worth $Y points on 11 of 12 tasks.', 'seeds', 'Either works. The seed decides.'],
    ['A teacher can drop $P percent of its $T unseen.', 'The student does as well without them.', 'split', 'True on the easy split only.'],
    ['Explaining each $O helps more than labeling it.', 'By $Y points, at equal cost.', 'cost', 'At equal cost, labels win.'],
  ],
  [
    ['Generated $T can replace $P percent of real ones.', 'Up to that point, and then it fails fast.', 'metric', 'The test set was generated too.'],
    ['Three rounds on generated $T erase the rare cases.', 'They are gone by round two.', 'seeds', 'Two seeds in five keep them.'],
    ['One generated $O per real one is the best mix.', 'Best of nine mixes tried.', 'batch', 'The best mix moves with set size.'],
    ['Generated $T transfer if noise is measured first.', 'They carry over to three labs it never saw.', 'split', 'They carry over to one lab, the authors’ own.'],
    ['Generated $T help most where real ones are rarest.', 'Twice the gain in the rarest tenth.', 'leak', 'The generator was trained on the test set.'],
    ['Filtering generated $T matters more than making more.', 'A filtered tenth beats the whole set.', 'tuned', 'The unfiltered run was never tuned.'],
    ['Wrong $T, made on purpose, teach the edges.', 'Worth $Y points. The paper says $X.', 'noise', 'Worth less than a change of seed.'],
    ['Blending two real $T makes a useful third.', 'Holds on data collected two years later.', 'tuned', 'So does training twice as long.'],
    ['People cannot tell the generated $T, and models can.', 'Models still tell them apart at 94 percent.', 'metric', 'People could, given ten seconds.'],
  ],
];
const again = ['Two agents, two codebases, same answer.', 'Rebuilt from the text alone. Same result.', 'Holds on 11 of 12 tasks.', 'Holds on data collected two years later.'];
/** How a test set gets into training, by kind of data. */
const leaks = ['9 percent of the test had leaked.', 'Near-copies of the test photos were in training.', 'Same speakers in training and test.', 'Clips from one film are in both sets.', 'Same objects in training and test.', 'Relatives of the test were in training.'];
/** Why a result falls, the version that finds out, and how common it is. */
const falls: Record<string, { w: number; at: number; say: string[] }> = {
  seeds: { w: 22, at: 9, say: ['One seed of five shows it.', 'Gain 0.3 points. Seeds alone move it 0.8.', 'The best of 20 runs. The median loses.'] },
  tuned: { w: 25, at: 10, say: ['Gone once the baseline is tuned.', 'The baseline had a tenth of the tuning.'] },
  leak: { w: 16, at: 14, say: [] },
  rests: { w: 8, at: 15, say: ['Rests on a paper that did not hold.'] },
  noise: { w: 6, at: 17, say: ['Inside the noise of its own ruler.'] },
  metric: { w: 5, at: 22, say: ['The metric rewards shorter answers.', 'People prefer the baseline three times in five.'] },
  batch: { w: 5, at: 25, say: ['Works at one batch size, the paper’s.'] },
  cost: { w: 5, at: 26, say: ['Loses at equal compute.'] },
  split: { w: 4, at: 28, say: ['Compared against another test split.'] },
  stop: { w: 5, at: 30, say: ['Training stopped where the test score peaked.'] },
};
const never = ['Code link dead, two settings missing.', 'Trained on data nobody else can get.', 'It would take 2,000 GPUs to repeat.', 'One figure, no numbers, no code.', 'The authors’ split was never published.'];

interface Paper { row: number; col: number; line: string; year: number; cites: number; found: number; ran: number; fell: number; say: string; slot: number; key: string }
const papers: Paper[] = [];
const HUB_CITES = 318;
methods.forEach((_, row) => data.forEach((_, col) => {
  for (let k = 0; k < size[row][col]; k++) {
    const i = papers.length, r = stream(i + 90001), late = hidden[`${row},${col}`], [T, O] = things[col];
    const part = String(15 + Math.floor(r() * 47)), times = choose(r(), ['five', 'six', 'eight', 'ten', 'twelve', 'twenty', 'forty']), gain = 1.2 + r() * 5.6, was = gain * (.72 + r() * .24), fill = (t: string) => t.replace('$T', T).replace('$O', O).replace('$P', part).replace('$K', times).replace('$X', gain.toFixed(1)).replace('$Y', was.toFixed(1)), [claim, hold, own, undone] = choose(r(), tries[row]), good = r() < firm[row][col] * .97, lost = r() < .09;
    const key = good ? '' : r() < .55 ? own : weigh(r(), Object.fromEntries(Object.entries(falls).map(([n, f]) => [n, f.w])) as Record<string, number>), fall = falls[key];
    const found = late ?? (r() < .035 ? 11 : r() < .03 ? 20 : r() < .05 ? 5 : 1);
    const ran = lost ? 99 : Math.max(found, choose(r(), good ? [4, 4, 4, 5, 6, 9, 10, 12, 12, 14, 16, 18, 21, 23, 25, 27, 29, 31, 32, 35, 36, 38, 39] : [4, 4, 4, 6, 9, 12, 12, 21, 29, 33, 36, 39]));
    const say = lost ? choose(r(), never) : good ? (r() < .62 ? hold : choose(r(), again)) : key === own && r() < .8 ? undone : key === 'leak' ? leaks[col] : choose(r(), falls[key].say);
    papers.push({ row, col, line: fill(claim), found, ran, fell: lost || !fall ? 99 : Math.max(ran, fall.at), say: fill(say), year: 2012 + Math.floor(14 * Math.sqrt(r())), cites: Math.floor(90 * r() ** 5), slot: 0, key: lost ? 'lost' : key });
  }
}));
// The paper the replay follows: 318 others were built on it.
const FOLLOW = papers.findIndex((p) => p.row === 1 && p.col === 0) + 40;
Object.assign(papers[FOLLOW], { line: 'Easy sentences first, then hard ones, halves the training time.', year: 2017, cites: HUB_CITES, found: 1, ran: 4, fell: 10, say: 'Gone once the baseline is tuned.', key: 'tuned' });
const builtOn = papers.map((_, i) => i).filter((i) => i !== FOLLOW).sort((a, b) => near(a) - near(b)).slice(0, HUB_CITES);
function near(i: number) { const p = papers[i]; return hash(i * 3 + 5) + (p.row === 1 ? 0 : .12) + (p.col === 0 ? .3 : 0); }
// A third of them rest on it alone, and fall with it.
builtOn.forEach((i, k) => { if (k % 3 || papers[i].key === 'lost' || papers[i].row === 1 && papers[i].col > 2) return; const p = papers[i]; p.ran = Math.min(p.ran, 14); p.fell = Math.max(15, p.ran, p.found); p.key = 'rests'; p.say = falls.rests.say[0]; });

// Each cell packs like a seed head: what holds in the middle, what fell around it, what nobody can rerun at the rim.
const rank = (p: Paper) => (p.ran === 99 ? 2 : p.fell < 99 ? 1 : 0);
size.forEach((line, row) => line.forEach((_, col) => papers.map((p, i) => [p, i] as const).filter(([p]) => p.row === row && p.col === col).sort(([a, i], [b, j]) => rank(a) - rank(b) || hash(i) - hash(j)).forEach(([p], k) => { p.slot = k; })));

const skipped = (i: number, v: number) => v === 13 && papers[i].cites < 2;
const slack = (i: number, v: number) => (v === 24 && hash(i * 17) < .3) || (v === 34 && hash(i * 19) < .34);
const mark = (i: number, v: number): Mark => { const p = papers[i]; if (v < p.ran || skipped(i, v)) return 0; if (p.fell <= v) return slack(i, v) ? 2 : 1; return 2; };
const right = (i: number, v: number) => { const p = papers[i]; return p.ran !== 99 && !skipped(i, v) && (p.fell < 99 ? p.fell <= v && !slack(i, v) : p.ran <= v); };
const { share } = tally(right);

/** Cells across and down: data across on a wide screen, methods across on a phone. */
const shapeOf = (w: number) => (w > 500 ? { across: data, down: methods, tall: false, left: .15, top: .06 } : { across: methods, down: data, tall: true, left: .15, top: .115 });
const cell = (row: number, col: number, w: number, h: number) => {
  const s = shapeOf(w), [a, d] = s.tall ? [row, col] : [col, row], cw = w * (1 - s.left) / s.across.length, ch = h * (1 - s.top) / s.down.length;
  return { x: w * s.left + (a + .5) * cw, y: h * s.top + (d + .5) * ch, r: Math.min(cw, ch) / 2 };
};
const most = Math.max(...size.flat());
// Before it can sort them, the fleet has one pile: a single seed head, in no order.
const first = papers.filter((p) => p.found === 1).length, pile = new Int32Array(N); papers.map((_, i) => i).sort((a, b) => papers[a].found - papers[b].found || hash(a * 5) - hash(b * 5)).forEach((i, k) => { pile[i] = k; });

/** Cells with no papers yet at this version, the real gap among them. */
const empty = (v: number) => (v < 2 ? [] : [gap, ...Object.entries(hidden).filter(([, found]) => found > v).map(([key]) => { const [row, col] = key.split(',').map(Number); return { row, col }; })]);
const GAP = -2, all = share[39] / N * 100, checked = (v: number) => say(share[v]);

const run: Run = {
  goal: 'Which results on teaching AI\nfrom less data hold up?', link: { text: 'Real research on Disco', href: 'https://disco.tangle.tools' }, range: [0, 100],
  target: { at: all - .01, label: 'All that can be rerun', beaten: 'All that can be rerun' },
  steps: steps(lines, (v) => share[v] / N * 100),
  gain: (v, was) => `${say(share[v] - share[was])} more checked.`,
  facts: (v) => [{ name: empty(v).length === 1 ? 'Gap nobody\nhas tried' : 'Gaps nobody\nhas tried', value: v < 2 ? '?' : String(empty(v).length) }, { name: 'Papers\nchecked', value: checked(v), note: `of ${say(N)}, all invented` }],
  read(i, v) {
    if (i === GAP) return { label: 'No paper here tries this.', text: 'Teach robots easy grasps first, then hard ones.', tone: v === V ? 'best' : undefined };
    const p = papers[i]; if (!p) return null; const m = mark(i, v);
    const why = p.key === 'lost' && v >= 36 ? p.say : m === 0 ? 'Not rerun yet.' : m === 1 ? p.say : p.fell < 99 ? (v < 9 ? 'Runs as published.' : 'Holds so far.') : p.say;
    return { label: m === 2 ? 'Holds up.' : m === 1 ? 'Does not hold.' : v === V ? 'Cannot be rerun.' : 'Unchecked.', text: `“${p.line}” ${why}`, facts: [{ name: 'Published', value: String(p.year) }, { name: 'Citations', value: p.cites ? String(p.cites) : '0' }], tone: m === 2 ? 'good' : m === 1 ? 'bad' : undefined };
  },
  last: GAP,
};

const View = dots({
  label: `${say(N)} invented papers.`,
  moved: (i, v) => v > 1 && (mark(i, v) !== mark(i, v - 1) || papers[i].found === v),
  place(v, w, h, aim) {
    const unit = cell(0, 0, w, h).r * .97 / Math.sqrt(most), wide = Math.min(w, h) * .485 / Math.sqrt(first), turn = 2.39996323;
    for (let i = 0; i < N; i++) {
      const p = papers[i], away = p.found > v || skipped(i, v), c = cell(p.row, p.col, w, h), a = p.slot * turn, r = Math.sqrt(p.slot + .5) * unit;
      aim.mark[i] = mark(i, v); aim.out[i] = p.found > v ? 1 : 0;
      if (v < 2 && !away) { const b = pile[i] * turn, s = Math.sqrt(pile[i] + .5) * wide; aim.x[i] = w / 2 + Math.cos(b) * s; aim.y[i] = h / 2 + Math.sin(b) * s; }
      else if (away) { aim.x[i] = hash(i * 7) * w; aim.y[i] = skipped(i, v) ? hash(i * 11) * h : h + 90 + hash(i * 11) * 60; }
      else { aim.x[i] = c.x + Math.cos(a) * r; aim.y[i] = c.y + Math.sin(a) * r; }
    }
    aim.r = unit * .8;
  },
  links(i, v) {
    if (v < 5) return []; const p = papers[i];
    if (i === FOLLOW) return builtOn.filter((j) => papers[j].found < v);
    const out: number[] = []; if (p.key === 'rests' && v >= 15) out.push(FOLLOW);
    for (let k = 0; out.length < p.cites && k < 900; k++) { const j = Math.floor(hash(i * 1009 + k) * N), q = papers[j]; if (q.found <= v && q.year >= p.year && j !== i && (q.row === p.row || q.col === p.col || k % 5 === 0)) out.push(j); }
    return out;
  },
  Over: ({ v, w, h }) => { const s = shapeOf(w), on = v > 1; return <div className="dots-map" data-on={on || undefined} data-tall={s.tall || undefined}>
    {s.across.map((name, k) => <p key={name} style={{ left: cell(s.tall ? k : 0, s.tall ? 0 : k, w, h).x, top: 0, width: w * (1 - s.left) / s.across.length }}>{name}</p>)}
    {s.down.map((name, k) => <p key={name} data-down style={{ left: 0, top: cell(s.tall ? 0 : k, s.tall ? k : 0, w, h).y, width: w * s.left }}>{name}</p>)}
    {empty(v).map(({ row, col }) => { const c = cell(row, col, w, h), r = c.r * .8, real = row === gap.row && col === gap.col; return <span key={`${row},${col}`} className="dots-gap" data-won={(real && v === V) || undefined} style={{ left: c.x - r, top: c.y - r, width: 2 * r, height: 2 * r }}>{real && v === V && <Grasps />}</span>; })}
  </div>; },
  extra: {
    find(x, y, v, w, h) { const c = cell(gap.row, gap.col, w, h); return v > 1 && Math.hypot(x - c.x, y - c.y) < c.r * .85 ? GAP : null; },
    at(_, w, h) { const c = cell(gap.row, gap.col, w, h); return [c.x, c.y, c.r * .8]; },
  },
});

/** A gripper over three things to hold, easy to hard: the study nobody has run. */
const Grasps = () => <svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 12v8M28 34v-8q0-6 6-6h12q6 0 6 6v8M28 34l4 5M52 34l-4 5" /><path d="M14 52h12v12H14z" /><circle cx="40" cy="58" r="6.5" /><path d="M54 63q0-9 6-9t6 5q5 1 1 5-6 3-13-1z" /></svg>;

export default { run, View };
