/** Keep a number and its unit on one line: "1.5 s" never breaks after the 1.5. @param {string} words */
export const keepUnits = (words) => words.replace(/(\d) (?=(?:s|ms|min|hours?|KiB|MiB|GiB|KB|MB|GB|vCPU|tokens)\b)/g, '$1\u00a0');
