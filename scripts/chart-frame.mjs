// Runs in the page. A card can hide a plot or let it spill over its neighbour without changing the page width.
// Track the tightest visible rectangle through nested scroll and clip containers, including the SVG viewport.
export function measureCharts() {
  return [...document.querySelectorAll('.bench-grid .chart')].map(card => {
    const title = card.querySelector('h2')?.textContent.trim() ?? 'Untitled chart';
    const result = { title, width: card.getBoundingClientRect().width, overflow: 0, element: '', edge: '' };
    const record = (element, edge, overflow) => {
      if (overflow > result.overflow) {
        result.overflow = overflow;
        result.element = element.localName + (element.classList.length ? '.' + element.classList[0] : '');
        result.edge = edge;
      }
    };
    const walk = (parent, bounds) => {
      for (const child of parent.children) {
        // The panel includes a screen-reader table, a hidden alternate layout and inactive hover overlays.
        if (child.matches('defs, style, title, desc, .tgc-accessible-data')) continue;
        // A browser can still report boxes for the concealed contents of a closed disclosure.
        if (parent.matches('details:not([open])') && !child.matches('summary')) continue;
        const css = getComputedStyle(child);
        if (css.display === 'none' || css.visibility === 'hidden' || css.opacity === '0') continue;
        const rect = child.getBoundingClientRect();
        if (rect.width || rect.height) {
          record(child, 'left', bounds.left - rect.left);
          record(child, 'right', rect.right - bounds.right);
          record(child, 'top', bounds.top - rect.top);
          record(child, 'bottom', rect.bottom - bounds.bottom);
        }
        const next = { ...bounds };
        if (css.overflowX !== 'visible') {
          next.left = Math.max(bounds.left, rect.left);
          next.right = Math.min(bounds.right, rect.right);
          record(child, 'horizontal scroll', child.scrollWidth - child.clientWidth);
        }
        if (css.overflowY !== 'visible') {
          next.top = Math.max(bounds.top, rect.top);
          next.bottom = Math.min(bounds.bottom, rect.bottom);
          record(child, 'vertical scroll', child.scrollHeight - child.clientHeight);
        }
        walk(child, next);
      }
    };
    const measure = () => {
      const { left, right, top, bottom } = card.getBoundingClientRect();
      walk(card, { left, right, top, bottom });
    };
    measure();
    for (const disclosure of card.querySelectorAll('details:not([open])')) {
      disclosure.open = true;
      measure();
      disclosure.open = false;
    }
    return result;
  });
}

export function chartFailures(charts) {
  return charts.filter(chart => chart.overflow > 1).map(({ title, width, overflow, element, edge }) =>
    `${title} (${Math.round(width)} px card): ${element} overflows by ${Math.ceil(overflow)} px (${edge})`);
}
