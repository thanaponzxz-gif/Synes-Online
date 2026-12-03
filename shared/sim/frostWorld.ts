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
//                    i-frames do not help), then every pillar breaks and the boss falls stunned long. S6 (ice prison) is not built.
// Hymar's own state lives in `hy`, never in `ns` / `ps`, so the other ninja rulesets' state is untouched.
import { HYMAR, TICK, NINJA, type AttackDef } from '../data/tuning.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import type { Actor, Telegraph } from './world.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { norm, dist, dist2, DIRS16 } from './math.ts';
import { NINJA_STAGE2_FROST_RULESET, type NinjaRuleset } from './ruleset.ts';
import type { Loadout } from './loadout.ts';

const H = HYMAR, A = HYMAR.attacks;
/** integer hash (no random, no trig): the same answer on client and server for the same tick (S5) */
export function hash32(a: number, b: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(b | 0, 0x85ebca6b)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d); h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return (h ^ (h >>> 16)) >>> 0;
}

export class FrostWorld extends NinjaWorld {
  /** Hymar's own state (DES-023). `group` numbers the multi-line moves (one hit per group per tick); `star*` S5's next meteor;
   *  `follow` the next slide is the phase-2 follow-up (longer warning); `ultDone` the ult was used; `from` where the ult rise began */
  hy = { group: 0, starK: 0, starAt: 0, follow: false, ultDone: false, fromX: 0, fromZ: 0 };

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

  /** NinjaWorld's resolution, plus: a group (the three lances) hits at most once; `pierce` attacks ignore dodge i-frames */
  protected override updateTelegraphs() {
    const p = this.player, keep: Telegraph[] = [], hit = new Set<number>();
    for (const t of this.tele) {
      t.t -= TICK;
      if (t.t > 0) { keep.push(t); continue; }
      if (!t.area || !this.insideTele(t, p.x, p.z, p.r * 0.5)) continue;
      if (t.group !== undefined) { if (hit.has(t.group)) continue; hit.add(t.group); }
      this.hurtQ.push({ src: t.owner, dmg: t.atk.dmg, enemyTh: t.enemyTh, atk: t.atk, token: t.id, pierce: t.atk.pierce });
    }
    this.tele = keep;
  }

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
    if (a === this.boss && (a.state === 'ult_rise' || a.state === 'ult_cast')) return;
    super.pushFromPillars(a);
  }

  protected override respawn() {
    super.respawn(); // the boss fight starts over (World: phase 1, pillars, the boss at its spot with full HP)
    Object.assign(this.hy, { starK: 0, starAt: 0, follow: false, ultDone: false });
    this.boss.r = H.radius;
  }

  /** pick the next move. Weighted like the crab's choice (same rng), no move twice in a row; `bossNext` forces one (QA). */
  protected choose(a: Actor, d: number) {
    const opts: [string, number][] = [];
    if (d < 5.5) opts.push(['glacier_slam', 3], ['shard_storm', 1.5], ['ice_lances', 1]);
    else opts.push(['glacier_slide', d > 7 ? 3 : 1], ['ice_lances', 2], ['shard_storm', 1]);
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
