import { useState } from 'react';
import { SegmentedControl, Slider } from '@tangle-network/ui/primitives';
import { hourlyBreakdown } from '../../data/sandbox-hour.mjs';
import type { Rates } from './price';
import type { Size } from './SandboxOptions';
import ReceiptPaper, { type ReceiptLine } from '../site/ReceiptPaper';
import './cost-receipt.css';

const LIMITS = [5, 25, 100, 500];
const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const time = (hours: number) => { const m = Math.floor(hours * 60); return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`; };

/** A job's bill at the live rates. The limit is a hard stop, so the bill never prints a larger total. `atOnce` and `diskGB`
 * are pay as you go's limits on what runs at one time, so the slider stops where the account would. */
export default function CostReceipt({ rates, sizes, atOnce, diskGB }: { rates: Rates; sizes: Size[]; atOnce: number; diskGB: number }) {
  const [shape, setShape] = useState('Small');
  const diskOf = (name: string) => sizes.find((s) => s.name === name)!.diskGB;
  const [disk, setDisk] = useState(diskOf(shape));
  const [asked, setAgents] = useState(20);
  const [hours, setHours] = useState(8);
  const [limit, setLimit] = useState(25);
  const size = sizes.find((s) => s.name === shape)!, most = Math.min(atOnce, Math.floor(diskGB / disk)), agents = Math.min(asked, most);
  const parts = hourlyBreakdown(rates, size.cpu, size.memory, disk), full = parts.hourly * agents * hours;
  const stopped = full > limit, ran = stopped ? limit / (parts.hourly * agents) : hours, all = agents * ran;
  const lines: ReceiptLine[] = [
    { name: 'Processors', note: `${size.cpu} each`, amount: usd(parts.processor * all) },
    { name: 'Memory', note: `${size.memory} GiB each`, amount: usd(parts.memory * all) },
    { name: 'Disk', note: `${disk} GB each`, amount: usd(parts.disk * all) },
  ];
  if (parts.minimum > 0) lines.push({ name: 'Minimum charge', amount: usd(parts.minimum * all) });
  lines.push({ name: 'Models', note: 'On your own plan', amount: usd(0) });
  const slide = (name: string, value: number, max: number, set: (n: number) => void) => (
    <div className="receipt-slide"><p>{name}<b>{value}</b></p><Slider size="lg" aria-label={name} min={1} max={max} value={[value]} onValueChange={([n]) => set(n)} /></div>
  );
  const pick = (name: string, value: string, set: (v: string) => void, options: { value: string; label: string }[], note?: string) => (
    <div><p>{name}</p><SegmentedControl fill size="lg" aria-label={name} value={value} onValueChange={set} options={options} />{note !== undefined && <small>{note}</small>}</div>
  );
  return (
    <div className="receipt">
      <div className="receipt-set">
        {slide('Agents', agents, most, setAgents)}
        {slide('Hours', hours, 24, setHours)}
        {pick('Computer', shape, (name) => { setShape(name); setDisk(diskOf(name)); }, sizes.map((s) => ({ value: s.name, label: s.name })))}
        {pick('Disk', String(disk), (v) => setDisk(+v), sizes.map((s) => ({ value: String(s.diskGB), label: `${s.diskGB} GB` })), most < atOnce ? `At most ${most} agents at once: they share ${diskGB.toLocaleString('en-US')} GB.` : '')}
        {pick('Stop at', String(limit), (v) => setLimit(+v), LIMITS.map((n) => ({ value: String(n), label: `$${n}` })))}
      </div>
      <ReceiptPaper live meta={`${agents} ${agents === 1 ? 'agent' : 'agents'}, ${time(ran)}`} lines={lines} total={usd(Math.min(full, limit))}
        stamp={{ text: stopped ? `Stopped at your $${limit} limit` : `Under your $${limit} limit`, on: stopped }}
        foot={`$${parts.hourly.toFixed(4)} an hour for each computer, billed by the second.`} />
    </div>
  );
}
