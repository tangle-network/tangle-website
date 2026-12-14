// The agent race recorded on production on 2026-12-14 (race-tapes.json, built by the lane's
// build_tapes.py from the site's recorder output and each run's trace). One tape per agent:
// its median run of three, same model, same repository, same failing tests.
import race from './race-tapes.json';
import type { Tape } from './tapes';

export const raceTapes = race.tapes as unknown as (Tape & { firstTextMs: number | null })[];
export const raceModel = race.model;
const day = new Date(race.recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
export const raceSource = `Median of three production runs per agent, recorded ${day}. Every run turned the tests green.`;
const s = (ms: number) => Math.round(ms / 1000);
const fastest = raceTapes[0];
const slowest = raceTapes.at(-1)!;
export const raceFinding = { fastest: fastest.agent, fastestS: s(fastest.durationMs), slowest: slowest.agent, slowestS: s(slowest.durationMs) };
export const raceScaleMs = Math.ceil(slowest.durationMs / 5000) * 5000;
