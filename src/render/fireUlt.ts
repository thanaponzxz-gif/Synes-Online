// DES-041 (owner 2026-12-05 "อันติไฟลดูธรรมดามาก ถ้ามีลูกไฟลูกยังหล่นมาจากไฟล ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง", then the owner's concept
// "CRIMSON METEOR · LOCKED TARGET · THREE WAVES · METEOR STORM FIELD", kept outside the repo): the ult as three meteors falling onto the
// locked monster. It replaces the DES-040 ring of fire round the burst point; the sim is unchanged (DES-040 §3: a burst of
// NINJA_SKILL_AIM.ultR = 4.5 m round the locked enemy, 24 / 32 / 64 on ticks 6 / 12 / 18). The concept is the design (an owner mockup);
// the numbers that fit it to the game are team B's, in docs/design/DES-041-ult-meteor.md for team A.
// Picture only (ADR-002): it reads the sim's own events (the ult's start with its burst point, its three blows, a cancel, a fall) and never
// writes the sim. No engine import: the three.js side is fireUltFx.ts, the tests read this file.
//
// The concept, panel by panel: 01 a thin meteor from the upper left, sparks where it hits; 02 a bigger one with a thick tail, flames start
// under the monster and thin fire cracks glow round its feet; 03 the biggest, flames engulf the monster above its head, smoke and embers.
// All three: the "meteor storm field", a thin golden ring with four diamonds round the monster, lit from the start and brighter with every
// wave (field() below; drawn by fireUltFx.ts at the sim's real radius), and white corner brackets over the locked monster (fireUltFx.ts).
//
// THE RAIN (owner 2026-12-07 "สกิลลูกไฟที่เพิ่มมามีลูกเดียว อยากให้มี5-6 ลูกหล่นลงมาแบบสุ่มในวงระยะของสกิล"; team A's spec, review 2026-12-07
// §DES-041 "scatter": 5-6 per press, 2 / 2 / 1-2 per blow, landing only on the sim's three blows, the last one stressed): five meteors per
// ult instead of three on one spot. Each blow brings its own meteor (01 / 02 / 03, the looks above) and blows 01 and 02 a smaller second
// one (the 01 look) that starts falling a little apart so the two are seen one by one; all of a blow's meteors touch the ground on the
// sim's blow tick. Each lands on its own spot, scattered at random INSIDE the skill circle locked at the press (the whole splash inside
// it; it does not follow the monster) and kept off the caster; the big 03 lands alone on the locked monster (the owner's DES-041 order
// "ใส่มอนเตอที่เราโจมตีอยุ่"). "Random" = hashed from the sim's action id: the same ult is the same rain every time (replays, QA shots), never
// an unseeded random, never the sim's own random. The sim is unchanged (no extra hit, i-frame or cooldown): the second meteors deal nothing
// of their own, they land with the blow.
//
// WHERE / WHEN: inside the sim's burst circle (the locked enemy; with no lock the sim bursts round the player, so the rain falls round
// him and the big one lands ahead; on the older rulesets inside the sim's cone, the big one 2.8 m ahead), every meteor touching the
// ground exactly on its blow's tick (the blows come on fixed ticks). Its impact is drawn only when the sim's blow arrives, so a
// dodge-cancelled ult's later meteors fade in the air.
//
// THE COLOUR EXCEPTION (DES-040 §1.4, unchanged): dark reds with a golden core, normal blending only (no additive light, no bloom), so no mix
// over any ground comes near #FF7A1A / #FF3355 (tests/fireUlt.test.ts). Nothing red lies flat on the ground: flames stand up from it, the
// only flat sprites are thin golden cracks; the field is golden lines. The warnings draw over all of it; the fire fades inside a warning and
// round an enemy winding up (fireUltFx.ts).
import type { SimEvent } from '../../shared/sim/world.ts';
import { NINJA, NINJA_SKILL_AIM } from '../../shared/data/tuning.ts';

/** sRGB hex (the team's colour study, 2026-12-04): blood / body / crimson = the flame, core = golden yellow, hot = the white-hot heart,
 *  smoke = near-black red. #FFC857 (palette gold) is not used anywhere in the ult: mixed with crimson it comes within 54.5 of #FF7A1A, and
 *  as the field's outer line it gave near-warning pixels on Medium (team A review 2026-12-07: 0 such pixels on the ground or a gold ring),
 *  so the field's lines are the pale gold core colour (FIRE_ULT.field). */
export const FIRE_ULT_COLOURS = { blood: 0x7a0e1a, body: 0x8e1126, crimson: 0xb3132f, core: 0xffe9a0, hot: 0xfff6d8, smoke: 0x2a0a12 } as const;
export type FireCell = 'tongue' | 'tongue2' | 'erupt' | 'erupt2' | 'ball' | 'smoke' | 'ember' | 'flash' | 'proj' | 'crack';
/** atlas cell index (fx_fire_ult_atlas_v03.png: 8 Kenney cells of 256 px, the 8 projectile frames of 128 px from index 8, the crack at
 *  16: tools/exp/fireUlt/build-atlas.mjs); 'proj' adds its frame (0..7) */
export const FIRE_CELL: Readonly<Record<FireCell, number>> = { tongue: 0, tongue2: 1, erupt: 2, erupt2: 3, ball: 4, smoke: 5, ember: 6, flash: 7, proj: 8, crack: 16 };
/** where the art sits in its quad (alpha > 0.16, measured on the atlas): drawn width (share of the quad, centred), top and bottom (share
 *  of the height from the quad's foot). A standing flame is lowered by `bottom` so its art touches the ground. */
export const ART: Readonly<Record<FireCell, { w: number; top: number; bottom: number }>> = {
  tongue: { w: 0.2, top: 0.77, bottom: 0.28 }, tongue2: { w: 0.23, top: 0.84, bottom: 0.29 }, erupt: { w: 0.58, top: 0.89, bottom: 0.06 }, erupt2: { w: 0.46, top: 0.75, bottom: 0.06 },
  ball: { w: 0.55, top: 0.8, bottom: 0.2 }, smoke: { w: 0.73, top: 0.87, bottom: 0.2 }, ember: { w: 0.15, top: 0.9, bottom: 0.16 }, flash: { w: 0.41, top: 0.67, bottom: 0.34 },
  proj: { w: 1, top: 1, bottom: 0 }, crack: { w: 1, top: 1, bottom: 0 },
};
export type FireTag = 'meteor' | 'erupt' | 'burn' | 'smoke' | 'ball' | 'pillar' | 'ember' | 'flash' | 'spark' | 'crack';
/** one quad. 'up' = its foot at (x, y, z), w wide and h tall, turned to the camera round the vertical; 'face' = centred on (x, y, z),
 *  w x h, facing the camera; 'beam' = its head at (x, y, z), h long back along -(dx, dy, dz), w thick, turned to the camera round that
 *  line (a projectile frame runs along u with its head at u 1, an ember streak along v); 'flat' = on the ground at (x, y, z), w x h, turned
 *  `rot` radians round the vertical (the golden cracks only). `sub` = the order of the layers at one spot: 0 the dark halo / trail, 1 the
 *  body, 2 the golden core. A meteor's quads carry its look (`wave`: 0 / 1 / 2 = 01 / 02 / 03), whether it is a blow's own meteor
 *  (`main`) or a second one, and its place in the rain (`n`, 0 = the first); 'proj' its frame. */
export interface FireSprite {
  tag: FireTag; cell: FireCell; mode: 'up' | 'face' | 'beam' | 'flat'; x: number; y: number; z: number; w: number; h: number; col: number; a: number; sub: number;
  dx?: number; dy?: number; dz?: number; f?: number; wave?: number; main?: boolean; n?: number; rot?: number;
  /** DES-045: the art's long side is at least this many CSS px on screen (x S); fireUltFx.ts grows the quad when it is smaller */
  minPx?: number;
  /** DES-045 B18 (team A review 2026-12-09 §2): the colour inside the one piece: `top` at its top ('up', 'face') or head ('beam'), `col`
   *  at its foot / tail; `mid` at its middle (a fan of 4 triangles: one layer, white-hot or golden inside, `col` at its rim) */
  top?: number; mid?: number;
  /** its tier in the frame's layer budget (src/render/fxBusy.ts TIER: 0 silhouette, 1 core, 2 field / crack, 3 glow, 4 trace, 5 smoke) */
  lk?: number;
}
/** one meteor landing (for the sound lane: src/render/fireUltFx.ts onMeteorImpact): the sim tick it lands on (its blow's), where, its
 *  look (`wave` 0 / 1 / 2), `main` = the blow's own meteor (false = its second one, landing on the same tick), `big` = the last blow's,
 *  `n` = its place in the rain (0 = the first) */
export interface FireImpact { tick: number; wave: number; x: number; z: number; main: boolean; big: boolean; n: number }
/** the meteor storm field of one ult at a moment: its centre and radius (the sim's burst) and how bright (0 = gone; > 1 while it pulses) */
export interface FireField { x: number; z: number; r: number; a: number }

export const FIRE_ULT = {
  blend: 'normal' as const,
  /** most quads on screen (all ults together); over it the least important go first (smoke, sparks, embers, burn, ...) */
  cap: { low: 72, medium: 160 },
  meteor: {
    /** per blow (the concept's panels 01 / 02 / 03): ticks in the air before landing, head size (m), trail length (m) */
    waves: [{ fall: 6, head: 0.8, trail: 4.0 }, { fall: 6, head: 1.4, trail: 5.0 }, { fall: 9, head: 2.6, trail: 6.5 }],
    /** the rain (owner 2026-12-07, team A 2 / 2 / 1-2): each blow's own meteor + these second meteors = 5. A second meteor lands with
     *  blow `blow` (on its tick, on its own spot), with the 01 look scaled by `k` (head, trail, its fireball, flash and sparks), falling
     *  `fall` ticks (never from before the press): a different fall from the blow's own meteor, so the two start apart and are seen one by
     *  one. None on the last blow: the big one lands alone (team A "เน้นระลอกสุดท้าย"); a { blow: 2 } entry would make it 6. */
    extras: [{ blow: 0, k: 0.85, fall: 5 }, { blow: 1, k: 1.15, fall: 8 }],
    /** a second meteor throws this share of its look's sparks (two land on one tick: the sparks would pile up) */
    extraSparks: 0.6,
    /** where they land: the big last one on the locked monster (the burst point; `ahead` m in front of the caster when the sim bursts
     *  round him, as with no lock); the others scattered at random inside the circle so that their whole splash (splash(), the farthest
     *  any of their ground fire reaches) stays inside it, none closer to the caster than `keep` + their splash nor more than `behind` m
     *  behind him (along the way from him to the burst point; his facing when it is round him: the fire falls on the side he attacks,
     *  DES-041 "ใส่มอนเตอที่เราโจมตีอยุ่ไม่ใช่ใส่รอบตัวเอง"), each as far from the ones before it as `tries` hashed candidates allow (best
     *  candidate). In the older cone: within `coneK` of its half-angle. */
    /** the long rain (owner 2026-12-08 "ให้ตกเพิ่ม นานกว่านี้ ซัก 3-4 วิ", DES-041 §8; the sim's NINJA_ULT_RAIN: 10 beats over 3.5 s): one meteor
     *  per beat, each a blow of the sim. The look of beat i: every `flameEvery`-th is the 02 look (flames + a crack where it lands), the
     *  others the 01 look scaled by `k` (a slow swell through the rain), the last the big 03 on the locked monster. Each landing's fire
     *  lives by its own blow (FIRE_ULT.burn), so nothing burns on through the rain where no blow falls. */
    long: { flameEvery: 3, k: [0.85, 1.15] },
    scatter: { ahead: 2.2, keep: 1.0, behind: 0, tries: 24, coneK: 0.85 },
    /** the start, relative to the landing point: to the side (-x = from the left, as in the concept), up, toward the camera (+z) (m), +-
     *  jitter (m). Measured on the game's camera (landscape 844x390, an enemy 2.2 m ahead): only ~4.5-5 m above it is on screen, so a start
     *  ~6 m up and a little toward the camera is the top edge of the screen: the whole fall is in view */
    from: { dx: -2.6, y: 6.2, dz: 1.2 }, jitter: 0.3,
    /** fall progress = k^ease (it speeds up); a cancelled meteor fades over `fade` ticks; projectile frames per tick */
    ease: 1.3, fade: 3, fps: 0.5,
    /** quad thickness / head; core = a thinner golden copy; streak = the dark smoky trail behind (x the trail); ball = the round fiery
     *  head (a crimson fireball, its golden core, the white-hot centre: x head) so it reads as a fireball, not a streak */
    thick: 1.4, coreW: 0.5, coreL: 0.75, streakW: 0.55, streakL: 1.5, streakA: 0.55, ball: 1.8, ballCore: 1.0, hot: 0.8,
  },
  /** what each landing draws, per wave [01, 02, 03] */
  impact: {
    ball: { s: [1.2, 2.0, 2.7], grow: 1.6, life: [10, 12, 16], y: 1.0, coreS: 0.55, coreA: 0.95 },
    flash: { s: [2.0, 2.6, 5.0], life: 6, y: 1.6, a: 0.9 },
    sparks: { n: [[5, 10], [5, 10], [8, 16]], speed: [3, 6.5], up: [4, 8.5], g: 20, life: [14, 22], size: [0.28, 0.46] },
    /** the eruption under the monster (02, 03; none on 01): quad height, timing; halo on Medium */
    erupt: { h: [0, 2.6, 3.8], grow: 3, hold: 6, out: 8, wk: 0.8, a: 0.95, coreW: 0.5, coreH: 0.62, coreA: 0.9, haloW: 1.2, haloH: 1.12, haloA: 0.45 },
    /** flames round the monster's feet: none on 01, they start on 02, engulf it on 03 (n per tier, ring radius m, quad height m: the
     *  eruption art shows ~0.83 of it, so 03 stands ~2.5-3.0 m (trimmed for team A's red <= 5 % at every zoom), above a common monster's head) */
    flames: [null, { n: [2, 4], r: [0.5, 0.9], h: [2.0, 2.6] }, { n: [5, 6], r: [0.3, 1.1], h: [3.0, 3.6] }],
    /** thin golden fire cracks on the ground (02 and 03): size (m) */
    crack: [0, 3.0, 4.4],
  },
  /** the flames keep burning from their blow until `ticks` (+ up to `jit`) after the LAST blow; shrink by `shrink`; full strength until
   *  `hold` of their life, then fade out; core = a golden tongue inside. Team A (review 2026-12-07 §DES-041 "ลดภาพที่ค้าง"): the damage
   *  ends 0.6 s after the press, so fire, cracks, smoke and embers are all gone within 30 ticks of the last blow (was 120-132 ticks): the
   *  picture must not say "this ground keeps burning". Flames 24 + 6, cracks fade from +15 to +30, smoke puffs 2 ticks apart living 12-18,
   *  the column 5 + 12 + 12, embers 16-26 (+ up to 3). */
  burn: { ticks: 24, jit: 6, grow: 3, hold: 0.6, shrink: 0.3, wk: 0.8, a: 0.95, coreW: 0.6, coreH: 0.9, coreA: 0.85, crackA: 0.85, crackOut: 15 },
  /** 03: smoke round the monster (n per tier) */
  smoke: { n: [2, 4], r: 0.9, delay: 6, gap: 2, ticks: [12, 18], y0: 1.6, rise: 3.6, s: [1.4, 3.2], a: 0.42, fadeIn: 8, drift: 0.6 },
  /** 03: a fire column on the burst point (quad sizes; the tongue art fills ~1/5 of the width and half the height) */
  pillar: { h: 8.0, w: 4.0, side: 0.45, sideW: 2.2, sideH: 5.6, coreW: 1.8, coreH: 6.8, grow: 5, hold: 12, out: 12, a: 0.95, coreA: 0.95,
    glow: { s: 4.2, y: 2.4, life: 26, a: 0.5 } },
  ember: { n: [4, 12], life: [16, 26], rise: 0.07, spread: 1.2, w: 0.2, h: 0.7, a: 0.9 },
  /** the older rulesets (the sim's cone): the meteors land `at` m ahead */
  cone: { at: 2.8 },
  /** the meteor storm field (the concept: a thin golden ring with four diamonds round the monster): colours, line width (m), the inner
   *  ring's share of the radius and width, diamond size (m); brightness before 01 / after 01 / 02 / 03, a pulse on every landing; it fades
   *  in and, after the last landing, fades out at once over `out` ticks (team A: gone within 6 ticks); the white corner brackets over the locked monster (size m, height = y0 + k x
   *  its radius) */
  field: { col: 0xffe9a0, inner: 0xffe9a0, bracket: 0xfff6d8, w: 0.1, innerK: 0.86, innerW: 0.05, diamond: 0.42, a: [0.45, 0.6, 0.8, 1.0], pulse: 0.3, pulseTicks: 8,
    fadeIn: 4, hold: 0, out: 6, cancelOut: 6, bracketS: 0.9, bracketY0: 1.4, bracketK: 1.6 },
} as const;

/** DES-045 §2 / §3 (team A, owner approved 2026-12-07), the ult row, on top of DES-041's rain (its scatter, timing, fades and colours
 *  stay): the flames stand at alpha .7; the landing's bright core is a golden-white C flare (art Ø 12 / 16 / 20 px) with a white-hot W one
 *  inside it (Ø 6 / 8 / 10 px), 2 ticks at .9, at least 0.8 m up; a soft C glow (Ø 32 / 40 / 48 px) 4 ticks at .16 instead of the big
 *  6-tick white flash; 4 golden trace_04 streaks per wave (not per meteor; x 2 on Medium) 6 ticks at .6; smoke .18; cracks .45; the
 *  field's line alpha <= .6 and >= 3 px wide (fireUltFx.ts); a meteor's head at least 16 / 22 / 28 px. Metre sizes = those px at the
 *  default landscape camera (~30 px / m on the target); the px floors hold them on any camera. */
export const FIRE45 = {
  flameA: 0.7, smokeA: 0.18, crackA: 0.45, fieldA: 0.6, fieldPx: 3,
  core: { s: [1.0, 1.3, 1.6], px: [12, 16, 20], hot: [0.5, 0.65, 0.8], hotPx: [6, 8, 10], life: 2, a: 0.9, y: 0.8 },
  glow: { s: [2.6, 3.2, 3.9], px: [32, 40, 48], life: 4, a: 0.16, y: 1.0 },
  sparks: { n: [4, 8], len: 0.55, w: 0.5, life: 6, a: 0.6, px: 12 },
  headPx: [16, 22, 28],
  /** B18 (team A review 2026-12-09 §2, no exemption from <= 4 layers): one silhouette quad per piece, the colour inside it. A meteor in
   *  the air = the projectile art only (its art `meteorT` x the head thick, `meteorL` x the trail long), red at its tail to the golden
   *  core at its head (no dark tail streak, no golden copy, no separate ball / flash). A landing: the C / W core as one piece (2t); the
   *  fireball as one piece, golden in its middle (01, 02 and the second meteors); on 02 and 03 ONE burning flame where the eruption and
   *  the ring of flames stood (`burn`: its art's width x height in m, inside the old splash), red at its foot to dark red at its tips,
   *  no golden tongue copies; on 03 the column (one tongue) instead of a fireball. So at most 2 silhouettes over one spot (fireball +
   *  burn, or column + burn); then the core, the crack, and the glow / trace / smoke only where the budget has room (smoke first). */
  sil: { meteorT: 1.0, meteorL: 0.6, burn: [null, { w: 2.6, h: 2.3 }, { w: 3.4, h: 3.2 }] as readonly ({ w: number; h: number } | null)[] },
} as const;

const HEAVY = NINJA.loom.hits.length - 1, TK_S = 1 / 30;
/** what goes first when over the cap (low = first) */
const KEEP: Readonly<Record<FireTag, number>> = { smoke: 0, spark: 1, ember: 2, burn: 3, crack: 4, ball: 5, erupt: 6, flash: 7, pillar: 8, meteor: 9 };
const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** integer hash -> [0, 1): the same picture every time for the same events */
export function fireHash(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** how far the ground fire of one landing reaches from its spot (m): its fireball, flash, eruption, flames round the feet, crack and, for
 *  the big one, the fire column, its glow and the rising embers (the smoke and the thrown sparks fly free). `k` = an extra's size. */
export function splash(wave: number, k = 1): number {
  const I = FIRE_ULT.impact, B = FIRE_ULT.burn, P = FIRE_ULT.pillar, EM = FIRE_ULT.ember, FL = I.flames[wave];
  let r = Math.max(I.ball.s[wave] * I.ball.grow * ART.ball.w, I.flash.s[wave] * ART.flash.w) * k / 2;
  if (FL) r = Math.max(r, FL.r[1] + (FL.h[1] * 1.1 * B.wk * Math.max(ART.erupt.w, ART.erupt2.w)) / 2); // 1.1 = the flicker's top
  if (I.erupt.h[wave] > 0) r = Math.max(r, (I.erupt.h[wave] * I.erupt.wk * I.erupt.haloW * ART.erupt.w) / 2);
  r = Math.max(r, (I.crack[wave] * ART.crack.w) / 2);
  if (wave === HEAVY) r = Math.max(r, P.side + (P.sideW * 1.05 * ART.tongue2.w) / 2, (P.w * 1.05 * ART.tongue.w) / 2, (P.glow.s * ART.ball.w) / 2, EM.spread + 0.15 + (EM.w * ART.ember.w) / 2);
  return r;
}
/** one meteor of the rain: what it looks like and where / when it lands */
export interface RainSpec { n: number; wave: number; blow: number; main: boolean; k: number; land: number; fall: number }
/** the rain of one ult, blow by blow: each blow's own meteor (`main`, the look of that wave) then its second ones (the 01 look scaled
 *  by k), all landing on the blow's tick (counted from the press) */
export function rainPlan(beats?: readonly number[]): RainSpec[] {
  const M = FIRE_ULT.meteor, hits = NINJA.loom.hits, out: Omit<RainSpec, 'n'>[] = [];
  if (beats) { // DES-041 §8 the long rain: one meteor per beat of the sim
    const L = M.long, last = beats.length - 1;
    return beats.map((h, i) => {
      const wave = i === last ? HEAVY : i % L.flameEvery === L.flameEvery - 1 ? 1 : 0;
      return { n: i, wave, blow: i, main: true, k: wave === 0 ? lerp(L.k[0], L.k[1], last > 1 ? i / (last - 1) : 0) : 1, land: h, fall: Math.min(M.waves[wave].fall, h) };
    });
  }
  hits.forEach((h, i) => {
    out.push({ wave: i, blow: i, main: true, k: 1, land: h, fall: Math.min(M.waves[i].fall, h) });
    for (const X of M.extras) if (X.blow === i) out.push({ wave: 0, blow: i, main: false, k: X.k, land: h, fall: Math.min(X.fall, h) });
  });
  return out.map((m, n) => ({ ...m, n }));
}
/** where each meteor of the rain lands (in rainPlan's order), hashed from the sim's action id `id`: the big last blow's on the burst
 *  point `c` (ahead of the caster when the sim bursts round him), the others scattered in the circle (or, with `c` null, the older
 *  cone from the caster) with their whole splash inside, off the caster, as far from the ones before as the candidates allow */
export function rainSpots(id: number, px: number, pz: number, fx: number, fz: number, c: { x: number; z: number } | null, plan: readonly RainSpec[]): { x: number; z: number }[] {
  const S = FIRE_ULT.meteor.scatter, out: ({ x: number; z: number } | null)[] = plan.map(() => null), placed: { x: number; z: number }[] = [];
  const fl = Math.hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl, face = Math.atan2(uz, ux), half = Math.acos(NINJA.loom.cosHalf) * S.coneK;
  const R = c ? NINJA_SKILL_AIM.ultR : NINJA.loom.range;
  /** the side he attacks: toward the burst point, or his facing when the burst is round him (or the older cone) */
  const cd = c ? Math.hypot(c.x - px, c.z - pz) : 0, ax = c && cd >= 0.5 ? (c.x - px) / cd : ux, az = c && cd >= 0.5 ? (c.z - pz) / cd : uz;
  const lastBlow = Math.max(...plan.map((m) => m.blow)), bigI = plan.findIndex((m) => m.main && m.blow === lastBlow);
  if (bigI >= 0) {
    const sb = splash(HEAVY), ahead = Math.min(S.ahead, R - sb);
    const spot = !c ? { x: px + ux * FIRE_ULT.cone.at, z: pz + uz * FIRE_ULT.cone.at }
      : cd < 0.5 ? { x: c.x + ux * ahead, z: c.z + uz * ahead } : { x: c.x, z: c.z };
    out[bigI] = spot; placed.push(spot);
  }
  plan.forEach((m, i) => {
    if (out[i]) return;
    const sp = splash(m.wave, m.k), clear = S.keep + sp, rMax = Math.max(0, R - sp);
    let best = { x: c ? c.x : px + ux * FIRE_ULT.cone.at, z: c ? c.z : pz + uz * FIRE_ULT.cone.at }, bestS = -Infinity;
    for (let j = 0; j < S.tries * 4 && (j < S.tries || bestS < 0); j++) { // `tries`, then more until one is legal (a narrow ring: the burst round him)
      const h1 = fireHash(id, 2000 + m.n, j), h2 = fireHash(id, 2100 + m.n, j);
      let x: number, z: number;
      if (c) { const rr = rMax * Math.sqrt(h1), an = h2 * Math.PI * 2; x = c.x + Math.cos(an) * rr; z = c.z + Math.sin(an) * rr; }
      else { const d = lerp(Math.min(clear, rMax), rMax, h1), an = face + (2 * h2 - 1) * half; x = px + Math.cos(an) * d; z = pz + Math.sin(an) * d; }
      const off = Math.min(Math.hypot(x - px, z - pz) - clear, (x - px) * ax + (z - pz) * az + S.behind); // < 0: too close to the caster, or behind him
      let gap = 1e6; for (const p of placed) gap = Math.min(gap, Math.hypot(x - p.x, z - p.z));
      const s = off < 0 ? off - 1e6 : gap;
      if (s > bestS) { bestS = s; best = { x, z }; }
    }
    out[i] = best; placed.push(best);
  });
  return out as { x: number; z: number }[];
}

interface Meteor {
  /** place in the rain (0 = the first), look (0 / 1 / 2), the blow it lands with, the blow's own meteor or a second one, size */
  n: number; wave: number; blow: number; main: boolean; k: number;
  x: number; z: number; sx: number; sy: number; sz: number; land: number; fall: number; head: number; trail: number;
}
interface Ult {
  id: number; x: number; z: number; fx: number; fz: number; start: number; cancel: number;
  /** the burst point (skill-aim rulesets: the sim's tx / tz); null = the older cone from (x, z) */
  c: { x: number; z: number } | null;
  /** the aim (the burst point, or ahead in the cone); each meteor has its own spot */
  px: number; pz: number;
  /** the index of the last, heavy blow (2; the long rain: its last beat), and whether this is the long rain (DES-041 §8: it is not the
   *  caster's action, a cancelled action does not stop it, and each landing's fire lives by its own blow) */
  heavy: number; long: boolean;
  /** blow index -> the tick it landed (the sim's pulse) */
  rows: Map<number, number>;
  mets: Meteor[];
}

export class FireUltCore {
  /** the tier the frame is drawn for (fireUltFx.ts sets it every frame) */
  low: boolean;
  /** DES-045's ult row (FIRE45); off = DES-041's picture exactly */
  fx45 = false;
  private ults: Ult[] = [];
  private out: FireSprite[] = [];
  private pool: FireSprite[] = [];
  private n = 0;
  constructor(low = false) { this.low = low; }

  get busy(): boolean { return this.ults.length > 0; }
  /** DES-045 §4: some layer of an ult can show at render time t (its field from the press, the fire until 30 ticks after its last blow) */
  showing(t: number): boolean { return this.ults.some((u) => t >= u.start && t < this.endOf(u) - 2); }
  clear(): void { this.ults.length = 0; this.n = 0; this.out.length = 0; }

  /** the sim's events of one step; returns the meteors that landed in it (every meteor of a blow lands with the sim's blow) */
  observe(events: readonly SimEvent[]): FireImpact[] {
    const hits: FireImpact[] = [], M = FIRE_ULT.meteor;
    for (const e of events) {
      switch (e.t) {
        case 'action-start':
          if (e.kind === 'lumen_loom') {
            const c = e.tx !== undefined ? { x: e.tx, z: e.tz! } : null, px = c ? c.x : e.x + e.fx * FIRE_ULT.cone.at, pz = c ? c.z : e.z + e.fz * FIRE_ULT.cone.at;
            const plan = rainPlan(e.beats), spots = rainSpots(e.id, e.x, e.z, e.fx, e.fz, c, plan);
            const mets = plan.map((m, i): Meteor => {
              const W = M.waves[m.wave], { x, z } = spots[i];
              const jx = (fireHash(e.id, 200 + m.n) - 0.5) * 2 * M.jitter, jz = (fireHash(e.id, 300 + m.n) - 0.5) * 2 * M.jitter;
              return { n: m.n, wave: m.wave, blow: m.blow, main: m.main, k: m.k, x, z, sx: x + M.from.dx + jx, sy: M.from.y, sz: z + M.from.dz + jz, land: e.startTick + m.land, fall: m.fall,
                head: W.head * m.k, trail: W.trail * m.k };
            });
            this.ults.push({ id: e.id, x: e.x, z: e.z, fx: e.fx, fz: e.fz, start: e.startTick, cancel: Infinity, c, px, pz, heavy: e.beats ? e.beats.length - 1 : HEAVY, long: !!e.beats, rows: new Map(), mets });
            if (this.ults.length > 3) this.ults.shift();
          }
          break;
        case 'action-cancel': { const u = this.ults.find((x) => x.id === e.id); if (u && !u.long) u.cancel = Math.min(u.cancel, e.tick); break; } // the long rain falls on (DES-041 §8)
        case 'attack-pulse': {
          if (e.kind !== 'lumen_loom') break;
          const u = this.ults.find((x) => x.id === e.actionId);
          if (!u || e.tick >= u.cancel || u.rows.has(e.pulseIndex)) break;
          u.rows.set(e.pulseIndex, e.tick);
          for (const m of u.mets) if (m.blow === e.pulseIndex) hits.push({ tick: e.tick, wave: m.wave, x: m.x, z: m.z, main: m.main, big: m.main && m.blow === u.heavy, n: m.n });
          break;
        }
        case 'respawn': case 'player-down': this.clear(); break;
      }
    }
    return hits;
  }

  /** the meteor storm field of every ult now showing (skill-aim rulesets only: the older cone has no circle) */
  field(t: number): FireField[] {
    const F = FIRE_ULT.field, out: FireField[] = [];
    for (const u of this.ults) {
      if (!u.c || t < u.start) continue;
      let a = F.a[0];
      for (const [i, rt] of u.rows) { // in landing order: the latest blow sets the level (the long rain: spread over its beats)
        if (t < rt) continue;
        const lvl = u.long ? lerp(F.a[1], F.a[F.a.length - 1], u.heavy > 0 ? i / u.heavy : 1) : F.a[Math.min(i + 1, F.a.length - 1)];
        a = lvl + F.pulse * sat(1 - (t - rt) / F.pulseTicks);
      }
      a *= sat((t - u.start) / F.fadeIn);
      const heavy = u.rows.get(u.heavy);
      if (heavy !== undefined) a *= sat(1 - (t - heavy - F.hold) / F.out);
      else if (u.cancel !== Infinity && t >= u.cancel) a *= sat(1 - (t - u.cancel) / F.cancelOut);
      if (a > 0.005) out.push({ x: u.c.x, z: u.c.z, r: NINJA_SKILL_AIM.ultR, a });
    }
    return out;
  }

  /** a quad; a standing one ('up') is lowered so its art's foot touches y */
  private add(tag: FireTag, cell: FireCell, mode: FireSprite['mode'], x: number, y: number, z: number, w: number, h: number, col: number, a: number, sub = 1, more?: Partial<FireSprite>): void {
    if (a <= 0.005 || w <= 0 || h <= 0) return;
    if (mode === 'up') y -= h * ART[cell].bottom;
    let s = this.pool[this.n];
    if (!s) { s = { tag, cell, mode, x, y, z, w, h, col, a, sub }; this.pool[this.n] = s; }
    else { s.tag = tag; s.cell = cell; s.mode = mode; s.x = x; s.y = y; s.z = z; s.w = w; s.h = h; s.col = col; s.a = a; s.sub = sub; }
    s.dx = more?.dx; s.dy = more?.dy; s.dz = more?.dz; s.f = more?.f; s.wave = more?.wave; s.main = more?.main; s.n = more?.n; s.rot = more?.rot; s.minPx = more?.minPx;
    s.top = more?.top; s.mid = more?.mid; s.lk = more?.lk;
    this.out[this.n++] = s;
  }

  /** the last tick anything of this ult can still show */
  private endOf(u: Ult): number {
    if (!u.rows.size && u.cancel !== Infinity) return u.cancel + Math.max(FIRE_ULT.meteor.fade, FIRE_ULT.field.cancelOut) + 1;
    let last = Math.max(u.start + NINJA.loom.hits[HEAVY], ...u.mets.map((m) => m.land));
    for (const t of u.rows.values()) last = Math.max(last, t);
    return last + Math.max(FIRE_ULT.burn.ticks + FIRE_ULT.burn.jit, FIRE_ULT.smoke.delay + FIRE_ULT.smoke.gap * (FIRE_ULT.smoke.n[1] - 1) + FIRE_ULT.smoke.ticks[1], FIRE_ULT.ember.life[1] + 3, FIRE_ULT.field.hold + FIRE_ULT.field.out) + 2;
  }

  /** the quads at render time `t` (ticks, may be fractional). The array and its objects are reused: copy what you keep. */
  frame(t: number, low: boolean): readonly FireSprite[] {
    if (this.fx45) return this.frame45(t, low); // DES-045 B18: one silhouette per piece (below); the rest of this method is DES-041's picture
    this.n = 0;
    const C = FIRE_ULT_COLOURS, tier = low ? 0 : 1, M = FIRE_ULT.meteor, I = FIRE_ULT.impact, B = FIRE_ULT.burn;
    this.ults = this.ults.filter((u) => t <= this.endOf(u));
    for (const u of this.ults) {
      const lastRow = Math.max(u.start + NINJA.loom.hits[0], ...u.rows.values());
      /** a flame's strength over its life: grows from its blow, full until `hold` of the time to the end, then fades; and its shrink */
      const BA = this.fx45 ? FIRE45.flameA : B.a;
      const life = (b0: number, salt: number) => { const b1 = (u.long ? b0 : lastRow) + B.ticks + B.jit * fireHash(u.id, 30, salt), ub = (t - b0) / (b1 - b0); return ub < 0 || ub >= 1 ? null : { a: BA * (ub < B.hold ? 1 : (1 - ub) / (1 - B.hold)), k: easeOut(sat((t - b0) / B.grow)) * (1 - B.shrink * ub) }; };
      for (const m of u.mets) {
        const spawn = m.land - m.fall, main = m.main, tag = { wave: m.wave, main, n: m.n }, big = main && m.blow === u.heavy, n = m.n;
        // ---- in the air: it falls along a straight line, faster and faster, touching the ground on its blow's tick
        if (t >= spawn && t < m.land) {
          const cf = t < u.cancel ? 1 : sat(1 - (t - u.cancel) / M.fade);
          if (cf > 0) {
            const k = Math.pow(sat((t - spawn) / m.fall), M.ease), hx = lerp(m.sx, m.x, k), hy = lerp(m.sy, 0, k), hz = lerp(m.sz, m.z, k);
            const lx = m.x - m.sx, ly = -m.sy, lz = m.z - m.sz, ll = Math.hypot(lx, ly, lz), d = { dx: lx / ll, dy: ly / ll, dz: lz / ll };
            const f = Math.floor(t * M.fps + 8 * fireHash(u.id, 600 + n)) % 8, fy = Math.max(0.8, hy);
            this.add('meteor', 'ember', 'beam', hx, hy, hz, m.head * M.streakW, m.trail * M.streakL, C.blood, M.streakA * cf, 0, { ...d, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick, m.trail, big ? C.crimson : C.body, 0.95 * cf, 1, { ...d, f, ...tag });
            this.add('meteor', 'proj', 'beam', hx, hy, hz, m.head * M.thick * M.coreW, m.trail * M.coreL, C.core, 0.95 * cf, 2, { ...d, f, ...tag });
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ball, m.head * M.ball, big ? C.crimson : C.body, 0.9 * cf, 1, this.fx45 ? { ...tag, minPx: FIRE45.headPx[m.wave] * m.k } : tag);
            this.add('meteor', 'ball', 'face', hx, fy, hz, m.head * M.ballCore, m.head * M.ballCore, C.core, 0.95 * cf, 2, tag);
            this.add('meteor', 'flash', 'face', hx, fy, hz, m.head * M.hot, m.head * M.hot, C.hot, 0.8 * cf, 2, tag);
          }
        }
        // ---- the landing: only once the sim's blow came (all of a blow's meteors)
        const rt = u.rows.get(m.blow);
        if (rt === undefined || t < rt) continue;
        const age = t - rt, i = m.wave, mk = m.k;
        // fireball + flash
        const bl = I.ball.life[i];
        if (age < bl) {
          const kk = age / bl, s = I.ball.s[i] * mk * (1 + (I.ball.grow - 1) * easeOut(kk)), a = Math.pow(1 - kk, 0.8);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s, s, C.crimson, a, 1);
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s * I.ball.coreS, s * I.ball.coreS, C.core, a * I.ball.coreA, 2);
        }
        if (this.fx45) { // DES-045: a small bright core (C, W inside) for 2 ticks and a soft golden glow for 4, high in the air
          const K = FIRE45.core, G = FIRE45.glow;
          if (age < G.life) this.add('flash', 'flash', 'face', m.x, G.y, m.z, G.s[i] * mk, G.s[i] * mk, C.core, G.a * (1 - age / G.life), 0, { minPx: G.px[i] * mk });
          if (age < K.life) {
            const a = K.a * (1 - age / K.life), y = Math.max(K.y, I.ball.y);
            this.add('flash', 'flash', 'face', m.x, y, m.z, K.s[i] * mk, K.s[i] * mk, C.core, a, 2, { minPx: K.px[i] * mk });
            this.add('flash', 'flash', 'face', m.x, y, m.z, K.hot[i] * mk, K.hot[i] * mk, C.hot, a, 2, { minPx: K.hotPx[i] * mk });
          }
        } else if (age < I.flash.life) { const s = I.flash.s[i] * mk * (0.6 + 0.4 * easeOut(age / I.flash.life)); this.add('flash', 'flash', 'face', m.x, I.flash.y, m.z, s, s, C.hot, I.flash.a * (1 - age / I.flash.life), 2); }
        // sparks: thrown out and falling back (an extra throws fewer)
        const SP = I.sparks, X = FIRE45.sparks, nsp = this.fx45 ? (main ? X.n[tier] : 0) : main ? SP.n[i][tier] : Math.round(SP.n[i][tier] * M.extraSparks);
        for (let q = 0; q < nsp; q++) {
          const lf = this.fx45 ? X.life : lerp(SP.life[0], SP.life[1], fireHash(u.id, 700 + n, q));
          if (age >= lf) continue;
          const an = fireHash(u.id, 800 + n, q) * Math.PI * 2, sp = lerp(SP.speed[0], SP.speed[1], fireHash(u.id, 900 + n, q));
          const up = lerp(SP.up[0], SP.up[1], fireHash(u.id, 1000 + n, q)), ts = age * TK_S, y = 0.4 + up * ts - 0.5 * SP.g * ts * ts;
          if (y < 0) continue;
          const sz = lerp(SP.size[0], SP.size[1], fireHash(u.id, 1100 + n, q)) * mk;
          if (this.fx45) { // DES-045: a golden trace_04 streak along the way it flies (head at the point, tail back along its velocity)
            const vx = Math.cos(an) * sp, vy = up - SP.g * ts, vz = Math.sin(an) * sp, vl = Math.hypot(vx, vy, vz) || 1;
            this.add('spark', 'ember', 'beam', m.x + Math.cos(an) * sp * ts, y, m.z + Math.sin(an) * sp * ts, X.w * mk, X.len * mk, C.core, X.a * (1 - age / lf), 2, { dx: vx / vl, dy: vy / vl, dz: vz / vl, minPx: X.px });
          } else this.add('spark', 'flash', 'face', m.x + Math.cos(an) * sp * ts, y, m.z + Math.sin(an) * sp * ts, sz, sz, q % 3 ? C.core : C.hot, 1 - age / lf, 2); // never red: they fall to the ground (team A: red only on standing flames, meteors, smoke)
        }
        // the eruption under the monster (02, 03)
        const E = I.erupt;
        if (E.h[i] > 0 && age < E.grow + E.hold + E.out) {
          const s = easeOut(sat(age / E.grow)), a = (this.fx45 ? FIRE45.flameA : E.a) * (age < E.grow + E.hold ? 1 : 1 - (age - E.grow - E.hold) / E.out), h = E.h[i] * (0.35 + 0.65 * s);
          if (!low) this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk * E.haloW, h * E.haloH, C.blood, a * E.haloA, 0);
          this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk, h, big ? C.crimson : C.body, a, 1);
          this.add('erupt', 'erupt', 'up', m.x, 0, m.z, h * E.wk * E.coreW, h * E.coreH, C.core, a * E.coreA, 2);
        }
        // flames round its feet: start on 02, engulf on 03, then burn on until well after the last blow
        const FL = I.flames[i];
        if (FL) for (let j = 0; j < FL.n[tier]; j++) {
          const L = life(rt, n * 16 + j); if (!L) continue;
          const an = (j / FL.n[tier]) * Math.PI * 2 + fireHash(u.id, 1200 + n, j) * 0.9, r = lerp(FL.r[0], FL.r[1], fireHash(u.id, 1300 + n, j));
          const fl = 1 + 0.1 * Math.sin(t * 0.8 + 6.283 * fireHash(u.id, 1400 + n, j)), h = lerp(FL.h[0], FL.h[1], fireHash(u.id, 1500 + n, j)) * L.k * fl;
          const x = m.x + Math.cos(an) * r, z = m.z + Math.sin(an) * r, cell: FireCell = j % 2 ? 'erupt' : 'erupt2';
          this.add('burn', cell, 'up', x, 0, z, h * B.wk, h, j % 3 === 2 ? C.blood : big ? C.crimson : C.body, L.a, 1);
          this.add('burn', j % 2 ? 'tongue' : 'tongue2', 'up', x, 0, z, h * B.wk * B.coreW, h * B.coreH, C.core, L.a * B.coreA, 2);
        }
        // thin golden fire cracks on the ground (02, 03): they glow from the blow and fade some 1.3 s after the last
        if (I.crack[i] > 0) {
          const out = (u.long ? rt : lastRow) + B.crackOut, a = (this.fx45 ? FIRE45.crackA : B.crackA) * sat(age / 3) * (t < out ? 1 : sat(1 - (t - out) / B.crackOut));
          this.add('crack', 'crack', 'flat', m.x, 0.03, m.z, I.crack[i], I.crack[i], C.core, a, 0, { rot: fireHash(u.id, 1600 + n) * Math.PI * 2 });
        }
        // 03: smoke round it, a fire column, embers rising
        if (big) {
          const S = FIRE_ULT.smoke;
          for (let j = 0; j < S.n[tier]; j++) {
            const lf = lerp(S.ticks[0], S.ticks[1], fireHash(u.id, 60, j)), as = age - S.delay - S.gap * j;
            if (as < 0 || as >= lf) continue;
            const k = as / lf, an = fireHash(u.id, 61, j) * Math.PI * 2, sz = lerp(S.s[0], S.s[1], k);
            const dx = Math.cos(an) * S.r + (fireHash(u.id, 70, j) - 0.5) * S.drift * k, dz = Math.sin(an) * S.r + (fireHash(u.id, 80, j) - 0.5) * S.drift * k;
            this.add('smoke', 'smoke', 'face', m.x + dx, S.y0 + S.rise * k, m.z + dz, sz, sz, C.smoke, (this.fx45 ? FIRE45.smokeA : S.a) * sat(as / S.fadeIn) * (1 - k), 0);
          }
          const P = FIRE_ULT.pillar;
          if (age < P.grow + P.hold + P.out) {
            const g = easeOut(sat(age / P.grow)), a = (age < P.grow + P.hold ? 1 : 1 - (age - P.grow - P.hold) / P.out) * (this.fx45 ? FIRE45.flameA / P.a : 1), fl = 1 + 0.05 * Math.sin(t * 0.9);
            const gh = 0.3 + 0.7 * g, sx = P.side, sz = 0; // the side tongues sit left and right on screen
            if (age < P.glow.life) this.add('pillar', 'ball', 'face', m.x, P.glow.y, m.z, P.glow.s, P.glow.s * 1.3, C.blood, P.glow.a * (1 - age / P.glow.life), 0);
            this.add('pillar', 'tongue2', 'up', m.x + sx, 0, m.z + sz, P.sideW * fl, P.sideH * gh, C.blood, P.a * a * 0.9, 0);
            this.add('pillar', 'tongue', 'up', m.x - sx, 0, m.z - sz, P.sideW * fl, P.sideH * gh * 0.92, C.blood, P.a * a * 0.9, 0);
            this.add('pillar', 'tongue', 'up', m.x, 0, m.z, P.w * fl, P.h * gh, C.crimson, P.a * a, 1);
            this.add('pillar', 'tongue', 'up', m.x, 0, m.z, P.coreW * fl, P.coreH * gh, C.core, P.coreA * a, 2);
          }
          const EM = FIRE_ULT.ember;
          for (let k = 0; k < EM.n[tier]; k++) {
            const lf = lerp(EM.life[0], EM.life[1], fireHash(u.id, 90, k)), ea = age - 3 * fireHash(u.id, 91, k);
            if (ea < 0 || ea >= lf) continue;
            const an = fireHash(u.id, 92, k) * Math.PI * 2, r = EM.spread * Math.sqrt(fireHash(u.id, 93, k)), sway = 0.15 * Math.sin(ea * 0.15 + k);
            this.add('ember', 'ember', 'up', m.x + Math.cos(an) * r + sway, 0.3 + EM.rise * ea, m.z + Math.sin(an) * r, EM.w, EM.h, C.core, EM.a * (1 - ea / lf), 2);
          }
        }
      }
    }
    return this.capped(low);
  }

  /** DES-045 (team A, owner approved 2026-12-07) with team A's review 2026-12-09 §2 (B15 / B16 / B18): the same rain (5 meteors 2 / 2 / 1,
   *  their spots, sizes, heights and falls, the blows' ticks, every layer gone by T+48), each piece ONE silhouette quad with its colour
   *  inside it (FIRE45.sil). Every quad carries its tier (lk) for the frame's layer budget: silhouettes and the core always draw, the crack,
   *  glow, sparks, embers and smoke only where the pixels have room (fireUltFx.ts). */
  private frame45(t: number, low: boolean): readonly FireSprite[] {
    this.n = 0;
    const C = FIRE_ULT_COLOURS, tier = low ? 0 : 1, M = FIRE_ULT.meteor, I = FIRE_ULT.impact, B = FIRE_ULT.burn, X = FIRE45, Z = FIRE45.sil;
    this.ults = this.ults.filter((u) => t <= this.endOf(u));
    for (const u of this.ults) {
      const lastRow = Math.max(u.start + NINJA.loom.hits[0], ...u.rows.values());
      const life = (b0: number, salt: number) => { const b1 = (u.long ? b0 : lastRow) + B.ticks + B.jit * fireHash(u.id, 30, salt), ub = (t - b0) / (b1 - b0); return ub < 0 || ub >= 1 ? null : { a: X.flameA * (ub < B.hold ? 1 : (1 - ub) / (1 - B.hold)), k: easeOut(sat((t - b0) / B.grow)) * (1 - B.shrink * ub) }; };
      for (const m of u.mets) {
        const spawn = m.land - m.fall, main = m.main, tag = { wave: m.wave, main, n: m.n }, big = main && m.blow === u.heavy, n = m.n, red = big ? C.crimson : C.body;
        // ---- in the air: one silhouette (the projectile art), red at its tail to golden at its head
        if (t >= spawn && t < m.land) {
          const cf = t < u.cancel ? 1 : sat(1 - (t - u.cancel) / M.fade);
          if (cf > 0) {
            const k = Math.pow(sat((t - spawn) / m.fall), M.ease), hx = lerp(m.sx, m.x, k), hy = lerp(m.sy, 0, k), hz = lerp(m.sz, m.z, k);
            const lx = m.x - m.sx, ly = -m.sy, lz = m.z - m.sz, ll = Math.hypot(lx, ly, lz), f = Math.floor(t * M.fps + 8 * fireHash(u.id, 600 + n)) % 8;
            this.add('meteor', 'proj', 'beam', hx, Math.max(0.8, hy), hz, m.head * Z.meteorT, m.trail * Z.meteorL, red, 0.95 * cf, 1,
              { dx: lx / ll, dy: ly / ll, dz: lz / ll, f, ...tag, top: C.core, minPx: X.headPx[m.wave] * m.k, lk: 0 });
          }
        }
        // ---- the landing: only once the sim's blow came
        const rt = u.rows.get(m.blow);
        if (rt === undefined || t < rt) continue;
        const age = t - rt, i = m.wave, mk = m.k, K = X.core, G = X.glow;
        // the core: white-hot in its middle to golden at its rim, one piece, 2 ticks, high in the air (B15)
        if (age < K.life) this.add('flash', 'flash', 'face', m.x, Math.max(K.y, I.ball.y), m.z, K.s[i] * mk, K.s[i] * mk, C.core, K.a * (1 - age / K.life), 2, { minPx: K.px[i] * mk, mid: C.hot, lk: 1 });
        // the fireball (not on 03: the column stands there): one piece, golden in its middle
        const bl = I.ball.life[i];
        if (!big && age < bl) {
          const kk = age / bl, s = I.ball.s[i] * mk * (1 + (I.ball.grow - 1) * easeOut(kk));
          this.add('ball', 'ball', 'face', m.x, I.ball.y, m.z, s, s, red, Math.pow(1 - kk, 0.8), 1, { mid: C.core, lk: 0 });
        }
        // the burn (02, 03): one flame where the eruption and the ring of flames stood, red at its foot to dark red at its tips
        const BN = Z.burn[i];
        if (BN) {
          const L = life(rt, n * 16);
          if (L) {
            const fl = 1 + 0.05 * Math.sin(t * 0.8 + 6.283 * fireHash(u.id, 1400 + n));
            this.add('burn', 'erupt', 'up', m.x, 0, m.z, ((BN.w * mk) / ART.erupt.w) * L.k * fl, ((BN.h * mk) / (ART.erupt.top - ART.erupt.bottom)) * L.k * fl, red, L.a, 1, { top: C.blood, lk: 0 });
          }
        }
        // 03: the column, one tongue (no side tongues, no golden copy, no dark glow behind it)
        if (big) {
          const P = FIRE_ULT.pillar;
          if (age < P.grow + P.hold + P.out) {
            const g = easeOut(sat(age / P.grow)), a = (age < P.grow + P.hold ? 1 : 1 - (age - P.grow - P.hold) / P.out) * X.flameA, fl = 1 + 0.05 * Math.sin(t * 0.9);
            this.add('pillar', 'tongue', 'up', m.x, 0, m.z, P.w * fl, P.h * (0.3 + 0.7 * g), C.crimson, a, 1, { top: C.body, lk: 0 });
          }
        }
        // the crack (02, 03): a line of the budget
        if (I.crack[i] > 0) {
          const out = (u.long ? rt : lastRow) + B.crackOut, a = X.crackA * sat(age / 3) * (t < out ? 1 : sat(1 - (t - out) / B.crackOut));
          this.add('crack', 'crack', 'flat', m.x, 0.03, m.z, I.crack[i], I.crack[i], C.core, a, 0, { rot: fireHash(u.id, 1600 + n) * Math.PI * 2, lk: 2 });
        }
        // details, where the budget has room: the glow, the sparks (main meteors), on 03 the embers and the smoke (the first to go)
        if (age < G.life) this.add('flash', 'flash', 'face', m.x, G.y, m.z, G.s[i] * mk, G.s[i] * mk, C.core, G.a * (1 - age / G.life), 0, { minPx: G.px[i] * mk, lk: 3 });
        const SP = I.sparks, XS = X.sparks;
        if (main) for (let q = 0; q < XS.n[tier]; q++) {
          if (age >= XS.life) continue;
          const an = fireHash(u.id, 800 + n, q) * Math.PI * 2, sp = lerp(SP.speed[0], SP.speed[1], fireHash(u.id, 900 + n, q));
          const up = lerp(SP.up[0], SP.up[1], fireHash(u.id, 1000 + n, q)), ts = age * TK_S, y = 0.4 + up * ts - 0.5 * SP.g * ts * ts;
          if (y < 0) continue;
          const vx = Math.cos(an) * sp, vy = up - SP.g * ts, vz = Math.sin(an) * sp, vl = Math.hypot(vx, vy, vz) || 1;
          this.add('spark', 'ember', 'beam', m.x + Math.cos(an) * sp * ts, y, m.z + Math.sin(an) * sp * ts, XS.w * mk, XS.len * mk, C.core, XS.a * (1 - age / XS.life), 2, { dx: vx / vl, dy: vy / vl, dz: vz / vl, minPx: XS.px, lk: 4 });
        }
        if (big) {
          const EM = FIRE_ULT.ember;
          for (let k = 0; k < EM.n[tier]; k++) {
            const lf = lerp(EM.life[0], EM.life[1], fireHash(u.id, 90, k)), ea = age - 3 * fireHash(u.id, 91, k);
            if (ea < 0 || ea >= lf) continue;
            const an = fireHash(u.id, 92, k) * Math.PI * 2, r = EM.spread * Math.sqrt(fireHash(u.id, 93, k)), sway = 0.15 * Math.sin(ea * 0.15 + k);
            this.add('ember', 'ember', 'up', m.x + Math.cos(an) * r + sway, 0.3 + EM.rise * ea, m.z + Math.sin(an) * r, EM.w, EM.h, C.core, EM.a * (1 - ea / lf), 2, { lk: 4 });
          }
          const S = FIRE_ULT.smoke;
          for (let j = 0; j < S.n[tier]; j++) {
            const lf = lerp(S.ticks[0], S.ticks[1], fireHash(u.id, 60, j)), as = age - S.delay - S.gap * j;
            if (as < 0 || as >= lf) continue;
            const k = as / lf, an = fireHash(u.id, 61, j) * Math.PI * 2, sz = lerp(S.s[0], S.s[1], k);
            const dx = Math.cos(an) * S.r + (fireHash(u.id, 70, j) - 0.5) * S.drift * k, dz = Math.sin(an) * S.r + (fireHash(u.id, 80, j) - 0.5) * S.drift * k;
            this.add('smoke', 'smoke', 'face', m.x + dx, S.y0 + S.rise * k, m.z + dz, sz, sz, C.smoke, X.smokeA * sat(as / S.fadeIn) * (1 - k), 0, { lk: 5 });
          }
        }
      }
    }
    return this.capped(low);
  }

  /** the cap: drop the least important first (the renderer sorts by depth) */
  private capped(low: boolean): readonly FireSprite[] {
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
