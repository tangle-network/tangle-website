import './receipt-paper.css';

/** `part` marks a line already counted in the line above it. */
export type ReceiptLine = { name: string; note?: string; amount: string; part?: boolean };

/** A bill on receipt paper: the homepage's estimate (home/CostReceipt.tsx) and a finished run's charge (pages/watch). */
export default function ReceiptPaper({ meta, lines, sum = 'Total', total, stamp, foot, live }: {
  /** What or when the bill is for, beside the name. */
  meta: string; lines: ReceiptLine[]; sum?: string; total: string;
  /** A line under the total; `on` marks it as the one thing to look at. */
  stamp?: { text: string; on: boolean };
  foot: string;
  /** Read the bill out when it changes. */
  live?: boolean;
}) {
  return (
    <div className="receipt-paper" aria-live={live ? 'polite' : undefined}>
      <p className="receipt-top"><b>Tangle Sandbox</b><span>{meta}</span></p>
      <dl>{lines.map(({ name, note, amount, part }) => <div key={name} data-part={part || undefined}><dt>{name}<small>{note}</small></dt><dd>{amount}</dd></div>)}</dl>
      <p className="receipt-sum"><span>{sum}</span><output>{total}</output></p>
      {stamp && <p className="receipt-stop" data-on={stamp.on || undefined}>{stamp.text}</p>}
      <p className="receipt-foot">{foot}</p>
    </div>
  );
}
