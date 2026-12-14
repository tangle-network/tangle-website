// Replays recorded production runs at real speed. Each [data-slot] element plays one tape,
// then the next, forever. Slots join their first run part way in so every machine already
// shows work on load. Playback pauses off screen and in a hidden tab; with reduced motion
// each slot shows its finished run and nothing moves.
import type { Tape, TapeLine } from './tapes';

const tapes: Tape[] = JSON.parse(document.getElementById('ghl-tapes')!.textContent!);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOLD_MS = 2600;

const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const usd = (n: number | null) => (n == null ? '' : `$${n < 0.01 ? n.toFixed(4) : n.toFixed(3)}`);
const shortId = (id: string) => id.replace(/^sandbox-(us1-)?/, '').slice(0, 12);

const GLYPH: Record<TapeLine['k'], string> = { prompt: '›', cmd: '$', edit: '✎', write: '+', read: '·', say: '', ok: '' };

type Slot = {
  el: HTMLElement;
  mode: 'tile' | 'big' | 'row';
  order: number[];
  turn: number;
  tape: Tape;
  startedAt: number; // performance.now() when elapsed was 0
  pausedAt: number | null;
  shown: number;
  lineEls: HTMLElement[];
  clock: HTMLElement;
  body: HTMLElement;
  meta: HTMLElement;
  status: HTMLElement | null;
  bar: HTMLElement | null;
  doneAt: number | null;
  maxLines: number;
};

function el(tag: string, cls: string, text?: string) {
  const n = document.createElement(tag);
  n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function header(slot: Slot) {
  const { tape } = slot;
  const logo = slot.el.querySelector<HTMLImageElement>('[data-logo]');
  if (logo) { logo.src = tape.logo; logo.alt = ''; }
  const agent = slot.el.querySelector('[data-agent]');
  if (agent) agent.textContent = tape.agent;
  const machine = slot.el.querySelector('[data-machine]');
  if (machine) machine.textContent = slot.mode === 'big' ? tape.machine : shortId(tape.machine);
  const prompt = slot.el.querySelector('[data-prompt]');
  if (prompt) prompt.textContent = tape.lines[0].s;
}

function lineNode(slot: Slot, line: TapeLine) {
  const row = el('div', `ghl-line ghl-${line.k}`);
  if (GLYPH[line.k]) row.append(el('span', 'ghl-glyph', GLYPH[line.k]));
  row.append(el('span', 'ghl-text', line.s));
  if (line.k === 'cmd' || line.k === 'edit' || line.k === 'write' || line.k === 'read') row.append(el('span', 'ghl-mark', ''));
  return row;
}

function load(slot: Slot, joinAt = 0) {
  slot.tape = tapes[slot.order[slot.turn % slot.order.length]];
  slot.body.replaceChildren();
  slot.lineEls = [];
  slot.shown = slot.mode === 'row' ? 0 : 1; // tiles show the prompt in the header area
  slot.doneAt = null;
  slot.meta.textContent = '';
  slot.el.dataset.state = 'running';
  header(slot);
  if (slot.mode !== 'row') {
    const p = lineNode(slot, slot.tape.lines[0]);
    slot.body.append(p);
    slot.lineEls.push(p);
  }
  slot.startedAt = performance.now() - joinAt;
}

function render(slot: Slot, now: number) {
  const { tape } = slot;
  const elapsed = Math.min(now - slot.startedAt, tape.durationMs);
  const clock = secs(elapsed);
  if (slot.clock.textContent !== clock) slot.clock.textContent = clock;
  if (slot.bar) slot.bar.style.transform = `scaleX(${(elapsed / tape.durationMs).toFixed(4)})`;
  let changed = false;
  while (slot.shown < tape.lines.length && tape.lines[slot.shown].t <= elapsed) {
    const line = tape.lines[slot.shown++];
    if (line.k === 'ok') continue;
    if (slot.mode === 'row') {
      if (slot.status) slot.status.textContent = line.k === 'cmd' ? `$ ${line.s}` : line.k === 'say' ? line.s : `${GLYPH[line.k]} ${line.s}`;
      continue;
    }
    const n = lineNode(slot, line);
    (n as any)._line = line;
    slot.body.append(n);
    slot.lineEls.push(n);
    changed = true;
  }
  // Tool lines tick when the recording says the tool finished.
  slot.lineEls = slot.lineEls.filter((n) => n.isConnected && !n.dataset.done);
  for (const n of slot.lineEls) {
    const line = (n as any)._line as TapeLine | undefined;
    if (!line || line.done == null) continue;
    if (line.done <= elapsed) { n.dataset.done = line.fail ? 'fail' : 'ok'; changed = true; }
  }
  if (changed) {
    // Keep the newest line in view: drop the oldest while the pane overflows.
    while (slot.body.children.length > slot.maxLines) slot.body.firstElementChild!.remove();
    while (slot.body.children.length > 2 && slot.body.scrollHeight > slot.body.clientHeight + 1) slot.body.firstElementChild!.remove();
  }
  if (elapsed >= tape.durationMs && slot.doneAt == null) {
    slot.doneAt = now;
    slot.el.dataset.state = 'done';
    const cost = usd(tape.costUsd);
    slot.meta.textContent = slot.mode === 'row' ? cost : cost ? `${secs(tape.durationMs)} · ${cost}` : secs(tape.durationMs);
    if (slot.mode !== 'row') {
      const end = el('div', 'ghl-line ghl-end', cost ? `done in ${secs(tape.durationMs)} · ${cost}` : `done in ${secs(tape.durationMs)}`);
      slot.body.append(end);
      while (slot.body.children.length > 2 && slot.body.scrollHeight > slot.body.clientHeight + 1) slot.body.firstElementChild!.remove();
    }
    if (slot.status) slot.status.textContent = 'done';
  }
  if (slot.doneAt != null && now - slot.doneAt > HOLD_MS) {
    slot.turn++;
    load(slot);
  }
}

const slots: Slot[] = [];
document.querySelectorAll<HTMLElement>('[data-slot]').forEach((node, i) => {
  const mode = (node.dataset.mode as Slot['mode']) ?? 'tile';
  const order = (node.dataset.order ?? '').split(',').filter(Boolean).map(Number);
  const slot: Slot = {
    el: node,
    mode,
    order: order.length ? order : tapes.map((_, j) => (j + i) % tapes.length),
    turn: 0,
    tape: tapes[0],
    startedAt: 0,
    pausedAt: null,
    shown: 0,
    lineEls: [],
    clock: node.querySelector('[data-clock]')!,
    body: node.querySelector('[data-body]')!,
    meta: node.querySelector('[data-meta]')!,
    status: node.querySelector('[data-status]'),
    bar: node.querySelector('[data-bar]'),
    doneAt: null,
    maxLines: Number(node.dataset.lines ?? 9),
  };
  load(slot, Number(node.dataset.join ?? 0));
  slots.push(slot);
});

if (reduce) {
  // Show each slot's whole run, finished, and stop.
  for (const s of slots) { s.startedAt = performance.now() - s.tape.durationMs; render(s, performance.now()); }
} else {
  let visible = true;
  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
  });
  const root = document.querySelector('[data-live-root]');
  if (root) io.observe(root);
  let pausedAt: number | null = null;
  const frame = (now: number) => {
    const running = visible && !document.hidden;
    if (!running) {
      if (pausedAt == null) pausedAt = now;
    } else {
      if (pausedAt != null) {
        const gap = now - pausedAt;
        for (const s of slots) { s.startedAt += gap; if (s.doneAt != null) s.doneAt += gap; }
        pausedAt = null;
      }
      for (const s of slots) render(s, now);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
