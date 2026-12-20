// Wires share one visibility observer, including the paths drawn by the Hub map.
// The active block follows the reader both ways without taking over scrolling.
export function connect() {
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute('data-run', entry.isIntersecting);
  });
  for (const circuit of document.querySelectorAll('.assembly [data-circuit]')) visible.observe(circuit);

  const focus = new IntersectionObserver((entries) => {
    for (const entry of entries) entry.target.toggleAttribute('data-near', entry.isIntersecting);
  }, { rootMargin: '-24% 0px -24%' });
  for (const block of document.querySelectorAll('.assembly [data-station]')) focus.observe(block);
}
