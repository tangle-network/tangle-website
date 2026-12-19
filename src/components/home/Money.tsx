import { useEffect, useState } from 'react';
import { CapBill, PaintingStage, PriceDay, type CapCall, type CapCharge, type CapMachine, type PriceRow } from '@tangle-network/ui/story';
import cap from './runs/cap-run.json';

// Why Tangle, drawn: one machine left on for a day, priced on each provider at the same size, then the bill of a key whose
// cap held while 50 model calls and 10 machines ran at it at once. Both sit over the blurred Switchyard.

type Props = { part: 'price' | 'cap'; rows?: PriceRow[]; machine?: { cpu: number; memoryGb: number } };

// The production cap test of one $1.00 key on 14 Dec 2026: the driver's request log and the Platform ledger read after it.
const charges: CapCharge[] = cap.charges.map((c) => ({ atMs: c.tMs, usd: c.usd, kind: c.type === 'compute' ? 'machine' as const : 'model' as const }));
const calls: CapCall[] = [...cap.requests].sort((a, b) => a.i - b.i)
  .map((r) => ({ startMs: r.startMs, endMs: r.endMs, charged: r.state !== 'refused', holdUsd: r.usd }));
const machines: CapMachine[] = cap.machines.map((m) => ({ stopMs: m.stopMs, stoppedBy: 'cap' as const }));
const model = { name: cap.model.replace(/^openai\//, ''), logo: '/images/models/openai.svg' };

export default function Money({ part, rows = [], machine = { cpu: 2, memoryGb: 4 } }: Props) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (part === 'price') {
    return (
      <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [4, 92], zoom: 1.5 }}>
        <PriceDay machine={machine} rows={rows} caption={`The same machine, ${machine.cpu} CPUs and ${machine.memoryGb} GB of memory, left on for a day on each provider.`} />
      </PaintingStage>
    );
  }
  return (
    <PaintingStage painting={{ src: '/images/company-switchyard.webp', focus: [64, 40], zoom: 1.9 }}>
      {mounted ? <CapBill capUsd={cap.capUsd} charges={charges} calls={calls} machines={machines} model={model} /> : <div className="cap-wait" />}
    </PaintingStage>
  );
}
