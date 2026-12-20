// Two-sided Wilson score limits. The observation is a sandbox, never one
// of its repeated attempts. This is a conditional model, not a prediction.
// https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm
const z = 1.959963984540054;
export const confidence = '95%';
const percent = new Intl.NumberFormat('en-US', { style: 'percent', maximumFractionDigits: 1 }).format;

export function improvementInterval(hits: number, total: number) {
  if (total === 0) return '—';
  const squared = z * z;
  const denominator = total + squared;
  const centre = (hits + squared / 2) / denominator;
  const half = z * Math.sqrt(hits * (1 - hits / total) + squared / 4) / denominator;
  return percent(Math.max(0, centre - half)) + '–' + percent(Math.min(1, centre + half));
}
