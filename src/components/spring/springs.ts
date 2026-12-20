// Only sample a cable when the user picks it up. A smooth falloff on
// either side of the pointer pins both ends to the original sockets.
function bend(wire: Element, event: PointerEvent) {
  const core = wire.querySelector<SVGPathElement>('.sr-wire-core')!;
  const paths = Array.from(wire.querySelectorAll('path'));
  const original = core.getAttribute('d')!;
  const length = core.getTotalLength();
  const matrix = core.getScreenCTM()!;
  const count = 48;
  const points = Array.from({ length: count + 1 }, (_, i) => core.getPointAtLength(length * i / count));
  const distances = points.map(p => {
    const screen = p.matrixTransform(matrix);
    return Math.hypot(screen.x - event.clientX, screen.y - event.clientY);
  });
  const grab = Math.min(count - 1, Math.max(1, distances.indexOf(Math.min(...distances))));
  const weights = points.map((_, i) => {
    const u = i <= grab ? i / grab : (count - i) / (count - grab);
    return u * u * (3 - 2 * u);
  });
  const inverse = matrix.inverse();
  return (x: number, y: number) => {
    const dx = x * inverse.a + y * inverse.c;
    const dy = x * inverse.b + y * inverse.d;
    const d = x || y ? 'M' + points.map((p, i) =>
      (p.x + dx * weights[i]).toFixed(2) + ' ' + (p.y + dy * weights[i]).toFixed(2)).join(' L') : original;
    for (const path of paths) path.setAttribute('d', d);
  };
}

export function attachSprings(board: HTMLElement, connect: () => void, lights: () => void) {
  let busy = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  board.addEventListener('pointerdown', event => {
    if (busy || !event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
    const handle = event.target.closest('.step-head, .command-box h3, .sr-wire');
    if (!handle || event.target.closest('button, input, [role=combobox]')) return;
    const card = handle.closest<HTMLElement>('.step, .command-box');
    const draw = card ? (x: number, y: number) => {
      card.style.translate = x || y ? x + 'px ' + y + 'px' : '';
      connect();
    } : bend(handle, event);
    busy = true;
    const target = event.target;
    target.setPointerCapture(event.pointerId);
    const limit = card ? Math.min(78, innerWidth * .09) : 120;
    let x = 0, y = 0, frame = 0, moved = false;
    function paint(k: number) {
      draw(x * k, y * k);
      lights();
    }
    function move(e: PointerEvent) {
      if (event.pointerId !== e.pointerId) return;
      const dx = e.clientX - event.clientX, dy = e.clientY - event.clientY;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      x = limit * Math.tanh(dx / limit);
      y = limit * Math.tanh(dy / limit);
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; paint(1); });
    }
    function release(e: PointerEvent) {
      if (event.pointerId !== e.pointerId) return;
      window.removeEventListener('pointermove', move);
      window.removeEventListener('lostpointercapture', release);
      cancelAnimationFrame(frame);
      if (!moved) { busy = false; return; }
      // A tap still selects the agent. Pulling a cable never navigates.
      const suppress = (click: MouseEvent) => { click.stopImmediatePropagation(); click.preventDefault(); };
      board.addEventListener('click', suppress, true);
      setTimeout(() => board.removeEventListener('click', suppress, true), 0);
      const start = performance.now();
      function settle(now: number) {
        const t = (now - start) / 1000;
        if (still.matches || t >= .52) {
          paint(0);
          busy = false;
          return;
        }
        paint(Math.exp(-10 * t) * (Math.cos(17 * t) + 10 / 17 * Math.sin(17 * t)));
        requestAnimationFrame(settle);
      }
      settle(start);
    }
    window.addEventListener('pointermove', move);
    window.addEventListener('lostpointercapture', release);
  });
}
