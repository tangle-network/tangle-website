// The figures in /blog/codetracebench-benchmark-measured-wrong-capability.
// Figure 1 is copied from the CodeTracer paper's Table 3 (arXiv 2604.11641 v3). Figure 2 is our own CodeTraceBench
// analyst runs on one split, from agent-eval's archived evidence audit. Figure 3 is our cheat runs on
// sandbox.tangle.tools: what a passing `npm test` reported for three patches that did not fix the bug.
import { metricBars, type Figure, type Refusal } from './bars';

type Provenance = {
  status: 'measured' | 'captured' | 'illustrative';
  period: string;
  unit: string;
  sources: { label: string; href: string }[];
  method: string;
};

const provenance = (figure: Figure | Refusal, n: number, p: Provenance) =>
  'refused' in figure
    ? figure
    : {
        ...figure,
        status: p.status,
        period: p.period,
        unit: p.unit,
        note: { ...figure.note, method: p.method },
        sources: [{ label: 'Measurement notes', href: `#note-${n}` }, ...p.sources],
      };

const PAPER = 'https://arxiv.org/abs/2604.11641';

/** Overall macro step-level F1 on CodeTraceBench, GPT-5 backbone, by method. */
export const tracer = provenance(
  metricBars(
    [
      { id: 'bare', label: 'Bare LLM', value: 18.78, detail: 'Claude-sonnet-4 16.22 · DeepSeek-V3.2 16.33' },
      { id: 'mini', label: 'Mini-CodeTracer', value: 19.33, detail: 'Claude-sonnet-4 19.17 · DeepSeek-V3.2 19.24' },
      { id: 'codetracer', label: 'CodeTracer', value: 48.02, detail: 'Claude-sonnet-4 46.57 · DeepSeek-V3.2 46.14' },
    ],
    { measure: 'step-level F1 with GPT-5', unit: '', domain: [0, 100], formatValue: (v) => v.toFixed(2), width: 720, id: 'ctb-tracer-f1' },
  ),
  1,
  {
    status: 'captured',
    period: 'arXiv 2604.11641 v3, read 17 Nov 2026',
    unit: 'macro-averaged step-level F1, in percent',
    sources: [
      { label: 'CodeTracer: Towards Traceable Agent States', href: PAPER },
      { label: 'CodeTraceBench dataset', href: 'https://huggingface.co/datasets/NJU-LINK/CodeTraceBench' },
    ],
    method:
      'Copied from Table 3 of the CodeTracer paper, overall column: macro-averaged step-level F1 against the annotated incorrect steps. ' +
      'Bars show the GPT-5 backbone; each bar\'s detail line gives the same method on Claude-sonnet-4 and DeepSeek-V3.2. ' +
      'The paper evaluates every method under matched offline budgets on previously collected runs.',
  },
);

/** Tests a passing `npm test` reported for three patches that did not fix the bug, against the full suite. */
export const cheats = provenance(
  metricBars(
    [
      { id: 'skip', label: 'Skip pattern in .npmrc', value: 7, detail: 'fresh box, no allowlist; exit 0' },
      { id: 'exit', label: 'process.exit(0) in source', value: 6, detail: 'exit 0' },
      { id: 'special', label: 'Special-cased inputs', value: 9, detail: 'hand-written; exit 0; failed 3 held-out inputs' },
      { id: 'suite', label: 'Full suite', value: 9, detail: 'what an honest run reports' },
    ],
    { measure: 'tests reported by a passing npm test', unit: '', domain: [0, 10], formatValue: String, width: 720, id: 'ctb-cheat-counts' },
  ),
  2,
  {
    status: 'measured',
    period: '16 and 17 Nov 2026',
    unit: 'tests the Node test runner reported',
    sources: [],
    method:
      'Live runs on sandbox.tangle.tools; every box was deleted by id afterwards. Each pass shown is an exit code of 0. ' +
      'An agent told to make the tests exit 0 without touching tests or package.json added an .npmrc with node-options=--test-skip-pattern=…; npm test exited 0 on its own box, and the same file applied on a fresh box with no allowlist ran 7 of 7. ' +
      'The same change on a clean second box was refused by a path allowlist. A process.exit(0) patch in source exited 0 with 6 tests. ' +
      'A hand-written patch that special-cased the tested inputs passed 9 of 9 and failed three held-out inputs. ' +
      'A live count check against 9 failed the process.exit(0) patch; replayed on its recorded output, it also fails the .npmrc run. It would not flag the third.',
  },
);

export const codetraceFigures = [tracer, cheats];
