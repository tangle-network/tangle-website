import { catalog, hub } from '../../data/hub';

export function wireHub(region: HTMLElement) {
  const items = [...region.querySelectorAll<HTMLButtonElement>('.tpl-item')];
  const panels = [...region.querySelectorAll<HTMLElement>('[data-panel]')];
  const preview = region.querySelector<HTMLElement>('[data-preview]')!;
  const go = region.querySelector<HTMLAnchorElement>('#tpl-go')!;
  const pins = [...region.querySelectorAll<HTMLButtonElement>('[data-provider]')];
  let template: HTMLButtonElement | undefined = items[0];
  const teams = region.querySelectorAll<HTMLElement>('[data-team]');
  const rays = region.querySelectorAll<SVGGElement>('[data-ray]');
  const browse = region.querySelector<HTMLButtonElement>('#browse-hub')!;
  const chosen = region.querySelector<HTMLElement>('#hub-chosen')!;
  const summary = region.querySelector<HTMLElement>('#hub-summary')!;
  const chips = region.querySelector<HTMLElement>('#hub-chips')!;
  const clear = region.querySelector<HTMLButtonElement>('#hub-clear')!;
  const links = region.querySelectorAll<HTMLAnchorElement>('.setup');
  const dialog = region.querySelector<HTMLDialogElement>('#hub-picker')!;
  const query = dialog.querySelector<HTMLInputElement>('#hub-search')!;
  const list = dialog.querySelector<HTMLElement>('#hub-list')!;
  const count = dialog.querySelector<HTMLElement>('#hub-count')!;
  const filter = dialog.querySelector<HTMLButtonElement>('#hub-filter')!;
  const names = new Map(catalog.map(({id, name}) => [id, name]));
  const logos = new Map(catalog.map(({id, logo}) => [id, logo]));
  const selected = new Set<string>();
  let selectedOnly = false;

  // The app's logo, or the first letter of its name. Next to the name it is decorative, so alt="".
  function appLogo(id: string): HTMLElement {
    const src = logos.get(id);
    if (!src) {
      const letter = document.createElement('span');
      letter.className = 'app-logo letter';
      letter.setAttribute('aria-hidden', 'true');
      letter.textContent = (names.get(id)!.match(/[a-z0-9]/i)?.[0] ?? '?').toUpperCase();
      return letter;
    }
    const img = document.createElement('img');
    img.className = 'app-logo';
    img.alt = '';
    img.width = img.height = 32;
    img.decoding = 'async';
    img.loading = 'lazy'; // before src, so rows out of view fetch nothing
    img.src = src;
    img.addEventListener('error', () => {
      logos.delete(id);
      img.replaceWith(appLogo(id));
    }, { once: true });
    return img;
  }

  function render() {
    const n = selected.size;
    const distinct = new Set([...selected].map(id => names.get(id))).size;
    const label = n !== distinct ? n + ' connections' : n + (n === 1 ? ' app' : ' apps');
    chosen.hidden = !n;
    summary.textContent = label + ' selected';
    filter.textContent = 'Selected (' + n + ')';
    const workflow = n === 0 ? template : undefined;
    const lit = workflow ? new Set(workflow.dataset.apps!.split(',')) : selected;
    clear.hidden = !lit.size;
    for (const item of items) item.setAttribute('aria-pressed', String(item === workflow));
    for (const panel of panels) panel.hidden = panel.dataset.panel !== workflow?.dataset.template;
    preview.hidden = !workflow;
    if (workflow) go.href = workflow.dataset.href!;
    for (const pin of pins) {
      const id = pin.dataset.provider!;
      pin.toggleAttribute('data-lit', lit.has(id));
      pin.setAttribute('aria-pressed', String(selected.has(id)));
    }
    const team = workflow?.dataset.template;
    for (const one of teams) one.hidden = one.dataset.team !== team;
    for (const ray of rays) ray.classList.toggle('on', lit.has(ray.dataset.ray!) || (!!team && ray.dataset.ray!.startsWith(team + ':')));
    const url = new URL(hub);
    url.searchParams.set('connect', [...selected].join(','));
    for (const link of links) {
      link.hidden = !n;
      if (n) link.href = url.href;
      else link.removeAttribute('href');
      link.textContent = 'Set up ' + label;
    }
    chips.replaceChildren(...[...selected].map(id => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.append(appLogo(id), names.get(id)!);
      chip.setAttribute('aria-label', 'Remove ' + names.get(id));
      chip.addEventListener('click', () => {
        const index = [...selected].indexOf(id);
        toggle(id);
        const next = chips.children.item(Math.max(0, Math.min(index, selected.size - 1)));
        (next instanceof HTMLButtonElement ? next : browse).focus({ preventScroll: true });
      });
      return chip;
    }));
  }

  function filterRows() {
    const term = query.value.trim().toLowerCase();
    filter.setAttribute('aria-pressed', String(selectedOnly));
    const visible = new Set<string>();
    for (const { row, input, search } of rows) {
      input.checked = selected.has(input.value);
      row.hidden = (selectedOnly && !input.checked) || !search.includes(term);
      if (!row.hidden) visible.add(names.get(input.value)!);
    }
    const total = visible.size;
    count.textContent = total ? total + (total === 1 ? ' app' : ' apps') : 'No matches';
  }

  function toggle(id: string) {
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    save();
    if (dialog.open) {
      if (!selected.size) selectedOnly = false;
      filterRows();
    } else if (selected.has(id)) {
      chips.scrollTop = chips.scrollHeight;
    }
  }

  function save() {
    render();
    // Browser Back from Hub should restore exactly what the visitor chose.
    history.replaceState({ ...history.state, hubIds: [...selected], hubTemplate: template?.dataset.template ?? '' }, '');
  }
  function restore() {
    selected.clear();
    const was = history.state?.hubTemplate;
    template = was === '' ? undefined : items.find(item => item.dataset.template === was) ?? items[0];
    const ids = history.state?.hubIds;
    if (Array.isArray(ids)) for (const id of ids) if (names.has(id)) selected.add(id);
    render();
    if (dialog.open) filterRows();
  }
  restore();
  // A link to a place on this page carries no choice of its own.
  window.addEventListener('popstate', () => { if (history.state?.hubTemplate !== undefined) restore(); });
  clear.addEventListener('click', () => {
    selected.clear();
    template = undefined;
    save();
    browse.focus({ preventScroll: true });
  });
  for (const item of items) {
    item.addEventListener('click', () => {
      template = item;
      selected.clear();
      save();
    });
  }
  pins.forEach((pin, i) => {
    pin.addEventListener('click', () => toggle(pin.dataset.provider!));
    pin.addEventListener('focus', () => {
      for (const item of pins) item.tabIndex = item === pin ? 0 : -1;
    });
    pin.addEventListener('keydown', event => {
      const next = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: pins.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      pins[(next + pins.length) % pins.length].focus();
    });
  });

  // Create the directory once, on demand. Keep each checkbox in place when its state changes.
  const rows: { row: HTMLLabelElement; input: HTMLInputElement; search: string }[] = [];
  browse.addEventListener('click', () => {
    if (!rows.length) {
      for (const { id, name } of catalog) {
        const row = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = id;
        input.addEventListener('change', () => {
          const wasFiltered = selectedOnly;
          toggle(id);
          if (wasFiltered && !input.checked) filter.focus({ preventScroll: true });
        });
        row.append(input, appLogo(id), name);
        rows.push({ row, input, search: (name + ' ' + id).toLowerCase() });
      }
      list.append(...rows.map(({ row }) => row));
    }
    query.value = '';
    selectedOnly = false;
    filterRows();
    dialog.showModal();
    list.scrollTop = 0;
    query.focus();
  });
  query.addEventListener('input', () => { filterRows(); list.scrollTop = 0; });
  filter.addEventListener('click', () => {
    selectedOnly = !selectedOnly;
    query.value = '';
    filterRows();
    list.scrollTop = 0;
  });
  for (const id of ['close-picker', 'hub-done']) {
    dialog.querySelector('#' + id)!.addEventListener('click', () => dialog.close());
  }
}
