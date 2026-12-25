import { CapBill, PaintingStage, type CapCall, type CapCharge, type CapMachine } from '@tangle-network/ui/story';
import cap from './runs/cap-run.json';

// The bill of a key whose cap held while 50 model calls and 10 machines ran at it at once, over the blurred Switchyard.

// The production cap test of one $1.00 key on 14 Dec 2026: the driver's request log and the Platform ledger read after it.
const charges: CapCharge[] = cap.charges.map((c) => ({ atMs: c.tMs, usd: c.usd, kind: c.type === 'compute' ? 'machine' as const : 'model' as const }));
const calls: CapCall[] = [...cap.requests].sort((a, b) => a.i - b.i)
  .map((r) => ({ startMs: r.startMs, endMs: r.endMs, charged: r.state !== 'refused', holdUsd: r.usd }));
const machines: CapMachine[] = cap.machines.map((m) => ({ stopMs: m.stopMs, stoppedBy: 'cap' as const }));
const model = { name: cap.model.replace(/^openai\//, ''), logo: '/images/models/openai.svg' };

export default function Money() {
  return (
    <PaintingStage color painting={{ src: '/images/company-switchyard.webp', focus: [64, 40], zoom: 1.9 }}>
      <CapBill plain capUsd={cap.capUsd} charges={charges} calls={calls} machines={machines} model={model} />
    </PaintingStage>
  );
}
