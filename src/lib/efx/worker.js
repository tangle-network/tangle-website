// Runs the exact search off the main thread and reports progress about 30 times a second.
import { bundlesFor, decide, O3 } from './engine.js';

self.onmessage = (event) => {
  const dropD = event.data === 'drop';
  const mult = O3.multiplicity.slice();
  if (dropD) mult[0] = 0;
  const bundles = bundlesFor(mult);
  let last = 0;
  const send = (type, k, chosen, v, found) =>
    self.postMessage({ type, k, found, v, piles: chosen.map((bi) => bundles[bi]) });
  const result = decide(O3.costs, mult, {
    first: dropD,
    onExamine(chosen, v, k) {
      const now = performance.now();
      if (now - last > 33) { last = now; send('progress', k, chosen, v, 0); }
    },
  });
  const final = result.firstFound ? result.firstFound.chosen : null;
  self.postMessage({
    type: 'done', k: result.total, found: result.found,
    piles: final ? final.map((bi) => bundles[bi]) : null,
  });
};
