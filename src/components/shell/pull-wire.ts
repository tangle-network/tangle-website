// Pull only the middle of a cable. Sampling once per gesture keeps the
// original curves and sockets intact, including the separated patch leads.
function pull(svg: SVGSVGElement, strand: Element | null) {
  const inverse = svg.getScreenCTM()?.inverse();
  const paths = Array.from((strand ?? svg).querySelectorAll<SVGPathElement>('path'));
  const shapes = new Map<string, (x: number, y: number) => string>();
  for (const path of paths) {
    const d = path.getAttribute('d');
    if (!d || shapes.has(d)) continue;
    const segments = d.split(/(?=M)/).filter(s => s.trim()).map(part => {
      const curve = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      curve.setAttribute('d', part);
      const length = curve.getTotalLength();
      return Array.from({ length: 81 }, (_, i) => {
        const p = curve.getPointAtLength(length * i / 80);
        return { x: p.x, y: p.y, weight: Math.sin(Math.PI * i / 80) ** 2 };
      });
    });
    shapes.set(d, (dx, dy) => segments.map(points => 'M' + points.map(p =>
      (p.x + dx * p.weight) + ',' + (p.y + dy * p.weight)).join(' L')).join(' '));
  }
  const original = paths.map(p => p.getAttribute('d') ?? '');
  return (x: number, y: number) => {
    const dx = inverse ? x * inverse.a + y * inverse.c : x;
    const dy = inverse ? x * inverse.b + y * inverse.d : y;
    const changed = new Map<string, string>();
    for (const [d, render] of shapes) changed.set(d, x || y ? render(dx, dy) : d);
    paths.forEach((path, i) => path.setAttribute('d', changed.get(original[i]) ?? original[i]));
  };
}

let finish: (() => void) | undefined;
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
  const target = event.target;
  const svg = target.closest<SVGSVGElement>('svg[data-pull-wire]');
  if (!svg || !target.matches('path')) return;
  finish?.();
  const handle = target;
  const paint = pull(svg, target.closest('.sr-wire, [data-pull-strand]'));
  const max = Math.min(90, innerWidth * .085);
  let x = 0, y = 0, frame = 0;
  const reset = () => {
    cancelAnimationFrame(frame);
    paint(0, 0);
    handle.removeAttribute('data-tug');
    window.removeEventListener('resize', reset);
    finish = undefined;
  };
  finish = reset;
  window.addEventListener('resize', reset);
  handle.setPointerCapture(event.pointerId);
  const move = (e: Event) => {
    if (!(e instanceof PointerEvent)) return;
    x = max * Math.tanh((e.clientX - event.clientX) / max);
    y = max * .55 * Math.tanh((e.clientY - event.clientY) / (max * .55));
    handle.setAttribute('data-tug', '');
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paint(x, y));
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('lostpointercapture', () => {
    handle.removeEventListener('pointermove', move);
    if (finish !== reset) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return reset();
    const start = performance.now();
    const spring = (now: number) => {
      const t = Math.max(0, (now - start) / 1000);
      if (t >= .44) return reset();
      const k = Math.exp(-11 * t) * Math.cos(17 * t);
      paint(x * k, y * k);
      frame = requestAnimationFrame(spring);
    };
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(spring);
  }, { once: true });
});
