// An article's bar chart. @tangle-network/charts checks the numbers and writes the table and the measurement note; the
// bars themselves are lying HTML bars (components/post/Figure.astro), because standing columns shrink to 7 px type on a phone.
import { isRefusal, metricBars as checked, type Figure as Checked, type Refusal } from '@tangle-network/charts';

type Rows = Parameters<typeof checked>[0];
type Options = Parameters<typeof checked>[1];
interface Mark { text: string; share: number }
export interface Bar { label: string; detail?: string; value: Mark | null; /** The slow end, when the row pairs a median with its p95. */ p95?: Mark | null }
export type Figure = Checked & { bars: Bar[]; measure: string };
export type { Refusal };

const half = (label: string) => /^(.*), p(50|95)$/.exec(label);

export function metricBars(rows: Rows, options: Options): Figure | Refusal {
  const figure = checked(rows, options);
  if (isRefusal(figure)) return figure;
  const print = options.formatValue ?? ((value: number) => `${value}${options.unit}`);
  const mark = (value: number | null): Mark | null => value === null ? null : { text: print(value), share: value / options.domain[1] };
  const bars: Bar[] = [];
  for (let i = 0; i < rows.length; i++) {
    const { label, value, detail } = rows[i], next = rows[i + 1];
    const median = half(label), slow = next && half(next.label);
    if (median?.[2] === '50' && slow?.[1] === median[1] && slow[2] === '95') {
      bars.push({ label: median[1], value: mark(value), p95: mark(next.value) });
      i++;
    } else bars.push({ label, detail, value: mark(value) });
  }
  return { ...figure, bars, measure: options.measure };
}
