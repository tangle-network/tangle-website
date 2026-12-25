// Which agent of the straight wedge team drew each group of parts, from the part names in its own parts list. The base builder
// also put in the sensors behind its plate, so a few parts of that group are its own.
export interface Maker { group: string; agent: string; only?: string }
export const makers: Maker[] = [
  { group: 'Sensors and wiring', agent: 'a04', only: '^(lead, )?temperature sensor no\\. \\d+|^base temperature sensor|sensor cable trunk' },
  { group: 'Thrust chambers', agent: 'a01' }, { group: 'Injector heads', agent: 'a02' }, { group: 'Cooled ramps', agent: 'a03' }, { group: 'Base and wedge structure', agent: 'a04' },
  { group: 'Oxygen turbopump', agent: 'a05' }, { group: 'Methane turbopump', agent: 'a06' }, { group: 'Gas generator and exhaust', agent: 'a07' }, { group: 'Valves and actuators', agent: 'a08' },
  { group: 'Feed lines and joints', agent: 'a09' }, { group: 'Thrust frame', agent: 'a10' }, { group: 'Sensors and wiring', agent: 'a18' },
];
