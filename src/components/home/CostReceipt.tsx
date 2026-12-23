import { useState } from 'react';
import { SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { hourlyBreakdown } from '../../data/sandbox-hour.mjs';
import type { Rates } from './price';
import type { Size } from './SandboxOptions';
import './cost-receipt.css';

const DISKS = [10, 20, 50, 100], LIMITS = [5, 25, 100, 500];
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const time = (hours: number) => { const m = Math.floor(hours * 60); return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`; };

/** A job's bill at the live rates. The limit is a hard stop, so the bill never prints a larger total. `atOnce` and `diskGB`
 * are pay as you go's limits on what runs at one time, so the slider stops where the account would. */
export default function CostReceipt({ rates, sizes, atOnce, diskGB }: { rates: Rates; sizes: Size[]; atOnce: number; diskGB: number }) {
  const [shape, setShape] = useState('Small');
  const [disk, setDisk] = useState(50);
  const [asked, setAgents] = useState(20);
  const [hours, setHours] = useState(8);
  const [limit, setLimit] = useState(25);
  const size = sizes.find((s) => s.name === shape)!, most = Math.min(atOnce, Math.floor(diskGB / disk)), agents = Math.min(asked, most);
  const parts = hourlyBreakdown(rates, size.cpu, size.memory, disk), full = parts.hourly * agents * hours;
  const stopped = full > limit, ran = stopped ? limit / (parts.hourly * agents) : hours, all = agents * ran;
  const lines: [string, string, number][] = [
    ['Processors', `${size.cpu} each`, parts.processor * all],
    ['Memory', `${size.memory} GiB each`, parts.memory * all],
    ['Disk', `${disk} GB each`, parts.disk * all],
  ];
  if (parts.minimum > 0) lines.push(['Minimum charge', '', parts.minimum * all]);
  const slide = (name: string, value: number, max: number, set: (n: number) => void, note?: string) => (
    <div className="receipt-slide"><p>{name}<b>{value}</b></p><Slider size="lg" aria-label={name} min={1} max={max} value={[value]} onValueChange={([n]) => set(n)} />{note && <small>{note}</small>}</div>
  );
  const pick = (name: string, value: string, set: (v: string) => void, options: { value: string; label: string }[]) => (
    <div><p>{name}</p><SegmentedControl fill size="lg" aria-label={name} value={value} onValueChange={set} options={options} /></div>
  );
  return (
    <div className="receipt">
      <div className="receipt-set">
        {slide('Agents', agents, most, setAgents, `${disk} GB each lets ${most} run at once.`)}
        {slide('Hours', hours, 24, setHours)}
        {pick('Computer', shape, setShape, sizes.map((s) => ({ value: s.name, label: s.name })))}
        {pick('Disk', String(disk), (v) => setDisk(+v), DISKS.map((n) => ({ value: String(n), label: `${n} GB` })))}
        {pick('Stop at', String(limit), (v) => setLimit(+v), LIMITS.map((n) => ({ value: String(n), label: `$${n}` })))}
      </div>
      <div className="receipt-paper" aria-live="polite">
        <p className="receipt-top"><b>Tangle Sandbox</b><span>{agents} {agents === 1 ? 'agent' : 'agents'}, {time(ran)}</span></p>
        <dl>{lines.map(([name, each, n]) => <div key={name}><dt>{name}<small>{each}</small></dt><dd>{usd(n)}</dd></div>)}
          <div><dt>Models<small>On your own plan</small></dt><dd>{usd(0)}</dd></div>
        </dl>
        <p className="receipt-sum"><span>Total</span><output>{usd(Math.min(full, limit))}</output></p>
        <p className="receipt-stop" data-on={stopped || undefined}>{stopped ? `Stopped at your $${limit} limit` : `Under your $${limit} limit`}</p>
        <p className="receipt-foot">${parts.hourly.toFixed(4)} an hour for each computer, billed by the second.</p>
      </div>
    </div>
  );
}
