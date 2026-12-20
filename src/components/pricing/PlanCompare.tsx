import type { CSSProperties, ReactNode } from 'react';

// Plans side by side: a column per plan, a row per feature or price. It knows nothing about Tangle's plans; the page passes
// every word and every number, so the same component can move into @tangle-network/ui as a primitive unchanged. It renders
// on the server (no client directive): a real <table>, so a screen reader reads each value with its row and its plan.
//
// A row whose value is the same on every plan passes `all` and prints that value once across the plan columns. The featured
// plan's column is one continuous band, painted through the spanning cells and group rows so it never breaks.

export type CompareCell = {
  text: ReactNode;
  /** A second, quieter line under the value. */
  note?: ReactNode;
  /** Nothing on this plan: drawn as a dash and read as "Not included". */
  none?: boolean;
  /** Makes the value a link. */
  href?: string;
  /** Extra attributes for the cell, such as the data-* hooks a page's checks read. */
  attrs?: Record<string, string>;
};
export type CompareRow = { id: string; label: ReactNode; cells: CompareCell[] } | { id: string; label: ReactNode; all: CompareCell };
export type CompareGroup = { title: string; rows: CompareRow[] };
export type ComparePlan = {
  id: string;
  name: string;
  price: string;
  cadence: string;
  included: ReactNode;
  action: { href: string; label: string; attrs?: Record<string, string> };
  featured?: boolean;
};
type Props = { plans: ComparePlan[]; groups: CompareGroup[]; label: string };

/** The share of the table the row labels take, in percent; the plans split the rest evenly. */
const LABEL = 31;

function Value({ cell }: { cell: CompareCell }) {
  if (cell.none) return <span className="pc-none" aria-label="Not included">—</span>;
  return (
    <>
      <span className="pc-value">{cell.href ? <a href={cell.href}>{cell.text}</a> : cell.text}</span>
      {cell.note && <span className="pc-note">{cell.note}</span>}
    </>
  );
}

export default function PlanCompare({ plans, groups, label }: Props) {
  const n = plans.length;
  const featured = plans.findIndex((plan) => plan.featured);
  const share = (100 - LABEL) / n;
  // Where the featured band sits: across the plan columns alone (a spanning value), and across the whole row (a group title).
  const band = featured < 0 ? {} : {
    '--pc-from': `${(featured / n) * 100}%`,
    '--pc-to': `${((featured + 1) / n) * 100}%`,
    '--pc-row-from': `${LABEL + featured * share}%`,
    '--pc-row-to': `${LABEL + (featured + 1) * share}%`,
    '--pc-label': `${LABEL}%`,
    '--pc-plans': n,
  };
  return (
    <div className="pc" style={band as CSSProperties} data-plan-table>
      <table aria-label={label}>
        <colgroup>
          <col style={{ width: `${LABEL}%` }} />
          {plans.map((plan) => <col key={plan.id} style={{ width: `${share}%` }} />)}
        </colgroup>
        <thead>
          <tr>
            <td className="pc-corner" />
            {plans.map((plan) => (
              <th key={plan.id} scope="col" data-plan={plan.id} className={plan.featured ? 'pc-feat' : undefined}>
                <span className="pc-name">{plan.name}</span>
                <span className="pc-price"><b>{plan.price}</b><small>{plan.cadence}</small></span>
                <span className="pc-included">{plan.included}</span>
                <a className={plan.featured ? 'btn' : 'jump'} href={plan.action.href} {...plan.action.attrs}>
                  {plan.action.label} <span aria-hidden="true">→</span>
                </a>
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title}>
            <tr className="pc-group">
              <th scope="colgroup" colSpan={n + 1}>{group.title}</th>
            </tr>
            {group.rows.map((row) => (
              <tr key={row.id} data-row={row.id}>
                <th scope="row">{row.label}</th>
                {'all' in row
                  ? <td colSpan={n} className="pc-all" {...row.all.attrs}><Value cell={row.all} /></td>
                  : row.cells.map((cell, i) => (
                    <td key={plans[i].id} className={i === featured ? 'pc-feat' : undefined} data-plan-name={plans[i].name} {...cell.attrs}>
                      <Value cell={cell} />
                    </td>
                  ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
