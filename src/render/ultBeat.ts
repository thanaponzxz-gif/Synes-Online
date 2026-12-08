// DES-041 §8 the long ult rain (owner 2026-12-08): its blows carry `beats` (how many the ult has). The older readers of the ult's three
// blows (rock bursts, the synth tones, the hit sparks) think in 0 / 1 / 2 = first / middle / the heavy last: this maps a beat to that.
import { NINJA } from '../../shared/data/tuning.ts';

/** a beat of the ult as one of its three classic blows: 0 = the first, 1 = any middle one, 2 = the heavy last (no `beats`: unchanged) */
export const ultBlow = (pulseIndex: number, beats?: number): number => (beats === undefined ? pulseIndex : pulseIndex === beats - 1 ? NINJA.loom.hits.length - 1 : pulseIndex === 0 ? 0 : 1);
