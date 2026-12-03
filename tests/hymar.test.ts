// DES-023 §3 Hymar, the stage 2 boss of `ninja-stage2-2` (shared/sim/frostWorld.ts). Fairness in the style of the crab boss tests
// (tests/sim.test.ts "fairness constraints"): every warning gives a mobile-reaction-sized window, every move has a way out that a
// player on foot can reach in time, the drawn shapes are the hit shapes, and a bot beats the stage. Numbers are team B placeholders.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { FrostWorld } from '../shared/sim/frostWorld.ts';
import { InputLog, quantize, BTN, type TickInput } from '../shared/sim/input.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { HYMAR, NINJA, TICK, type AttackDef } from '../shared/data/tuning.ts';
import { NINJA_STAGE2_FROST_RULESET, tuningHash } from '../shared/sim/ruleset.ts';
import type { SimEvent, Telegraph } from '../shared/sim/world.ts';
import { Bot } from './bot.ts';

const A = HYMAR.attacks, REACT = 0.25, SPEED = NINJA.speed, PAD = NINJA.radius * 0.5;
const ALL: AttackDef[] = Object.values(A);
const NONE = quantize(0, 0, 0);

/** a frost world in the boss fight, intro done, the boss about to choose: `id` forced, boss and player where given */
function fight(id: string, bx: number, bz: number, px: number, pz: number, seed = 1) {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'boss' }, NINJA_STAGE2_FROST_RULESET) as FrostWorld;
  w.player.x = 2; w.player.z = -80; // inside the trigger
  for (let i = 0; i < 60 && w.boss.state !== 'approach'; i++) w.step(NONE);
  expect(w.bossStarted).toBe(true);
  const b = w.boss; b.x = bx; b.z = bz; b.state = 'approach'; b.st = TICK * 0.5;
  w.player.x = px; w.player.z = pz; w.bossNext = id;
  const ev = w.step(NONE);
  expect(b.atk).toBe(id);
  return { w, ev };
}
const run = (w: FrostWorld, n: number, inp: TickInput | ((i: number) => TickInput) = NONE) => {
  const ev: SimEvent[] = [];
  for (let i = 0; i < n && !w.finished; i++) ev.push(...w.step(typeof inp === 'function' ? inp(i) : inp));
  return ev;
};
const hurtBy = (w: FrostWorld, ev: SimEvent[]) => ev.filter((e) => e.t === 'hit' && !e.byPlayer).map((e) => ({ amount: (e as { amount: number }).amount }));
const stick = (dx: number, dz: number) => { const l = Math.hypot(dx, dz); return quantize(dx / l, dz / l, 0); };

describe('Hymar warnings fit the mobile reaction budget', () => {
  it('every warning is at least 0.65 s', () => {
    for (const a of ALL) expect(a.windup, a.id).toBeGreaterThanOrEqual(0.65);
    expect(HYMAR.storm.stagger).toBeGreaterThan(0); // later storm rings only warn longer
  });
  it('the slide line is drawn as wide as the body that hits', () => {
    expect(A.glacier_slide.w! / 2).toBeGreaterThanOrEqual(HYMAR.radius + NINJA.radius - 0.01);
    expect(A.glacier_slide.heavy).toBe(true);
  });
  it('the boss is named on the HP bar and the hash covers its numbers', () => {
    const w = createWorld(1, undefined, NINJA_STAGE2_FROST_RULESET) as FrostWorld;
    expect(w).toBeInstanceOf(FrostWorld);
    expect(w.bossNameTh()).toBe('ไฮมาร์ ยักษ์หัวใจเยือกแข็ง');
    expect(w.boss.maxHp).toBe(HYMAR.maxHp);
    expect(tuningHash(NINJA_STAGE2_FROST_RULESET)).toMatch(/^[0-9a-f]{16}$/);
  });
});

describe('every move has a way out on foot (worst spot, reaction 0.25 s, no dodge)', () => {
  const walk = (windup: number) => SPEED * (windup - REACT);
  it('S1: out of the fist circle, then back into the middle of the spike ring', () => {
    expect(A.glacier_slam.r + PAD).toBeLessThanOrEqual(walk(A.glacier_slam.windup));
    // the ring's inner edge is the circle's edge: whoever just stepped out of the circle steps back in
    expect(A.glacier_spikes.ri).toBe(A.glacier_slam.r);
    const band = A.glacier_spikes.r - A.glacier_spikes.ri!;
    expect(band / 2 + PAD).toBeLessThanOrEqual(walk(A.glacier_spikes.windup));
  });
  it('S2: from any spot in the fan the nearest safe spot (a gap, the side, behind) is in reach', () => {
    const c = HYMAR.lanceCos, s = HYMAR.lanceSin, hw = A.ice_lances.w! / 2 + PAD, L = A.ice_lances.r;
    const dirs = [[0, 1], [s, c], [-s, c]];
    const inside = (x: number, z: number) => dirs.some(([dx, dz]) => { const al = x * dx + z * dz, pe = Math.abs(x * dz - z * dx); return al >= -PAD && al <= L + PAD && pe <= hw; });
    let worst = 0;
    for (let z = HYMAR.radius + NINJA.radius; z <= L; z += 0.25) for (let x = -6; x <= 6; x += 0.25) {
      if (!inside(x, z)) continue;
      let best = Infinity; // nearest outside point on a 5 cm grid around it
      for (let r = 0.05; r < 6 && best === Infinity; r += 0.05) for (let k = 0; k < 48; k++) { const a = (k / 48) * Math.PI * 2, qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r; if (Math.hypot(qx, qz) >= HYMAR.radius + NINJA.radius && !inside(qx, qz)) { best = r; break; } }
      worst = Math.max(worst, best);
    }
    expect(worst).toBeLessThanOrEqual(walk(A.ice_lances.windup));
  });
  it('S3: a side step clears the slide line', () => {
    expect(A.glacier_slide.w! / 2 + PAD).toBeLessThanOrEqual(walk(A.glacier_slide.windup));
  });
  it('S4: each storm ring is crossed (or its gap reached) in time, and the ring next to the boss leaves room to stand and hit', () => {
    expect(HYMAR.storm.band / 2 + PAD).toBeLessThanOrEqual(walk(A.shard_storm.windup));
    expect(HYMAR.storm.r0 - PAD).toBeGreaterThan(HYMAR.radius + NINJA.radius + 0.3);
    const reach = Math.max(...NINJA.combo.steps.map((s) => s.range)) + HYMAR.radius; // melee reaches the heart from the safe ring
    expect(reach).toBeGreaterThan(HYMAR.radius + NINJA.radius + 0.3);
  });
});

describe('S1 glacier slam', () => {
  it('a player who stands still in front takes the fists and the spikes', () => {
    const { w } = fight('glacier_slam', 2, -90, 2, -85);
    const t = w.tele.find((x) => x.atk.id === 'glacier_slam')!;
    expect(w.insideTele(t, w.player.x, w.player.z, PAD)).toBe(true);
    const hits = hurtBy(w, run(w, 70));
    expect(hits.map((h) => h.amount)).toEqual([A.glacier_slam.dmg, A.glacier_spikes.dmg]);
  });
  it('out of the circle, then back to its middle before the ring: no damage', () => {
    const { w } = fight('glacier_slam', 2, -90, 2, -85);
    const circle = w.tele.find((x) => x.atk.id === 'glacier_slam')!;
    const ev = run(w, 60, () => {
      const ring = w.tele.find((x) => x.atk.id === 'glacier_spikes');
      if (!ring) return w.insideTele(circle, w.player.x, w.player.z, 0.4) ? stick(0, 1) : NONE; // step out (+z, away from the boss)
      return w.insideTele(ring, w.player.x, w.player.z, 0.4) ? stick(ring.x - w.player.x, ring.z - w.player.z) : NONE; // back to the middle
    });
    expect(hurtBy(w, ev)).toEqual([]);
    expect(ev.some((e) => e.t === 'telegraph')).toBe(true);
  });
  it('the spike ring is centred on the fist circle and its middle is safe', () => {
    const { w } = fight('glacier_slam', 2, -90, 2, -80);
    const c = w.tele.find((x) => x.atk.id === 'glacier_slam')!;
    run(w, Math.ceil(A.glacier_slam.windup / TICK) + 1);
    const r = w.tele.find((x) => x.atk.id === 'glacier_spikes')!;
    expect([r.x, r.z, r.shape, r.ri, r.r]).toEqual([c.x, c.z, 'ring', A.glacier_spikes.ri, A.glacier_spikes.r]);
    expect(w.insideTele(r, r.x, r.z, PAD)).toBe(false);
    expect(w.insideTele(r, r.x + 3.7, r.z, PAD)).toBe(true);
  });
});

describe('S2 ice lances', () => {
  /** after the lances are aimed: a spot between the centre lance and one side lance, `d` m from the boss */
  const between = (w: FrostWorld, d: number) => {
    const b = w.boss, c = 0.976296, s = 0.21644; // half of 25 degrees
    w.player.x = b.x + (b.dx * c - b.dz * s) * d; w.player.z = b.z + (b.dx * s + b.dz * c) * d;
  };
  it('three lines in a fan aimed at the player; the gap between them is safe', () => {
    const { w } = fight('ice_lances', 2, -90, 2, -80);
    const ls = w.tele.filter((x) => x.atk.id === 'ice_lances');
    expect(ls.length).toBe(3);
    expect(new Set(ls.map((l) => l.group)).size).toBe(1);
    expect(ls.some((l) => w.insideTele(l, w.player.x, w.player.z, PAD))).toBe(true); // the centre lance is on the player
    between(w, 9);
    expect(ls.some((l) => w.insideTele(l, w.player.x, w.player.z, PAD))).toBe(false);
    expect(hurtBy(w, run(w, 45))).toEqual([]);
  });
  it('where two lances overlap the player is hit once', () => {
    const { w } = fight('ice_lances', 2, -90, 2, -80);
    between(w, 3);
    const ls = w.tele.filter((x) => x.atk.id === 'ice_lances');
    expect(ls.filter((l) => w.insideTele(l, w.player.x, w.player.z, PAD)).length).toBe(2);
    expect(hurtBy(w, run(w, 45)).map((h) => h.amount)).toEqual([A.ice_lances.dmg]);
  });
});

describe('S3 glacier slide and the pillars', () => {
  it('lured into a pillar: the pillar breaks, the boss is stunned exactly 78 ticks, the meter fills by 2, hits do x1.5', () => {
    const pl = { x: 8.5, z: -80 }, bx = 2, bz = -86.5, L = Math.hypot(pl.x - bx, pl.z - bz), ux = (pl.x - bx) / L, uz = (pl.z - bz) / L;
    const { w } = fight('glacier_slide', bx, bz, pl.x - ux * 1.6, pl.z - uz * 1.6);
    const meter = w.ns.meter;
    const ev = run(w, 60, (i) => (i < 16 ? stick(uz, -ux) : NONE)); // side step off the line
    expect(hurtBy(w, ev)).toEqual([]);
    expect(ev.some((e) => e.t === 'pillar-break' && e.i === 1)).toBe(true);
    expect(ev.some((e) => e.t === 'stun' && e.long)).toBe(true);
    expect(w.pillars[1].alive).toBe(false);
    expect(w.ns.meter).toBe(meter + NINJA.meter.pillar);
    // the whole stun window: from the tick of the stun event to the first tick out of it
    const w2 = fight('glacier_slide', bx, bz, pl.x - ux * 1.6, pl.z - uz * 1.6).w;
    let at = -1, ticks = 0, dealt = 0;
    for (let i = 0; i < 200; i++) {
      const e = w2.step(i < 16 ? stick(uz, -ux) : at >= 0 && ticks === 3 ? quantize(0, 0, BTN.ATTACK) : NONE);
      if (e.some((x) => x.t === 'stun')) at = w2.tick;
      for (const h of e) if (h.t === 'hit' && h.byPlayer) dealt = h.amount;
      if (at >= 0 && w2.boss.state === 'stunned') ticks++;
      if (at >= 0 && w2.boss.state !== 'stunned') break;
    }
    expect(dealt).toBe(Math.floor(NINJA.combo.steps[0].dmg * NINJA.bossStunMul)); // a hit on the stunned boss: x1.5
    expect(ticks).toBe(HYMAR.stunPillarTicks);
  });
  it('a slide that misses stops at the wall with a short stun; standing on the line is one hit', () => {
    const { w } = fight('glacier_slide', 2, -90, 2, -84);
    const ev = run(w, 80);
    expect(hurtBy(w, ev).map((h) => h.amount)).toEqual([A.glacier_slide.dmg]);
    expect(ev.some((e) => e.t === 'stun' && !e.long)).toBe(true);
    expect(w.pillars.every((p) => p.alive)).toBe(true);
  });
});

describe('S4 shard storm', () => {
  it('rings go out one after another, each with a gap that turns (a spiral); the gaps are safe', () => {
    const { w } = fight('shard_storm', 2, -86, 2, -80);
    const rs = w.tele.filter((x) => x.atk.id === 'shard_storm').sort((a, b) => a.t - b.t);
    expect(rs.length).toBe(HYMAR.storm.rings);
    rs.forEach((r, k) => {
      expect(r.ri).toBeCloseTo(HYMAR.storm.r0 + k * HYMAR.storm.band, 6);
      expect(r.r - r.ri!).toBeCloseTo(HYMAR.storm.band, 6);
      const mid = (r.ri! + r.r) / 2;
      expect(w.insideTele(r, r.x + r.gap!.dx * mid, r.z + r.gap!.dz * mid, PAD)).toBe(false);
      expect(w.insideTele(r, r.x - r.gap!.dx * mid, r.z - r.gap!.dz * mid, PAD)).toBe(true);
      if (k) { const p = rs[k - 1]; expect(r.total - p.total).toBeCloseTo(HYMAR.storm.stagger, 6); expect(r.gap!.dx * p.gap!.dx + r.gap!.dz * p.gap!.dz).toBeCloseTo(HYMAR.storm.turnCos, 5); }
    });
    // the first gap is never on the player's line
    const g0 = rs[0].gap!, toP = [(w.player.x - rs[0].x), (w.player.z - rs[0].z)], l = Math.hypot(toP[0], toP[1]);
    expect(Math.abs((g0.dx * toP[0] + g0.dz * toP[1]) / l)).toBeLessThan(0.05);
  });
  it('standing in the first ring gap takes no damage; standing close to the boss takes none and the open heart takes x1.5', () => {
    const a = fight('shard_storm', 2, -86, 2, -80).w;
    const r0 = a.tele.filter((x) => x.atk.id === 'shard_storm').sort((x, y) => x.t - y.t)[0], mid = (r0.ri! + r0.r) / 2;
    a.player.x = r0.x + r0.gap!.dx * mid; a.player.z = r0.z + r0.gap!.dz * mid;
    expect(hurtBy(a, run(a, Math.ceil(A.shard_storm.windup / TICK) + 2))).toEqual([]);
    const b = fight('shard_storm', 2, -86, 2, -83.2).w;
    expect(b.heartOpen()).toBe(true);
    const ev = run(b, 6, (i) => (i === 0 ? quantize(0, 0, BTN.ATTACK) : NONE)); // combo step 1 (10) on the open heart
    expect(ev.filter((e) => e.t === 'hit' && e.byPlayer).map((e) => (e as { amount: number }).amount)).toEqual([Math.floor(NINJA.combo.steps[0].dmg * HYMAR.heartMul)]);
    expect(hurtBy(b, run(b, 90))).toEqual([]);
    expect(b.heartOpen()).toBe(false);
  });
});

describe('phase 2 at 50%', () => {
  it('every phase-2 warning is still at least 0.65 s, and the follow-up slide warns longer', () => {
    for (const a of ALL) if (a.id !== 'heart_avalanche') expect(a.windup * HYMAR.windupMulP2, a.id).toBeGreaterThanOrEqual(0.65);
    expect(HYMAR.followSlideWindup).toBeGreaterThan(A.glacier_slide.windup);
    expect(HYMAR.roar).toBeGreaterThanOrEqual(2); expect(HYMAR.roar).toBeLessThanOrEqual(3); // DES-023: a short 2-3 s scene
  });
  it('the change is a short roar: no boss warning, no damage to a player standing right by it; pillars regrow; smaller', () => {
    const { w } = fight('glacier_slam', 2, -88, 2, -84);
    w.pillars[0].alive = false;
    w.boss.hp = Math.floor(w.boss.maxHp * 0.49);
    const ev: SimEvent[] = [];
    for (let i = 0; i < 120 && w.phase === 1; i++) ev.push(...w.step(NONE));
    expect(w.phase).toBe(2);
    expect(ev.some((e) => e.t === 'boss-phase')).toBe(true);
    expect(ev.some((e) => e.t === 'pillars-regrow')).toBe(true);
    expect(w.pillars.every((p) => p.alive)).toBe(true);
    expect(w.boss.state).toBe('roar'); expect(w.boss.r).toBe(HYMAR.radiusP2);
    expect(w.tele.filter((t) => t.owner === w.boss.id)).toEqual([]);
    w.player.x = w.boss.x; w.player.z = w.boss.z + w.boss.r + NINJA.radius + 0.05; // right against it
    const hp = w.player.hp; let roarTicks = 0;
    while (w.boss.state === 'roar') { const e = w.step(NONE); roarTicks++; expect(hurtBy(w, e)).toEqual([]); expect(w.tele.filter((t) => t.owner === w.boss.id)).toEqual([]); }
    expect(w.player.hp).toBe(hp);
    expect(roarTicks).toBeGreaterThanOrEqual(Math.floor(HYMAR.roar / TICK) - 2);
  });
});

describe('S5 ice starfall', () => {
  const starfall = (seed = 1) => { const r = fight('ice_starfall', 2, -90, 2, -84, seed); r.w.phase = 2; return r.w; };
  it('meteors are warned one by one, every 15 ticks, the first on the player; where comes from the tick, not the rng', () => {
    const w = starfall(), rng0 = JSON.stringify(w.rng);
    const seen: { tick: number; x: number; z: number }[] = w.tele.filter((t) => t.atk.id === 'ice_starfall').map((t) => ({ tick: w.tick, x: t.x, z: t.z }));
    expect(seen.length).toBe(1);
    expect([seen[0].x, seen[0].z]).toEqual([w.player.x, w.player.z]); // the first one is on the player
    for (let i = 0; i < 120; i++) { w.step(NONE); for (const t of w.tele) if (t.atk.id === 'ice_starfall' && !seen.some((q) => q.x === t.x && q.z === t.z && Math.abs(q.tick - w.tick) < 40)) seen.push({ tick: w.tick, x: t.x, z: t.z }); w.player.hp = w.player.maxHp; }
    expect(seen.length).toBe(HYMAR.starfall.count);
    for (let k = 1; k < seen.length; k++) expect(seen[k].tick - seen[k - 1].tick).toBe(HYMAR.starfall.everyTicks);
    expect(JSON.stringify(w.rng)).toBe(rng0); // S5 draws nothing from the rng
    // the same tick and the same player spot give the same meteors: two worlds, other seeds
    const a = starfall(3), b = starfall(4);
    a.tick = b.tick; a.hy.starAt = b.hy.starAt = 0; a.hy.starK = b.hy.starK = 1; a.player.x = b.player.x; a.player.z = b.player.z;
    a.tele = []; b.tele = [];
    a.step(NONE); b.step(NONE);
    expect(a.tele.map((t) => [t.x, t.z])).toEqual(b.tele.map((t) => [t.x, t.z]));
  });
  it('a player who steps out of each warning (0.25 s reaction, no dodge) takes no meteor, and the boss pants after the last', () => {
    for (const seed of [1, 2, 3, 4]) {
      const w = starfall(seed); let delay = 0;
      const ev = run(w, 150, () => {
        const near = w.tele.filter((t) => t.atk.id === 'ice_starfall' && t.total - t.t >= REACT && w.insideTele(t, w.player.x, w.player.z, 0.35));
        delay++; if (!near.length) return NONE;
        let mx = 0, mz = 0; for (const t of near) { const d = Math.hypot(w.player.x - t.x, w.player.z - t.z) || 1; mx += (w.player.x - t.x) / d; mz += (w.player.z - t.z) / d; }
        return Math.hypot(mx, mz) > 1e-6 ? stick(mx, mz) : stick(1, 0);
      });
      expect(ev.filter((e) => e.t === 'hit' && !e.byPlayer && w.ps.cause?.attackId === 'ice_starfall'), `seed ${seed}`).toEqual([]);
      void delay;
    }
    const w = starfall(); let panted = false;
    for (let i = 0; i < 200 && !panted; i++) { w.step(NONE); w.player.hp = w.player.maxHp; if (w.boss.state === 'recover' && w.boss.atk === 'ice_starfall') panted = true; }
    expect(panted).toBe(true);
    expect(w.boss.st).toBeGreaterThan(HYMAR.recover.ice_starfall - 0.1); // the 1 s window
  });
});

describe('the ult "หัวใจหิมะถล่ม" at 25%', () => {
  /** phase 2, HP under 25%, the boss ends a move now: the ult starts; returns the world when its warning is up */
  const ult = (bx = 6, bz = -84, seed = 1) => {
    const { w } = fight('glacier_slam', bx, bz, 2, -78, seed);
    w.phase = 2; w.boss.hp = Math.floor(w.boss.maxHp * 0.24); w.boss.r = HYMAR.radiusP2;
    w.pillars[2].alive = false; // a broken pillar stands again for the ult
    const ev: SimEvent[] = [];
    for (let i = 0; i < 200 && !w.tele.some((t) => t.atk.id === 'heart_avalanche'); i++) { ev.push(...w.step(NONE)); w.player.hp = w.player.maxHp; }
    return { w, ev, t: w.tele.find((t) => t.atk.id === 'heart_avalanche')! };
  };
  it('the boss rises to the middle; the whole platform is warned (heavy, i-frames do not help) except a safe disc behind each of the 4 pillars', () => {
    const { w, ev, t } = ult();
    const c = w.level.walkable.find((s) => s.id === 'arena')! as { x: number; z: number; r: number };
    expect(t).toBeTruthy();
    expect([w.boss.x, w.boss.z]).toEqual([c.x, c.z]);
    expect(ev.some((e) => e.t === 'pillars-regrow')).toBe(true);
    expect(w.pillars.every((p) => p.alive)).toBe(true);
    expect(t.shape).toBe('arena'); expect(t.atk.heavy).toBe(true); expect(t.atk.pierce).toBe(true);
    expect(t.r).toBeGreaterThanOrEqual(c.r);
    expect(t.safe!.length).toBe(4);
    for (let i = 0; i < 4; i++) { // each safe disc is right behind its pillar (seen from the boss) and a player can stand in it
      const pl = w.level.pillars[i], s = t.safe![i];
      expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeGreaterThan(Math.hypot(pl.x - c.x, pl.z - c.z));
      expect(Math.hypot(s.x - pl.x, s.z - pl.z)).toBeCloseTo(HYMAR.ult.safeBehind, 6);
      expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeLessThan(c.r - NINJA.radius);
      expect(w.insideTele(t, s.x, s.z, PAD)).toBe(false);
    }
    expect(w.insideTele(t, c.x + 4, c.z, PAD)).toBe(true);
    expect(w.insideTele(t, c.x, c.z + c.r - 0.5, PAD)).toBe(true);
    expect(A.heart_avalanche.windup).toBeGreaterThanOrEqual(2.5);
  });
  it('a dodge at the last moment outside the safe discs does not help', () => {
    const { w } = ult();
    w.player.x = 2; w.player.z = -78; const hp = w.player.hp;
    const ev = run(w, Math.ceil(A.heart_avalanche.windup / TICK) + 4, () => (w.tele.some((t) => t.atk.id === 'heart_avalanche' && t.t < 0.2 && t.t > 0.1) ? quantize(1, 0, BTN.DODGE) : NONE));
    expect(hurtBy(w, ev).map((h) => h.amount)).toEqual([A.heart_avalanche.dmg]);
    expect(w.player.hp).toBe(hp - A.heart_avalanche.dmg);
  });
  it('from every spot of the platform a player who runs (0.25 s reaction, no dodge) to the nearest safe disc is not hit', () => {
    let tried = 0;
    for (let gx = -9; gx <= 9; gx += 1.5) for (let gz = -9; gz <= 9; gz += 1.5) {
      const { w, t } = ult();
      const c = w.level.walkable.find((s) => s.id === 'arena')! as { x: number; z: number; r: number };
      const x = c.x + gx, z = c.z + gz;
      if (Math.hypot(gx, gz) > c.r - NINJA.radius || Math.hypot(gx, gz) < w.boss.r + NINJA.radius + 0.1) continue;
      if (w.pillars.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + NINJA.radius)) continue;
      tried++;
      w.player.x = x; w.player.z = z;
      let waited = 0;
      const ev = run(w, Math.ceil(A.heart_avalanche.windup / TICK) + 3, () => {
        if (waited++ < REACT / TICK) return NONE;
        let best = t.safe![0], bd = Infinity;
        for (const s of t.safe!) { const d = Math.hypot(s.x - w.player.x, s.z - w.player.z); if (d < bd) { bd = d; best = s; } }
        if (bd < 0.5) return NONE;
        let ux = (best.x - w.player.x) / bd, uz = (best.z - w.player.z) / bd;
        for (const p of w.pillars) { // round the pillar in the way
          const px = p.x - w.player.x, pz = p.z - w.player.z, al = px * ux + pz * uz, pe = px * -uz + pz * ux;
          if (al > 0 && al < bd && Math.abs(pe) < p.r + 0.9) { const sd = pe > 0 ? -1 : 1, wx = p.x - uz * sd * (p.r + 1.3), wz = p.z + ux * sd * (p.r + 1.3), l = Math.hypot(wx - w.player.x, wz - w.player.z); ux = (wx - w.player.x) / l; uz = (wz - w.player.z) / l; }
        }
        return quantize(ux, uz, 0);
      });
      expect(hurtBy(w, ev), `from ${gx},${gz}`).toEqual([]);
    }
    expect(tried).toBeGreaterThan(80);
  });
  it('after it every pillar breaks, the boss is stunned 150 ticks, and it never comes again', () => {
    const { w } = ult();
    const s = w.tele.find((t) => t.atk.id === 'heart_avalanche')!.safe![1];
    w.player.x = s.x; w.player.z = s.z;
    const ev: SimEvent[] = []; let stun = 0, seen = false;
    for (let i = 0; i < 400; i++) { const e = w.step(NONE); ev.push(...e); w.player.hp = w.player.maxHp; if (w.boss.state === 'stunned') { stun++; seen = true; } else if (seen) break; }
    expect(ev.filter((e) => e.t === 'pillar-break').length).toBe(4);
    expect(w.pillars.every((p) => !p.alive)).toBe(true);
    expect(stun).toBe(HYMAR.ult.stunTicks);
    expect(w.hy.ultDone).toBe(true);
    for (let i = 0; i < 30 * 40; i++) { w.step(NONE); w.player.hp = w.player.maxHp; expect(w.boss.state.startsWith('ult')).toBe(false); }
    expect(w.pillars.every((p) => !p.alive)).toBe(true); // no pillar to lure into for the rest of the fight
  });
});

describe('the fight as a whole', () => {
  it('a player who stands still loses and gets the move and a tip', () => {
    const w = createWorld(7, { dodgeCdTicks: 17, start: 'boss' }, NINJA_STAGE2_FROST_RULESET) as FrostWorld;
    w.player.x = 2; w.player.z = -80;
    let cause: { attackTh: string; tipTh: string; enemyTh: string } | null = null;
    for (let i = 0; i < 30 * 180 && !cause; i++) for (const e of w.step(NONE)) if (e.t === 'player-down') cause = e.cause;
    expect(cause).toBeTruthy();
    expect(cause!.enemyTh).toBe(HYMAR.nameTh);
    expect(ALL.map((a) => a.nameTh)).toContain(cause!.attackTh);
    expect(cause!.tipTh.length).toBeGreaterThan(10);
  });
  it('the scripted player beats Hymar on several seeds and two reaction speeds, from the start and from the spring', () => {
    for (const start of ['normal', 'boss'] as const) for (const [seed, skill] of [[1, 1], [2, 0.6], [3, 1], [4, 0.6]] as const) {
      const w = createWorld(seed, { dodgeCdTicks: 17, start }, NINJA_STAGE2_FROST_RULESET) as FrostWorld, bot = new Bot(skill);
      while (!w.finished && w.tick < 30 * 60 * 10) w.step(bot.think(w));
      expect(w.victory, `${start} seed ${seed} skill ${skill}`).toBe(true);
    }
  });
  it('the server replay of a bot run gives the same summary (deterministic)', () => {
    const w = createWorld(5, { dodgeCdTicks: 17, start: 'boss' }, NINJA_STAGE2_FROST_RULESET) as FrostWorld, bot = new Bot(0.8), log = new InputLog();
    while (!w.finished && w.tick < 30 * 60 * 6) { const i = bot.think(w); log.push(i); w.step(i); }
    const v = replayRun(5, log.data, undefined, { dodgeCdTicks: 17, start: 'boss' }, NINJA_STAGE2_FROST_RULESET);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(w.summary());
  });
});

// keep the Telegraph type import used (the extra fields are part of the contract the renderer reads)
export type { Telegraph };
