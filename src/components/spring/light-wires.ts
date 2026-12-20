/**
 * Trace the UI kit's SVGs once and move a tiny, independently composited lamp
 * along each path. Animating dashoffset repaints the entire illustration.
 */
function trail(path: SVGPathElement, root: DOMRect, ctm: DOMMatrix) {
  const length = path.getTotalLength();
  if (!length) return [];
  const steps = 32;
  const points = Array.from({ length: steps + 1 }, (_, i) => path.getPointAtLength(i * length / steps).matrixTransform(ctm));
  let angle = 0;
  return points.map(({ x, y }, i) => {
    const left = points[Math.max(0, i - 1)], right = points[Math.min(i + 1, steps)];
    const turn = Math.atan2(right.y - left.y, right.x - left.x) - angle;
    angle += Math.atan2(Math.sin(turn), Math.cos(turn));
    const at = 'translate3d(' + (x - root.left) + 'px,' + (y - root.top) + 'px,0)';
    return { transform: at + ' translate(-50%,-50%) rotate(' + angle + 'rad)', opacity: i === 0 || i === steps ? 0 : 1 };
  });
}

export function lightWires(board: HTMLElement) {
  const layer = board.querySelector<HTMLElement>('.power')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set<Element>();
  const lamps = new Map<SVGPathElement, { element: HTMLElement; animation: Animation }>();
  let frame = 0;
  function switchLamp() {
    for (const [path, { element, animation }] of lamps) {
      if (element.className !== 'lamp-ticket') continue;
      const on = path.parentElement!.hasAttribute('data-connected');
      element.hidden = !on;
      if (on) animation.play();
      else animation.pause();
    }
  }
  function paint() {
    frame = 0;
    const root = layer.getBoundingClientRect();
    const next = new Map<SVGPathElement, Keyframe[]>();
    for (const svg of visible) {
      const on = !document.hidden && !motion.matches;
      svg.toggleAttribute('data-run', on);
      if (!on) continue;
      // Read all path coordinates together before writing to the overlay.
      const matrix = (svg as SVGSVGElement).getScreenCTM();
      if (matrix) svg.querySelectorAll<SVGPathElement>('.sr-wire-pulse').forEach(path => {
        next.set(path, trail(path, root, matrix));
      });
    }
    for (const [path, { element, animation }] of lamps) {
      if (!next.has(path)) {
        animation.cancel();
        element.remove();
        lamps.delete(path);
      }
    }
    for (const [path, frames] of next) {
      if (!frames.length) continue;
      const lamp = lamps.get(path);
      if (lamp) {
        (lamp.animation.effect as KeyframeEffect).setKeyframes(frames);
        continue;
      }
      const element = document.createElement('i');
      const svg = path.ownerSVGElement!;
      const type = svg.matches('.jumpers') ? 'tower' : svg.matches('.patch-cables') ? 'ticket'
        : svg.hasAttribute('data-light') ? 'paper' : svg.closest('.hall-plate') ? 'plate' : 'lead';
      element.className = 'lamp-' + type;
      layer.append(element);
      const index = Array.from(svg.querySelectorAll('.sr-wire-pulse')).indexOf(path);
      const animation = element.animate(frames, {
        duration: type === 'tower' ? 2800 : 2200, delay: -820 * index,
        direction: path.hasAttribute('data-return') ? 'reverse' : 'normal', iterations: Infinity,
      });
      lamps.set(path, { element, animation });
    }
    switchLamp();
  }
  function update() {
    if (!frame) frame = requestAnimationFrame(paint);
  }
  const watch = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) visible.add(target);
      else { visible.delete(target); target.removeAttribute('data-run'); }
    }
    update();
  });
  board.querySelectorAll('.jumpers,.hall-plate svg,.patch-lead,.patch-cables').forEach(el => watch.observe(el));
  // All branches keep their geometry. Clicking only turns a pair of lamps on or off.
  const panel = board.querySelector('.patch-cables');
  if (panel) {
    new MutationObserver(update).observe(panel, { subtree: true, childList: true, attributes: true, attributeFilter: ['d'] });
    new MutationObserver(switchLamp).observe(panel, { subtree: true, attributes: true, attributeFilter: ['data-connected'] });
  }
  motion.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
  return update;
}
