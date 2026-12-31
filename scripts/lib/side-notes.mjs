// A footnote stands beside the paragraph that calls it, not at the end of the article. Markdown collects footnotes in one
// section; this moves each into an <aside> next to its first call and drops the section. src/styles/post.css places them.
import { keepUnits } from '../../src/utils/units.mjs';

const isElement = (node, tagName) => node?.type === 'element' && node.tagName === tagName;
const calls = (node) => isElement(node, 'a') && node.properties?.dataFootnoteRef !== undefined
  ? [String(node.properties.href).slice(1)]
  : (node.children ?? []).flatMap(calls);
/** A copy of a node, without the "back to the text" arrow. */
const copy = (node) => ({
  ...(node.type === 'element' ? { type: 'element', tagName: node.tagName, properties: { ...node.properties } } : { type: node.type, value: node.value }),
  ...(node.children ? { children: node.children.filter((child) => child.properties?.dataFootnoteBackref === undefined).map(copy) } : {}),
});

/** Numbers stay with their units; code is left alone. A heading keeps its plain space, because its anchor is made from its text. */
export const units = {
  name: 'units',
  text(node, ctx) {
    const value = keepUnits(node.value), { tagName } = ctx.parent(node);
    if (value === node.value || tagName === 'code') return;
    if (!/^h\d$/.test(tagName)) return { type: /** @type {const} */ ('text'), value };
    ctx.replaceNode(node, value.split(/(\S+\u00a0\S+)/).map((words) => words.includes('\u00a0')
      ? { type: 'element', tagName: 'span', properties: { className: ['unit'] }, children: [{ type: 'text', value: words.replace('\u00a0', ' ') }] }
      : { type: 'text', value: words }));
  },
};

export const sideNotes = {
  name: 'side-notes',
  after(root, ctx) {
    const section = root.children.find((node) => isElement(node, 'section') && node.properties?.dataFootnotes !== undefined);
    if (!section) return;
    const items = section.children.find((node) => isElement(node, 'ol')).children.filter((node) => isElement(node, 'li'));
    const notes = new Map(items.map((item, i) => [item.properties.id, { number: i + 1, item }]));
    for (const block of root.children) {
      if (block === section) continue;
      const called = [...new Set(calls(block))].filter((id) => notes.has(id));
      if (!called.length) continue;
      ctx.wrapNode(block, { type: 'element', tagName: 'div', properties: { className: ['noted'] }, children: called.map((id) => {
        const { number, item } = notes.get(id);
        notes.delete(id);
        return { type: 'element', tagName: 'aside', properties: { id, ariaLabel: `Note ${number}` }, children: [
          { type: 'element', tagName: 'b', properties: {}, children: [{ type: 'text', value: String(number) }] },
          ...copy(item).children,
        ] };
      }) });
    }
    if (notes.size) throw new Error(`Footnotes that nothing calls: ${[...notes.keys()].join(', ')}`);
    ctx.removeNode(section);
  },
};

/** wrapNode puts the notes after their paragraph. They have to stand before it to float beside its first line. */
export const notesFirst = {
  name: 'notes-first',
  after(root, ctx) {
    for (const pair of root.children.filter((node) => isElement(node, 'div') && [node.properties?.className].flat().includes('noted'))) {
      const asides = pair.children.filter((node) => isElement(node, 'aside'));
      asides.forEach((aside) => ctx.removeNode(aside));
      ctx.insertBefore(pair.children.find((node) => !asides.includes(node)), asides.map(copy));
    }
  },
};
