// DES-040 §1-2 (owner 2026-12-04 "ปรับสกิลอันติเป็นสายไฟเน้นสีแดง ให้ลูกลองเล่นลูกบอกสกิล3ยังโหดกว่าอีก"; "Use team picks"): the ult as a red
// fire. Team B design in team A's place (ADR-016, owner order); every value below is in docs/design/DES-040-ult-fire-skill-aim.md for team A.
// Picture only (ADR-002): it reads the sim's own events (the ult's start, its three blows, the enemies they hit, a cancel, a fall) and
// never writes the sim. No engine import: the three.js side is fireUltFx.ts, the tests read this file.
//
// SIZE (owner: "เราไม่ได้จะให้เต็มจอขนาดนั้น"): the fire stays inside the ult's real hit area: on a skill-aim ruleset a burst round the
// locked enemy (NINJA_SKILL_AIM.ultR = 4.5 m, the sim's own circle), on the older rulesets the sim's cone. No flame is drawn taller than
// ~5 m. The ult reads stronger than skill 3 through its timing (ultFeel.ts: push-in, hit-stop, a longer shake), and it lasts longer.
//
// THE COLOUR EXCEPTION (DES-040 §1.3): PROJECT_SYNES §2 keeps #FF7A1A / #FF3355 for attack warnings. The owner asked for red on the
// ult, so the fire is DARK red (the team's dark red / crimson, R <= 180) with a golden-yellow core, drawn with normal blending only (no
// additive light, no bloom), so no mix over any ground comes near a warning colour (tests/fireUlt.test.ts). Nothing lies flat on the
// ground: flames stand up from it, fireballs / smoke / the flash are in the air. The warnings draw over all of it and the fire fades
// inside a warning and round an enemy winding up (fireUltFx.ts).
//
// Timeline (ticks from the ult's start T; blows at T+6 / T+12 / T+18 from NINJA.loom.hits):
//   ignite  T .. T+14       flame tongues round the caster's feet
//   erupt   each blow       a ring of fire eruptions round the burst's centre at 1.2 / 2.3 / 3.3 m (a cone's rows on old rulesets) + a
//                           burst at the centre
//   ball    each blow       a fireball on every enemy the blow really hit
//   pillar  the heavy blow  a fire column on the centre (the locked enemy), a flash, rising embers
//   burn    after a blow    every eruption point keeps burning, until ~T+18+120..132, with dark smoke rising
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA } from '../../shared/data/tuning.ts';

/** sRGB hex (the team's colour study, 2026-12-04): blood / body / crimson = the flame, core = golden yellow, hot = the white-hot heart,
 *  smoke = near-black red. #FFC857 (palette gold) is not used in the fire: mixed with crimson it comes within 54.5 of #FF7A1A. */
export const FIRE_ULT_COLOURS = { blood: 0x7a0e1a, body: 0x8e1126, crimson: 0xb3132f, core: 0xffe9a0, hot: 0xfff6d8, smoke: 0x2a0a12 } as const;
export type FireCell = 'tongue' | 'tongue2' | 'erupt' | 'erupt2' | 'ball' | 'smoke' | 'ember' | 'flash';
/** atlas cell index (fx_fire_ult_atlas_v01.png, 4 x 2: tools/exp/fireUlt/build-atlas.mjs) */
export const FIRE_CELL: Readonly<Record<FireCell, number>> = { tongue: 0, tongue2: 1, erupt: 2, erupt2: 3, ball: 4, smoke: 5, ember: 6, flash: 7 };
/** where the art sits in its quad (alpha > 0.16, measured on the atlas): drawn width (share of the quad, centred), top and bottom (share
 *  of the height from the quad's foot). A standing flame is lowered by `bottom` so its art touches the ground. */
export const ART: Readonly<Record<FireCell, { w: number; top: number; bottom: number }>> = {
  tongue: { w: 0.2, top: 0.77, bottom: 0.28 }, tongue2: { w: 0.23, top: 0.84, bottom: 0.29 }, erupt: { w: 0.58, top: 0.89, bottom: 0.06 }, erupt2: { w: 0.46, top: 0.75, bottom: 0.06 },
  ball: { w: 0.55, top: 0.8, bottom: 0.2 }, smoke: { w: 0.73, top: 0.87, bottom: 0.2 }, ember: { w: 0.15, top: 0.9, bottom: 0.16 }, flash: { w: 0.41, top: 0.67, bottom: 0.34 },
};
export type FireTag = 'ignite' | 'erupt' | 'burn' | 'smoke' | 'ball' | 'pillar' | 'ember' | 'flash';
/** one quad. 'up' = its foot at (x, y, z), w wide and h tall, turned to the camera round the vertical; 'face' = centred on (x, y, z),
 *  w x h, facing the camera. `sub` = the order of the layers at one spot: 0 the dark halo, 1 the body, 2 the golden core. */
export interface FireSprite { tag: FireTag; cell: FireCell; mode: 'up' | 'face'; x: number; y: number; z: number; w: number; h: number; col: number; a: number; sub: number }

export const FIRE_ULT = {
  blend: 'normal' as const,
  /** most quads on screen (all ults together); over it the least important go first (smoke, embers, burn, ...) */
  cap: { low: 88, medium: 192 },
  /** n per tier [low, medium]; r m round the feet; quad h from..to while it grows `grow` ticks; holds to `hold`, fades `out` */
  ignite: { n: [4, 8], r: 0.8, h: [1.2, 3.2], grow: 6, hold: 8, out: 6, a: 0.85 },
  /** the burst (skill-aim rulesets): one ring per blow round the centre: radius (m), quad height (m), points per tier [low, medium] */
  ring: [{ r: 1.2, h: 2.2, n: [4, 6] }, { r: 2.3, h: 2.8, n: [5, 8] }, { r: 3.3, h: 3.4, n: [7, 10] }],
  /** the cone (older rulesets): one row per blow: distance (m), half spread (deg, inside the sim's 60), quad height (m), points */
  rows: [{ d: 1.6, half: 40, h: 2.2, n: [3, 5] }, { d: 2.9, half: 50, h: 2.8, n: [4, 7] }, { d: 4.1, half: 55, h: 3.4, n: [6, 9] }],
  /** centre burst on the first two blows (quad heights); the third raises the pillar */
  centre: { h: [2.4, 3.0] },
  /** wk = quad width / height; halo = a bigger blood-red flame behind (Medium); jitter of a point (m, deg) */
  erupt: { grow: 3, hold: 8, out: 9, wk: 0.8, a: 0.95, coreW: 0.5, coreH: 0.62, coreA: 0.9, haloW: 1.2, haloH: 1.12, haloA: 0.45, jitM: 0.15, jitDeg: 6 },
  /** burns from `delay` after its blow until `ticks` (+ up to `jit`) after the LAST blow; quad h m; shrinks by `shrink` over its life;
   *  full strength until `hold` of its life, then fades out. Body = the broad eruption art, core = a golden tongue */
  burn: { delay: 5, fadeIn: 4, ticks: 120, jit: 12, h: [1.6, 2.4], wk: 0.8, a: 0.95, hold: 0.6, shrink: 0.3, coreW: 0.6, coreH: 0.9, coreA: 0.85 },
  smoke: { delay: 12, ticks: [70, 95], y0: 1.3, rise: 3.6, s: [1.3, 3.0], a: 0.42, fadeIn: 8, drift: 0.6 },
  /** per blow: life (ticks), start size (m, grows x `grow`), height of its centre */
  ball: { life: [12, 12, 16], s: [1.4, 1.8, 2.4], grow: 1.5, y: 0.95, coreS: 0.55, coreA: 0.95 },
  /** the heavy blow's column on the centre (quad sizes; the tongue art fills ~1/5 of the width and half the height) */
  pillar: { h: 9.6, w: 4.4, side: 0.45, sideW: 3.0, sideH: 6.6, coreW: 2.0, coreH: 8.0, grow: 5, hold: 30, out: 18, a: 0.95, coreA: 0.95, at: 2.8,
    base: { w: 3.0, h: 3.0, life: 22 }, glow: { s: 4.2, y: 2.4, life: 26, a: 0.5 } },
  flash: { y: 2.2, s: [2, 5.5], life: 8, a: 0.9 },
  ember: { n: [4, 12], life: [40, 70], rise: 0.07, spread: 1.4, w: 0.2, h: 0.7, a: 0.9 },
} as const;

const HEAVY = NINJA.loom.hits.length - 1;
/** what goes first when over the cap (low = first) */
const KEEP: Readonly<Record<FireTag, number>> = { smoke: 0, ember: 1, burn: 2, ignite: 3, ball: 4, erupt: 5, flash: 6, pillar: 7 };
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** integer hash -> [0, 1): the same picture every time for the same events */
export function fireHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

interface Ult {
  id: number; x: number; z: number; fx: number; fz: number; start: number; cancel: number;
  /** the burst's centre (skill-aim rulesets: the sim's tx / tz); null = the older cone from (x, z) */
  c: { x: number; z: number } | null;
  /** blow index -> the tick it landed */
  rows: Map<number, number>;
  /** enemies the blows hit (in the sim's order) */
  hits: { i: number; x: number; z: number; n: number }[];
}

export class FireUltCore {
  private ults: Ult[] = [];
  private out: FireSprite[] = [];
  private pool: FireSprite[] = [];
  private n = 0;

  get busy(): boolean { return this.ults.length > 0; }
  clear(): void { this.ults.length = 0; this.n = 0; this.out.length = 0; }

  observe(events: readonly SimEvent[]): void {
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          if (e.kind === 'lumen_loom') {
            this.ults.push({ id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, cancel: Infinity, c: e.tx !== undefined ? { x: e.tx, z: e.tz! } : null, rows: new Map(), hits: [] });
            if (this.ults.length > 3) this.ults.shift();
          }
          break;
        case 'action-cancel': { const u = this.ults.find((x) => x.id === e.id); if (u) u.cancel = Math.min(u.cancel, e.tick); break; }
        case 'attack-pulse': {
          if (e.kind !== 'lumen_loom') break;
          const u = this.ults.find((x) => x.id === e.actionId);
          if (u && e.tick < u.cancel && !u.rows.has(e.pulseIndex)) { u.rows.set(e.pulseIndex, e.tick); if (e.ring !== undefined) u.c = { x: e.x, z: e.z }; }
          break;
        }
        case 'hit': {
          if (!e.byPlayer || e.sourceActionKind !== 'lumen_loom') break;
          const u = this.ults.find((x) => x.id === e.sourceActionId), i = e.pulseIndex ?? 0;
          if (u && u.rows.has(i)) u.hits.push({ i, x: e.x, z: e.z, n: u.hits.length });
          break;
        }
        case 'respawn': case 'player-down': this.clear(); break;
      }
    }
  }

  /** a quad; a standing one ('up') is lowered so its art's foot touches y */
  private add(tag: FireTag, cell: FireCell, mode: 'up' | 'face', x: number, y: number, z: number, w: number, h: number, col: number, a: number, sub = 1): void {
    if (a <= 0.005 || w <= 0 || h <= 0) return;
    if (mode === 'up') y -= h * ART[cell].bottom;
    let s = this.pool[this.n];
    if (!s) { s = { tag, cell, mode, x, y, z, w, h, col, a, sub }; this.pool[this.n] = s; }
    else { s.tag = tag; s.cell = cell; s.mode = mode; s.x = x; s.y = y; s.z = z; s.w = w; s.h = h; s.col = col; s.a = a; s.sub = sub; }
    this.out[this.n++] = s;
  }

  /** the last tick anything of this ult can still show */
  private endOf(u: Ult): number {
    let last = u.start;
    for (const t of u.rows.values()) last = Math.max(last, t);
    return last + Math.max(FIRE_ULT.burn.ticks + FIRE_ULT.burn.jit, FIRE_ULT.smoke.delay + FIRE_ULT.smoke.ticks[1], FIRE_ULT.ember.life[1]) + 2;
  }

  /** where blow `i`'s points are (the same every frame): a ring round the burst's centre, or a row across the sim's cone */
  private points(u: Ult, i: number, low: boolean): { x: number; z: number; j: number; h: number }[] {
    const E = FIRE_ULT.erupt, D2R = Math.PI / 180, pts: { x: number; z: number; j: number; h: number }[] = [], tier = low ? 0 : 1;
    if (u.c) {
      const R = FIRE_ULT.ring[i] ?? FIRE_ULT.ring[HEAVY], n = R.n[tier], rot = fireHash(u.id, 5, i) * Math.PI * 2;
      for (let j = 0; j < n; j++) {
        const th = rot + (j / n) * Math.PI * 2 + (fireHash(u.id, i, j) - 0.5) * 2 * E.jitDeg * D2R, d = R.r + (fireHash(u.id, i + 7, j) - 0.5) * 2 * E.jitM;
        pts.push({ x: u.c.x + Math.cos(th) * d, z: u.c.z + Math.sin(th) * d, j, h: R.h });
      }
      return pts;
    }
    const R = FIRE_ULT.rows[i] ?? FIRE_ULT.rows[HEAVY], n = R.n[tier], face = Math.atan2(u.fz, u.fx), maxDeg = Math.acos(NINJA.loom.cosHalf) / D2R - 1;
    for (let j = 0; j < n; j++) {
      let deg = n > 1 ? R.half * ((2 * j) / (n - 1) - 1) : 0;
      deg += (fireHash(u.id, i, j) - 0.5) * 2 * E.jitDeg; deg = Math.max(-maxDeg, Math.min(maxDeg, deg));
      const d = Math.min(NINJA.loom.range, Math.max(0.6, R.d + (fireHash(u.id, i + 7, j) - 0.5) * 2 * E.jitM)), th = face + deg * D2R;
      pts.push({ x: u.x + Math.cos(th) * d, z: u.z + Math.sin(th) * d, j, h: R.h });
    }
    return pts;
  }

  /** the quads at render time `t` (ticks, may be fractional). The array and its objects are reused: copy what you keep. */
  frame(t: number, low: boolean): readonly FireSprite[] {
    this.n = 0;
    const C = FIRE_ULT_COLOURS, tier = low ? 0 : 1;
    this.ults = this.ults.filter((u) => t <= this.endOf(u));
    for (const u of this.ults) {
      const lastRow = Math.max(-Infinity, ...u.rows.values());
      // ---- ignite: tongues round the feet while the blade is raised
      const I = FIRE_ULT.ignite, ag = t - u.start, cf = t < u.cancel ? 1 : sat(1 - (t - u.cancel) / 3);
      if (ag >= 0 && ag < I.hold + I.out && cf > 0) {
        const g = easeOut(sat(ag / I.grow)), a = I.a * cf * (ag < I.hold ? 1 : 1 - (ag - I.hold) / I.out), n = I.n[tier];
        for (let j = 0; j < n; j++) {
          const an = (j / n) * Math.PI * 2 + fireHash(u.id, 3, j) * 0.6, x = u.x + Math.cos(an) * I.r, z = u.z + Math.sin(an) * I.r;
          const h = lerp(I.h[0], I.h[1], g) * (0.8 + 0.4 * fireHash(u.id, 4, j)), cell: FireCell = j % 2 ? 'tongue2' : 'tongue';
          this.add('ignite', cell, 'up', x, 0, z, h * 0.9, h, C.body, a, 1);
          this.add('ignite', cell, 'up', x, 0, z, h * 0.45, h * 0.6, C.core, a * 0.85, 2);
        }
      }
      const E = FIRE_ULT.erupt, B = FIRE_ULT.burn, S = FIRE_ULT.smoke;
      for (const [i, rt] of u.rows) {
        const pts = this.points(u, i, low), age = t - rt;
        if (age < 0) continue;
        const bEnd0 = lastRow + B.ticks, heavy = i === HEAVY;
        const erupting = age < E.grow + E.hold + E.out, s = easeOut(sat(age / E.grow)), ea = E.a * (age < E.grow + E.hold ? 1 : 1 - (age - E.grow - E.hold) / E.out);
        // ---- the centre burst of the first two blows (the third raises the pillar below)
        if (u.c && !heavy && erupting) {
          const h = FIRE_ULT.centre.h[Math.min(i, FIRE_ULT.centre.h.length - 1)] * (0.35 + 0.65 * s);
          if (!low) this.add('erupt', 'erupt', 'up', u.c.x, 0, u.c.z, h * E.wk * E.haloW, h * E.haloH, C.blood, ea * E.haloA, 0);
          this.add('erupt', 'erupt', 'up', u.c.x, 0, u.c.z, h * E.wk, h, C.crimson, ea, 1);
          this.add('erupt', 'erupt', 'up', u.c.x, 0, u.c.z, h * E.wk * E.coreW, h * E.coreH, C.core, ea * E.coreA, 2);
        }
        for (const p of pts) {
          // ---- the eruption of this blow
          if (erupting) {
            const h = p.h * (0.35 + 0.65 * s) * (0.9 + 0.2 * fireHash(u.id, i + 20, p.j)), cell: FireCell = p.j % 2 ? 'erupt2' : 'erupt';
            if (!low) this.add('erupt', cell, 'up', p.x, 0, p.z, h * E.wk * E.haloW, h * E.haloH, C.blood, ea * E.haloA, 0);
            this.add('erupt', cell, 'up', p.x, 0, p.z, h * E.wk, h, heavy ? C.crimson : C.body, ea, 1);
            this.add('erupt', cell, 'up', p.x, 0, p.z, h * E.wk * E.coreW, h * E.coreH, C.core, ea * E.coreA, 2);
          }
          // ---- then it keeps burning, shrinking, until well after the last blow
          const b0 = rt + B.delay, b1 = bEnd0 + B.jit * fireHash(u.id, i + 30, p.j), ub = (t - b0) / (b1 - b0);
          if (ub >= 0 && ub < 1) {
            const fl = 1 + 0.1 * Math.sin(t * 0.8 + 6.283 * fireHash(u.id, i + 40, p.j));
            const h = lerp(B.h[0], B.h[1], fireHash(u.id, i + 50, p.j)) * (1 - B.shrink * ub) * fl;
            const a = B.a * (ub < B.hold ? 1 : (1 - ub) / (1 - B.hold)) * sat((t - b0) / B.fadeIn);
            this.add('burn', p.j % 2 ? 'erupt' : 'erupt2', 'up', p.x, 0, p.z, h * B.wk, h, p.j % 3 === 2 ? C.blood : C.body, a, 1);
            this.add('burn', p.j % 2 ? 'tongue' : 'tongue2', 'up', p.x, 0, p.z, h * B.wk * B.coreW, h * B.coreH, C.core, a * B.coreA, 2);
          }
          // ---- dark smoke rising from it
          if (!low || p.j % 2 === 0) {
            const life = lerp(S.ticks[0], S.ticks[1], fireHash(u.id, i + 60, p.j)), as = t - rt - S.delay;
            if (as >= 0 && as < life) {
              const k = as / life, dx = (fireHash(u.id, i + 70, p.j) - 0.5) * S.drift * k, dz = (fireHash(u.id, i + 80, p.j) - 0.5) * S.drift * k, sz = lerp(S.s[0], S.s[1], k);
              this.add('smoke', 'smoke', 'face', p.x + dx, S.y0 + S.rise * k, p.z + dz, sz, sz, C.smoke, S.a * sat(as / S.fadeIn) * (1 - k), 0);
            }
          }
        }
      }
      // ---- a fireball on every enemy each blow really hit
      const BL = FIRE_ULT.ball;
      for (const h of u.hits) {
        const rt = u.rows.get(h.i)!, age = t - rt, life = BL.life[Math.min(h.i, BL.life.length - 1)];
        if (age < 0 || age >= life || h.n >= 12) continue;
        const k = age / life, s = BL.s[Math.min(h.i, BL.s.length - 1)] * (1 + (BL.grow - 1) * easeOut(k)), a = Math.pow(1 - k, 0.8);
        this.add('ball', 'ball', 'face', h.x, BL.y, h.z, s, s, C.crimson, a, 1);
        this.add('ball', 'ball', 'face', h.x, BL.y, h.z, s * BL.coreS, s * BL.coreS, C.core, a * BL.coreA, 2);
      }
      // ---- the heavy blow: a fire column on the centre (the locked enemy), a flash, embers
      const ht = u.rows.get(HEAVY);
      if (ht !== undefined && t >= ht) {
        const P = FIRE_ULT.pillar, F = FIRE_ULT.flash, EM = FIRE_ULT.ember, age = t - ht;
        const on = u.hits.find((h) => h.i === HEAVY), px = u.c ? u.c.x : on ? on.x : u.x + u.fx * P.at, pz = u.c ? u.c.z : on ? on.z : u.z + u.fz * P.at;
        if (age < P.grow + P.hold + P.out) {
          const g = easeOut(sat(age / P.grow)), a = age < P.grow + P.hold ? 1 : 1 - (age - P.grow - P.hold) / P.out, fl = 1 + 0.05 * Math.sin(t * 0.9);
          const gh = 0.3 + 0.7 * g, sx = -u.fz * P.side, sz = u.fx * P.side; // the side tongues sit across the ult's line
          if (age < P.glow.life) this.add('pillar', 'ball', 'face', px, P.glow.y, pz, P.glow.s, P.glow.s * 1.3, C.blood, P.glow.a * (1 - age / P.glow.life), 0);
          this.add('pillar', 'tongue2', 'up', px + sx, 0, pz + sz, P.sideW * fl, P.sideH * gh, C.blood, P.a * a * 0.9, 0);
          this.add('pillar', 'tongue', 'up', px - sx, 0, pz - sz, P.sideW * fl, P.sideH * gh * 0.92, C.blood, P.a * a * 0.9, 0);
          this.add('pillar', 'tongue', 'up', px, 0, pz, P.w * fl, P.h * gh, C.crimson, P.a * a, 1);
          this.add('pillar', 'tongue', 'up', px, 0, pz, P.coreW * fl, P.coreH * gh, C.core, P.coreA * a, 2);
        }
        if (age < P.base.life) this.add('pillar', 'erupt', 'up', px, 0, pz, P.base.w, P.base.h * (0.5 + 0.5 * easeOut(sat(age / 3))), C.crimson, 1 - age / P.base.life, 1);
        if (age < F.life) { const s = lerp(F.s[0], F.s[1], easeOut(age / F.life)); this.add('flash', 'flash', 'face', px, F.y, pz, s, s, C.hot, F.a * (1 - age / F.life), 2); }
        for (let k = 0; k < EM.n[tier]; k++) {
          const life = lerp(EM.life[0], EM.life[1], fireHash(u.id, 90, k)), ea2 = age - 3 * fireHash(u.id, 91, k);
          if (ea2 < 0 || ea2 >= life) continue;
          const an = fireHash(u.id, 92, k) * Math.PI * 2, r = EM.spread * Math.sqrt(fireHash(u.id, 93, k)), sway = 0.15 * Math.sin(ea2 * 0.15 + k);
          this.add('ember', 'ember', 'up', px + Math.cos(an) * r + sway, 0.3 + EM.rise * ea2, pz + Math.sin(an) * r, EM.w, EM.h, C.core, EM.a * (1 - ea2 / life), 2);
        }
      }
    }
    // ---- the cap: drop the least important first (the renderer sorts by depth)
    const cap = low ? FIRE_ULT.cap.low : FIRE_ULT.cap.medium;
    if (this.n > cap) {
      const kept = this.out.slice(0, this.n).map((s, i) => ({ s, i })).sort((a, b) => KEEP[b.s.tag] - KEEP[a.s.tag] || a.i - b.i).slice(0, cap).sort((a, b) => a.i - b.i);
      for (let i = 0; i < kept.length; i++) this.out[i] = kept[i].s;
      this.n = cap;
    }
    this.out.length = this.n;
    return this.out;
  }
}
