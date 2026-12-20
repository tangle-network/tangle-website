// Prepare a heavy view shortly before it appears. Keep it loaded when the
// visitor scrolls back so their place in the diff or the recording survives.
export function onApproach(node: Element, load: () => void, distance = 600) {
  if (typeof IntersectionObserver === 'undefined') {
    load();
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    load();
  }, { rootMargin: distance + 'px 0px' });
  observer.observe(node);
  return () => observer.disconnect();
}
