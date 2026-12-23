import { useState } from 'react';
import { DataTable, SegmentedControl } from '@tangle-network/ui/primitives';
import { comparisonPrices, diskCrossover } from '../../data/compute-prices.mjs';
import { hundredths } from '../../data/price-lines.mjs';
import { DAYS, money, number, type receipt } from './estimate.mjs';
import '@tangle-network/ui/styles/presentation.css';
import './receipt.css';

type Bill = ReturnType<typeof receipt>;
const usd = (value?: number | null) => value == null ? '—' : money(value);
const count = (n: number) => `${number(n)} ${n === 1 ? 'sandbox' : 'sandboxes'}`;

// Reserve all line items while an input is being edited, including the plan
// fee, the credit and the hourly minimum, even when their amounts are zero.
const pending = ['CPU', 'Memory', 'Sandbox disk', 'To reach minimum', 'Durable volumes']
  .map(name => ({ id: name, name, day: null, month: null }));

export function ComputeBill({ bill }: { bill: Bill | null }) {
  const month = usd(bill?.month);
  return (
    <div className="est-printer">
      <section className="est-bill" aria-label="Sandbox receipt" data-theme="website">
        <div className="est-merchant">
          <img src="/images/providers/price/tangle-knot.svg" alt="" width="32" height="32" />
          Tangle
          <span>{bill?.plan.name ?? '—'}</span>
        </div>
        <div className="est-time">
          <span>{bill ? `${count(bill.sandboxes)} × ${bill.hours} h/day × ${DAYS} days` : '—'}</span>
          <strong>{bill ? `${number(bill.machineHours)} sandbox hours` : '—'}</strong>
        </div>
        <p className="est-rate">
          <b>{bill ? '$' + bill.hourly.toFixed(4) : '—'}</b> per sandbox-hour
        </p>
        <DataTable<Bill['lines'][number] | typeof pending[number]>
          label="Sandbox charges" className="est-charges" surface="none" layout="scroll" density="compact"
          rows={bill?.lines ?? pending} rowKey={line => line.id}
          columns={[
            { key: 'item', header: 'Item', primary: true, cell: line => line.name },
            { key: 'day', header: '1 day', align: 'end', cell: line => usd(line.day) },
            { key: 'month', header: DAYS + ' days', align: 'end', cell: line => usd(line.month) },
          ]}
        />
        <dl className="est-extras">
          <div><dt>Monthly fee</dt><dd>{usd(bill?.plan.fee)}</dd></div>
          <div><dt>Usage credit</dt><dd>{bill?.credit ? '−' : ''}{usd(bill?.credit)}</dd></div>
          <div><dt>Model calls</dt><dd>Billed separately</dd></div>
        </dl>
        <div className="est-totals" data-long={month.length > 10 || undefined} aria-live="polite" aria-atomic="true">
          <p className="est-daily"><span>Per day</span><b>{usd(bill?.day)}</b></p>
          <p className="est-total"><span>Per month</span><b>{month}</b></p>
        </div>
      </section>
    </div>
  );
}

/** One finished run on the same paper: the billed seconds at the public rate, and the model on its own line. */
export function RunBill({ date, minutes, job, hourly, lines, total, model }: {
  date: string; minutes: number; job: number; hourly: number; lines: { label: string; usd: number }[]; total: number;
  model: { name: string; paidBy: string; usd: number };
}) {
  const exact = (value: number) => `$${value.toFixed(4)}`;
  return (
    <div className="est-printer">
      <section className="est-bill est-run" aria-label="Receipt for this job" data-theme="website">
        <div className="est-merchant">
          <img src="/images/providers/price/tangle-knot.svg" alt="" width="32" height="32" />
          Tangle
          <span>{date}</span>
        </div>
        <div className="est-time">
          <strong>{minutes} minutes</strong>
          <span>{job} on the job, {minutes - job} to start up and save the recording</span>
        </div>
        <p className="est-rate"><b>{exact(hourly)}</b> an hour, billed by the second</p>
        <DataTable label="Computer charges" className="est-charges" surface="none" layout="scroll" density="compact"
          rows={lines} rowKey={line => line.label}
          columns={[
            { key: 'item', header: 'Item', primary: true, cell: line => line.label },
            { key: 'charge', header: 'Charge', align: 'end', cell: line => exact(line.usd) },
          ]}
        />
        <dl className="est-extras">
          <div><dt>Computer</dt><dd>{exact(total)}</dd></div>
          <div><dt>Model: {model.name}, {model.paidBy}</dt><dd>{exact(model.usd)}</dd></div>
        </dl>
        <div className="est-totals">
          <p className="est-total"><span>Price of this job</span><b>{exact(total + model.usd)}</b></p>
        </div>
      </section>
    </div>
  );
}

type Comparison = { bill: Bill | null; volumeRate: number; maxDisk: number };
const columns = [
  { value: 'month', label: 'Total' },
  { value: 'compute', label: 'Compute' },
  { value: 'disk', label: 'Disk' },
  { value: 'volume', label: 'Volumes' },
];

function difference(bill: Bill | null, maxDisk: number, rows: ReturnType<typeof comparisonPrices>) {
  if (!bill) return 'Complete the estimate to compare disk costs.';
  const [own, aws] = rows;
  if (aws.total == null || own.total == null) return 'No matching EC2 size.';
  const delta = hundredths(aws.total) - hundredths(own.total);
  const threshold = diskCrossover(bill, aws);
  if (delta < 0) return `EC2 costs ${money(-delta / 100)} less this month.`;
  if (delta === 0) return 'EC2 and Tangle cost the same at this size.';
  if (threshold && threshold > bill.machine.diskGB && threshold <= maxDisk) {
    return `EC2 costs less at ${threshold} GiB of disk or more.`;
  }
  return `Tangle costs ${money(delta / 100)} less than EC2.`;
}

export function ProviderCosts({ bill, volumeRate, maxDisk }: Comparison) {
  const [column, setColumn] = useState('month');
  const price = (amount: number | null) => !bill ? '—' : amount === 0 ? 'Included' : usd(amount);
  const machine = bill?.machine;
  const rows = comparisonPrices(bill);
  return (
    <section className="est-providers" id="compare" data-theme="website" aria-label="Provider prices" data-show={column}>
      <div className="est-compare-head">
        <h3>{DAYS} days of compute and storage</h3>
        <p>Full CPU use, before plan fees and credits</p>
      </div>
      <p className="est-spec">
        <span>{bill ? `${count(bill.sandboxes)} × ${bill.hours} h/day` : '—'}</span>
        <span>{machine
          ? `${machine.cpu} vCPU · ${machine.memory} GiB RAM · ${machine.diskGB} GiB disk · ${number(machine.volumeGB)} GB in volumes`
          : '—'}</span>
      </p>
      <SegmentedControl className="est-column" aria-label="Compare monthly charges" fill size="md"
        options={columns} value={column} onValueChange={setColumn} />
      <DataTable
        label="Compute and storage charges" layout="scroll" density="compact"
        rows={rows} rowKey={row => row.name} rowProps={row => ({ 'data-provider': row.name })}
        columns={[
          { key: 'provider', header: 'Provider', primary: true, cell: row => (
            <div className="est-brand">
              <span className="tg-mark"><img src={row.logo} alt="" width="32" height="32" /></span>
              <span>{row.name}<small>{row.detail || '—'}</small></span>
            </div>
          ) },
          { key: 'compute', header: 'CPU & memory', align: 'end', cell: row => bill ? usd(row.compute) : '—' },
          { key: 'disk', header: 'Sandbox disk', align: 'end', cell: row => price(row.disk) },
          { key: 'volume', header: 'Volumes', align: 'end', cell: row => machine?.volumeGB ? price(row.volume) : usd(bill && 0) },
          { key: 'month', header: DAYS + ' days', align: 'end',
            cell: row => {
              if (!bill) return '—';
              if (!row.reason) return usd(row.total);
              return <span className="est-unquoted">
                {row.reason}
                {row.compute != null && <small>CPU + RAM {usd(row.compute)}</small>}
              </span>;
            } },
        ]}
      />
      <div className="est-advice">
        <strong>{difference(bill, maxDisk, rows)}</strong>
        <span>Keep large files between runs on a durable volume for {money(volumeRate)} per GB-month.</span>
      </div>
    </section>
  );
}
