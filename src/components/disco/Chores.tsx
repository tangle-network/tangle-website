import { useEffect, useMemo, useRef, useState } from 'react';
import './chores.css';

// How much each of four people minds each of nine chores. No split of these is fair, and the browser checks them all:
// 4^9 = 262,144 splits, which is exactly 512 by 512. Each chore's owner picks a quadrant, so a split's place in the
// picture spells out who does what.
const COSTS = [[1, 43, 49, 2, 10, 13, 22, 27, 33], [49, 1, 2, 43, 33, 13, 27, 22, 10], [49, 2, 1, 43, 33, 13, 22, 27, 10], [2, 43, 49, 1, 10, 13, 27, 22, 33]];
const CHORES = ['Dishes', 'Laundry', 'Ironing', 'Cooking', 'Shopping', 'Bins', 'Windows', 'Bathroom', 'Garden'];
const SHADES = ['#ffc933', '#d9d4fb', '#a196f2', '#5a44dc', '#231a66']; // nobody objects, then one to four people
const N = 512, WHO = ['Ana', 'Ben', 'Cleo', 'Dev'], START = [0, 0, 1, 3, 1, 3, 2, 3, 2];
const TOTAL = COSTS.map((c) => Array.from({ length: N }, (_, m) => c.reduce((s, v, e) => s + (m >> e & 1 ? v : 0), 0)));
const LEFT = COSTS.map((c, i) => TOTAL[i].map((sum, m) => m ? sum - Math.min(...c.filter((_, e) => m >> e & 1)) : 0));

const judge = (split: number[]) => {
  const lists = [0, 0, 0, 0]; split.forEach((o, e) => { lists[o] |= 1 << e; });
  return WHO.map((_, i) => {
    let other = -1; for (let j = 0; j < 4; j++) if (j !== i && (other < 0 || TOTAL[i][lists[j]] < TOTAL[i][lists[other]])) other = j;
    const left = LEFT[i][lists[i]], best = TOTAL[i][lists[other]];
    return { left, best, other, objects: left > best };
  });
};
const place = (split: number[]) => split.reduce(([x, y], o) => [x * 2 + (o & 1), y * 2 + (o >> 1)], [0, 0]);
const at = (x: number, y: number) => CHORES.map((_, e) => (x >> 8 - e & 1) + 2 * (y >> 8 - e & 1));

export default function Chores() {
  const [split, setSplit] = useState(START), [seen, setSeen] = useState(0), [fair, setFair] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null), view = useMemo(() => judge(split), [split]);
  const [x, y] = place(split), unhappy = view.filter((v) => v.objects).length;
  useEffect(() => {
    const g = canvas.current!.getContext('2d')!, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rgb = SHADES.map((h) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16)));
    let row = 0, found = 0, frame = 0;
    const step = () => {
      const h = still ? N : Math.min(8, N - row), image = g.createImageData(N, h);
      for (let r = 0; r < h; r++) for (let c = 0; c < N; c++) {
        const bad = judge(at(c, row + r)).filter((v) => v.objects).length;
        if (!bad) found++;
        image.data.set([...rgb[bad], 255], (r * N + c) * 4);
      }
      g.putImageData(image, 0, row); row += h; setSeen(row * N); setFair(found);
      if (row < N) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame);
  }, []);
  const choose = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.type === 'pointermove' && !e.buttons) return;
    const b = e.currentTarget.getBoundingClientRect(), k = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v * N)));
    setSplit(at(k((e.clientX - b.left) / b.width), k((e.clientY - b.top) / b.height)));
  };
  return (
    <div className="chores">
      <div className="chores-try">
        <p>A split is fair if nobody would rather have someone else’s list, even after dropping the easiest chore from their own. Select a number to hand that chore over.</p>
        <div className="chores-table" role="group" aria-label="Choose who does each chore">
          <div className="chores-row chores-names" aria-hidden="true"><span />{CHORES.map((c) => <span key={c}>{c}</span>)}</div>
          {WHO.map((w, i) => <div className="chores-row" key={w} data-objects={view[i].objects || undefined}>
            <b>{w}</b>
            {CHORES.map((c, e) => <button key={c} type="button" aria-pressed={split[e] === i} aria-label={`${c} to ${w}, who minds it ${COSTS[i][e]}`} onClick={() => setSplit(split.map((o, k) => k === e ? i : o))}>{COSTS[i][e]}</button>)}
          </div>)}
        </div>
        <p className="chores-key">Each number is how much that person minds the chore.</p>
        <ul aria-live="polite">
          {view.map((v, i) => <li key={i} data-objects={v.objects || undefined}><b>{WHO[i]}</b>{v.objects ? `would rather have ${WHO[v.other]}’s list` : 'is happy'}</li>)}
        </ul>
        <p className="chores-sum">{unhappy === 1 ? 'One person objects.' : `${['Nobody objects', '', 'Two people object', 'Three people object', 'All four people object'][unhappy]}.`}</p>
      </div>
      <figure>
        <div className="chores-field">
          <canvas ref={canvas} width={N} height={N} onPointerDown={choose} onPointerMove={choose} role="img" aria-label="Every way to split the nine chores, darker where more people object. None has nobody objecting." />
          <i style={{ left: `${(x + .5) / N * 100}%`, top: `${(y + .5) / N * 100}%` }} />
        </div>
        <figcaption><p><b>{seen.toLocaleString('en-US')}</b> splits checked in your browser, <b>{fair}{'\u00a0'}fair</b></p><p>Each dot is one split. Darker means more people object.</p></figcaption>
      </figure>
    </div>
  );
}
