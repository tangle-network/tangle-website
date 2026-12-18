// Where a command may wrap: at a space, or after a single slash in a URL or package path. Never after a hyphen, so a
// flag such as --budget-usd or a name such as @tangle-network stays whole on a phone. CommandText.astro prints these
// pieces on the server; setCommandText() does the same when a page swaps the command (the /cli/ help picker).

/** A piece longer than this may still wrap inside itself, so nothing can push the row wider than a phone. */
const LONGEST_WHOLE_PIECE = 24;

export interface CommandPiece {
  text: string;
  /** A space between words: the browser may wrap here. */
  space: boolean;
  /** Follows a slash inside one word: a wrap is offered before it. */
  afterSlash: boolean;
  /** Kept on one line. */
  whole: boolean;
}

export function commandPieces(command: string): CommandPiece[] {
  return command.split(/(\s+)/).filter(Boolean).flatMap((word): CommandPiece[] =>
    /^\s+$/.test(word)
      ? [{ text: word, space: true, afterSlash: false, whole: false }]
      : word.split(/(?<=\/)(?!\/)/).map((text, index) => ({ text, space: false, afterSlash: index > 0, whole: text.length <= LONGEST_WHOLE_PIECE })),
  );
}

export function setCommandText(element: Element, command: string) {
  element.replaceChildren(...commandPieces(command).flatMap(({ text, afterSlash, whole }) => {
    const nodes: Node[] = afterSlash ? [document.createElement('wbr')] : [];
    if (!whole) return [...nodes, document.createTextNode(text)];
    const word = document.createElement('span');
    word.className = 'code-word';
    word.textContent = text;
    return [...nodes, word];
  }));
}
