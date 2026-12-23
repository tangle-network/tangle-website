const visible = new IntersectionObserver((entries) => {
  for (const entry of entries) entry.target.toggleAttribute('data-run', entry.isIntersecting);
});
document.querySelectorAll('[data-circuit]').forEach((svg) => visible.observe(svg));
