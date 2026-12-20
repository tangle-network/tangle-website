// Pull only the middle of a cable. Sampling once per gesture keeps the
// original curves and sockets intact, including the separated patch leads.
function pull(svg: SVGSVGElement, strand: Element | null) {
  const inverse = svg.getScreenCTM()?.inverse();
  if (!inverse) return () => {};
  // Receipt wires rotate on a phone. Convert screen movement into SVG
  // vectors so a horizontal finger movement stays horizontal after rotation.
  const paths = Array.from((strand ?? svg).querySelectorAll<SVGPathElement>('.sr-wire path, path.sr-wire-core'));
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
      (p.x + (inverse.a * dx + inverse.c * dy) * p.weight) + ',' + (p.y + (inverse.b * dx + inverse.d * dy) * p.weight)).join(' L')).join(' '));
  }
  const original = paths.map(p => p.getAttribute('d') ?? '');
  const clip = svg.querySelector<SVGGElement>('[data-switch]');
  return (x: number, y: number) => {
    const changed = new Map<string, string>();
    for (const [d, render] of shapes) changed.set(d, x || y ? render(x, y) : d);
    paths.forEach((p, i) => p.setAttribute('d', changed.get(original[i]) ?? original[i]));
    if (clip) clip.style.translate = x || y ? x + 'px ' + y + 'px' : '';
  };
}

function lift(panel: HTMLElement) {
  const rect = panel.getBoundingClientRect();
  const joins = [...document.querySelectorAll<SVGSVGElement>('.receipt .job-cord')].flatMap(wire => {
    const r = wire.getBoundingClientRect();
    if (!r.height) return [];
    const side = Math.abs(rect.top - r.bottom) < 4 ? 1 : Math.abs(rect.bottom - r.top) < 4 ? -1 : 0;
    return side ? [{ wire, side, height: r.height }] : [];
  });
  return (x: number, y: number) => {
    panel.style.translate = x || y ? x + 'px ' + y + 'px' : '';
    for (const { wire, side, height } of joins) {
      wire.style.transformOrigin = side === 1 ? 'top' : 'bottom';
      wire.style.transform = x || y ? 'matrix(1,0,' + (side*x/height) + ',' + (1+side*y/height) + ',0,0)' : '';
    }
  };
}

let finish: (() => void) | undefined;
document.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
  const target = event.target;
  if (!target.closest('.receipt') || target.closest('a,button,input,select,[role=combobox]')) return;
  const bar = target.closest('.source-heading,.shell-window > div,.job-chrome');
  const panel = bar?.closest<HTMLElement>('.source-pane,.shell-window,.job-app');
  const svg = target.closest<SVGSVGElement>('.cables,.branch-pair,.parser-feed,.patch-leads,.painted-lead,.est-cables svg,.sky');
  const strand = target.closest('.sr-wire');
  if (svg?.matches('.sky,.est-cables svg,.painted-lead') && !strand) return;
  if (!panel && !svg) return;
  finish?.();
  const handle: Element = panel ?? target;
  const paint = panel ? lift(panel) : pull(svg!, strand);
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
