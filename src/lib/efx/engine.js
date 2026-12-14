// Exact EFX-for-chores decider, a port of check_typed.py from the note's independent checks:
// it visits every split up to swapping people with the same prices and reports the first person who still envies.
// On O3 it examines 2,428,121 splits and finds none fair; without the D chore it finds one at split 385,270.
export function decide(costs, mult, opts) {
    opts = opts || {};
    const first = !!opts.first;
    const onExamine = opts.onExamine || null;
    const n = costs.length, K = mult.length;
    // Bundles in itertools.product order: the last kind varies fastest.
    const B = [];
    (function build(k, acc) {
      if (k === K) { B.push(acc.slice()); return; }
      for (let x = 0; x <= mult[k]; x++) { acc.push(x); build(k + 1, acc); acc.pop(); }
    })(0, []);
    const stride = new Array(K);
    let s = 1;
    for (let k = K - 1; k >= 0; k--) { stride[k] = s; s *= mult[k] + 1; }
    const indexOf = (b) => { let i = 0; for (let k = 0; k < K; k++) i += b[k] * stride[k]; return i; };
    const sameAsPrev = costs.map((c, i) => i > 0 && c.join() === costs[i - 1].join());
    // cost[i][b] and worst[i][b] = cost minus the cheapest held chore (0 for an empty bundle).
    const cost = costs.map((c) => B.map((b) => b.reduce((t, x, k) => t + x * c[k], 0)));
    const worst = costs.map((c, i) => B.map((b, bi) => {
      let lo = Infinity;
      for (let k = 0; k < K; k++) if (b[k] && c[k] < lo) lo = c[k];
      return lo === Infinity ? 0 : cost[i][bi] - lo;
    }));
    // Returns null when EFX holds, else [i, j]: agent i still envies bundle j after dropping its cheapest chore.
    function violation(chosen) {
      for (let i = 0; i < n; i++) {
        const w = worst[i][chosen[i]];
        if (w === 0) continue;
        for (let j = 0; j < n; j++) if (j !== i && w > cost[i][chosen[j]]) return [i, j];
      }
      return null;
    }
    let found = 0, total = 0, firstFound = null, stop = false;
    const chosen = new Array(n);
    function rec(sIdx, rem, start) {
      if (stop) return;
      const lo = sameAsPrev[sIdx] ? start : 0;
      if (sIdx === n - 1) {
        const bi = indexOf(rem);
        if (bi >= lo) {
          chosen[sIdx] = bi;
          total += 1;
          const v = violation(chosen);
          if (onExamine) onExamine(chosen, v, total);
          if (!v) {
            found += 1;
            if (!firstFound) firstFound = { at: total, chosen: chosen.slice() };
            if (first) stop = true;
          }
        }
        return;
      }
      for (let bi = lo; bi < B.length && !stop; bi++) {
        const b = B[bi];
        let fits = true;
        for (let k = 0; k < K; k++) if (b[k] > rem[k]) { fits = false; break; }
        if (!fits) continue;
        chosen[sIdx] = bi;
        rec(sIdx + 1, rem.map((r, k) => r - b[k]), bi);
      }
    }
    rec(0, mult.slice(), 0);
    return { found, total, firstFound, bundles: B, cost, worst };
  }


export const O3 = {
    kinds: ["D", "B", "C", "A"],
    costs: [[3, 2, 21, 10], [3, 2, 21, 10], [3, 2, 21, 10],
            [20, 27, 3, 16], [20, 27, 3, 16], [20, 27, 3, 16], [20, 27, 3, 16]],
    multiplicity: [1, 3, 5, 6],
  };

// Bundles in the engine's order (itertools.product, last kind fastest), for reading `chosen` indices.
export function bundlesFor(mult) {
  const out = [];
  (function build(k, acc) {
    if (k === mult.length) { out.push(acc.slice()); return; }
    for (let x = 0; x <= mult[k]; x++) { acc.push(x); build(k + 1, acc); acc.pop(); }
  })(0, []);
  return out;
}
