import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@tangle-network/ui/primitives';
import { ArrowUpRight } from 'lucide-react';

type Column = { id: string; name: string; href: string; featured: boolean };
type Row = { id: string; label: string; cells: { text: string; feature?: string }[] };

// A server-rendered comparison. Narrow screens keep the same column order, with each row heading above its values.
export default function PlanCompare({ plans, rows }: { plans: Column[]; rows: Row[] }) {
  return (
    <Table wrapperProps={{ className: 'pr-columns' }} role="table" className="pr-plans" aria-label="Plans and prices" data-plan-table>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="pr-corner">Plan</TableHead>
          {plans.map((plan) => (
            <TableHead scope="col" key={plan.id} data-plan={plan.id} data-featured={plan.featured || undefined}>
              <a href={plan.href} data-cta={`plan-${plan.id}`} data-track={`plan-${plan.id}`}>
                {plan.name}<ArrowUpRight aria-hidden="true" size={16} />
              </a>
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow key={row.id} data-plan-row={row.id} data-price={row.id === 'price' || undefined}>
            <TableHead scope="row">{row.label}</TableHead>
            {row.cells.map((cell, index) => (
              <TableCell key={plans[index].id} data-featured={plans[index].featured || undefined} data-plan-feature={cell.feature}>
                {cell.text}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
