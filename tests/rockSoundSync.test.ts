// PM merge guard (2026-12-04): the rock shatter sound (src/sound/lanePlan.ts, lane/audio-rock-amb) keeps its own copy of the rock
// burst triggers (src/render/rockBurst.ts, lane/rock-vfx) so it still plays with ?rock=0. This test keeps the two copies in step:
// a sound plays exactly when a burst is drawn, with the same area, and the mirrored ninja numbers equal the real tuning.
import { describe, it, expect } from 'vitest';
import { NINJA } from '../shared/data/tuning.ts';
import { playerBursts, fieldBursts, bossBursts, pillarBursts, wallBursts, type TeleFact } from '../src/render/rockBurst.ts';
import { playerHits, fieldHits, bossHits, pillarHits, wallHits, NINJA_REACH } from '../src/sound/lanePlan.ts';

const LOOKS = [null, 'knight', 'barbarian', 'mage', 'ranger', 'rogue'] as const;
const KINDS = ['resonant_knot', 'lumen_loom', 'chime_storm', 'swift_cut', 'dodge'] as const;
const BOSS_ATKS = ['slam', 'shard', 'sweep', 'charge', 'glacier_slam', 'ice_starfall', 'heart_avalanche', 'glacier_spikes', 'frost_breath', 'ult'] as const;

describe('rock sound follows the rock bursts', () => {
  it('mirrors the real ninja reach numbers', () => {
    expect(NINJA_REACH.knot).toBe(NINJA.knot.range);
    expect(NINJA_REACH.loom).toBe(NINJA.loom.range);
    expect(NINJA_REACH.loomHits).toBe(NINJA.loom.hits.length);
  });

  it('player skills: a sound exactly when a burst, same main area', () => {
    for (const look of LOOKS) for (const kind of KINDS) for (let pulseIndex = 0; pulseIndex < NINJA.loom.hits.length; pulseIndex++) {
      const e = { kind, pulseIndex, x: 4, z: -2, fx: 0.6, fz: 0.8, tick: 120 };
      const fx = playerBursts(look, e, true), snd = playerHits(look, e);
      const tag = `${look}/${kind}/${pulseIndex}`;
      expect(snd.length > 0, tag).toBe(fx.length > 0);
      // within 2% (the mage knot is 3.2 × 0.38 for the sound vs 3.2 × 0.42 × 0.9 for the burst: 1.216 vs 1.210 m, not audible)
      if (fx.length) { const a = Math.max(...snd.map((h) => h.r)), b = Math.max(...fx.map((s) => s.r)); expect(Math.abs(a - b) / b, tag).toBeLessThan(0.02); }
    }
  });

  it('skill 3 field, pillar break and wall stun match', () => {
    for (const look of LOOKS) expect(fieldHits(look, 1, 2).length > 0, String(look)).toBe(fieldBursts(look, 1, 2).length > 0);
    expect(pillarHits(1, 2).map((h) => h.r)).toEqual(pillarBursts(1, 2, null).map((b) => b.r));
    expect(wallHits(1, 2, 0, 1, 1.5).map((h) => [h.x, h.z, h.r])).toEqual(wallBursts(1, 2, 0, 1, 1.5).map((b) => [b.x, b.z, b.r]));
  });

  it('boss blows: a sound exactly when a burst', () => {
    for (const atk of BOSS_ATKS) {
      const t: TeleFact = { atk, shape: 'circle', x: 0, z: 0, dx: 0, dz: 1, r: 4, ri: 1.5, cos: 0.5 };
      expect(bossHits(t, 1.5).length > 0, atk).toBe(bossBursts(t, 1.5, 90).length > 0);
    }
  });
});
