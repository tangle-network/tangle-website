const floors = new Map<string, number>();

function record(pair: string, tokens: number) {
  const previous = floors.get(pair);
  if (previous === undefined || tokens < previous) {
    floors.set(pair, tokens);
  }
}

function raiseTo(pair: string, budget: number) {
  const floor = floors.get(pair);
  return floor !== undefined && budget < floor ? floor : null;
}

const pair = 'pi|tangle-router/glm-5.2';
const runs = [31_211, 32_296, 47_365, 47_965, 48_253, 62_616];
for (const tokens of runs) record(pair, tokens);
console.log(raiseTo(pair, 20_000));
