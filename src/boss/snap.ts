// Reads what the boss clock needs from the world of the ruleset being played, after a sim step (DES-010 §3.3: from `world`,
// never from the shared ENEMIES table). Read-only.
import type { World } from '../../shared/sim/world.ts';
import type { BossSnap } from './bossClock.ts';

/** DES-023: the crab is the stand-in picture for Hymar (ninja-stage2-2) until the owner's model exists; its clips are picked by the
 *  nearest crab move (picture only; every other ruleset never sends these ids, so for them this is the identity) */
const STAND_IN: Record<string, string> = { glacier_slam: 'slam', glacier_spikes: 'slam', ice_lances: 'sweep', glacier_slide: 'charge', shard_storm: 'shard', ice_starfall: 'shard', heart_avalanche: 'shard', ice_prison: 'shard' };
const atkOf = (id: string) => STAND_IN[id] ?? id;
const stateOf = (s: string) => (s === 'ult_rise' || s === 'ult_cast' ? 'cast' : s === 'prison_leap' ? 'approach' : s); // (S6's leap back: walking)

export function snapBoss(w: World): BossSnap {
  const b = w.boss;
  return {
    tick: w.tick - 1, id: b.id, alive: b.alive, started: w.bossStarted, state: stateOf(b.state), st: b.st, atk: atkOf(b.atk), x: b.x, z: b.z,
    teles: w.tele.map((t) => ({ id: t.id, owner: t.owner, atk: atkOf(t.atk.id), shape: t.shape, t: t.t, total: t.total, x: t.x, z: t.z, dx: t.dx, dz: t.dz, r: t.r, w: t.w, cos: t.cos })),
  };
}
