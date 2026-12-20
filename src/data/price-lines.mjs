// Round once for the whole bill. Distribute the leftover hundredths to the
// lines with the largest remainders, so the amounts on paper always add up.
const decimal = new Intl.NumberFormat('en-US', {
  useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
});

/** @param {number[]} costs @param {number} total */
export function priceLines(costs, total) {
  const exact = costs.map(value => value * 100);
  const parts = exact.map(Math.floor);
  const target = Number(decimal.format(total).replace('.', ''));
  const left = target - parts.reduce((a, b) => a + b, 0);
  const order = exact.map((value, i) => ({ i, remainder: value - parts[i] }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, left)) parts[i]++;
  return parts.map(value => value / 100);
}
