import { useEffect, useRef, useState } from 'react';
import { calm, sharpness, token } from '../kit';
import { onward, usePoint } from '../point';
import type { ViewProps } from '../run';
import { makeField, type Field } from './field';
import { N, type Aim, type Example } from './kit';

/** Six thousand records, one mark each. An example says where the marks go; this draws them, and finds the one under a pointer. */
export const dots = ({ label, moved, place, links, Over, extra }: Example) => function Dots({ v, peek, show, look, active }: ViewProps) {
  const [size, setSize] = useState<[number, number] | null>(null), [w, h] = size ?? [784, 560];
  const box = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), ring = useRef<SVGGElement>(null), web = useRef<SVGPathElement>(null);
  const field = useRef<Field | null>(null), aim = useRef<Aim>({ x: new Float32Array(N), y: new Float32Array(N), mark: new Uint8Array(N), out: new Uint8Array(N), r: 2 }), sized = useRef('');
  const lines = useRef<number[]>([]), spot = (i: number): [number, number] => { if (i < 0) { const [x, y] = extra!.at(i, w, h); return [x, y]; } return field.current?.at(i) ?? [w / 2, h / 2]; };

  // The ring and the lines follow their mark on every drawn frame.
  const trace = useRef(() => {});
  trace.current = () => {
    if (!ring.current || !field.current) return; ring.current.style.display = show === null ? 'none' : ''; if (show === null) { web.current!.setAttribute('d', ''); return; }
    const [x, y] = spot(show), r = show < 0 ? extra!.at(show, w, h)[2] + 5 : aim.current.r * 2.6 + 3; ring.current.setAttribute('transform', `translate(${x} ${y})`); for (const c of ring.current.children) c.setAttribute('r', String(r));
    web.current!.setAttribute('d', lines.current.map((j) => { const [a, b] = field.current!.at(j), s = j % 2 ? .12 : -.12; return `M${x.toFixed(1)} ${y.toFixed(1)}Q${((a + x) / 2 - (b - y) * s).toFixed(1)} ${((b + y) / 2 + (a - x) * s).toFixed(1)} ${a.toFixed(1)} ${b.toFixed(1)}`; }).join(''));
  };
  useEffect(() => {
    const b = box.current!, f = field.current = makeField(canvas.current!, { dark: token(b, '--black'), violet: token(b, '--violet'), pale: token(b, '--hero-pale') }, () => trace.current());
    const fit = new ResizeObserver(() => { if (b.clientWidth && b.clientHeight) setSize([b.clientWidth, b.clientHeight]); /* a hidden scene measures zero */ }); fit.observe(b);
    return () => { fit.disconnect(); f?.stop(); field.current = null; sized.current = ''; };
  }, []);
  const quick = useRef(v);
  useEffect(() => {
    const f = field.current; if (!f || !size) return; const key = `${w}x${h}x${sharpness()}`, fresh = sized.current !== key; if (fresh) { f.size(w, h); sized.current = key; }
    place(v, w, h, aim.current); f.aim(aim.current, Math.abs(v - quick.current) === 1, fresh || calm()); quick.current = v;
  }, [v, w, h, size]);
  useEffect(() => { lines.current = show !== null && show >= 0 && links ? links(show, v) : []; field.current?.big(show ?? -1); trace.current(); }, [show, v, size]);
  useEffect(() => { field.current?.pause(!active); }, [active]);
  useEffect(() => { field.current?.fade(peek === null ? null : (i) => moved(i, peek)); }, [peek]);

  const find = (x: number, y: number) => { const i = extra?.find(x, y, v, w, h) ?? field.current?.near(x, y, w > 500 ? 22 : 28) ?? -1; return i === -1 ? null : i; };
  const point = usePoint(look, find, (way) => (show === null ? find(w / 2, h / 2) ?? field.current?.near(w / 2, h / 2, 1e4) ?? null : onward(N, (i) => (aim.current.out[i] ? null : field.current!.at(i)), spot(show), way, show)), (at) => field.current?.glass(at && find(...at) !== null ? at : null));
  return (
    <div className="dots" ref={box} aria-label={`${label} Arrow keys move between them.`} {...point}>
      <canvas ref={canvas} aria-hidden="true" />
      <Over v={v} w={w} h={h} />
      <svg className="dots-over" aria-hidden="true"><path className="dots-web" ref={web} /><g ref={ring} style={{ display: 'none' }}><circle className="dots-under" /><circle className="dots-ring" /></g></svg>
    </div>
  );
};
