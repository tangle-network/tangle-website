// A new sandbox comes from one of two places. Tangle keeps some ready, and a create can take one of those; with none ready
// the sandbox starts from nothing. The two take very different times, so a median over both describes neither. Each record
// says which it was in `start_kind`: 'ready', 'starting' or 'unknown'. Every time that begins at the create call is
// published as two rows, one for each, and an unknown start is in neither row. The page says how many there were.

/** What a row's label adds, in the order the rows are printed. */
export const STARTS = /** @type {const} */ ({ ready: 'one ready', starting: 'none ready' });
export const KINDS = /** @type {(keyof typeof STARTS)[]} */ (Object.keys(STARTS));

/** @param {{ start_kind?: string }} r */
export const startKind = (r) => KINDS.find((kind) => kind === r.start_kind) ?? 'unknown';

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
 * The published rows of one measure, ready first. Empty when no record said how it started: then the page prints no time.
 * @template {{ label: string, of?: string, start?: string }} R
 * @param {R[]} rows
 * @param {string} label
 */
export const startRows = (rows, label) => KINDS.flatMap((kind) => rows.filter((r) => r.of === label && r.start === kind));
