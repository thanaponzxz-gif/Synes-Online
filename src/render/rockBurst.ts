// Rock shatter where skills land (owner 2026-12-04: "อยากให้มีเอฟเฟคหินแตกกระจายบริเวณที่สกิล"; the stage-1 boss concept sheet:
// a charge into a stone pillar throws grey blocks and dust, the shell breaker throws cyan crystal shards and grey rocks outward).
// Stone (crystal where the stage has it, ice on the frost stage) bursts out of the ground with a dust / snow puff, small pebbles
// bounce, and a short-lived crack shows on the ground.
// Picture only (ADR-002): it reads what the sim already sent (attack pulses, field spawns, telegraphs that ran out, pillar breaks)
// and never answers. Pure: no engine, no DOM, no Math.random, no Date. Where a piece goes is a hash of (burst id, piece index) and
// where it is now a closed form of its age in sim ticks, so a replay or a frozen QA frame draws the same picture.
// Pooled: three fixed pools (kit-rock chunks, small bits, sprites); a piece goes back to its pool the frame its life ends, and a
// full pool lends its oldest piece. Sizes, counts, times and colours are team B's choices (ADR-020), listed for team A's retro
// review in docs/HANDOFF.md. #FF7A1A / #FF3355 are never used (tests/rockBurst.test.ts guards the whole palette).
import { NINJA, NINJA_SKILL_AIM } from '../../shared/data/tuning.ts';

export type Tier = 'low' | 'medium' | 'high';
export type ThemeId = 'meadow' | 'frost' | 'windleaf' | 'canyon';
export type PoolId = 'rock' | 'bit' | 'sprite';
export type PieceKind = 'chunk' | 'shard' | 'pebble';
/** flare / glow: DES-045's ice core and soft glow (only with the DES-045 recipe) */
export type SpriteKind = 'puff' | 'crack' | 'rubble' | 'flare' | 'glow';

/** sRGB hex colours per stage theme (the stage's designer picks per theme, ADR-022; these are team B's picks until then) */
export interface Theme { stone: readonly number[]; crystal: readonly number[]; dust: number; crack: number; rubble: number }
export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  // stage 1 meadow: the kit's lavender-grey stone, lumen / lumen-white / violet crystal, pale grey dust, dark violet-grey cracks
  meadow: { stone: [0xc9c5d8, 0xa9a5bb, 0xdcd8e6, 0x8f8ba3], crystal: [0x5cf2e6, 0xc6faf6, 0xa78bfa], dust: 0xd6d6dc, crack: 0x47435a, rubble: 0x6f6b80 },
  // stage 2 frost lake: mid ice-blue blocks and shards (near-white ice vanished on the pale ice floor), snow puffs, blue-grey cracks
  frost: { stone: [0x8cc0e0, 0x6aa6cf, 0xb3dcf2, 0x5a92bd], crystal: [0x5cf2e6, 0x8fd3f4, 0x6aa6cf], dust: 0xf4f9ff, crack: 0x3f6f93, rubble: 0x7aaed2 },
  // windleaf forest: moss-grey stone
  windleaf: { stone: [0xaab4a2, 0x8e9a86, 0xc2c9b8], crystal: [0x5cf2e6, 0xc6faf6, 0xa78bfa], dust: 0xd2d6c8, crack: 0x45483f, rubble: 0x6b7462 },
  // graybox stages 3-4 (canyon / bell town): pale sandstone, kept under 15% saturation so it never reads as a warm hue
  canyon: { stone: [0xc9c2b6, 0xa9a196, 0xdcd6cc], crystal: [0x5cf2e6, 0xc6faf6, 0xa78bfa], dust: 0xdcd7ce, crack: 0x4f4a46, rubble: 0x8a8378 },
};

/** team B numbers (ADR-020). r = the area radius (m) the sim really hits; counts and sizes follow it. Times in sim ticks (30 Hz). */
export const ROCK_BURST = {
  /** m/s² of the picture: a little heavier than real so a burst settles in ~0.6 s */
  gravity: 14,
  /** pool sizes per tier. Low draws no kit rocks: its chunks are big bits (one draw call less) */
  caps: { low: { rock: 0, bit: 32, sprite: 10 }, medium: { rock: 20, bit: 56, sprite: 24 }, high: { rock: 28, bit: 80, sprite: 32 } } as Record<Tier, Record<PoolId, number>>,
  /** pieces of one burst at the unit radius, before the radius scale */
  per: {
    low: { chunk: 3, shard: 2, pebble: 0, puff: 1, crack: 1, rubble: 0 },
    medium: { chunk: 6, shard: 4, pebble: 8, puff: 2, crack: 1, rubble: 1 },
    high: { chunk: 8, shard: 5, pebble: 12, puff: 3, crack: 1, rubble: 1 },
  } as Record<Tier, Record<PieceKind | SpriteKind, number>>,
  unitR: 1.5, scale: [0.6, 1.8] as const,
  /** size (m, largest side), up speed (m/s), life (ticks), restitution, horizontal kept per bounce, bounces, spin (rad/s) */
  chunk: { size: [0.42, 0.72], up: [4.0, 6.0], life: 40, e: 0.22, f: 0.45, bounces: 1, spin: 5 },
  shard: { size: [0.45, 0.85], up: [4.6, 6.4], life: 36, e: 0.25, f: 0.5, bounces: 1, spin: 4 },
  pebble: { size: [0.1, 0.18], up: [3.0, 5.0], life: 30, e: 0.45, f: 0.6, bounces: 2, spin: 9 },
  /** last share of a piece's life in which it shrinks and sinks into the ground (the instances have no opacity of their own) */
  fade: 0.3,
  /** where pieces start (share of r) and how far they fly out (share of r) */
  start: [0.12, 0.45] as const, reach: { chunk: [0.22, 0.45], shard: [0.2, 0.4], pebble: [0.3, 0.55] } as Record<PieceKind, readonly [number, number]>,
  /** the last pieces leave this many ticks after the impact (a ragged burst, not one pop) */
  stagger: 2,
  /** sprites: size as a share of r (diameter), life in ticks, peak alpha */
  puff: { size: [0.55, 1.15], rise: 0.55, life: 26, alpha: 0.5, y: 0.3, spread: 0.45 },
  crack: { size: 1.7, life: 46, alpha: 0.85, hold: 0.55, grow: 3, y: 0.045 },
  rubble: { size: 1.35, life: 38, alpha: 0.55, y: 0.04 },
  /** instance colours are capped so a lit piece stays under the bloom threshold (no extra bloom, DES-007 §3.4) */
  litMax: 0.78,
} as const;

/** DES-045 §2 (team A, owner approved 2026-12-07), the rock / ice row, on every tier: 3 stone + 2 shards (the old meshes) that live 24
 *  ticks, the shards lumen / lumen-white / violet; one smoke_07 (grey, lumen-white on ice) Ø28 px 12 ticks .18; the spark_02 crack (dark
 *  grey, violet on ice) Ø36 px 24 ticks .45; dirt_01 on Medium / High only Ø28 px 18 ticks .2; ice only: a lumen-white flare Ø8 px 2 ticks
 *  .65 and a lumen glow Ø24 px 3 ticks .12. Medium / High may add one smoke (§2). No separate sparks: the shards are them. Sizes in
 *  px are minimums on screen (rockBurstFx.ts), the metre sizes stay inside the sim's area. */
export const ROCK45 = {
  chunk: 3, shard: 2, life: 24,
  smoke: { life: 12, alpha: 0.18, px: 28, rock: 0xaab4a2, ice: 0xc6faf6 },
  crack: { life: 24, alpha: 0.45, px: 36, rock: 0x45483f, ice: 0xa78bfa },
  dirt: { life: 18, alpha: 0.2, px: 28 },
  flare: { life: 2, alpha: 0.65, px: 8, color: 0xc6faf6, y: 0.45, size: 0.3 },
  glow: { life: 3, alpha: 0.12, px: 24, color: 0x5cf2e6, y: 0.45, size: 0.9 },
  shardColors: [0x5cf2e6, 0xc6faf6, 0xa78bfa],
  /** min long side of a thrown piece on screen (px) */
  piecePx: 6,
} as const;

/** One burst: where, how big (the sim's real area), which way it throws, and what it is made of */
export interface BurstSpec {
  x: number; z: number;
  /** area radius (m) of what the sim really hit */
  r: number;
  /** ring burst: pieces start between ri and r (the slam's boss edge outward) */
  ri?: number;
  /** throw bias (unit vector) and the half-angle (rad) of the spread around it; none = all round */
  dir?: readonly [number, number]; half?: number;
  /** share of crystal shards among the big pieces (0 = stone only, 1 = crystal only) */
  crystal?: number;
  /** count multiplier (a light kick = 0.4); default 1 */
  amount?: number;
  /** false: no big chunks (dust and pebbles only) */
  chunks?: boolean;
  /** false: no ground crack / rubble */
  crack?: boolean;
  /** the crack is stretched this much along `dir` (a cleave) */
  stretch?: number;
  /** up-speed multiplier; default 1 */
  power?: number;
  /** false: the pieces only, no smoke / crack / dirt / flare sprite (DES-045 B18, team A 2026-12-09: on the fire ult's blows the fire
   *  draws the ground crack and the smoke goes first, so the rock adds no sprite layer there) */
  sprites?: boolean;
}

export interface Piece {
  live: boolean; idx: number; kind: PieceKind; t0: number; life: number;
  x: number; z: number; y0: number; h: number; vx: number; vz: number; vy: number; e: number; f: number; nb: number;
  sx: number; sy: number; sz: number; yaw: number; ax: number; az: number; spin: number; color: number;
}
export interface Sprite {
  live: boolean; idx: number; kind: SpriteKind; t0: number; life: number;
  x: number; z: number; size: number; stretch: number; rot: number; dx: number; dz: number; color: number; variant: number;
}

/** fixed-size pool: take() hands out a free slot, or lends the oldest live one when full; release() gives it back */
export class Pool<T extends { live: boolean; t0: number; idx: number }> {
  readonly items: T[]; readonly cap: number; private free: number[] = []; lent = 0;
  constructor(cap: number, make: (i: number) => T) {
    this.cap = cap;
    this.items = Array.from({ length: cap }, (_, i) => make(i));
    for (let i = cap - 1; i >= 0; i--) this.free.push(i);
  }
  get live() { return this.cap - this.free.length; }
  get freeCount() { return this.free.length; }
  take(): T | null {
    if (this.cap === 0) return null;
    const i = this.free.pop();
    if (i !== undefined) { const it = this.items[i]; it.live = true; return it; }
    let old = this.items[0];
    for (const it of this.items) if (it.t0 < old.t0) old = it;
    this.lent++;
    return old; // stays live, reused
  }
  release(it: T) { if (!it.live) return; it.live = false; this.free.push(it.idx); }
  clear() { for (const it of this.items) this.release(it); }
}

/** a fixed pseudo-random in [0, 1) from two integers (the same picture on every run) */
export function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x);
export const shrink = (u: number) => { const v = clamp(u, 0, 1); return 1 - v * v * (3 - 2 * v); };
const TAU = Math.PI * 2;

/** where a thrown piece is `a` seconds after it left: flight, bounces, then rest. moving = seconds it was in the air so far */
export function pieceAt(p: Piece, a: number, g = ROCK_BURST.gravity): { x: number; y: number; z: number; moving: number; rest: boolean } {
  let t = Math.max(0, a), x = p.x, z = p.z, y = p.y0, vx = p.vx, vz = p.vz, vy = p.vy, moving = 0;
  for (let seg = 0; seg <= p.nb; seg++) {
    const T = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * (y - p.h)))) / g;
    if (t < T) return { x: x + vx * t, y: y + vy * t - 0.5 * g * t * t, z: z + vz * t, moving: moving + t, rest: false };
    t -= T; moving += T; x += vx * T; z += vz * T; y = p.h;
    vy = -(vy - g * T) * p.e; vx *= p.f; vz *= p.f;
  }
  return { x, y: p.h, z, moving, rest: true };
}

export interface RockSink {
  /** one kit-rock chunk (pool 'rock') or one bit (pool 'bit'): centre, size per axis (m), Euler XYZ, sRGB hex colour */
  piece(pool: 'rock' | 'bit', x: number, y: number, z: number, sx: number, sy: number, sz: number, rx: number, ry: number, rz: number, color: number): void;
  /** one sprite: flat on the ground (crack / rubble) or facing the camera (puff); w x h (m), turn (rad), alpha 0..1 */
  sprite(kind: SpriteKind, variant: number, x: number, y: number, z: number, w: number, h: number, rot: number, alpha: number, color: number): void;
}

export class RockBurstCore {
  tier: Tier; theme: Theme;
  /** prefers-reduced-motion: no pebbles and no tumbling (the chunks still break out and settle) */
  still = false;
  /** DES-045 §2: the rock / ice recipe (ROCK45) instead of the older counts, lives and sprites */
  fx45 = false;
  /** the frost stage: the burst is ice (DES-045 colours, flare and glow) */
  ice = false;
  pools!: { rock: Pool<Piece>; bit: Pool<Piece>; sprite: Pool<Sprite> };
  /** what the last draw made (QA) */
  last = { rock: 0, bit: 0, sprite: 0, bursts: 0 };
  private bursts = 0;
  /** bursts made since the page opened (QA) */
  get total() { return this.bursts; }
  constructor(theme: ThemeId, tier: Tier) { this.theme = THEMES[theme]; this.ice = theme === 'frost'; this.tier = tier; this.build(); }

  private build() {
    const C = ROCK_BURST.caps[this.tier];
    const piece = (i: number): Piece => ({ live: false, idx: i, kind: 'pebble', t0: -1e9, life: 1, x: 0, z: 0, y0: 0, h: 0, vx: 0, vz: 0, vy: 0, e: 0, f: 0, nb: 0, sx: 1, sy: 1, sz: 1, yaw: 0, ax: 0, az: 0, spin: 0, color: 0 });
    this.pools = {
      rock: new Pool<Piece>(C.rock, piece), bit: new Pool<Piece>(C.bit, piece),
      sprite: new Pool<Sprite>(C.sprite, (i) => ({ live: false, idx: i, kind: 'puff', t0: -1e9, life: 1, x: 0, z: 0, size: 1, stretch: 1, rot: 0, dx: 0, dz: 1, color: 0, variant: 0 })),
    };
  }
  /** a tier change (settings) starts with empty pools of the new sizes */
  setTier(tier: Tier) { if (tier !== this.tier) { this.tier = tier; this.build(); } }
  setTheme(theme: ThemeId) { this.theme = THEMES[theme]; this.ice = theme === 'frost'; }
  clear() { this.pools.rock.clear(); this.pools.bit.clear(); this.pools.sprite.clear(); }

  /** how many of each the tier makes for a burst of radius r (QA / tests) */
  counts(r: number, amount = 1): Record<PieceKind | SpriteKind, number> {
    if (this.fx45) { // DES-045 §2: 3 stone + 2 shards whatever the radius (a light kick: fewer), one smoke (+1 Medium / High), dirt on Medium / High
      const low = this.tier === 'low', a = Math.min(1, amount), ice = this.ice ? 1 : 0;
      // ice already stacks a flare and a glow over its centre: one smoke and no dirt there on every tier (at most 4 layers, §7)
      return { chunk: Math.round(ROCK45.chunk * a), shard: Math.round(ROCK45.shard * a), pebble: 0, puff: low || ice ? 1 : 2, crack: 1, rubble: low || ice ? 0 : 1, flare: ice, glow: ice };
    }
    const P = ROCK_BURST.per[this.tier], k = clamp(Math.sqrt(r / ROCK_BURST.unitR), ROCK_BURST.scale[0], ROCK_BURST.scale[1]) * amount;
    const n = (x: number) => Math.round(x * k);
    return { chunk: n(P.chunk), shard: n(P.shard), pebble: this.still ? 0 : n(P.pebble), puff: Math.max(P.puff ? 1 : 0, n(P.puff)), crack: P.crack, rubble: P.rubble, flare: 0, glow: 0 };
  }

  /** a burst that lands on render tick `tick` (the sim tick the impact was processed on) */
  burst(s: BurstSpec, tick: number): void {
    const id = (tick * 37 + this.bursts++) | 0, R = ROCK_BURST, T = this.theme, r = Math.max(0.3, s.r);
    const n = this.counts(r, s.amount ?? 1), cryst = clamp(s.crystal ?? 0, 0, 1), power = s.power ?? 1;
    if (s.sprites === false) n.puff = n.crack = n.rubble = n.flare = n.glow = 0;
    const sizeK = clamp(0.75 + 0.18 * r, 0.8, 1.45);
    const dirA = s.dir ? Math.atan2(s.dir[0], s.dir[1]) : 0, half = s.dir ? (s.half ?? Math.PI) : Math.PI;
    let j = 0;
    const throwOne = (kind: PieceKind, big: boolean) => {
      const D = R[kind], i = j++;
      const h0 = hash01(id, i * 8 + 1), h1 = hash01(id, i * 8 + 2), h2 = hash01(id, i * 8 + 3), h3 = hash01(id, i * 8 + 4), h4 = hash01(id, i * 8 + 5);
      const pool = big && kind === 'chunk' && this.pools.rock.cap > 0 ? this.pools.rock : this.pools.bit;
      const p = pool.take(); if (!p) return;
      const ang = dirA + (h0 * 2 - 1) * half;
      const r0 = s.ri !== undefined ? lerp(s.ri, lerp(s.ri, r, 0.55), h1) : r * lerp(R.start[0], R.start[1], h1);
      const reach = r * lerp(R.reach[kind][0], R.reach[kind][1], h2);
      const size = lerp(D.size[0], D.size[1], h3) * (kind === 'pebble' ? 1 : sizeK);
      const vy = lerp(D.up[0], D.up[1], h4) * power;
      const flight = (2 * vy) / R.gravity;
      const sa = Math.sin(ang), ca = Math.cos(ang);
      p.kind = kind; p.t0 = tick + Math.floor(hash01(id, i * 8 + 6) * (R.stagger + 1)); p.life = this.fx45 ? ROCK45.life : D.life;
      p.x = s.x + sa * r0; p.z = s.z + ca * r0;
      // a chunk / shard starts half in the ground and breaks out of it; a pebble starts on it
      const flat = kind === 'shard' ? 0.42 : kind === 'chunk' ? 0.62 : 0.7;
      p.sx = size * (kind === 'shard' ? 0.42 : 1); p.sy = size * (kind === 'shard' ? 1 : flat); p.sz = size * (kind === 'shard' ? 0.42 : 0.85 + 0.3 * h2);
      p.h = p.sy * 0.42; p.y0 = kind === 'pebble' ? p.h : -p.sy * 0.25;
      p.vx = (sa * reach) / flight; p.vz = (ca * reach) / flight; p.vy = vy;
      p.e = D.e; p.f = D.f; p.nb = D.bounces;
      p.yaw = h0 * TAU; p.ax = (hash01(id, i * 8 + 7) * 2 - 1); p.az = (h1 * 2 - 1); p.spin = D.spin * (0.6 + 0.8 * h3);
      const pal = kind === 'shard' ? (this.fx45 ? ROCK45.shardColors : T.crystal) : T.stone;
      p.color = pal[Math.floor(hash01(id, i * 8 + 8) * pal.length) % pal.length];
    };
    if (s.chunks !== false) {
      const big = n.chunk + n.shard, shards = this.fx45 ? n.shard : Math.round(big * cryst); // DES-045: always 3 stone + 2 shards
      for (let i = 0; i < big - shards; i++) throwOne('chunk', true);
      for (let i = 0; i < shards; i++) throwOne('shard', true);
    }
    for (let i = 0; i < n.pebble; i++) throwOne('pebble', false);
    // sprites: the crack and the rubble first (they lie on the ground), then the puffs
    const sp = (kind: SpriteKind, k: number, x: number, z: number, size: number, life: number, color: number) => {
      const q = this.pools.sprite.take(); if (!q) return;
      q.kind = kind; q.t0 = tick + (kind === 'puff' ? Math.floor(hash01(id, 900 + k) * 2) : 0); q.life = life; q.x = x; q.z = z; q.size = size;
      q.stretch = kind === 'puff' ? 1 : (s.stretch ?? 1); q.dx = s.dir?.[0] ?? 0; q.dz = s.dir?.[1] ?? 1;
      q.rot = hash01(id, 800 + k) * TAU; q.color = color; q.variant = hash01(id, 700 + k) < 0.5 ? 0 : 1;
    };
    const X = ROCK45, ice = this.ice && this.fx45;
    if (s.crack !== false) {
      for (let k = 0; k < n.crack; k++) sp('crack', k, s.x, s.z, r * R.crack.size, this.fx45 ? X.crack.life : R.crack.life, this.fx45 ? (ice ? X.crack.ice : X.crack.rock) : T.crack);
      for (let k = 0; k < n.rubble; k++) sp('rubble', 10 + k, s.x, s.z, r * R.rubble.size, this.fx45 ? X.dirt.life : R.rubble.life, T.rubble);
    }
    for (let k = 0; k < n.puff; k++) {
      const a = dirA + (hash01(id, 600 + k) * 2 - 1) * half, d = k === 0 ? 0 : r * R.puff.spread * (0.5 + 0.5 * hash01(id, 610 + k));
      const ox = s.ri !== undefined ? Math.sin(a) * lerp(s.ri, r, 0.4) : Math.sin(a) * d, oz = s.ri !== undefined ? Math.cos(a) * lerp(s.ri, r, 0.4) : Math.cos(a) * d;
      sp('puff', 20 + k, s.x + ox, s.z + oz, r, this.fx45 ? X.smoke.life : R.puff.life, this.fx45 ? (ice ? X.smoke.ice : X.smoke.rock) : T.dust);
    }
    // DES-045: ice only, a small flash and a soft glow over the impact (no core on stone)
    if (n.flare && s.chunks !== false) sp('flare', 40, s.x, s.z, X.flare.size, X.flare.life, X.flare.color);
    if (n.glow && s.chunks !== false) sp('glow', 41, s.x, s.z, X.glow.size, X.glow.life, X.glow.color);
  }

  /** gives back every piece whose life is over at render tick t */
  update(t: number) {
    for (const pool of [this.pools.rock, this.pools.bit] as const) for (const p of pool.items) if (p.live && t - p.t0 >= p.life) pool.release(p);
    for (const q of this.pools.sprite.items) if (q.live && t - q.t0 >= q.life) this.pools.sprite.release(q);
  }

  /** draws what is alive at render tick t (r = world.tick - 2 + alpha, the moment the view draws positions at) */
  draw(t: number, sink: RockSink) {
    this.update(t);
    const R = ROCK_BURST, out = { rock: 0, bit: 0, sprite: 0, bursts: this.bursts };
    for (const id of ['rock', 'bit'] as const) for (const p of this.pools[id].items) {
      if (!p.live) continue;
      const age = t - p.t0; if (age < 0) continue;
      const u = age / p.life, fade = u > 1 - R.fade ? (u - (1 - R.fade)) / R.fade : 0, k = shrink(fade);
      if (k <= 0.001) continue;
      const at = pieceAt(p, age / 30), rot = this.still ? 0 : at.moving * p.spin;
      // the size shrinks to nothing and the piece sinks by half its height while it fades
      sink.piece(id, at.x, at.y - p.sy * 0.5 * fade, at.z, p.sx * k, p.sy * k, p.sz * k, p.ax * rot, p.yaw, p.az * rot, p.color);
      out[id]++;
    }
    const X = ROCK45, air = (k: SpriteKind) => k === 'puff' || k === 'flare' || k === 'glow';
    for (const pass of [0, 1]) for (const q of this.pools.sprite.items) {
      if (!q.live || air(q.kind) !== (pass === 1)) continue;
      const age = t - q.t0; if (age < 0) continue;
      const u = clamp(age / q.life, 0, 1);
      if (q.kind === 'puff') {
        const P = R.puff, w = q.size * lerp(P.size[0], P.size[1], 1 - (1 - u) * (1 - u));
        const a = this.fx45 ? X.smoke.alpha * Math.min(1, (age + 1) / 2) * (1 - u) : P.alpha * Math.min(1, age / 2) * (1 - u * u);
        sink.sprite('puff', q.variant, q.x, P.y + P.rise * u + w * 0.25, q.z, w, w, q.rot + u * 0.6, a, q.color);
      } else if (q.kind === 'crack') {
        const C = R.crack, g = Math.min(1, age / C.grow), w = q.size * (0.7 + 0.3 * g);
        const a = (this.fx45 ? X.crack.alpha : C.alpha) * (u < C.hold ? 1 : 1 - (u - C.hold) / (1 - C.hold));
        const rot = q.stretch !== 1 ? Math.atan2(q.dx, q.dz) : q.rot;
        sink.sprite('crack', 0, q.x, C.y, q.z, w, w * q.stretch, rot, a, q.color);
      } else if (q.kind === 'rubble') {
        const B = R.rubble, a = this.fx45 ? X.dirt.alpha * Math.min(1, (age + 1) / 2) * (1 - u) : B.alpha * Math.min(1, age / 2) * (1 - u * u);
        sink.sprite('rubble', 0, q.x, B.y, q.z, q.size, q.size, q.rot, a, q.color);
      } else { // DES-045 ice: the flash and the glow, facing the camera over the impact, fading out within their life
        const L = q.kind === 'flare' ? X.flare : X.glow;
        sink.sprite(q.kind, 0, q.x, L.y, q.z, q.size, q.size, 0, L.alpha * (1 - u), q.color);
      }
      out.sprite++;
    }
    this.last = out;
  }
}

// ---------------------------------------------------------------- what makes a burst (pure mapping from sim facts to bursts)

/** for a sound (or anything else) that follows the bursts (owner 2026-12-04: rock sounds, the audio lane): what one burst is made of */
export type RockMaterial = 'stone' | 'crystal' | 'ice';
/** one burst as it starts: render tick, centre, radius (m, the sim's real area), material, whether big pieces fly (false = a dust /
 *  pebble kick), and where it came from (`skill:<look>:<action kind>:<pulse>`, `field:<look>`, `boss:<attack id>`, `pillar`, `wall`) */
export interface RockBurstEvent { tick: number; x: number; z: number; r: number; material: RockMaterial; heavy: boolean; source: string }
/** ice on the frost stage, crystal where crystal is at least half of the big pieces, stone otherwise */
export function materialOf(theme: ThemeId, s: BurstSpec): RockMaterial { return theme === 'frost' ? 'ice' : (s.crystal ?? 0) >= 0.5 ? 'crystal' : 'stone'; }

/** the stage theme of a ruleset id (shared/sim/ruleset.ts names); everything unknown is the meadow */
export function themeFor(ruleset: string): ThemeId {
  if (ruleset === 'ninja-stage2-2' || ruleset === 'ninja-stage2-3') return 'frost'; // (ninja-stage2-3: the same lake with DES-043 pack leaders)
  if (ruleset === 'ninja-stage2-1' || ruleset === 'ninja-stage5-1') return 'windleaf';
  if (ruleset === 'ninja-stage3-1' || ruleset === 'ninja-stage4-1') return 'canyon';
  return 'meadow';
}

export interface PulseFact { kind: string; pulseIndex: number; x: number; z: number; fx: number; fz: number; tick: number }
const ahead = (e: PulseFact, d: number): [number, number] => [e.x + e.fx * d, e.z + e.fz * d];

/** the player's ground-hitting skills, per class (`look` = the body's KayKit id; null = the placeholder, read as the knight).
 *  Picked from each class's clips and skill names (src/exp/kaykit.ts): only moves that strike or land on the ground. */
export function playerBursts(look: string | null, e: PulseFact, crystalStage: boolean, ultRing = false): BurstSpec[] {
  const who = look ?? 'knight', K = NINJA.knot, L = NINJA.loom, S = NINJA.storm, f: readonly [number, number] = [e.fx, e.fz];
  const cr = crystalStage ? 1 : 0, last = e.pulseIndex === L.hits.length - 1;
  // the knot's cone (range 3.2 m, 45° half-angle) is centred ~0.55 of its range ahead; the ult's (4.5 m, 60°) likewise
  const knotC = K.range * 0.55, knotR = K.range * 0.42, loomC = L.range * 0.5, loomR = L.range * 0.44;
  if (e.kind === 'resonant_knot') {
    if (who === 'knight') { const [x, z] = ahead(e, knotC); return [{ x, z, r: knotR, dir: f, half: 1.2, crystal: 0.2 * cr }]; } // ฟันตัดสิน: the blade hits the ground
    if (who === 'barbarian') { // ผ่าผลึก: the axe splits the ground along the cut (crystal comes out of it)
      const [x1, z1] = ahead(e, K.range * 0.35), [x2, z2] = ahead(e, K.range * 0.75);
      return [{ x: x1, z: z1, r: K.range * 0.3, dir: f, half: 1.0, crystal: 0.5 * cr, stretch: 1.8 }, { x: x2, z: z2, r: K.range * 0.36, dir: f, half: 0.9, crystal: 0.5 * cr, crack: false }];
    }
    if (who === 'mage') { const [x, z] = ahead(e, knotC); return [{ x, z, r: knotR * 0.9, crystal: 0.45 * cr, power: 1.15 }]; } // เสาแสง: the pillar breaks out of the ground
    return [];
  }
  if (e.kind === 'lumen_loom' && ultRing) { // DES-040 §3: on a skill-aim ruleset the ult is a burst round (e.x, e.z), all directions
    const R = NINJA_SKILL_AIM.ultR;
    if (who === 'knight' || who === 'ranger') return last ? [{ x: e.x, z: e.z, r: R * 0.5, crystal: 0.25 * cr, power: 1.1 }] : [];
    if (who === 'barbarian') return e.pulseIndex === 0 ? [{ x: e.x, z: e.z, r: 1.2, chunks: false, amount: 0.6 }] : last ? [{ x: e.x, z: e.z, r: R * 0.55, ri: 0.9, crystal: 0.3 * cr, power: 1.1 }] : [];
    if (who === 'mage') { // stars land round the point, the last pulse twice
      const out: BurstSpec[] = [], n = last ? 2 : 1, r = last ? 1.15 : 0.85;
      for (let i = 0; i < n; i++) { const a = hash01(e.tick, i * 3 + 1) * TAU, d = lerp(R * 0.2, R - r, hash01(e.tick, i * 3 + 2)); out.push({ x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, r, crystal: 0.5 * cr, power: 1.1 }); }
      return out;
    }
    return [];
  }
  if (e.kind === 'lumen_loom') {
    if (who === 'knight' && last) { const [x, z] = ahead(e, loomC); return [{ x, z, r: loomR, dir: f, half: 1.3, crystal: 0.25 * cr, power: 1.1 }]; } // ระฆังปราการ: the jump chop lands
    if (who === 'barbarian') return e.pulseIndex === 0 ? [{ x: e.x, z: e.z, r: 1.2, chunks: false, amount: 0.6 }] : last ? [{ x: e.x, z: e.z, r: L.range * 0.55, ri: 0.9, crystal: 0.3 * cr, power: 1.1 }] : []; // คำรามป่าลูเมน
    if (who === 'mage') { // คณะประสานดาว: stars land in the cone, the last pulse twice
      const out: BurstSpec[] = [], n = last ? 2 : 1;
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(e.fx, e.fz) + (hash01(e.tick, i * 3 + 1) * 2 - 1) * 0.7, d = lerp(L.range * 0.4, L.range * 0.85, hash01(e.tick, i * 3 + 2));
        out.push({ x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, r: last ? 1.15 : 0.85, crystal: 0.5 * cr, power: 1.1 });
      }
      return out;
    }
    if (who === 'ranger' && last) { const [x, z] = ahead(e, L.range * 0.78); return [{ x, z, r: 1.3, dir: f, half: 1.1, crystal: 0.2 * cr }]; } // สายศรดาวหาง: the comet lands
    return [];
  }
  if (e.kind === 'chime_storm') { // a field pulse: the axe storm / the arrow rain kicks up pebbles and dust inside the circle
    if (who !== 'barbarian' && who !== 'ranger') return [];
    const a = hash01(e.tick, 11) * TAU, d = S.radius * 0.7 * Math.sqrt(hash01(e.tick, 12));
    return [{ x: e.x + Math.sin(a) * d, z: e.z + Math.cos(a) * d, r: 0.7, chunks: false, crack: false, amount: 0.5 }];
  }
  return [];
}

/** the field-spawn moment of skill 3: the knight's jump chop sets the oath circle (the only class whose field starts with a slam) */
export function fieldBursts(look: string | null, x: number, z: number): BurstSpec[] {
  return (look ?? 'knight') === 'knight' ? [{ x, z, r: 1.1, amount: 0.8 }] : [];
}

export interface TeleFact { atk: string; shape: string; x: number; z: number; dx: number; dz: number; r: number; ri?: number; cos: number; gap?: { dx: number; dz: number; cos: number } }

/** a boss warning that really ran out (the attack landed). bossR = the boss body radius (the slam throws from its edge) */
export function bossBursts(t: TeleFact, bossR: number, tick: number): BurstSpec[] {
  switch (t.atk) {
    // stage-1 boss (sim kind prismback, drawn as the crab or Prismback): the concept sheet's five moves
    case 'slam': return [{ x: t.x, z: t.z, r: t.r * 0.78, ri: bossR * 0.95, crystal: 0.45, power: 1.15, amount: 1.25 }]; // Shell Breaker
    case 'shard': return [{ x: t.x, z: t.z, r: t.r, crystal: 0.75, power: 1.1 }]; // Prism Eruption
    case 'sweep': { // Claw Sweep: dust and pebbles where the claw scrapes the far edge of the fan
      const mid = Math.atan2(t.dx, t.dz), half = Math.acos(clamp(t.cos, -1, 1)), out: BurstSpec[] = [];
      for (let i = 0; i < 3; i++) { const a = mid - half + (2 * half * (i + 0.5)) / 3, d = t.r * 0.72; out.push({ x: t.x + Math.sin(a) * d, z: t.z + Math.cos(a) * d, r: 0.8, chunks: false, crack: false, dir: [Math.sin(a), Math.cos(a)], half: 1.2, amount: 0.7 }); }
      return out;
    }
    // Hymar (frost): ice blocks and snow where the blows land
    case 'glacier_slam': return [{ x: t.x, z: t.z, r: t.r * 0.85, crystal: 0.35, power: 1.1 }];
    case 'ice_starfall': return [{ x: t.x, z: t.z, r: t.r * 0.8, crystal: 0.5, power: 1.05 }];
    case 'heart_avalanche': return [{ x: t.x, z: t.z, r: 3.2, ri: bossR, crystal: 0.4, power: 1.2, amount: 1.3 }];
    case 'glacier_spikes': { // snow and ice bits along the spike ring, none in its safe gap
      const out: BurstSpec[] = [], n = 6, mid = ((t.ri ?? 0) + t.r) / 2;
      for (let i = 0; i < n; i++) {
        const a = ((i + hash01(tick, 5)) / n) * TAU, sx = Math.sin(a), cz = Math.cos(a);
        if (t.gap && t.gap.cos < 1 && sx * t.gap.dx + cz * t.gap.dz >= t.gap.cos) continue;
        out.push({ x: t.x + sx * mid, z: t.z + cz * mid, r: 0.7, chunks: false, crack: false, amount: 0.5 });
      }
      return out;
    }
  }
  return [];
}

/** a pillar the boss really broke by running into it (charge / slide): grey blocks and dust (Crystal Charge), crystal from the
 *  pillar itself; `dir` = the way the boss was going */
export function pillarBursts(x: number, z: number, dir: readonly [number, number] | null): BurstSpec[] {
  return [{ x, z, r: 1.6, dir: dir ?? undefined, half: dir ? 1.4 : undefined, crystal: 0.3, power: 1.2, amount: 1.2 }];
}

/** the boss stopped against a wall or at the end of its run without a pillar: a small dust kick at its front */
export function wallBursts(x: number, z: number, fx: number, fz: number, bossR: number): BurstSpec[] {
  return [{ x: x + fx * bossR, z: z + fz * bossR, r: 0.9, chunks: false, dir: [fx, fz], half: 1.3, amount: 0.8 }];
}
