// Keep the independently metered, account-wide volume charge the same as
// the sandbox count changes. Split the remaining rounded bill among the
// per-sandbox lines by largest remainder so the amounts on paper add up.
const decimal = new Intl.NumberFormat('en-US', {
  useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
});

/** @param {number} value */
export const hundredths = value => Number(decimal.format(value).replace('.', ''));

/** @param {number[]} costs @param {number} volume @param {number} total */
export function priceLines(costs, volume, total) {
  const exact = costs.map(value => value * 100);
  const parts = exact.map(Math.floor);
  const storage = hundredths(volume);
  const target = hundredths(total) - storage;
  const left = target - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((value, i) => ({ i, remainder: value - parts[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, left)) parts[i]++;
  return [...parts, storage].map(value => value / 100);
}
