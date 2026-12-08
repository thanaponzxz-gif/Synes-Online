// Synes Online — the `ninja-stage2-2` sim (DES-023 §3): stage 2 "ทะเลสาบผลึกเยือกแข็ง" with its boss Hymar, the Frostheart Colossus.
// Same rules as world.ts / ninjaWorld.ts: deterministic, runs on client and server, no engine/DOM, no Math.random/Date/trig.
// Everything of NinjaWorld stays (the ninja, the small enemies, gates, triggers, checkpoints). Only the boss slot runs other moves:
// the actor keeps kind `prismback` (so every "is this the boss" rule, its hitbox and the victory stay the same), with HYMAR's
// numbers (shared/data/tuning.ts, every one a team B placeholder):
//   S1 glacier_slam  a circle in front of the boss; when the fists land, a ring of ice spikes round the impact (centre safe)
//   S2 ice_lances    three lines in a fan (one hit at most); the gaps between them are safe
//   S3 glacier_slide a heavy line; the boss slides along it; a pillar it hits breaks and it is stunned long, else stunned short
//   S4 shard_storm   rings expanding out from the boss one after another, each with a safe gap (a spiral); the crystal heart is
//                    open while it lasts (hits on the boss x HYMAR.heartMul)
//   phase 2 (50%)    a short roar: no attack, every boss warning taken away, pillars regrow; then smaller, faster, warnings x0.85
//   S5 ice_starfall  phase 2: meteors one after another on (or near) the player's spot; where = a hash of the tick (no random)
//   ult (25%, once)  "หัวใจหิมะถล่ม": rises to the middle, warns the whole platform except a safe disc behind each pillar (dodge
//                    i-frames do not help), then every pillar breaks and the boss falls stunned long.
//   S6 ice_prison    phase 2, any range (close: it leaps back first) (2026-12-04, owner "ทำ"): ice walls rise at once round the player with
//                    1-2 exit gaps (where = a hash of the tick), the inside is warned red and a cold wave bursts there; the walls stop
//                    the player only. At the burst they break into chunks that stand 4 s: solid for the player, and an S2 lance flying
//                    at someone behind one is stopped by it. The boss always throws S2 next. The sim had no obstacle that appears during
//                    play: the walls and chunks are this world's own (`hy.prison`, `hy.shards`), pushed in pushFromObstacles().
// Hymar's own state lives in `hy`, never in `ns` / `ps`, so the other ninja rulesets' state is untouched.
import { HYMAR, TICK, NINJA, type AttackDef } from '../data/tuning.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import type { Actor, Telegraph } from './world.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { norm, dist, dist2, DIRS16 } from './math.ts';
import { segDist2 } from './ninjaGeom.ts';
import { NINJA_STAGE2_FROST_RULESET, type NinjaRuleset } from './ruleset.ts';
import type { Loadout } from './loadout.ts';

const H = HYMAR, A = HYMAR.attacks;
/** S6: the prison standing now: its centre, its exit gaps (DIRS16 indices), the id of its warning and the tick it rose on */
export interface IcePrison { x: number; z: number; exits: number[]; tele: number; at: number }
/** S6: a chunk of the broken wall, up while tick < until */
export interface IceShard { x: number; z: number; r: number; until: number }
/** integer hash (no random, no trig): the same answer on client and server for the same tick (S5) */
export function hash32(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

export class FrostWorld extends NinjaWorld {
  /** Hymar's own state (DES-023). `group` numbers the multi-line moves (one hit per group per tick); `star*` S5's next meteor;
   *  `follow` the next slide is the phase-2 follow-up (longer warning); `ultDone` the ult was used; `from` where the ult rise began;
   *  `prison` the S6 walls standing now; `shards` the chunks of the last burst prison */
  hy = { group: 0, starK: 0, starAt: 0, follow: false, ultDone: false, fromX: 0, fromZ: 0, toX: 0, toZ: 0, prison: null as IcePrison | null, shards: [] as IceShard[] };

  constructor(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: NinjaRuleset = NINJA_STAGE2_FROST_RULESET, loadout: Loadout | null = null) {
    super(seed, variant, ruleset, loadout); // DES-037 loadout as in NinjaWorld
    const b = this.boss;
    b.r = H.radius; b.maxHp = H.maxHp; b.hp = H.maxHp;
  }

  override bossNameTh(): string { return H.nameTh; }
  override bossPhaseTh(): string { return '⚠ ไฮมาร์ปลุกพายุหิมะ!'; }
  override bossUltTh(): string { return `⚠ ${A.heart_avalanche.nameTh}! วิ่งไปหลังเสาผลึก`; }
  override bossStunTh(): string { return this.boss.atk === 'heart_avalanche' ? '💥 ไฮมาร์ล้มลง! หัวใจผลึกเปิด — โจมตีเลย!' : super.bossStunTh(); }

  /** S4: the crystal heart is open while the shard storm is out */
  heartOpen(): boolean { const b = this.boss; return b.alive && b.state === 'cast' && b.atk === 'shard_storm'; }
  protected override bossMul(e: Actor, stunned: boolean): number {
    const m = super.bossMul(e, stunned);
    return e === this.boss && this.heartOpen() ? m * H.heartMul : m;
  }

  /** NinjaWorld's resolution, plus: a group (the three lances) hits at most once; `pierce` attacks ignore dodge i-frames; a lance is
   *  stopped by a wall chunk between its line's start and the player (S6); the prison's warning running out is its burst */
  protected override updateTelegraphs() {
    const p = this.player, keep: Telegraph[] = [], hit = new Set<number>(), pr = this.hy.prison;
    if (this.hy.shards.length) this.hy.shards = this.hy.shards.filter((s) => s.until > this.tick);
    let burst = false;
    for (const t of this.tele) {
      if (t.tk !== undefined) { keep.push(t); continue; } // DES-043: a leader's ring, resolved by its owner (NinjaWorld.leader)
      t.t -= TICK;
      if (t.t > 0) { keep.push(t); continue; }
      if (pr && t.id === pr.tele) burst = true;
      if (!t.area || !this.insideTele(t, p.x, p.z, p.r * 0.5)) continue;
      if (t.atk.id === 'ice_lances') { const s = this.shardCover(t, p.x, p.z); if (s) { this.events.push({ t: 'lance-block', tele: t.id, x: s.x, z: s.z }); continue; } }
      if (t.group !== undefined) { if (hit.has(t.group)) continue; hit.add(t.group); }
      this.hurtQ.push({ src: t.owner, dmg: t.atk.dmg, enemyTh: t.enemyTh, atk: t.atk, token: t.id, pierce: t.atk.pierce });
    }
    this.tele = keep;
    if (burst) this.burstPrison();
  }

  // ---------------------------------------------------------------- S6 ice prison
  /** the exit gaps of a prison round (cx,cz), as DIRS16 indices: the first from a hash of the tick (no random), then the most
   *  opposite one; a gap counts when its middle point on the wall line is open walkable ground for the player's body, and the way
   *  from the middle out to it is clear of standing pillars and the boss's body. [] = no way out (the prison is not raised). */
  prisonExits(cx: number, cz: number): number[] {
    const P = H.prison, pr = this.player.r, b = this.boss, out: number[] = [];
    const ok = (k: number) => {
      const [dx, dz] = DIRS16[k], gx = cx + dx * P.R, gz = cz + dz * P.R, m = pr + 0.05;
      if (!this.walkableAt(gx, gz, pr)) return false;
      for (const pl of this.pillars) if (pl.alive && segDist2(cx + dx * 0.3, cz + dz * 0.3, gx, gz, pl.x, pl.z) < (pl.r + m) * (pl.r + m)) return false;
      return dist2(gx, gz, b.x, b.z) >= (b.r + m) * (b.r + m);
    };
    const k0 = hash32(this.tick, 0x56) % 16;
    for (let i = 0; i < 16 && !out.length; i++) if (ok((k0 + i) % 16)) out.push((k0 + i) % 16);
    if (out.length && P.exits > 1) for (const o of [8, 7, 9, 6, 10]) { const k = (out[0] + o) % 16; if (ok(k)) { out.push(k); break; } }
    return out;
  }
  /** S6 at the burst: the walls break into chunks on the wall line, every other 22.5 degrees from the first gap and at least 45
   *  degrees from any gap (a chunk never stands in an exit), on walkable ground only */
  protected burstPrison() {
    const pr = this.hy.prison!, P = H.prison, shards: IceShard[] = [];
    for (let i = 2; i < 16 && shards.length < P.shards; i += 2) {
      const k = (pr.exits[0] + i) % 16, [dx, dz] = DIRS16[k];
      if (pr.exits.some((e) => dx * DIRS16[e][0] + dz * DIRS16[e][1] > 0.75)) continue;
      const x = pr.x + dx * P.R, z = pr.z + dz * P.R;
      if (this.walkableAt(x, z, 0)) shards.push({ x, z, r: P.shardR, until: this.tick + P.shardTicks });
    }
    this.hy.prison = null; this.hy.shards = shards;
    this.events.push({ t: 'prison-burst', x: pr.x, z: pr.z });
  }
  /** S6: a standing chunk that an S2 lance (line t) meets before it reaches (x,z): the chunk lies on the line's start side of the
   *  player and the player's centre is in its shadow along the lance (within the chunk's radius of the line through it) */
  shardCover(t: Telegraph, x: number, z: number): IceShard | null {
    const ap = (x - t.x) * t.dx + (z - t.z) * t.dz;
    for (const s of this.hy.shards) {
      if (s.until <= this.tick) continue;
      const as = (s.x - t.x) * t.dx + (s.z - t.z) * t.dz;
      if (as <= 0 || as >= ap) continue;
      const perp = (x - s.x) * t.dz - (z - s.z) * t.dx;
      if (perp <= s.r && perp >= -s.r) return s;
    }
    return null;
  }
  /** World's scenery push, plus for the player only: the prison walls (an arc of half-thickness wallT on the wall line, round ends at
   *  the gaps; the side is kept: inside stays inside) and the standing chunks (circles) */
  override pushFromObstacles(a: { x: number; z: number; r: number }): boolean {
    let moved = super.pushFromObstacles(a);
    if (a !== this.player) return moved;
    const pr = this.hy.prison, P = H.prison;
    if (pr) {
      const m = P.wallT + a.r;
      for (let pass = 0; pass < 2; pass++) {
        const dx = a.x - pr.x, dz = a.z - pr.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d < P.R - m || d > P.R + m || d < 1e-9) break; // clear of the wall band
        const ux = dx / d, uz = dz / d;
        let gate = -1;
        for (const k of pr.exits) if (ux * DIRS16[k][0] + uz * DIRS16[k][1] >= P.exitCos) { gate = k; break; }
        if (gate < 0) { const R = d < P.R ? P.R - m : P.R + m; a.x = pr.x + ux * R; a.z = pr.z + uz * R; moved = true; continue; }
        const [gx, gz] = DIRS16[gate], c = P.exitCos, s = P.exitSin;
        let any = false;
        for (const sg of [1, -1]) { // the two wall ends of this gap
          const ex = pr.x + (gx * c - sg * gz * s) * P.R, ez = pr.z + (sg * gx * s + gz * c) * P.R, qx = a.x - ex, qz = a.z - ez, q2 = qx * qx + qz * qz;
          if (q2 >= m * m) continue;
          const q = Math.sqrt(q2);
          if (q > 1e-9) { a.x = ex + (qx / q) * m; a.z = ez + (qz / q) * m; } else { a.x = ex + gx * m; a.z = ez + gz * m; }
          any = true;
        }
        if (!any) break;
        moved = true;
      }
    }
    for (const s of this.hy.shards) {
      if (s.until <= this.tick) continue;
      const dx = a.x - s.x, dz = a.z - s.z, m = a.r + s.r, d2 = dx * dx + dz * dz;
      if (d2 >= m * m) continue;
      const d = Math.sqrt(d2);
      if (d > 1e-6) { a.x = s.x + (dx / d) * m; a.z = s.z + (dz / d) * m; } else { a.x = s.x; a.z = s.z + m; }
      moved = true;
    }
    return moved;
  }
  /** S6: the leap back (smooth, over the pillars like the ult rise), then the walls */
  protected prisonLeap(a: Actor) {
    const k = 1 - Math.max(0, a.st) / H.prison.leap, s = k * k * (3 - 2 * k);
    a.x = this.hy.fromX + (this.hy.toX - this.hy.fromX) * s; a.z = this.hy.fromZ + (this.hy.toZ - this.hy.fromZ) * s;
    if (a.st <= 0) this.risePrison(a);
  }
  /** S6: the walls rise round the player's spot now, the inside is warned. If the player followed the leap (or the arena edge cut it
   *  short) the ring moves off the boss along the line from it, so its body is never inside; no way out from there = S2 instead. */
  protected risePrison(a: Actor) {
    const P = H.prison, p = this.player, need = P.R + P.wallT + a.r + 0.2;
    let cx = p.x, cz = p.z;
    const d = dist(a.x, a.z, cx, cz);
    if (d < need) { const [vx, vz] = d > 1e-6 ? norm(cx - a.x, cz - a.z) : [a.fx, a.fz]; cx = a.x + vx * need; cz = a.z + vz * need; }
    const exits = this.prisonExits(cx, cz);
    if (!exits.length) { this.start(a, 'ice_lances'); return; }
    const [fx, fz] = norm(p.x - a.x, p.z - a.z); a.fx = fx; a.fz = fz;
    const t = this.tele2(a, A.ice_prison, cx, cz, 0, 1, A.ice_prison.windup, true, { exits: exits.map((k) => ({ x: cx + DIRS16[k][0] * P.R, z: cz + DIRS16[k][1] * P.R })) });
    this.hy.prison = { x: cx, z: cz, exits, tele: t.id, at: this.tick };
    a.state = 'cast'; a.st = A.ice_prison.windup + 2 * TICK;
    this.events.push({ t: 'prison-rise', x: cx, z: cz }); this.hint('prison');
  }
  protected override fall(now: number) { super.fall(now); this.hy.prison = null; this.hy.shards = []; } // (the warning went with the fall)
  protected override kill(e: Actor) { super.kill(e); if (e === this.boss) { this.hy.prison = null; this.hy.shards = []; } }

  /** a telegraph with this world's extra fields; `w` = the attack's own windup already scaled */
  protected tele2(a: Actor, atk: AttackDef, x: number, z: number, dx: number, dz: number, w: number, area: boolean, extra: Partial<Telegraph> = {}): Telegraph {
    const t = this.addTele(a, H.nameTh, atk, x, z, dx, dz, w, area);
    Object.assign(t, extra);
    if (atk.ri !== undefined && t.ri === undefined) t.ri = atk.ri;
    return t;
  }

  // ---------------------------------------------------------------- the boss
  protected override prismback(a: Actor) {
    if (!this.bossStarted) return;
    a.st -= TICK;
    switch (a.state) {
      case 'intro':
        if (a.st <= 0) { a.state = 'approach'; a.st = 0.6; }
        break;
      case 'roar': // the phase change: nothing is thrown, nothing can hurt the player
        if (a.st <= 0) { a.state = 'approach'; a.st = 0.4; }
        break;
      case 'ult_rise': this.ultRise(a); break;
      case 'prison_leap': this.prisonLeap(a); break;
      case 'ult_cast':
        if (a.st <= 0) this.ultLand(a);
        break;
      case 'approach': {
        const d = this.chase(a, this.phase === 2 ? H.speedP2 : H.speed, 3.4);
        if (a.st <= 0) this.choose(a, d);
        break;
      }
      case 'windup':
        if (a.st > 0) break;
        if (a.atk === 'glacier_slide') { a.state = 'charge'; a.travel = 0; a.hitDone = false; break; }
        if (a.atk === 'glacier_slam') { // S1: the fists are down; ice spikes burst in a ring round the impact (its centre is safe)
          this.tele2(a, A.glacier_spikes, a.tx, a.tz, 0, 1, A.glacier_spikes.windup * this.mul(), true);
        }
        a.state = 'recover'; a.st = H.recover[a.atk as keyof typeof H.recover] ?? 0.8;
        break;
      case 'cast':
        if (a.atk === 'ice_starfall') { this.starfall(a); break; }
        if (a.atk === 'ice_prison') { // S6: it holds the prison until the burst (or its warning went without one), then S2 follows
          const pr = this.hy.prison;
          if (pr && this.tele.some((t) => t.id === pr.tele)) break;
          this.hy.prison = null;
          a.state = 'recover'; a.st = H.recover.ice_prison; this.bossNext = 'ice_lances';
          break;
        }
        if (a.st <= 0) { a.state = 'recover'; a.st = H.recover[a.atk as keyof typeof H.recover] ?? 0.6; }
        break;
      case 'charge': this.slide(a); break;
      case 'stunned':
        if (a.st <= 0) { a.state = 'recover'; a.st = 0.3; }
        break;
      case 'recover':
        if (a.st > 0) break;
        if (this.phase === 1 && a.hp <= a.maxHp * H.phase2At) this.phaseTwo(a);
        else if (this.phase === 2 && !this.hy.ultDone && a.hp <= a.maxHp * H.ultAt) this.ultStart(a);
        else { a.state = 'approach'; a.st = this.rng.range(0.5, 1.2) * (this.phase === 2 ? 0.75 : 1); }
        break;
    }
  }

  /** warning-time multiplier (phase 2 shortens them a little) */
  protected mul(): number { return this.phase === 2 ? H.windupMulP2 : 1; }

  /** phase 2 (DES-023 §3.2): a short roar with no attack and no boss warning left; the outer ice falls off (smaller), pillars regrow */
  protected phaseTwo(a: Actor) {
    this.phase = 2; a.state = 'roar'; a.st = H.roar; a.r = H.radiusP2;
    this.tele = this.tele.filter((t) => t.owner !== a.id);
    if (this.pillars.some((pl) => !pl.alive)) { for (const pl of this.pillars) pl.alive = true; this.events.push({ t: 'pillars-regrow' }); }
    this.events.push({ t: 'boss-phase' }); this.hint('phase2');
  }

  /** S5: one meteor warning every `everyTicks` on the player's spot at that tick (or up to 2.4 m off it, by a hash of the tick);
   *  when the last has landed the boss pants (recover.ice_starfall). The rng is not used, so S5 never shifts any later choice. */
  protected starfall(a: Actor) {
    const S = H.starfall, p = this.player;
    if (this.hy.starK < S.count && this.tick >= this.hy.starAt) {
      const h = hash32(this.tick, this.hy.starK + 1), k = this.hy.starK === 0 ? 0 : S.offsets[(h >>> 8) % S.offsets.length], v = DIRS16[h % 16];
      const [x, z] = this.clampArena(p.x + v[0] * k, p.z + v[1] * k, 0.5);
      this.tele2(a, A.ice_starfall, x, z, 0, 1, A.ice_starfall.windup * this.mul(), true);
      this.hy.starK++; this.hy.starAt = this.tick + S.everyTicks;
      return;
    }
    if (this.hy.starK >= S.count && !this.tele.some((t) => t.owner === a.id && t.atk.id === 'ice_starfall')) {
      a.state = 'recover'; a.st = H.recover.ice_starfall;
      if (this.pillars.some((pl) => pl.alive)) { this.bossNext = 'glacier_slide'; this.hy.follow = true; this.hint('pillarP2'); }
    }
  }

  // ---------------------------------------------------------------- the ult "หัวใจหิมะถล่ม" (25%, once)
  protected arenaCentre(): { x: number; z: number; r: number } {
    const s = this.level.walkable.find((w) => w.id === 'arena')!;
    return s.type === 'circle' ? { x: s.x, z: s.z, r: s.r } : { x: this.boss.sx, z: this.boss.sz, r: 12 };
  }
  protected ultStart(a: Actor) {
    this.hy.ultDone = true; this.hy.fromX = a.x; this.hy.fromZ = a.z;
    this.hy.shards = []; // S6's chunks never stand in the way to the safe discs
    a.state = 'ult_rise'; a.st = H.ult.rise; a.atk = 'heart_avalanche'; a.lastAtk = 'heart_avalanche';
    this.tele = this.tele.filter((t) => t.owner !== a.id);
    // the 4 pillars stand again: they are the only cover
    if (this.pillars.some((pl) => !pl.alive)) { for (const pl of this.pillars) pl.alive = true; this.events.push({ t: 'pillars-regrow' }); }
    this.events.push({ t: 'boss-roar' }); this.hint('pillar');
  }
  /** it floats up and glides to the middle of the platform (no pillar stops it), then warns the whole platform */
  protected ultRise(a: Actor) {
    const c = this.arenaCentre(), k = 1 - Math.max(0, a.st) / H.ult.rise;
    a.x = this.hy.fromX + (c.x - this.hy.fromX) * k; a.z = this.hy.fromZ + (c.z - this.hy.fromZ) * k;
    if (a.st > 0) return;
    a.x = c.x; a.z = c.z;
    const safe = this.pillars.map((pl) => { const [dx, dz] = norm(pl.x - c.x, pl.z - c.z); return { x: pl.x + dx * H.ult.safeBehind, z: pl.z + dz * H.ult.safeBehind, r: H.ult.safeR }; });
    this.tele2(a, A.heart_avalanche, c.x, c.z, 0, 1, A.heart_avalanche.windup, true, { r: c.r + 1, safe });
    a.state = 'ult_cast'; a.st = A.heart_avalanche.windup + TICK;
  }
  /** the avalanche has swept the platform: every pillar breaks, the boss falls and is stunned long (the biggest counter window) */
  protected ultLand(a: Actor) {
    for (let i = 0; i < this.pillars.length; i++) if (this.pillars[i].alive) { this.pillars[i].alive = false; this.events.push({ t: 'pillar-break', i }); }
    a.state = 'stunned'; a.st = (H.ult.stunTicks - 0.5) * TICK;
    this.events.push({ t: 'stun', id: a.id, long: true });
  }
  /** the boss floats over the pillars while it rises and casts the ult */
  protected override pushFromPillars(a: Actor) {
    if (a === this.boss && (a.state === 'ult_rise' || a.state === 'ult_cast' || a.state === 'prison_leap')) return;
    super.pushFromPillars(a);
  }

  protected override respawn() {
    super.respawn(); // the boss fight starts over (World: phase 1, pillars, the boss at its spot with full HP)
    Object.assign(this.hy, { starK: 0, starAt: 0, follow: false, ultDone: false, prison: null, shards: [] });
    this.boss.r = H.radius;
  }

  /** pick the next move. Weighted like the crab's choice (same rng), no move twice in a row; `bossNext` forces one (QA). */
  protected choose(a: Actor, d: number) {
    const opts: [string, number][] = [];
    if (d < 5.5) opts.push(['glacier_slam', 3], ['shard_storm', 1.5], ['ice_lances', 1]);
    else opts.push(['glacier_slide', d > 7 ? 3 : 1], ['ice_lances', 2], ['shard_storm', 1]);
    // S6 (phase 2, any range): only where the player stands now has a way out (where the walls finally rise is checked again then)
    if (this.phase === 2 && this.prisonExits(this.player.x, this.player.z).length) opts.push(['ice_prison', H.prison.weight]);
    let pick = opts.filter(([id]) => !(id === a.lastAtk && a.repeat >= 1));
    if (!pick.length) pick = opts;
    let total = 0; for (const [, w] of pick) total += w;
    let r = this.rng.next() * total, id = pick[0][0];
    for (const [k, w] of pick) { if (r < w) { id = k; break; } r -= w; }
    if (this.bossNext !== null) { id = this.bossNext; this.bossNext = null; }
    else if (this.phase === 2 && ++this.p2Moves >= H.p2StarEvery) id = 'ice_starfall';
    if (id === 'ice_starfall') this.p2Moves = 0;
    this.start(a, id);
  }

  protected start(a: Actor, id: string) {
    const p = this.player, mul = this.mul();
    a.repeat = id === a.lastAtk ? a.repeat + 1 : 0; a.lastAtk = id; a.atk = id;
    const [dx, dz] = norm(p.x - a.x, p.z - a.z);
    a.fx = dx; a.fz = dz; a.dx = dx; a.dz = dz;
    if (id === 'glacier_slam') { // S1: a circle in front of the boss, where the fists land
      const ahead = a.r + A.glacier_slam.r * 0.3;
      [a.tx, a.tz] = this.clampArena(a.x + dx * ahead, a.z + dz * ahead, 0);
      const w = A.glacier_slam.windup * mul;
      this.tele2(a, A.glacier_slam, a.tx, a.tz, 0, 1, w, true); a.state = 'windup'; a.st = w;
    } else if (id === 'ice_lances') { // S2: three lines in a fan from the boss, one group (one hit at most)
      const w = A.ice_lances.windup * mul, g = ++this.hy.group, c = H.lanceCos, s = H.lanceSin;
      for (const [ux, uz] of [[dx, dz], [dx * c - dz * s, dx * s + dz * c], [dx * c + dz * s, -dx * s + dz * c]] as const) this.tele2(a, A.ice_lances, a.x, a.z, ux, uz, w, true, { group: g });
      a.state = 'windup'; a.st = w;
    } else if (id === 'glacier_slide') { // S3: the heavy line; the slide follows it (after S5 in phase 2: a longer warning)
      const w = this.hy.follow ? H.followSlideWindup : A.glacier_slide.windup * mul;
      this.hy.follow = false;
      this.tele2(a, A.glacier_slide, a.x, a.z, dx, dz, w, false, { w: 2 * (a.r + this.player.r) }); a.state = 'windup'; a.st = w;
    } else if (id === 'ice_starfall') { // S5: the meteors come one by one while the boss casts (starfall())
      this.hy.starK = 0; this.hy.starAt = this.tick;
      a.state = 'cast'; a.st = 0;
      this.starfall(a);
    } else if (id === 'ice_prison') { // S6: close to the player it leaps back first (its body must stay outside the ring), then the walls
      const P = H.prison, d = dist(a.x, a.z, p.x, p.z);
      if (d < P.minD) {
        const [vx, vz] = d > 1e-6 ? norm(a.x - p.x, a.z - p.z) : [-dx, -dz];
        [this.hy.toX, this.hy.toZ] = this.clampArena(p.x + vx * P.leapTo, p.z + vz * P.leapTo, a.r);
        this.hy.fromX = a.x; this.hy.fromZ = a.z;
        a.state = 'prison_leap'; a.st = P.leap;
      } else this.risePrison(a);
    } else { // S4 shard_storm: rings out from the boss, one after another, each with a gap that turns (a spiral)
      const S = H.storm;
      let gx = -dz, gz = dx; // the first gap is beside the player's line, never on it
      let last = 0;
      for (let k = 0; k < S.rings; k++) {
        const w = (A.shard_storm.windup + k * S.stagger) * mul, ri = S.r0 + k * S.band;
        this.tele2(a, A.shard_storm, a.x, a.z, 0, 1, w, true, { ri, r: ri + S.band, gap: { dx: gx, dz: gz, cos: S.gapCos } });
        [gx, gz] = [gx * S.turnCos - gz * S.turnSin, gx * S.turnSin + gz * S.turnCos];
        last = w;
      }
      a.state = 'cast'; a.st = last + 2 * TICK;
    }
  }

  /** S3: slide along the warned line; the first standing pillar it touches breaks (long stun, +2 meter), else the arena wall or the
   *  end of the line stops it (short stun). Exact tick windows like the crab in NinjaWorld. */
  protected slide(a: Actor) {
    const p = this.player, step = H.slideSpeed * TICK;
    a.x += a.dx * step; a.z += a.dz * step; a.travel += step;
    if (!a.hitDone && dist(a.x, a.z, p.x, p.z) < a.r + p.r) { a.hitDone = true; this.hurtPlayer(A.glacier_slide.dmg, H.nameTh, A.glacier_slide, this.atkToken.get(a.id) ?? null); }
    for (let i = 0; i < this.pillars.length; i++) {
      const pl = this.pillars[i];
      if (pl.alive && dist(a.x, a.z, pl.x, pl.z) < a.r + pl.r) {
        pl.alive = false; this.atkToken.delete(a.id); a.state = 'stunned'; a.st = (H.stunPillarTicks - 0.5) * TICK;
        this.meterGain += NINJA.meter.pillar;
        this.events.push({ t: 'pillar-break', i }, { t: 'stun', id: a.id, long: true });
        return;
      }
    }
    const [cx, cz] = this.clampArena(a.x, a.z, a.r);
    const wall = dist2(cx, cz, a.x, a.z) > 1e-4;
    a.x = cx; a.z = cz;
    if (wall || a.travel >= A.glacier_slide.r) { this.atkToken.delete(a.id); a.state = 'stunned'; a.st = (H.stunMissTicks - 0.5) * TICK; this.events.push({ t: 'stun', id: a.id, long: false }); }
  }
}
