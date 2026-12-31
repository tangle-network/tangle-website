import { useEffect, useRef, useState } from 'react';
import { calm, ease, hash, sharpness, token } from '../kit';
import { onward, usePoint } from '../point';
import type { ViewProps } from '../run';
import { BITS, COLS, PAPER, ROWS, bits, content, crossed, idea, prices, sizeAt, tries, programRun } from './story';

const css = (c: number[]) => `rgb(${c.map((n) => Math.round(n * 255)).join(' ')})`;

/** A column of prices, the bits a program needs for each, and one square for every program the fleet tried. */
function View({ v, peek, show, look, active }: ViewProps) {
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), grid = useRef<HTMLDivElement>(null), [size, setSize] = useState<[number, number] | null>(null);
  const seen = show === null ? null : tries[show], mb = seen?.best ? seen.mb : sizeAt(v), won = mb < PAPER, [w, h] = size ?? [0, 0], unit = w / BITS, rows = size && innerWidth <= 860 ? 8 : prices.length, step = h / rows;
  const state = useRef({ wide: prices.map((_, r) => bits(r, sizeAt(v))), ink: new Float32Array(prices.length * BITS), wake: () => {}, active: false, mb, won }).current;
  useEffect(() => { const fit = new ResizeObserver(() => { const c = canvas.current!; if (c.clientWidth) setSize([c.clientWidth, c.clientHeight]); }); fit.observe(canvas.current!); return () => fit.disconnect(); }, []);
  useEffect(() => { // the bits close up from the right, and each one changes on its own
    if (!size) return; const c = canvas.current!, g = c.getContext('2d')!, d = sharpness(), at = box.current!, pale = css(token(at, '--hero-bit')), violet = css(token(at, '--violet')), gold = css(token(at, '--gold')); c.width = w * d; c.height = h * d; g.scale(d, d);
    let frame = 0, last = 0, first = true; const gap = unit > 4 ? 1 : .6, tall = Math.min(step * .74, 26);
    const draw = (now: number) => {
      const dt = first || calm() ? 9 : Math.min(.05, (now - last) / 1000); last = now; first = false; let moving = false; g.clearRect(0, 0, w, h);
      for (let r = 0; r < rows; r++) {
        const to = bits(r, state.mb), text = content(r, state.mb), y = r * step + (step - tall) / 2; const n = state.wide[r] = ease(state.wide[r], to, dt, 5 + hash(r) * 3, .03); if (n !== to) moving = true;
        for (let k = 0; k < Math.ceil(n); k++) { const q = r * BITS + k, on = text[k] === '1' ? 1 : 0; const a = state.ink[q] = ease(state.ink[q], on, dt, 7 + hash(q) * 9, .02); if (a !== on) moving = true; const part = Math.min(1, n - k); g.fillStyle = pale; g.fillRect(k * unit, y, Math.max(0, unit * part - gap), tall); if (a > .02) { g.globalAlpha = a; g.fillStyle = state.won ? gold : violet; g.fillRect(k * unit, y, Math.max(0, unit * part - gap), tall); g.globalAlpha = 1; } }
      }
      frame = moving && state.active ? requestAnimationFrame(draw) : 0;
    };
    state.wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw); } }; state.wake(); return () => { cancelAnimationFrame(frame); state.wake = () => {}; };
  }, [size]);
  useEffect(() => { state.mb = mb; state.won = won; state.active = active; state.wake(); }, [mb, won, active]);

  const place = (i: number): [number, number] | null => { const b = grid.current!; return tries[i].v > v ? null : [(tries[i].x + .5) * b.clientWidth / COLS, (tries[i].y + .5) * b.clientHeight / ROWS]; };
  const find = (x: number, y: number) => { const b = grid.current!, c = Math.floor(x / b.clientWidth * COLS), r = Math.floor(y / b.clientHeight * ROWS), i = tries.findIndex((t) => t.x === c && t.y === r && t.v <= v); return i < 0 ? null : i; };
  const point = usePoint(look, find, (way) => (show === null ? tries.findLastIndex((t) => t.v <= v && t.best) : onward(tries.length, place, place(show)!, way, show)));
  const wrong = seen && !seen.exact ? /^([\d.]+) came back as ([\d.]+)/.exec(seen.read.text) : null, best = tries.findLastIndex((t) => t.best && t.v <= v);
  return (
    <div className="program" ref={box} data-won={won || undefined}>
      <ol className="program-prices" aria-label="Prices in the file">{prices.slice(0, rows).map((p, i) => { const text = p.toLocaleString('en-US', { minimumFractionDigits: 2 }), bad = wrong && +wrong[1] === p; return <li key={i} data-bad={bad || undefined}>{bad ? wrong![2] : <>{text.slice(0, -3)}<span data-99={text.endsWith('.99') || undefined}>{text.slice(-3)}</span></>}</li>; })}</ol>
      <div className="program-block">
        <canvas ref={canvas} role="img" aria-label={`The file at ${mb} MB. ${idea(v)}`} />
        <i className="program-paper" style={{ width: `${PAPER}%` }}><span>The paper</span></i>
      </div>
      <p className="program-idea">{seen?.best ? idea(seen.v) : idea(v)}</p>
      <div className="program-tries" ref={grid} aria-label={`${tries.length} programs the fleet tried. Arrow keys move between them.`} {...point}>
        {tries.map((t, i) => <i key={i} style={{ left: `${t.x / COLS * 100}%`, top: `${t.y / ROWS * 100}%` }} data-off={t.v > v || undefined} data-lost={!t.exact || undefined} data-best={(i === best && v >= crossed) || undefined} data-on={i === show || undefined} data-dim={(peek !== null && t.v !== peek) || undefined} />)}
      </div>
    </div>
  );
}

export default { run: programRun, View };
