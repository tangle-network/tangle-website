// Brings a quoted line into view inside the open transcript and marks it. A link into the record gives the agent and the time;
// this finds the words themselves, which can sit in the middle of a long message.
const same = (c: string) => (/[\s`*]/.test(c) ? '' : c === '’' || c === '‘' ? "'" : c === '“' || c === '”' ? '"' : c);

function find(root: Element, quote: string): Range | null {
  const want = [...quote].map(same).join(''), walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), spots: [Text, number][] = []; let all = '';
  while (walk.nextNode()) { const node = walk.currentNode as Text; for (let i = 0; i < node.data.length; i++) { const c = same(node.data[i]); if (c) { all += c; spots.push([node, i]); } } }
  const at = all.lastIndexOf(want); if (at < 0) return null;
  const range = document.createRange(), [end, last] = spots[at + want.length - 1]; range.setStart(...spots[at]); range.setEnd(end, last + 1); return range;
}
const scroller = (from: Element | null) => { let e = from; while (e && !(e.scrollHeight > e.clientHeight + 8 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; return e; };

/** Looks for the words until they are drawn, for at most a few seconds. Returns a way to stop looking. */
export function showWords(root: () => Element | null, quote: string): () => void {
  const began = performance.now(); let timer = 0, held = 0;
  const look = () => {
    const range = root() ? find(root()!, quote) : null, box = range && scroller(range.startContainer.parentElement);
    if (range && box) {
      const r = range.getBoundingClientRect(), b = box.getBoundingClientRect(), off = r.top - b.top - Math.max(24, (b.height - r.height) / 3); if (Math.abs(off) > 4) box.scrollTop += off;
      try { CSS.highlights.set('said', new Highlight(range)); } catch { /* an older browser shows the words without the mark */ }
      held++; // the transcript goes on settling for a moment after the words first appear
    }
    if (held < 8 && performance.now() - began < 9000) timer = window.setTimeout(look, 160);
  };
  look(); return () => clearTimeout(timer);
}
