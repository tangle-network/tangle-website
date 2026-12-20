// Rebuild inputs independently so a changed worker checkout cannot affect the score.
const indices = Array.from({ length: 80 }, (_, i) => i);
const duration = i => (i * (37 * i + 19) + 53) % 97 + 1;
const x = i => (193 + 61 * i) % 997;
const y = i => (11 + i * (29 + 73 * i)) % 991;
const distance = (a, b) => Math.abs(x(a) - x(b)) + Math.abs(y(a) - y(b));

export function score(task, text) {
  if (typeof text !== "string" || Buffer.byteLength(text) > 4096 ||
      /[^0-9,\[\] \n\t\r-]/.test(text)) return null;
  let order;
  try {
    order = JSON.parse(text);
  } catch {
    return null;
  }
  const expected = task === "depots" ? 4 : indices.length;
  if (!Array.isArray(order) || order.length !== expected ||
      new Set(order).size !== expected ||
      order.some(i => !Number.isInteger(i) || i < 0 || i >= 80)) return null;

  if (task === "schedule") {
    const loads = Array(7).fill(0);
    order.forEach((job, index) => { loads[index % 7] += duration(job); });
    return Math.max(...loads);
  }
  if (task === "pack") {
    let left = 100, rolls = 1;
    for (const job of order) {
      const length = duration(job);
      if (length > left) {
        ++rolls;
        left = 100;
      }
      left -= length;
    }
    return rolls;
  }
  if (task === "tour") {
    let previous = order.at(-1), length = 0;
    for (const stop of order) {
      length += distance(previous, stop);
      previous = stop;
    }
    return length;
  }
  if (task === "wire") {
    let total = 0;
    for (let a = 0; a < 80; ++a) {
      for (let b = 0; b < a; ++b) {
        const u = Math.min(order[a], order[b]), v = Math.max(order[a], order[b]);
        if ((u * (u + 7 * v + 67) + v * (11 * v + 59) + 13) % 113 < 9) {
          total += (a - b) * ((17 * u + 31 * v) % 9 + 1);
        }
      }
    }
    return total;
  }
  if (task === "depots") {
    return indices.reduce((sum, i) => sum + Math.min(...order.map(j => distance(i, j))), 0);
  }
  throw new Error("Unknown task");
}
