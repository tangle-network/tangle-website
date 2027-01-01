// What no file we publish may hold: somebody's e-mail address, or a path that names somebody's home folder.
// The recorder uses it before it writes a run, and check-public.mjs on every built file. Both name the kind, never the value.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

// Addresses anyone may read: ours, the two names our examples give their agents, the ones Git hosts make up to hide the real one or to clone with, and reserved example domains (RFC 2606).
const PUBLIC_MAIL = /^(?:hello|security|support|codex|ralph)@tangle\.tools$|^git@|(?:^|[.@+])no-?reply(?:@|\.)|@(?:[\w-]+\.)*(?:example\.(?:com|net|org)|[\w-]+\.(?:example|test|invalid|local))$/i;
// Any ending counts, except file names ("logo@2x.png") and calls ("AA@np.array(" in a recorded Python program). Both sides
// of the @ need two characters or more, so that "V@s.at" is not an address either.
const MAIL = /(?<![\w.%+@/-])[a-z0-9][\w.%+-]*[a-z0-9]@(?:[a-z0-9-]+\.)*[a-z0-9-]{2,}\.(?!(?:png|jpe?g|webp|avif|gif|svg|ico|css|[cm]?js|[cm]?ts|[jt]sx|json|mdx|html|txt|woff2?)\b)(?:[a-z]{2,24}|xn--[a-z0-9-]{2,})(?![\w-]|\.\w|\()/gi;
// Folders that belong to a machine, not to a person. The whole name must match: "user" is exempt, "user-smith" is not.
const HOME = /(?<![\w.)}\]-])\/(?:Users|home)\/(?!(?:agent|user|sandbox|runner|ubuntu|node|you|me|app|Shared)[.-]*(?![\w.-]))[a-z][\w.-]*(?=[/\s"'\\`:]|$)/gi;

/** `contact` is an address a page may print; a recorded run may not, so the recorder never passes one. */
export function personalDetails(text, contact = '') {
  // In JSON and in scripts a line break is the two characters "\n"; without this the n would join the word after it.
  const plain = text.replace(/\\+[nrt]/g, '\n').replace(/%40|&#64;|&#x40;|\\u0040/gi, '@');
  const mail = [...plain.matchAll(MAIL)].filter(([address]) => !PUBLIC_MAIL.test(address) && address.toLowerCase() !== contact).length;
  const home = [...plain.matchAll(HOME)].length;
  return [...(mail ? [`${mail} e-mail address${mail > 1 ? 'es' : ''}`] : []), ...(home ? [`${home} home folder${home > 1 ? 's' : ''}`] : [])];
}

/** Every file under a folder that names a person, as "path: 2 e-mail addresses". */
export function personalFiles(dir, contact) {
  return readdirSync(dir, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).flatMap((entry) => {
    const path = join(entry.parentPath, entry.name);
    const found = personalDetails(readFileSync(path, 'latin1'), contact);
    return found.length ? [`${relative(dir, path)}: ${found.join(', ')}`] : [];
  });
}
