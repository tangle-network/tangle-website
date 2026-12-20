// Two concentric quarter turns take each cable from one socket to the next. Work in
// pixels so a change in the page width moves the sockets without stretching the bends.
export function layout(width: number, height: number, from: number, to: number, count: number) {
  const direction = Math.sign(to - from);
  const narrow = width < 640;
  const start = width * (narrow ? (direction > 0 ? 0.14 : 0.86) : from);
  const end = width * (narrow ? (direction > 0 ? 0.86 : 0.14) : to);
  const middle = height / 2;
  const radius = Math.min(32, middle - 13, Math.abs(end - start) / 4);
  const left = direction > 0 ? 0 : 1;
  const paths = Array.from({ length: count }, (_, i) => {
    const offset = (i - (count - 1) / 2) * 6;
    const a = radius - direction * offset, b = radius + direction * offset;
    return `M${start + offset} 0 V${middle - radius} A${a} ${a} 0 0 ${left} ${start + direction * radius} ${middle - direction * offset} `
      + `H${end - direction * radius} A${b} ${b} 0 0 ${1 - left} ${end + offset} ${middle + radius} V${height}`;
  });
  return { paths, start, end, middle, center: (start + end) / 2 };
}
