// P-AB: the sim events of each in-game v2 effect, as the sim would send them (ticks, pulses, ranges from NINJA in tuning.ts,
// read-only; positions in lab space). Shared by the VFX lab (`?vfxlab=1`) and the unit tests. Engine-free. Not a rules test.
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA } from '../../shared/data/tuning.ts';

export const TARGET = 9001;
/** the target dummy, in lab space (the player stands at 0,0 facing +z; lab space is turned so +z points away from the camera) */
export const TX = 0.7, TZ = 2.3;
export type GameFx = 'combo' | 'finisher' | 'dodge' | 'skill1' | 'skill2' | 'skill3' | 'ult';
export const GAME: readonly GameFx[] = ['combo', 'finisher', 'dodge', 'skill1', 'skill2', 'skill3', 'ult'];

/** the sim events of one in-game effect, by tick (lab space). Ticks / pulses / ranges are NINJA's; positions are the lab's. */
export function script(fx: GameFx): { len: number; at: Map<number, SimEvent[]>; dodge: [number, number] | null } {
  const at = new Map<number, SimEvent[]>(), put = (k: number, e: SimEvent) => { (at.get(k) ?? at.set(k, []).get(k)!).push(e); };
  const start = (k: number, id: number, kind: 'attack' | 'dodge' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', step = 0) =>
    put(k, { t: 'action-start', id, kind, step, startTick: k, x: 0, z: 0, fx: 0, fz: 1 });
  const hit = (k: number, kind: 'attack' | 'echo_needle' | 'chime_storm' | 'resonant_knot' | 'lumen_loom', id: number, crit = false, pulseIndex = 0) =>
    put(k, { t: 'hit', target: TARGET, amount: 1, x: TX, z: TZ, crit, byPlayer: true, sourceActionId: id, sourceActionKind: kind, pulseIndex, counterApplied: false, targetStunnedAtHit: false, markConsumed: false });
  const C = NINJA.combo.steps;
  switch (fx) {
    case 'combo': { let k = 0; for (let i = 0; i < 3; i++) { start(k, 10 + i, 'attack', i); hit(k + C[i].hit, 'attack', 10 + i, false); k += C[i].end; } return { len: k + 22, at, dodge: null }; }
    case 'finisher': start(0, 20, 'attack', 2); hit(C[2].hit, 'attack', 20, true); return { len: 36, at, dodge: null };
    case 'dodge': start(2, 30, 'dodge'); put(2 + NINJA.dodge.lastPerfectTick, { t: 'perfect', x: 0, z: 0, dodgeId: 30 }); return { len: 40, at, dodge: [2, 2 + NINJA.dodge.lastMoveTick] };
    case 'skill1': {
      start(0, 40, 'echo_needle'); const rel = NINJA.needle.releaseTick;
      put(rel, { t: 'needle-spawn', id: 41, actionId: 40, tick: rel, x: 0, z: 0.5, dx: 0, dz: 1 });
      let z = 0.5, k = rel + 1; while (z < TZ - 0.3) { z += NINJA.needle.stepM; put(k, { t: 'needle-move', id: 41, x: 0, z: Math.min(z, TZ) }); k++; }
      hit(k, 'echo_needle', 40); put(k, { t: 'needle-despawn', id: 41, reason: 'hit' }); return { len: k + 26, at, dodge: null };
    }
    case 'skill2': {
      const S = NINJA.storm; start(0, 50, 'chime_storm'); put(S.spawnTick, { t: 'field-spawn', id: 51, actionId: 50, tick: S.spawnTick, x: 0, z: 0, r: S.radius });
      for (let j = 0; j < S.pulses; j++) { const k = S.spawnTick + S.firstPulse + S.every * j; put(k, { t: 'attack-pulse', actionId: 50, kind: 'chime_storm', pulseIndex: j, tick: k, x: 0, z: 0, fx: 0, fz: 0 }); hit(k, 'chime_storm', 50, false, j); }
      put(S.spawnTick + S.life, { t: 'field-end', id: 51, tick: S.spawnTick + S.life, reason: 'time' }); return { len: S.spawnTick + S.life + 16, at, dodge: null };
    }
    case 'skill3': { const K = NINJA.knot; start(0, 60, 'resonant_knot'); put(K.hit, { t: 'attack-pulse', actionId: 60, kind: 'resonant_knot', pulseIndex: 0, tick: K.hit, x: 0, z: 0, fx: 0, fz: 1 }); hit(K.hit, 'resonant_knot', 60, true); return { len: K.end + 30, at, dodge: null }; }
    case 'ult': {
      const L = NINJA.loom; start(0, 70, 'lumen_loom');
      L.hits.forEach((k, j) => { put(k, { t: 'attack-pulse', actionId: 70, kind: 'lumen_loom', pulseIndex: j, tick: k, x: 0, z: 0, fx: 0, fz: 1 }); hit(k, 'lumen_loom', 70, j === L.hits.length - 1, j); });
      return { len: L.hits[L.hits.length - 1] + 44, at, dodge: null };
    }
  }
}
