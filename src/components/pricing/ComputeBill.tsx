import { DataTable } from '@tangle-network/ui/primitives';
import { comparisonPrices, computeCost, type machines } from '../../data/compute-prices.mjs';
import { DAYS, money, type receipt } from './estimate.mjs';

type Bill = ReturnType<typeof receipt>;
type Machine = typeof machines[number];
const number = new Intl.NumberFormat('en-US');
const rate = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 9 });
const count = (n: number) => `${number.format(n)} ${n === 1 ? 'machine' : 'machines'}`;

export function ComputeBill({ bill }: { bill: Bill | null }) {
  const month = bill ? money(bill.month) : '—';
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
            <span>{count(bill.agents)} × {bill.hours}&nbsp;h/day × {DAYS}&nbsp;days</span>
            <strong>{number.format(bill.machineHours)} machine hours</strong>
          </div>
          <p className="est-rate">
            <span><b>{rate.format(bill.hourly)}</b> per machine-hour</span>
            <span>Billed by the second</span>
          </p>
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
      <div className="est-totals" data-long={month.length > 10 || undefined} aria-live="polite" aria-atomic="true">
        <p className="est-daily"><span>Per day</span><b>{bill ? money(bill.day) : '—'}</b></p>
        <p className="est-total"><span>Per month</span><b>{month}</b></p>
      </div>
    </section>
  );
}

export function ProviderCosts({ machine, bill }: { machine: Machine; bill: Bill }) {
  const rows = comparisonPrices(machine, bill.hourly);
  return (
    <div className="tg-money est-providers" id="compare">
      <div className="est-compare-head">
        <h3>{DAYS} days of compute</h3>
        <p>
          <span>{count(bill.agents)} × {bill.hours} h/day</span>
          <span>{machine.cpu} vCPU at full load · {machine.memory} GiB RAM</span>
        </p>
      </div>
      <DataTable
        label="Compute list prices" surface="none" layout="stack"
        rows={rows} rowKey={row => row.name} rowProps={row => ({ 'data-provider': row.name })}
        columns={[
          { key: 'provider', header: 'Provider', primary: true, cell: row => (
            <div className="est-brand">
              <span className="tg-mark"><img src={row.logo} alt="" width="32" height="32" /></span>
              <span>{row.name}</span>
              {row === machine.ec2 && <small>{machine.ec2.instance} · us-east-1</small>}
            </div>
          ) },
          { key: 'hour', header: 'Machine-hour', align: 'end', cell: row => rate.format(row.hourlyUsd) },
          { key: 'day', header: '1 day', align: 'end', cell: row => money(computeCost(row, bill.dailyHours)) },
          { key: 'month', header: DAYS + ' days', align: 'end', cell: row => money(computeCost(row, bill.machineHours)) },
          bill.hours !== 24 && {
            key: 'continuous', header: '24/7 for ' + DAYS + ' days', label: 'At 24 h/day', align: 'end',
            cell: row => money(computeCost(row, bill.agents * 24 * DAYS)),
          },
        ]}
      />
    </div>
  );
}
