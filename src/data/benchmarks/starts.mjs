// A new sandbox starts in one of three ways, and each record says which in `start_kind`:
//   ready  a finished, running sandbox was handed over
//   warm   a prepared sandbox was taken, and the agent still had to start
//   cold   nothing was prepared
// The three take very different times, so a median over them describes none. Every time that begins at the create call is
// published as one row for each, never together. A record that says 'unknown', or nothing, is in no row, and the page
// says how many there were. Any other word stops the pull, so a new word never drops runs unseen.

/** What a row's label adds, quickest first. A warm start is never called ready. */
export const STARTS = /** @type {const} */ ({ ready: 'ready', warm: 'prepared', cold: 'from nothing' });
export const KINDS = /** @type {(keyof typeof STARTS)[]} */ (Object.keys(STARTS));

/** @param {{ start_kind?: string | null }} r */
export function startKind({ start_kind: word }) {
  const kind = KINDS.find((k) => k === word);
  if (kind) return kind;
  if (word == null || word === 'unknown') return 'unknown';
  throw new Error(`start_kind "${word}" is none of ${[...KINDS, 'unknown'].join(', ')}`);
}

const ALWAYS = new Set(['create_to_first_command_ms', 'create_to_first_text_ms', 'create_ms']);
/**
 * Whether a field's clock starts at the create call. A fork's `provision_ms` starts at the fork, so it has one row.
 * @param {string} journey
 * @param {string} field
 */
export const fromCreate = (journey, field) => ALWAYS.has(field) || journey === 'sandbox_create' || journey === 'create_burst'
  || journey.startsWith('compute.size.');

/** @param {string} label @param {keyof typeof STARTS} kind */
export const startLabel = (label, kind) => `${label}, ${STARTS[kind]}`;

/**
 * The published rows of one measure, quickest start first. Empty when no record said how it started: then no time is printed.
 * @template {{ label: string, of?: string, start?: string }} R
 * @param {R[]} rows
 * @param {string} label
 */
export const startRows = (rows, label) => KINDS.flatMap((kind) => rows.filter((r) => r.of === label && r.start === kind));

/** What these tests are, in the words every page that prints them uses. */
export const TEST_SCOPE = 'These are our own test sandboxes on Firecracker. The model in them is a test model, so no real model’s thinking time is included. GitHub Copilot needs your own account, so it is not in this test.';
