#!/usr/bin/env node
// Code surfaces check: one command row, one terminal, one Copy and one set of code colours on every page (Drew, 18 Dec:
// "copy buttons with different colors, text that is new colors for code/cli editor type stuff is just inconsistent").
// A source scan, so it needs no build. It counts, per file:
//
//   clipboard   a page writing to the clipboard itself (navigator.clipboard, execCommand('copy')); src/scripts/code-surfaces.ts
//               and Brand's helper are the one writer
//   theme       a syntax theme chosen by a page: Astro's Code imported or given theme=, or a theme name such as github-dark
//   codeRule    a pre, code, kbd or samp selector that sets a colour, background, border, corner or font size outside
//               src/components/code/
//   block       a <style> or <script> block inside src/components/code/
//   role        a --code-*, --syntax-* or --terminal-* value, or a typed-in terminal colour, defined on the site: the
//               code colours are Brand's --code-* roles (@tangle-network/brand tokens.css)
//
// and fails when src/styles/code-roles.css (the site's old copy of the roles) comes back, or when the site reads a
// --code-* role the installed @tangle-network/brand does not define.
//
// scripts/code-surfaces-baseline.json holds the counts that existed when the check was added. It only shrinks: a file
// above its count, or a file not on the list with any count, fails; a count that fell must be lowered in the same change
// (node scripts/check-code-surfaces.mjs --update lowers counts and never raises or adds one).
//
//   node scripts/check-code-surfaces.mjs [--update]
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const KINDS = ['clipboard', 'theme', 'codeRule', 'block', 'role'];
export const ROLES_FILE = 'src/styles/code-roles.css';
export const SURFACES_DIR = 'src/components/code/';
const SCANNED = /\.(astro|css|ts|tsx|js|jsx|mjs|mts|md|mdx)$/;

const count = (text, pattern) => [...text.matchAll(pattern)].length;
const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** The CSS a file carries: a stylesheet itself, or the <style> blocks of an Astro, Markdown or HTML-bearing file. */
export function cssOf(path, text) {
  if (path.endsWith('.css')) return text;
  return [...text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((match) => match[1]).join('\n');
}

/** Every plain rule in a stylesheet as { selector, body }, looking inside @media, @supports, @container and @layer. */
export function cssRules(css) {
  const rules = [];
  const source = stripCssComments(css);
  const walk = (start, end) => {
    let index = start;
    let prelude = start;
    while (index < end) {
      const char = source[index];
      if (char === ';' || char === '}') prelude = index + 1;
      if (char === '{') {
        let depth = 1;
        let close = index + 1;
        while (close < end && depth) {
          if (source[close] === '{') depth++;
          else if (source[close] === '}') depth--;
          close++;
        }
        const selector = source.slice(prelude, index).trim();
        if (/^@(media|supports|container|layer|scope)\b/.test(selector)) walk(index + 1, close - 1);
        else if (!selector.startsWith('@')) rules.push({ selector, body: source.slice(index + 1, close - 1) });
        index = close;
        prelude = close;
        continue;
      }
      index++;
    }
  };
  walk(0, source.length);
  return rules;
}

// An element selector for code text: pre, code, kbd or samp as a type, not as part of a class such as .code-command.
const CODE_ELEMENT = /(?:^|[\s>+~,(])(?:pre|code|kbd|samp)(?=$|[\s.#:[>+~,)])/;
// A declaration that paints or sizes it: colour, background, border, corner, font size (or the font shorthand).
const PAINT = /(?:^|[;{\s])(?:color|background(?:-color|-image)?|border(?:-[a-z-]+)?|font-size|font)\s*:/;

// Shiki's bundled theme names, as a quoted string.
const THEME_NAME = /["'`](?:github-(?:dark|light)(?:-[a-z-]+)?|one-dark-pro|one-light|dracula(?:-soft)?|monokai|min-(?:dark|light)|vitesse-(?:dark|light|black)|material-theme(?:-[a-z]+)?|solarized-(?:dark|light)|catppuccin-[a-z]+|night-owl|tokyo-night|slack-(?:dark|ochin)|rose-pine(?:-[a-z]+)?|ayu-dark|poimandres|everforest-(?:dark|light)|kanagawa-[a-z]+|gruvbox-[a-z-]+|synthwave-84|light-plus|dark-plus)["'`]/g;

/** The five counts for one file. `path` is relative to the repository, with forward slashes. */
export function scanFile(path, text) {
  const counts = Object.fromEntries(KINDS.map((kind) => [kind, 0]));
  const inSurfaces = path.startsWith(SURFACES_DIR);
  counts.clipboard = count(text, /navigator\s*\.\s*clipboard\b/g) + count(text, /execCommand\s*\(\s*['"`]copy['"`]/g);
  counts.theme = count(text, /import\s*\{[^}]*\bCode\b[^}]*\}\s*from\s*['"]astro:components['"]/g)
    + count(text, /<Code\b[^>]*\btheme\s*=/g)
    + count(text, THEME_NAME);
  const css = cssOf(path, text);
  if (!inSurfaces) counts.codeRule = cssRules(css).filter(({ selector, body }) => CODE_ELEMENT.test(selector) && PAINT.test(`;${body}`)).length;
  if (inSurfaces) counts.block = count(text, /<(?:style|script)\b/gi);
  if (path !== ROLES_FILE) {
    counts.role = count(stripCssComments(text), /(?:^|[\s;{])--(?:code|syntax|terminal)-[a-z0-9-]+\s*:/g);
    // A terminal (xterm) given its own colours: every hex string in a file that starts one.
    if (/@xterm\/xterm|new\s+Terminal\s*\(/.test(text) && !/\.css$/.test(path)) counts.role += count(text, /["'`]#[0-9a-fA-F]{3,8}["'`]/g);
  }
  return counts;
}

/** Counts for every file with any, as { path: { kind: n } } with zero kinds left out. */
export function scan(files) {
  const result = {};
  for (const { path, text } of files) {
    const counts = Object.fromEntries(Object.entries(scanFile(path, text)).filter(([, n]) => n > 0));
    if (Object.keys(counts).length) result[path] = counts;
  }
  return result;
}

/** Problems against the baseline: any count above it. A count that fell is a note, never a failure: a change that
    removes old code must not turn the deploy red, and the next --update lowers the baseline to match. */
export function compare(counts, baseline) {
  const problems = [], notes = [];
  const paths = [...new Set([...Object.keys(counts), ...Object.keys(baseline)])].sort();
  for (const path of paths) {
    for (const kind of KINDS) {
      const now = counts[path]?.[kind] ?? 0;
      const allowed = baseline[path]?.[kind] ?? 0;
      if (now > allowed) problems.push(`${path}: ${now} ${kind} (${allowed} allowed). ${ADVICE[kind]}`);
      else if (now < allowed) notes.push(`${path}: ${kind} fell from ${allowed} to ${now}; lower the baseline with node scripts/check-code-surfaces.mjs --update`);
    }
  }
  return { problems, notes };
}

/** The baseline lowered to the current counts: never raised, never given a new file or kind. */
export function lowered(counts, baseline) {
  const next = {};
  for (const [path, kinds] of Object.entries(baseline)) {
    const kept = {};
    for (const [kind, allowed] of Object.entries(kinds)) {
      const now = Math.min(allowed, counts[path]?.[kind] ?? 0);
      if (now > 0) kept[kind] = now;
    }
    if (Object.keys(kept).length) next[path] = kept;
  }
  return next;
}

/** Once the installed Brand ships the roles, the temporary roles file must go, and every role the site reads must be
    one Brand defines: a renamed role would otherwise read as empty and blank the rows and chips with no other check. */
export function expiryProblem({ rolesFileExists, brandCss, used = [] }) {
  if (!/--code-surface\s*:/.test(brandCss)) return null;
  const missing = used.filter((role) => !new RegExp(`${role}\\s*:`).test(brandCss));
  if (missing.length) return `the site reads ${missing.join(', ')}, which the installed @tangle-network/brand does not define. Use Brand's names.`;
  if (!rolesFileExists) return null;
  return `${ROLES_FILE}: the installed @tangle-network/brand defines --code-surface now. Delete this file and read the roles from Brand.`;
}

/** Every --code-* role read with var() in the given CSS, excluding Brand's older layout and syntax names. */
export function rolesUsed(css) {
  return [...new Set([...css.matchAll(/var\((--code-[a-z-]+)/g)].map((match) => match[1]))]
    .filter((role) => !/^--code-(padding|font|line|header|keyword)/.test(role)).sort();
}

const ADVICE = {
  clipboard: 'Use CommandRow or Terminal from src/components/code; src/scripts/code-surfaces.ts is the one clipboard writer.',
  theme: 'Do not choose a syntax theme on a page; the shared code block colours come from the code roles.',
  codeRule: 'Do not style pre, code, kbd or samp on a page; the look lives in src/components/code.',
  block: 'Keep src/components/code/*.astro free of style and script blocks; rules go in code.css, wiring in src/scripts/code-surfaces.ts.',
  role: "Do not define code colours on the site; read Brand's --code-* roles (@tangle-network/brand tokens.css).",
};

function walk(dir) {
  return readdirSync(dir).filter((name) => name !== 'node_modules').flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function brandCss(root) {
  const dir = join(root, 'node_modules/@tangle-network/brand');
  if (!existsSync(dir)) return '';
  return walk(dir).filter((path) => path.endsWith('.css')).map((path) => readFileSync(path, 'utf8')).join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const baselineFile = new URL('./code-surfaces-baseline.json', import.meta.url);
  const files = [...walk(join(root, 'src')), join(root, 'astro.config.mjs')]
    .filter((path) => SCANNED.test(path))
    .map((path) => ({ path: relative(root, path).split(sep).join('/'), text: readFileSync(path, 'utf8') }));
  const counts = scan(files);
  const baseline = existsSync(baselineFile) ? JSON.parse(readFileSync(baselineFile, 'utf8')).files : null;
  if (process.argv.includes('--update')) {
    const next = baseline ? lowered(counts, baseline) : counts;
    writeFileSync(baselineFile, `${JSON.stringify({ files: next }, null, 2)}\n`);
    console.log(`check:code-surfaces: baseline ${baseline ? 'lowered' : 'written'} for ${Object.keys(next).length} files`);
    process.exit(0);
  }
  const { problems, notes } = compare(counts, baseline ?? {});
  const used = rolesUsed(readFileSync(join(root, 'src/components/code/code.css'), 'utf8'));
  const expiry = expiryProblem({ rolesFileExists: existsSync(join(root, ROLES_FILE)), brandCss: brandCss(root), used });
  if (expiry) problems.push(expiry);
  for (const note of notes) console.warn(note);
  for (const problem of problems) console.error(problem);
  const total = (kind) => Object.values(counts).reduce((sum, kinds) => sum + (kinds[kind] ?? 0), 0);
  console.log(`check:code-surfaces ${problems.length ? 'FAILED' : 'ok'}: ${files.length} files; ${KINDS.map((kind) => `${total(kind)} ${kind}`).join(', ')}; ${problems.length} problems`);
  process.exit(problems.length ? 1 : 0);
}
