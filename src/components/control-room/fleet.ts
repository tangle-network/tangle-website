import { STANDARD, type Rates } from '../home/price';
import { receipt } from '../pricing/estimate.mjs';
import { machines } from '../../data/compute-prices.mjs';

export const fleet = { agents: 200, hours: 24 };
export const machine = machines.find(m => m.cpu === STANDARD.cpu && m.memory === STANDARD.memoryGB)!;

// The headline and the adjustable slip both use the meter and the pricing
// page's cent allocation. Never extrapolate from a rounded hourly price.
export function quote(rates: Rates, agents = fleet.agents, hours = fleet.hours) {
  return receipt(rates, machine, false, agents, hours);
}
