// Hymar's effects (DES-023 §3.4: cold palette ice-white / ice-blue / lumen / violet), pure: no engine, no DOM, no random.
// Everything is derived from what the sim really did: the warnings it showed and when they ran out (resolved, not cleared), the
// pillar-break / phase / stun events, the boss's state. A cleared warning (the player fell, a respawn) never makes an impact.
// Output: triangles for one ground batch (rings, frost streaks; Medium / High only) and instances of one ice-shard shape.
// Both batches draw under the warnings (renderOrder 5 < 10): an effect never covers a warning. No #FF7A1A / #FF3355, no flash, no
// bloom: grandeur from size, timing and debris (DES-007 §3.4). Every size, count and time is a team B placeholder.
export type V3 = readonly [number, number, number];
export type C4 = readonly [number, number, number, number];
export interface HyLines { tri(a: V3, b: V3, c: V3, ca: C4, cb: C4, cc: C4): void; }
/** one instance of the shared shard shape: centre, size per axis (m), turn about Y, tilt about X, colour */
export type HyPut = (x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, tilt: number, color: V3) => void;

export interface HyTele { id: number; atk: string; shape: string; x: number; z: number; dx: number; dz: number; r: number; ri?: number; t: number; total: number; safe?: { x: number; z: number; r: number }[]; exits?: { x: number; z: number }[] }
/** S6: the ice prison standing now (walls: centre-line radius R, half-thickness wallT, exit gaps of half-angle acos(exitCos) round
 *  the unit directions `exits`; it rose on tick `at`) and the chunks of the last burst one (up while tick < until) */
export interface HyPrison { x: number; z: number; R: number; wallT: number; exitCos: number; exits: [number, number][]; at: number }
export interface HySnap {
  tick: number; started: boolean; alive: boolean; down: boolean; phase: number;
  boss: { x: number; z: number; r: number; state: string; atk: string; st: number };
  teles: HyTele[]; pillars: { x: number; z: number; alive: boolean }[];
  prison?: HyPrison | null; shards?: { x: number; z: number; r: number; from: number; until: number }[];
}
export type HyEvent = { t: string; i?: number; long?: boolean; tele?: number; x?: number; z?: number };

const rgb = (h: number): V3 => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
/** DES-023 §1.1 / §3.4 colours (never the warning colours) */
export const HY_PAL = { white: rgb(0xeaf6ff), ice: rgb(0x8fd3f4), deep: rgb(0x3e7fb0), lumen: rgb(0x5cf2e6), violet: rgb(0xa78bfa), snow: rgb(0xf4f9ff) } as const;
export const HYMAR_FX = {
  /** instance budget per frame (Medium / Low) and triangle budget of the ground batch */
  cap: { medium: 140, low: 56 }, lineTris: 520, order: 5,
  fist: { shards: 12, ticks: 20, up: 3.2, out: 2.6, size: 0.42, ringTicks: 10 },
  spikes: { count: 18, rise: 3, hold: 10, sink: 10, h: 1.6, w: 0.32 },
  lance: { ticks: 9, len: 1.7, w: 0.26, streakTicks: 14 },
  slide: { everyTicks: 2, life: 14, size: 0.36 },
  pillar: { shards: 16, ticks: 26, up: 4.5, out: 2.4, size: 0.55 },
  storm: { orbit: 8, orbitR: 2.5, orbitY: 2.4, fly: 12, flyTicks: 16, heartY: 2.3, heartSize: 0.5 },
  phase: { shards: 22, ticks: 34, up: 4, out: 6, size: 0.6 },
  meteor: { fallTicks: 11, fromY: 9, size: [0.7, 1.5, 0.7] as V3, impact: 8, impactTicks: 14 },
  ult: { whirl: 16, whirlR0: 2.2, whirlR1: 4.2, riseY: 2.6, wave: 40, waveTicks: 22, waveSize: 0.7, debris: 10, debrisTicks: 30 },
  /** S6 (2026-12-04): wall slabs every `step` radians round the ring (they rise in `riseTicks`), a lumen crystal at each wall end of a
   *  gap and `chevrons` lumen marks on the ground leading out; at the burst a cold wave, `puffs` snow puffs and `debris` wall chunks;
   *  the standing chunks drop in `dropTicks` and sink in the last `sinkTicks` of their life; a lance a chunk stopped throws `block` bits */
  prison: { step: 0.2244, riseTicks: 6, h: 2.1, w: 0.95, baseH: 1.0, endH: 2.8, chevrons: 3, wave: 12, puffs: 14, debris: 18, debrisTicks: 24, dropTicks: 6, sinkTicks: 15, block: 8 },
} as const;

/** fixed pseudo-random in [0, 1) from two integers: the same picture on every run */
export function hash01(a: number, b: number): number {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const TAU = Math.PI * 2, G = 9.81;
const arc = (up: number, age: number) => Math.max(0, up * age - 0.5 * G * age * age);
const shrink = (u: number) => { const v = Math.min(1, Math.max(0, u)); return 1 - v * v * (3 - 2 * v); };

interface Fx { kind: string; tick: number; id: number; x: number; z: number; dx: number; dz: number; r: number; ri: number; safe?: HyTele['safe']; exits?: HyTele['exits']; stop?: number }
interface Inst { pri: number; x: number; y: number; z: number; sx: number; sy: number; sz: number; yaw: number; tilt: number; c: V3 }

export class HymarFxCore {
  low: boolean;
  private fx: Fx[] = [];
  private prev = new Map<number, HyTele>();
  private pending: HyTele[] = [];
  private trail: { tick: number; x: number; z: number }[] = [];
  private snap: HySnap | null = null;
  private insts: Inst[] = [];
  /** what the last draw made (QA) */
  last = { lines: 0, instances: 0, dropped: 0, effects: 0 };
  constructor(low: boolean) { this.low = low; }

  reset() { this.fx = []; this.prev.clear(); this.pending = []; this.trail = []; this.snap = null; }

  /** after each sim step: the world as it is now and the events of that step */
  observe(s: HySnap, events: readonly HyEvent[]) {
    const now = s.tick;
    const cleared = s.down || !s.started;
    const cur = new Map(s.teles.map((t) => [t.id, t] as const));
    if (!cleared) for (const [id, t] of this.prev) {
      if (cur.has(id) || t.t > 0.05) continue; // still up, or taken away early (not resolved): no impact
      this.fx.push({ kind: t.atk, tick: now, id, x: t.x, z: t.z, dx: t.dx, dz: t.dz, r: t.r, ri: t.ri ?? 0, safe: t.safe, exits: t.exits });
    }
    for (const e of events) {
      if (e.t === 'pillar-break' && e.i !== undefined && s.pillars[e.i]) { const p = s.pillars[e.i]; this.fx.push({ kind: 'pillar', tick: now, id: e.i, x: p.x, z: p.z, dx: 0, dz: 1, r: 1, ri: 0 }); }
      if (e.t === 'boss-phase') this.fx.push({ kind: 'phase', tick: now, id: 1, x: s.boss.x, z: s.boss.z, dx: 0, dz: 1, r: s.boss.r, ri: 0 });
      if (e.t === 'respawn') { this.fx = []; this.trail = []; }
      if (e.t === 'lance-block' && e.x !== undefined && e.z !== undefined) { // S6: a wall chunk took a lance: it stops there and breaks bits off
        const l = this.fx.find((f) => f.kind === 'ice_lances' && f.id === e.tele);
        if (l) l.stop = Math.max(0.5, (e.x - l.x) * l.dx + (e.z - l.z) * l.dz);
        this.fx.push({ kind: 'block', tick: now, id: e.tele ?? 0, x: e.x, z: e.z, dx: 0, dz: 1, r: 1, ri: 0 });
      }
    }
    if (s.boss.state === 'charge') this.trail.push({ tick: now, x: s.boss.x, z: s.boss.z });
    this.trail = this.trail.filter((p) => now - p.tick < HYMAR_FX.slide.life);
    this.fx = this.fx.filter((f) => now - f.tick < 60);
    this.prev = cur; this.pending = cleared ? [] : s.teles; this.snap = s;
  }

  /** r = render tick (the tick drawn, with the frame's fraction) */
  draw(r: number, lines: HyLines | null, put: HyPut) {
    const F = HYMAR_FX, P = HY_PAL, low = this.low, s = this.snap;
    this.insts.length = 0;
    let nTri = 0;
    const add = (pri: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw: number, tilt: number, c: V3) => { if (sx > 0.01) this.insts.push({ pri, x, y, z, sx, sy, sz, yaw, tilt, c }); };
    const ring = (cx: number, cz: number, rad: number, width: number, alpha: number, col: V3, y = 0.1) => {
      if (!lines || low || alpha <= 0.01 || rad <= 0) return;
      const n = Math.max(16, Math.min(48, Math.round(rad * 6))), c: C4 = [col[0], col[1], col[2], alpha], ri = Math.max(0, rad - width / 2), ro = rad + width / 2;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
        const p0: V3 = [cx + c0 * ri, y, cz + s0 * ri], p1: V3 = [cx + c0 * ro, y, cz + s0 * ro], p2: V3 = [cx + c1 * ro, y, cz + s1 * ro], p3: V3 = [cx + c1 * ri, y, cz + s1 * ri];
        lines.tri(p0, p1, p2, c, c, c); lines.tri(p0, p2, p3, c, c, c); nTri += 2;
      }
    };
    const streak = (x0: number, z0: number, dx: number, dz: number, len: number, w: number, alpha: number, col: V3) => {
      if (!lines || low || alpha <= 0.01) return;
      const nx = -dz * w / 2, nz = dx * w / 2, c: C4 = [col[0], col[1], col[2], alpha], e: C4 = [col[0], col[1], col[2], 0];
      const a: V3 = [x0 + nx, 0.09, z0 + nz], b: V3 = [x0 - nx, 0.09, z0 - nz], cc: V3 = [x0 + dx * len - nx, 0.09, z0 + dz * len - nz], d: V3 = [x0 + dx * len + nx, 0.09, z0 + dz * len + nz];
      lines.tri(a, b, cc, c, c, e); lines.tri(a, cc, d, c, e, e); nTri += 2;
    };
    for (const f of this.fx) {
      const k = r - f.tick, sec = k / 30;
      if (k < 0) continue;
      switch (f.kind) {
        case 'glacier_slam': { // S1: the fists land: chunks thrown up and out + a shock ring
          const D = F.fist, n = low ? D.shards / 2 : D.shards;
          if (k < D.ringTicks) ring(f.x, f.z, f.r * (0.4 + 0.7 * (k / D.ringTicks)), 0.35, 0.6 * (1 - k / D.ringTicks), P.white);
          if (k < D.ticks) for (let i = 0; i < n; i++) {
            const a = hash01(f.id, i) * TAU, sp = D.out * (0.5 + 0.5 * hash01(f.id, i + 40)), sz = D.size * (0.6 + 0.6 * hash01(f.id, i + 80)) * shrink(k / D.ticks);
            add(3, f.x + Math.cos(a) * sp * sec, 0.2 + arc(D.up * (0.6 + 0.4 * hash01(f.id, i + 9)), sec), f.z + Math.sin(a) * sp * sec, sz, sz * 1.2, sz, a, k * 0.2, i % 3 ? P.ice : P.white);
          }
          break;
        }
        case 'glacier_spikes': { // S1: ice spikes burst up through the ring band, hold, sink
          const D = F.spikes, n = low ? D.count / 2 : D.count, mid = (f.ri + f.r) / 2, life = D.rise + D.hold + D.sink;
          if (k >= life) break;
          const hk = k < D.rise ? k / D.rise : k < D.rise + D.hold ? 1 : 1 - (k - D.rise - D.hold) / D.sink;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + hash01(f.id, i) * 0.3, rr = mid + (hash01(f.id, i + 30) - 0.5) * (f.r - f.ri) * 0.7, h = D.h * (0.7 + 0.6 * hash01(f.id, i + 60)) * hk;
            add(2, f.x + Math.cos(a) * rr, h * 0.5, f.z + Math.sin(a) * rr, D.w, h, D.w, a, (hash01(f.id, i + 90) - 0.5) * 0.5, i % 4 ? P.ice : P.white);
          }
          if (k < 8) ring(f.x, f.z, mid, f.r - f.ri, 0.35 * (1 - k / 8), P.ice);
          break;
        }
        case 'ice_lances': { // S2: a lance flies the length of each line (or up to the wall chunk that stopped it), a frost streak stays
          const D = F.lance, len = f.stop ?? f.r;
          if (k < D.ticks) { const d = len * (k / D.ticks); add(1, f.x + f.dx * d, 1.1, f.z + f.dz * d, D.w, D.w, D.len, Math.atan2(f.dx, f.dz), 0, P.white); add(4, f.x + f.dx * d * 0.85, 1.0, f.z + f.dz * d * 0.85, D.w * 0.7, D.w * 0.7, D.len * 0.6, Math.atan2(f.dx, f.dz), 0, P.ice); }
          if (k < D.streakTicks) streak(f.x, f.z, f.dx, f.dz, len * Math.min(1, k / D.ticks), 0.5, 0.5 * (1 - k / D.streakTicks), P.white);
          break;
        }
        case 'shard_storm': { // S4: the ring's chunks fly out through its band
          const D = F.storm, n = low ? D.fly / 2 : D.fly;
          if (k < D.flyTicks) for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + f.ri * 0.37, rr = f.ri + (f.r - f.ri) * (k / D.flyTicks), sz = 0.45 * shrink(k / D.flyTicks);
            add(3, f.x + Math.cos(a) * rr, 0.6 + 0.6 * hash01(f.id, i), f.z + Math.sin(a) * rr, sz, sz, sz * 1.6, a + Math.PI / 2, 0, i % 2 ? P.ice : P.violet);
          }
          if (k < 8) ring(f.x, f.z, (f.ri + f.r) / 2, f.r - f.ri, 0.3 * (1 - k / 8), P.lumen);
          break;
        }
        case 'pillar': { // S3: an ice pillar shatters
          const D = F.pillar, n = low ? D.shards / 2 : D.shards;
          if (k < D.ticks) for (let i = 0; i < n; i++) {
            const a = hash01(100 + f.id, i) * TAU, sp = D.out * (0.4 + 0.6 * hash01(100 + f.id, i + 20)), sz = D.size * (0.5 + 0.7 * hash01(100 + f.id, i + 50)) * shrink(k / D.ticks);
            add(1, f.x + Math.cos(a) * sp * sec, 0.5 + 2.5 * hash01(100 + f.id, i + 70) * (1 - k / D.ticks) + arc(D.up * 0.4, sec), f.z + Math.sin(a) * sp * sec, sz, sz * 1.4, sz, a, k * 0.15, i % 3 ? P.ice : P.lumen);
          }
          break;
        }
        case 'phase': { // phase 2: the outer ice armour bursts off
          const D = F.phase, n = low ? D.shards / 2 : D.shards;
          if (k < D.ticks) for (let i = 0; i < n; i++) {
            const a = hash01(7, i) * TAU, sp = D.out * (0.5 + 0.5 * hash01(7, i + 30)), sz = D.size * (0.6 + 0.6 * hash01(7, i + 60)) * shrink(k / D.ticks);
            add(1, f.x + Math.cos(a) * sp * sec, 1.5 + arc(D.up * (0.5 + 0.5 * hash01(7, i + 90)), sec), f.z + Math.sin(a) * sp * sec, sz, sz * 1.3, sz, a, k * 0.25, i % 2 ? P.ice : P.white);
          }
          if (k < 14) ring(f.x, f.z, 1.5 + k * 0.6, 0.6, 0.5 * (1 - k / 14), P.violet);
          break;
        }
        case 'ice_starfall': { // S5: the meteor's impact
          const D = F.meteor, n = low ? D.impact / 2 : D.impact;
          if (k < D.impactTicks) for (let i = 0; i < n; i++) {
            const a = hash01(f.id, i) * TAU, sp = 2.2 * (0.5 + 0.5 * hash01(f.id, i + 11)), sz = 0.4 * shrink(k / D.impactTicks);
            add(2, f.x + Math.cos(a) * sp * sec, 0.2 + arc(3, sec), f.z + Math.sin(a) * sp * sec, sz, sz * 1.2, sz, a, k * 0.2, i % 2 ? P.ice : P.white);
          }
          if (k < 10) ring(f.x, f.z, f.r * (0.5 + 0.6 * k / 10), 0.4, 0.55 * (1 - k / 10), P.white);
          break;
        }
        case 'ice_prison': { // S6: the cold wave bursts inside, snow puffs up, the walls break into chunks thrown outward
          const D = F.prison, u = k / D.wave;
          if (u < 1) ring(f.x, f.z, 0.6 + (f.r - 0.6) * u, 0.9, 0.55 * (1 - u), P.white);
          const np = low ? D.puffs / 2 : D.puffs;
          if (k < D.debrisTicks) for (let i = 0; i < np; i++) {
            const a = hash01(f.id, i) * TAU, rr = f.r * Math.sqrt(hash01(f.id, i + 20)), sz = 0.55 * shrink(k / D.debrisTicks);
            add(2, f.x + Math.cos(a) * rr, 0.3 + arc(2.4 + 1.5 * hash01(f.id, i + 40), sec), f.z + Math.sin(a) * rr, sz * 1.3, sz, sz * 1.3, a, 0, i % 3 ? P.snow : P.white);
          }
          const nd = low ? D.debris / 2 : D.debris, gapCos = 0.906308, R = f.r + 0.35;
          if (k < D.debrisTicks) for (let i = 0; i < nd; i++) {
            const a = (i / nd) * TAU + hash01(f.id, i + 60) * 0.3, ca = Math.cos(a), sa = Math.sin(a);
            if (f.exits?.some((e) => ((e.x - f.x) * ca + (e.z - f.z) * sa) / R >= gapCos)) continue; // no wall stood in a gap
            const sp = 2.2 * (0.5 + 0.5 * hash01(f.id, i + 80)), sz = 0.5 * (0.6 + 0.6 * hash01(f.id, i + 90)) * shrink(k / D.debrisTicks);
            add(1, f.x + ca * (R + sp * sec), 0.8 + arc(3.2 * (0.5 + 0.5 * hash01(f.id, i + 99)), sec), f.z + sa * (R + sp * sec), sz, sz * 1.5, sz, a, k * 0.2, i % 3 ? P.ice : P.white);
          }
          break;
        }
        case 'block': { // S6: a lance shatters on a wall chunk
          const n = low ? F.prison.block / 2 : F.prison.block;
          if (k < 14) for (let i = 0; i < n; i++) {
            const a = hash01(f.id + 7, i) * TAU, sz = 0.28 * shrink(k / 14);
            add(2, f.x + Math.cos(a) * 1.8 * sec, 1.0 + arc(2.5, sec), f.z + Math.sin(a) * 1.8 * sec, sz, sz * 1.3, sz, a, k * 0.3, i % 2 ? P.white : P.ice);
          }
          if (k < 8) ring(f.x, f.z, 0.5 + k * 0.12, 0.25, 0.5 * (1 - k / 8), P.white);
          break;
        }
        case 'heart_avalanche': { // the ult: the avalanche wave sweeps out over the platform (the safe spots behind the pillars stay clear)
          const D = F.ult, n = low ? D.wave / 2 : D.wave, u = k / D.waveTicks;
          if (u < 1) for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU, rr = 1.5 + (f.r - 1.5) * u, px = f.x + Math.cos(a) * rr, pz = f.z + Math.sin(a) * rr;
            if (f.safe?.some((sp) => (px - sp.x) * (px - sp.x) + (pz - sp.z) * (pz - sp.z) < sp.r * sp.r)) continue;
            const sz = D.waveSize * (0.7 + 0.6 * hash01(f.id, i)) * (1 - 0.5 * u);
            add(1, px, 0.4 + 0.5 * hash01(f.id, i + 7), pz, sz * 1.4, sz, sz, a + Math.PI / 2, 0, i % 3 ? P.snow : P.white);
          }
          if (u < 1) ring(f.x, f.z, 1.5 + (f.r - 1.5) * u, 1.2, 0.45 * (1 - u), P.snow);
          break;
        }
      }
    }
    if (s) {
      // S3: frost puffs left along the slide
      for (const p of this.trail) {
        const k = r - p.tick; if (k < 0 || (p.tick % F.slide.everyTicks) !== 0) continue;
        const sz = F.slide.size * shrink(k / F.slide.life); add(5, p.x + (hash01(p.tick, 1) - 0.5), 0.25 + k * 0.03, p.z + (hash01(p.tick, 2) - 0.5), sz, sz * 0.7, sz, hash01(p.tick, 3) * TAU, 0, P.snow);
      }
      const b = s.boss;
      // S4: chunks orbit the boss and its crystal heart glows while the storm is out
      if (s.started && b.state === 'cast' && b.atk === 'shard_storm') {
        const D = F.storm, n = low ? D.orbit / 2 : D.orbit;
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r * 0.18; add(2, b.x + Math.cos(a) * D.orbitR, D.orbitY + Math.sin(r * 0.3 + i) * 0.3, b.z + Math.sin(a) * D.orbitR, 0.5, 0.6, 0.5, a, 0.4, i % 2 ? P.ice : P.white); }
        const pulse = 1 + 0.18 * Math.sin(r * 0.6);
        add(0, b.x, D.heartY, b.z, D.heartSize * pulse, D.heartSize * 1.4 * pulse, D.heartSize * pulse, r * 0.1, 0, P.lumen);
      }
      // the ult: the boss rises, ice whirls round it (DES-023 §3.2 step 1)
      if (s.started && (b.state === 'ult_rise' || b.state === 'ult_cast')) {
        const D = F.ult, n = low ? D.whirl / 2 : D.whirl, grow = b.state === 'ult_cast' ? 1 : 0.5;
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r * 0.35, rr = D.whirlR0 + (D.whirlR1 - D.whirlR0) * grow * hash01(9, i); add(2, b.x + Math.cos(a) * rr, 1 + D.riseY * hash01(9, i + 20) + 1.2 * grow, b.z + Math.sin(a) * rr, 0.55, 0.7, 0.55, a, r * 0.1, i % 3 ? P.ice : P.violet); }
        add(0, b.x, F.storm.heartY + 1, b.z, 0.6, 0.85, 0.6, r * 0.1, 0, P.lumen);
      }
      // S6: the prison's walls (gameplay: they stop the player, so they are drawn first and on Low too) and its glowing exits
      const pr = s.prison;
      if (s.started && pr) {
        const D = F.prison, rise = Math.min(1, Math.max(0, (r - pr.at) / D.riseTicks)), up = rise * rise * (3 - 2 * rise);
        const half = Math.acos(Math.min(1, pr.exitCos)), gaps = pr.exits.map(([gx, gz]) => Math.atan2(gz, gx));
        const inGap = (a: number, pad: number) => gaps.some((g) => { let d = Math.abs(a - g) % TAU; if (d > Math.PI) d = TAU - d; return d < half + pad; });
        const slab = (a: number, h: number, w: number, c: V3, seed: number) => {
          const sy = h * up * (0.8 + 0.4 * hash01(seed, 3)), x = pr.x + Math.cos(a) * pr.R, z = pr.z + Math.sin(a) * pr.R;
          add(0, x, sy * 0.32, z, w, sy, pr.wallT * 2, -a - Math.PI / 2, (hash01(seed, 5) - 0.5) * 0.25, c);
        };
        for (let i = 0, n = Math.round(TAU / D.step); i < n; i++) {
          const a = (i / n) * TAU, b = a + Math.PI / n;
          if (!inGap(a, D.step * 0.45)) slab(a, D.h, D.w, i % 3 ? P.ice : P.white, i + 1);
          if (!inGap(b, D.step * 0.5)) add(0, pr.x + Math.cos(b) * pr.R, 0.3 * up, pr.z + Math.sin(b) * pr.R, D.w * 1.25, D.baseH * up, pr.wallT * 2.3, -b - Math.PI / 2, 0, P.deep); // a low solid base between the crystals
        }
        const pulse = 0.85 + 0.15 * Math.sin(r * 0.5);
        for (const g of gaps) {
          for (const sgn of [1, -1]) slab(g + sgn * half, D.endH * pulse, 0.7, P.lumen, 50 + Math.round(g * 10) + sgn); // the wall ends of a gap glow
          const cx = Math.cos(g), cz = Math.sin(g);
          for (let j = 0; j < D.chevrons; j++) { // lumen marks on the ground leading out, a wave running outward
            const rr = pr.R - 0.9 + j * 0.8, beat = 0.75 + 0.25 * Math.sin(r * 0.45 - j * 1.4);
            add(0, pr.x + cx * rr, 0.08, pr.z + cz * rr, 0.85 * beat * up, 0.08, 0.55 * beat * up, -g - Math.PI / 2, 0, P.lumen);
          }
        }
      }
      // S6: the standing wall chunks (solid, they stop S2 lances): dropped at the burst, sinking at the end of their life
      for (const c of s.shards ?? []) {
        const D = F.prison, left = c.until - r, age = r - c.from, drop = Math.min(1, Math.max(0, age / D.dropTicks)), sink = Math.min(1, Math.max(0, left / D.sinkTicks));
        if (left <= 0) continue;
        const seed = Math.round(c.x * 13 + c.z * 7), y = (1 - drop) * 1.4 - (1 - sink) * 0.6;
        // as wide as the sim's solid circle (2 r), deep ice blue so it reads on the snow, a white chip on top
        add(0, c.x, c.r * 2.6 * 0.35 * sink + y, c.z, c.r * 2 * sink, c.r * 2.6 * sink, c.r * 2 * sink, hash01(seed, 1) * TAU, 0.2, P.deep);
        add(1, c.x + 0.2, c.r * 2.1 * sink + y, c.z - 0.1, c.r * 0.9 * sink, c.r * 1.1 * sink, c.r * 0.9 * sink, hash01(seed, 2) * TAU, -0.3, P.white);
      }
      // S5: each meteor falls onto its warning in the warning's last ticks
      for (const t of this.pending) {
        if (t.atk !== 'ice_starfall') continue;
        const left = t.t * 30; if (left > F.meteor.fallTicks) continue;
        const u = 1 - left / F.meteor.fallTicks, y = F.meteor.fromY * (1 - u * u) + 0.4;
        add(0, t.x + (1 - u) * 1.2, y, t.z - (1 - u) * 0.8, F.meteor.size[0], F.meteor.size[1], F.meteor.size[2], t.id * 0.7, 0.35, P.ice);
      }
    }
    // budget: most important first (lower pri), drop the rest
    const cap = low ? F.cap.low : F.cap.medium;
    this.insts.sort((a, b) => a.pri - b.pri);
    const drawn = Math.min(cap, this.insts.length);
    for (let i = 0; i < drawn; i++) { const q = this.insts[i]; put(q.x, q.y, q.z, q.sx, q.sy, q.sz, q.yaw, q.tilt, q.c); }
    this.last = { lines: nTri, instances: drawn, dropped: this.insts.length - drawn, effects: this.fx.length };
  }
}
