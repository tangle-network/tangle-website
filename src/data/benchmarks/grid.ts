// The benchmark grid at its widest: 12 columns of the 1200 px site container (--site-max) with 12 px gaps and 8 px
// cell padding. Charts are drawn at their cell's width there.
const column = (1200 - 11 * 12) / 12;

// @tangle-network/charts draws a figure at the width it is given only from 300 px (MIN_WIDTH in its src/svg.ts); from
// 4.0.63 it refuses a narrower width, where 4.0.28 drew at 720 px and the browser shrank the whole chart, text included,
// into the cell (span 3, 273 px, printed 12 px labels at under 5 px). This check names the span before the library does.
const PANEL_MIN = 300;
export const drawnWidth = (span: number) => {
  const width = Math.floor(column * span + 12 * (span - 1) - 18);
  if (width < PANEL_MIN) {
    throw new Error(`A benchmark chart spanning ${span} of 12 columns is ${width} px wide, under the ${PANEL_MIN} px @tangle-network/charts draws a panel at; give it span 4 or more.`);
  }
  return width;
};

// The smallest clean axis top above a value, so ticks at fifths land on round numbers.
export const niceMax = (value: number) => {
  const scale = 10 ** Math.floor(Math.log10(value));
  return [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10].find((step) => step * scale >= value)! * scale;
};
