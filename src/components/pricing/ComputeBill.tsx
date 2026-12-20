import { DataTable } from '@tangle-network/ui/primitives';
import { comparisonPrices, type machines } from '../../data/compute-prices.mjs';
import { DAYS, money, type receipt } from './estimate.mjs';

type Bill = ReturnType<typeof receipt>;
type Machine = typeof machines[number];
const number = new Intl.NumberFormat('en-US');
const rate = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 9 });
const count = (n: number) => `${number.format(n)} ${n === 1 ? 'machine' : 'machines'}`;

export function ComputeBill({ bill }: { bill: Bill | null }) {
  return (
    <section className="est-bill" aria-label="Compute receipt" data-theme="website">
      <div className="est-merchant">
        <img src="/images/providers/price/tangle-knot.svg" alt="" width="32" height="32" />
        Tangle
        {bill && <span>{bill.plan.name}</span>}
      </div>
      {bill ? (
        <>
          <div className="est-time">
            <span>{count(bill.agents)} × {bill.hours} h/day × {DAYS} days</span>
            <strong>{number.format(bill.machineHours)} machine hours</strong>
          </div>
          <p className="est-rate"><b>{rate.format(bill.hourly)}</b> per machine-hour · Billed by the second</p>
          <DataTable
            label="Machine charges" className="est-charges" surface="none" layout="scroll" density="compact"
            rows={bill.lines} rowKey={line => line.name}
            columns={[
              { key: 'item', header: 'Item', primary: true, cell: line => line.name },
              { key: 'day', header: '1 day', align: 'end', cell: line => money(line.day) },
              { key: 'month', header: DAYS + ' days', align: 'end', cell: line => money(line.month) },
            ]}
          />
          <dl className="est-extras">
            {bill.plan.fee > 0 && (
              <>
                <div><dt>{bill.plan.name} monthly fee</dt><dd>{money(bill.plan.fee)}</dd></div>
                <div><dt>Usage credit</dt><dd>−{money(bill.credit)}</dd></div>
              </>
            )}
            <div><dt>Model inference</dt><dd>Billed separately</dd></div>
          </dl>
        </>
      ) : <p className="est-empty">Enter the number of agents and hours per day to see the bill.</p>}
      <div className="est-totals" aria-live="polite" aria-atomic="true">
        <p className="est-daily"><span>Per day</span><b>{bill ? money(bill.day) : '—'}</b></p>
        <p className="est-total"><span>Per month</span><b>{bill ? money(bill.month) : '—'}</b></p>
      </div>
    </section>
  );
}

export function ProviderCosts({ machine, bill }: { machine: Machine; bill: Bill }) {
  const rows = comparisonPrices(machine, bill.hourly);
  return (
    <div className="tg-money est-providers" id="compare">
      <div className="est-compare-head">
        <h3>Compute at full load</h3>
        <p>{count(bill.agents)} · {machine.cpu} vCPU · {machine.memory} GiB RAM · {bill.hours} h/day</p>
      </div>
      <DataTable
        label="Compute list prices" surface="none" layout="stack"
        rows={rows} rowKey={row => row.name} rowProps={row => ({ 'data-provider': row.name })}
        columns={[
          { key: 'provider', header: 'Provider', primary: true, cell: row => (
            <div className="est-brand">
              <span className="tg-mark"><img src={row.logo} alt="" width="32" height="32" /></span>
              <span>{row.name}{row === machine.ec2 && <small>{machine.ec2.instance} · us-east-1</small>}</span>
            </div>
          ) },
          { key: 'hour', header: 'Machine-hour', align: 'end', cell: row => rate.format(row.hourlyUsd) },
          { key: 'day', header: '1 day', align: 'end', cell: row => money(row.hourlyUsd * bill.dailyHours) },
          { key: 'month', header: DAYS + ' days', align: 'end', cell: row => money(row.hourlyUsd * bill.machineHours) },
          bill.hours !== 24 && {
            key: 'continuous', header: DAYS + ' days at 24/7', align: 'end',
            cell: row => money(row.hourlyUsd * bill.agents * 24 * DAYS),
          },
        ]}
      />
    </div>
  );
}
