// This file is also copied into an empty sandbox with only the blinded inputs.
function parse(raw) {
  if (typeof raw !== "string" || Buffer.byteLength(raw) > 128 || /[^0-9 \t\n\r]/.test(raw)) {
    return null;
  }
  const v = raw.trim().split(/\s+/).map(Number);
  return v.length === 6 && v.every(x => x >= 0 && x <= 100) ? v : null;
}

const total = a => a.reduce((prev, x) => prev + x, 0);
const six = n => Math.round(1e6 * n) / 1e6;
const list = a => "[" + a.join(", ") + "]";

function traffic(w) {
  const service = [11, 68, 23, 7, 90, 39];
  const load = w.map((n, i) => n / total(w) / service[i]);
  const peak = Math.max(...load);
  const util = load.map(v => 5 * Math.floor(20 * v / peak + 0.5 + 1e-10));
  return [six(1 / peak), "At saturation, server utilization % (nearest 5): " + list(util)];
}

function audio(extra) {
  const starts = [17, 73, 6, 48, 92, 29].map((delay, i) => delay + extra[i]);
  const samples = new Array(214).fill(0);
  for (const t of starts) {
    for (let i = t; i < t + 14; ++i) samples[i]++;
  }
  const sumSquares = total(samples.map(a => a * a));
  const delta = starts.map(t => 5 * Math.floor((6 * t - total(starts) + 15) / 30));
  return [six(100 * sumSquares / 504), "Arrival minus mean in ms (nearest 5): " + list(delta)];
}

function bakery(stock) {
  let cents = 0;
  const shortages = new Array(6).fill(0);
  const normal = [12, 76, 16, 33, 89, 7], weekend = [17, 68, 23, 46, 77, 11];
  for (let day = 0; day < 365; ++day) {
    const center = day % 7 < 5 ? normal : weekend;
    stock.forEach((q, k) => {
      const withinWeek = (day + (2 * day + 3) * k) % 17;
      const byWeek = (Math.trunc(day / 7) * 5 + k * 2) % 11;
      const orders = Math.max(0, center[k] + withinWeek + byWeek - 13);
      const waste = Math.max(0, q - orders);
      cents += (q - waste) * 250 - 150 * waste;
      if (orders > q) shortages[k]++;
    });
  }
  const pct = shortages.map(n => Math.round(n * 100 / 365));
  return [six(cents / 36500), "Days with more demand than stock per item (%): " + list(pct)];
}

export function evaluate(task, raw) {
  if (raw == null) return [null, "No file."];
  const v = parse(raw);
  if (!v) return [null, "Write six integers from 0 to 100 separated by spaces."];
  if (task === "traffic" && total(v) === 0) return [null, "Use at least one positive weight."];
  return ({ traffic, audio, bakery })[task](v);
}
