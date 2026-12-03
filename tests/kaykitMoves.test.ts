import { describe, it, expect } from 'vitest';
import { AnimationClip } from 'three';
import { KIT, PLAYER_PICKS, SLOT_TEXT, partTime, movePartsAt, toBlend, type Part } from '../src/exp/kaykit.ts';
import { NINJA } from '../shared/data/tuning.ts';
import { classNumbers } from '../shared/sim/ninjaClass.ts';
import { FPS } from '../src/seyrin/spec.ts';

// DES-021 option A: the KayKit adventurers draw their own moves, but every impact pose must be on screen on Seyrin's sim tick
// (animPlan.ts: "a hit marker n is on screen on the sim's hit tick"). The sim is not touched.
// DES-035: each look plays its class's sim ticks
const hitsOf = (who: string): Record<string, readonly number[]> => { const C = classNumbers(who.toLowerCase()); return {
  attack_01: [C.combo[0].hit], attack_02: [C.combo[1].hit], attack_03: [C.combo[2].hit],
  skill_echo_needle: [NINJA.needle.releaseTick], skill_chime_storm: [C.storm.spawnTick], skill_resonant_knot: [C.knot.hit],
  ult_lumen_loom: NINJA.loom.hits,
}; };
const parts = (m: Part | readonly Part[]): readonly Part[] => (Array.isArray(m) ? m : [m as Part]);

describe('KayKit moves per character (DES-021 option A)', () => {
  it('every impact pose is pinned to one of the sim ticks of its slot, and shown on that tick', () => {
    for (const [who, kit] of Object.entries(KIT)) for (const [slot, m] of Object.entries(kit)) {
      const HITS = hitsOf(who);
      for (const p of parts(m)) {
        if (p.hit === undefined) continue;
        expect(HITS[slot], `${who}.${slot}`).toBeDefined();
        expect(HITS[slot], `${who}.${slot} hit ${p.hit}`).toContain(p.hit);
        expect(partTime(p, p.hit, 10), `${who}.${slot}`).toBeCloseTo(p.at!, 12);
        expect(partTime(p, p.hit + 1, 10), `${who}.${slot} held one tick`).toBeCloseTo(p.at!, 12);
      }
    }
  });
  it('the multi-hit ult shows an impact pose on each of its three sim hits', () => {
    for (const [who, kit] of Object.entries(KIT)) {
      const ps = parts(kit.ult_lumen_loom).filter((p) => p.hit !== undefined);
      if (ps.length < 2) continue; // a looping / casting ult has no single impact pose
      for (const p of ps) {
        const at = movePartsAt(kit.ult_lumen_loom, p.hit!);
        expect(at.length, `${who} hit ${p.hit} is one part, not a blend`).toBe(1);
        expect(at[0][0]).toBe(p);
      }
    }
  });
  it('no clip runs faster than 2.4x real time before its impact, and none runs backwards', () => {
    for (const kit of Object.values(KIT)) for (const m of Object.values(kit)) for (const p of parts(m)) {
      let last = -Infinity;
      for (let k = p.k0 ?? 0; k <= 33; k += 0.25) { const t = partTime(p, k, 99); expect(t).toBeGreaterThanOrEqual(last - 1e-12); last = t; }
      if (p.hit === undefined || p.at === undefined) continue;
      const from = partTime(p, p.k0 ?? 0, 99), span = (p.hit - (p.k0 ?? 0)) / FPS;
      if (span > 0) expect((p.at - from) / span).toBeLessThanOrEqual(2.4 + 1e-9);
    }
  });
  it('a clip that does not loop stops on its last frame', () => {
    expect(partTime({ clip: 'x', hit: 5, at: 0.4 }, 200, 1.0)).toBeLessThan(1.0);
    expect(partTime({ clip: 'x', speed: 2 }, 200, 1.0)).toBeLessThan(1.0);
    expect(partTime({ clip: 'x', speed: 2, loop: true }, 60, 1.0)).toBeCloseTo(4, 12);
  });
  it('a later part takes over within one tick', () => {
    const m = [{ clip: 'a', hit: 5, at: 0.4 }, { clip: 'b', k0: 12, hit: 15, at: 0.3 }] as const;
    expect(movePartsAt(m, 11.9).map(([p, w]) => [p.clip, w])).toEqual([['a', 1]]);
    const mid = movePartsAt(m, 12.5).map(([p, w]) => [p.clip, w]);
    expect(mid).toEqual([['a', 0.5], ['b', 0.5]]);
    expect(movePartsAt(m, 13).map(([p, w]) => [p.clip, w])).toEqual([['b', 1]]);
  });
  it('the chime storm draws its own move although the plan plays it on skill_echo_needle', () => {
    const clips = new Map([['Melee_1H_Attack_Jump_Chop', new AnimationClip('Melee_1H_Attack_Jump_Chop', 1.333, [])], ['Melee_Block_Attack', new AnimationClip('Melee_Block_Attack', 1.067, [])]]);
    const storm = toBlend([{ clip: 'skill_echo_needle', time: 10 / FPS, weight: 1, act: 'chime_storm' }], 'Knight', clips);
    expect([...storm.keys()]).toEqual(['Melee_1H_Attack_Jump_Chop']);
    expect(storm.get('Melee_1H_Attack_Jump_Chop')![0] * 1.333).toBeCloseTo(0.73, 9);
    const needle = toBlend([{ clip: 'skill_echo_needle', time: 5 / FPS, weight: 1, act: 'echo_needle' }], 'Knight', clips);
    expect([...needle.keys()]).toEqual(['Melee_Block_Attack']);
  });
  it('without the ranged clip file the ranged characters fall back to the shared melee moves', () => {
    const clips = new Map([['Throw', new AnimationClip('Throw', 1.367, [])]]);
    const b = toBlend([{ clip: 'skill_echo_needle', time: 5 / FPS, weight: 1, act: 'echo_needle' }], 'Ranger', clips);
    expect([...b.keys()]).toEqual(['Throw']);
  });
  it('every pick has a weapon and four skill names, and the slot texts cover the four slots', () => {
    for (const p of PLAYER_PICKS) { expect(p.weapon.length).toBeGreaterThan(0); expect(p.skills.every((s) => s.length > 0)).toBe(true); }
    expect(SLOT_TEXT.length).toBe(4);
    expect(new Set(PLAYER_PICKS.map((p) => p.id)).size).toBe(PLAYER_PICKS.length);
  });
});
