// Rock shatter VFX (owner 2026-12-04): the pool never leaks, the tiers make what they say, the palette never touches the warning
// colours, the picture is a pure function of the sim facts, and each burst comes from a real ground hit. Picture code only.
import { describe, it, expect } from 'vitest';
import {
  RockBurstCore, Pool, ROCK_BURST, THEMES, pieceAt, materialOf, playerBursts, fieldBursts, bossBursts, pillarBursts, wallBursts, themeFor,
  type RockSink, type Tier, type ThemeId, type SpriteKind, type Piece,
} from '../src/render/rockBurst.ts';
import { NINJA, NINJA_SKILL_AIM } from '../shared/data/tuning.ts';

// the reserved warning hues guard the other VFX tests use (fxV2.test.ts): no hue in the warm band 320..50 deg, no near #FF7A1A / #FF3355
function warmHex(h: number): boolean {
  const r = ((h >> 16) & 255) / 255, g = ((h >> 8) & 255) / 255, b = (h & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (r > 0.9 && b < 0.45 && g < 0.6) return true;
  if (mx <= 0 || d / mx < 0.15) return false;
  let hue = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hue *= 60; if (hue < 0) hue += 360;
  return hue >= 320 || hue <= 50;
}

class Rec implements RockSink {
  pieces: { pool: string; x: number; y: number; z: number; s: number; color: number }[] = [];
  sprites: { kind: SpriteKind; a: number; w: number; color: number; y: number }[] = [];
  piece(pool: 'rock' | 'bit', x: number, y: number, z: number, sx: number, sy: number, sz: number, _rx: number, _ry: number, _rz: number, color: number) { this.pieces.push({ pool, x, y, z, s: Math.max(sx, sy, sz), color }); }
  sprite(kind: SpriteKind, _v: number, _x: number, y: number, _z: number, w: number, _h: number, _rot: number, a: number, color: number) { this.sprites.push({ kind, a, w, color, y }); }
}
const TIERS: Tier[] = ['low', 'medium', 'high'];
const poolsOk = (c: RockBurstCore) => { for (const p of [c.pools.rock, c.pools.bit, c.pools.sprite]) expect(p.live + p.freeCount).toBe(p.cap); };

describe('rock burst: colours', () => {
  it('no theme colour is a warm hue or near the reserved #FF7A1A / #FF3355', () => {
    for (const [id, t] of Object.entries(THEMES)) {
      for (const c of [...t.stone, ...t.crystal, t.dust, t.crack, t.rubble]) expect(warmHex(c), `${id} #${c.toString(16)}`).toBe(false);
    }
    expect(warmHex(0xff7a1a)).toBe(true); expect(warmHex(0xff3355)).toBe(true); // the guard itself catches them
  });
  it('every colour a draw sends comes from the stage theme', () => {
    for (const th of Object.keys(THEMES) as ThemeId[]) {
      const c = new RockBurstCore(th, 'high'), rec = new Rec(), T = THEMES[th], ok = new Set([...T.stone, ...T.crystal, T.dust, T.crack, T.rubble]);
      c.burst({ x: 0, z: 0, r: 2, crystal: 0.5 }, 10);
      for (let t = 10; t < 60; t += 3) c.draw(t, rec);
      for (const p of rec.pieces) expect(ok.has(p.color)).toBe(true);
      for (const s of rec.sprites) expect(ok.has(s.color)).toBe(true);
    }
  });
});

describe('rock burst: pool', () => {
  it('every piece goes back to its pool when its life ends (no leak), across many bursts', () => {
    for (const tier of TIERS) {
      const c = new RockBurstCore('meadow', tier), rec = new Rec();
      for (let i = 0; i < 40; i++) { c.burst({ x: i % 5, z: 0, r: 0.5 + (i % 4), crystal: (i % 3) / 2 }, i * 2); c.draw(i * 2, rec); poolsOk(c); }
      c.draw(80 + 200, rec);
      expect(c.pools.rock.live + c.pools.bit.live + c.pools.sprite.live).toBe(0);
      expect(c.pools.bit.freeCount).toBe(ROCK_BURST.caps[tier].bit);
      expect(c.pools.sprite.freeCount).toBe(ROCK_BURST.caps[tier].sprite);
      expect(c.last).toMatchObject({ rock: 0, bit: 0, sprite: 0 });
    }
  });
  it('a full pool lends its oldest piece and never grows past its cap', () => {
    const c = new RockBurstCore('meadow', 'medium'), rec = new Rec();
    for (let i = 0; i < 30; i++) c.burst({ x: 0, z: 0, r: 4 }, 100);
    c.draw(104, rec);
    expect(c.pools.bit.live).toBe(ROCK_BURST.caps.medium.bit);
    expect(c.pools.bit.lent).toBeGreaterThan(0);
    expect(rec.pieces.filter((p) => p.pool === 'rock').length).toBeLessThanOrEqual(ROCK_BURST.caps.medium.rock);
    expect(rec.pieces.filter((p) => p.pool === 'bit').length).toBeLessThanOrEqual(ROCK_BURST.caps.medium.bit);
    expect(rec.sprites.length).toBeLessThanOrEqual(ROCK_BURST.caps.medium.sprite);
    poolsOk(c);
  });
  it('the generic pool hands out each slot once and takes it back once', () => {
    const p = new Pool(3, (i) => ({ live: false, t0: 0, idx: i }));
    const a = p.take()!, b = p.take()!;
    expect(p.live).toBe(2); p.release(a); p.release(a); expect(p.live).toBe(1); expect(p.freeCount).toBe(2);
    const c = p.take()!, d = p.take()!; b.t0 = 2; c.t0 = 5; d.t0 = 7;
    const lent = p.take()!; expect(lent).toBe(b); expect(p.lent).toBe(1); expect(p.live).toBe(3);
    p.clear(); expect(p.live).toBe(0); expect(new Pool(0, (i) => ({ live: false, t0: 0, idx: i })).take()).toBeNull();
  });
  it('a tier change rebuilds the pools at the new sizes, empty', () => {
    const c = new RockBurstCore('meadow', 'high'); c.burst({ x: 0, z: 0, r: 2 }, 0);
    c.setTier('low'); expect(c.pools.rock.cap).toBe(0); expect(c.pools.bit.live).toBe(0); expect(c.pools.bit.cap).toBe(ROCK_BURST.caps.low.bit);
  });
});

describe('rock burst: counts per tier', () => {
  it('Low < Medium < High for the same burst; Low draws no kit rocks and no pebbles', () => {
    const made: Record<Tier, number> = { low: 0, medium: 0, high: 0 };
    for (const tier of TIERS) {
      const c = new RockBurstCore('meadow', tier), rec = new Rec();
      c.burst({ x: 0, z: 0, r: 1.5, crystal: 0.3 }, 0); c.draw(4, rec);
      made[tier] = rec.pieces.length + rec.sprites.length;
      if (tier === 'low') { expect(rec.pieces.some((p) => p.pool === 'rock')).toBe(false); expect(c.counts(1.5).pebble).toBe(0); }
      else expect(rec.pieces.some((p) => p.pool === 'rock')).toBe(true);
    }
    expect(made.low).toBeLessThan(made.medium); expect(made.medium).toBeLessThan(made.high);
    expect(new RockBurstCore('meadow', 'medium').counts(1.5)).toEqual({ ...ROCK_BURST.per.medium, flare: 0, glow: 0 }); // flare / glow: DES-045 ice only
  });
  it('a bigger area throws more and larger pieces, within the scale bounds', () => {
    const c = new RockBurstCore('meadow', 'high');
    const small = c.counts(0.5), big = c.counts(4.6);
    expect(big.chunk).toBeGreaterThan(small.chunk); expect(big.pebble).toBeGreaterThan(small.pebble);
    expect(c.counts(100).chunk).toBe(Math.round(ROCK_BURST.per.high.chunk * ROCK_BURST.scale[1]));
    const size = (r: number) => { const k = new RockBurstCore('meadow', 'high'), rec = new Rec(); k.burst({ x: 0, z: 0, r }, 0); k.draw(3, rec); return Math.max(...rec.pieces.map((p) => p.s)); };
    expect(size(3)).toBeGreaterThan(size(0.6));
  });
  it('pieces land inside (about) the area the sim hit, and come to rest on the ground', () => {
    for (const r of [0.8, 1.6, 3.6]) {
      const c = new RockBurstCore('meadow', 'high'); c.burst({ x: 2, z: -3, r, crystal: 0.5 }, 0);
      for (const p of [...c.pools.rock.items, ...c.pools.bit.items].filter((q) => q.live) as Piece[]) {
        const end = pieceAt(p, 10);
        expect(end.rest).toBe(true); expect(end.y).toBeCloseTo(p.h, 6);
        expect(Math.hypot(end.x - 2, end.z + 3)).toBeLessThanOrEqual(r * 1.25 + 0.05);
      }
    }
  });
  it('sprites stay in 0..1 alpha, the crack lies on the ground, nothing is drawn before its tick', () => {
    const c = new RockBurstCore('frost', 'medium'), rec = new Rec(); c.burst({ x: 0, z: 0, r: 2 }, 50);
    c.draw(49, rec); expect(rec.pieces.length + rec.sprites.length).toBe(0);
    for (let t = 50; t < 100; t++) c.draw(t, rec);
    for (const s of rec.sprites) { expect(s.a).toBeGreaterThanOrEqual(0); expect(s.a).toBeLessThanOrEqual(1); if (s.kind === 'crack') expect(s.y).toBeLessThan(0.1); }
  });
});

describe('rock burst: a pure picture', () => {
  it('the same facts draw the same frame (replay / frozen QA frame)', () => {
    const run = () => { const c = new RockBurstCore('windleaf', 'medium'), rec = new Rec(); c.burst({ x: 1, z: 2, r: 1.4, dir: [0, 1], half: 1, crystal: 0.4 }, 30); c.burst({ x: -3, z: 0, r: 2.6, ri: 1.8 }, 33); c.draw(41.5, rec); return rec; };
    expect(run()).toEqual(run());
  });
});

describe('rock burst: what makes a burst', () => {
  const pulse = (kind: string, pulseIndex = 0) => ({ kind, pulseIndex, x: 0, z: 0, fx: 0, fz: 1, tick: 120 });
  it("the knight's judgement cut lands ahead, inside the knot's real cone", () => {
    const [b] = playerBursts('knight', pulse('resonant_knot'), true);
    expect(b.z).toBeGreaterThan(0); expect(b.z + b.r).toBeLessThanOrEqual(NINJA.knot.range + 0.01); expect(b.x).toBe(0);
    expect(playerBursts(null, pulse('resonant_knot'), true)).toEqual(playerBursts('knight', pulse('resonant_knot'), true));
  });
  it('only the ult pulse that lands on the ground throws rock (knight: the last jump chop)', () => {
    expect(playerBursts('knight', pulse('lumen_loom', 0), true)).toEqual([]);
    expect(playerBursts('knight', pulse('lumen_loom', NINJA.loom.hits.length - 1), true)).toHaveLength(1);
    expect(playerBursts('mage', pulse('lumen_loom', NINJA.loom.hits.length - 1), true)).toHaveLength(2);
  });
  it('DES-040: where the ult is a burst round a point (ultRing), the rock lands round that point, inside ultR, every class', () => {
    const last = NINJA.loom.hits.length - 1;
    for (const who of ['knight', 'barbarian', 'mage', 'ranger']) {
      const bs = playerBursts(who, { ...pulse('lumen_loom', last), x: 5, z: -3 }, true, true);
      expect(bs.length, who).toBeGreaterThan(0);
      for (const b of bs) expect(Math.hypot(b.x - 5, b.z + 3) + b.r, who).toBeLessThanOrEqual(NINJA_SKILL_AIM.ultR + 0.01);
      for (const b of bs) expect(b.dir, who).toBeUndefined(); // all round, not a cone
    }
    expect(playerBursts('knight', pulse('lumen_loom', last), true, false)).toEqual(playerBursts('knight', pulse('lumen_loom', last), true)); // old rulesets: the cone as before
  });
  it('classes with no ground strike throw nothing; the spin slash never does', () => {
    for (const k of ['resonant_knot', 'lumen_loom', 'chime_storm']) for (const who of ['rogue', 'rogue_hooded']) expect(playerBursts(who, pulse(k, 2), true)).toEqual([]);
    for (const who of ['knight', 'barbarian', 'mage', 'ranger']) expect(playerBursts(who, pulse('spin_slash'), true)).toEqual([]);
    expect(playerBursts('ranger', pulse('resonant_knot'), true)).toEqual([]);
  });
  it('the field burst is the knight’s only, and field pulses only kick dust for the barbarian / ranger', () => {
    expect(fieldBursts('knight', 1, 2)).toHaveLength(1); expect(fieldBursts('mage', 1, 2)).toEqual([]);
    const [b] = playerBursts('ranger', pulse('chime_storm', 3), true);
    expect(b.chunks).toBe(false); expect(Math.hypot(b.x, b.z)).toBeLessThanOrEqual(NINJA.storm.radius);
    expect(playerBursts('mage', pulse('chime_storm', 3), true)).toEqual([]);
  });
  it('boss moves: the slam throws from the boss edge, the spike ring leaves its safe gap empty, unknown moves throw nothing', () => {
    const slam = bossBursts({ atk: 'slam', shape: 'circle', x: 0, z: 0, dx: 0, dz: 1, r: 4.6, cos: 1 }, 1.9, 10);
    expect(slam).toHaveLength(1); expect(slam[0].ri).toBeGreaterThan(1.5); expect(slam[0].r).toBeLessThan(4.6);
    const spikes = bossBursts({ atk: 'glacier_spikes', shape: 'ring', x: 0, z: 0, dx: 0, dz: 1, r: 5, ri: 2.4, cos: 1, gap: { dx: 0, dz: 1, cos: 0.866 } }, 1.9, 10);
    expect(spikes.length).toBeGreaterThan(0); expect(spikes.length).toBeLessThan(6);
    for (const s of spikes) expect(s.z / Math.hypot(s.x, s.z)).toBeLessThan(0.866);
    expect(bossBursts({ atk: 'ice_lances', shape: 'line', x: 0, z: 0, dx: 0, dz: 1, r: 14, cos: 1 }, 1.9, 1)).toEqual([]);
    expect(bossBursts({ atk: 'sweep', shape: 'cone', x: 0, z: 0, dx: 0, dz: 1, r: 5.2, cos: 0.5 }, 1.9, 1).every((b) => b.chunks === false)).toBe(true);
    expect(pillarBursts(3, 4, [1, 0])[0]).toMatchObject({ x: 3, z: 4 });
    expect(wallBursts(0, 0, 1, 0, 2)[0].x).toBe(2);
  });
  it('the material a sound follows: ice on the frost stage, crystal when crystal is at least half, stone otherwise', () => {
    expect(materialOf('frost', { x: 0, z: 0, r: 1 })).toBe('ice');
    expect(materialOf('meadow', { x: 0, z: 0, r: 1, crystal: 0.75 })).toBe('crystal');
    expect(materialOf('meadow', { x: 0, z: 0, r: 1, crystal: 0.45 })).toBe('stone');
    expect(materialOf('windleaf', { x: 0, z: 0, r: 1 })).toBe('stone');
  });
  it('stage themes: frost = ice, windleaf / stage 5 = moss, stages 3-4 = sandstone, everything else = meadow', () => {
    expect(themeFor('ninja-stage2-2')).toBe('frost'); expect(themeFor('ninja-stage2-1')).toBe('windleaf'); expect(themeFor('ninja-stage5-1')).toBe('windleaf');
    expect(themeFor('ninja-stage3-1')).toBe('canyon'); expect(themeFor('ninja-roam-1')).toBe('meadow'); expect(themeFor('anything')).toBe('meadow');
  });
});
