// What the pages say about stopping and resuming, from lifecycle.json (scripts/pull-lifecycle.mjs). Counts and times come
// from two windows, so each sentence carries both.
import { formatSpanDuration as time } from '@tangle-network/charts';
import lifecycle from './lifecycle.json' with { type: 'json' };
import { recordDates } from './timing.mjs';

export const { panels: lifecyclePanels } = lifecycle;
export const countedDates = recordDates({ ...lifecycle.counted, from: lifecycle.counted.first });
export const timedDates = recordDates({ ...lifecycle.timed, from: lifecycle.timed.first });
const count = (/** @type {number} */ n) => n.toLocaleString('en-US');

/** @param {{ runs: number, stopped: number, resumed: number }} c */
export const stopResult = ({ runs, stopped, resumed }) => (stopped === runs && resumed === runs
  ? `All ${count(runs)} sandboxes stopped and resumed, ${countedDates}.`
  : `${count(stopped)} of ${count(runs)} sandboxes stopped and ${count(resumed)} resumed, ${countedDates}.`);

const resume = lifecyclePanels[0].rows.find((r) => r.label === 'Resume');
if (!resume) throw new Error('lifecycle.json has no Resume row');
export const resumeRow = resume;

/** Both images together, with the time of a resume on the base image. */
export const lifecycleSentence = [
  stopResult({
    runs: lifecyclePanels.reduce((sum, p) => sum + p.counted.runs, 0),
    stopped: lifecyclePanels.reduce((sum, p) => sum + p.counted.stopped, 0),
    resumed: lifecyclePanels.reduce((sum, p) => sum + p.counted.resumed, 0),
  }),
  `A resume took a median of ${time(resume.p50)} and a p95 of ${time(resume.p95)} across ${resume.n} runs, ${timedDates}.`,
].join(' ');
