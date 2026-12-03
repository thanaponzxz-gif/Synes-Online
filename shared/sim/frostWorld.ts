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
// Hymar's own state lives in `hy`, never in `ns` / `ps`, so the other ninja rulesets' state is untouched.
import { HYMAR, TICK, NINJA, type AttackDef } from '../data/tuning.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import type { Actor, Telegraph } from './world.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { norm, dist, dist2 } from './math.ts';
import { NINJA_STAGE2_FROST_RULESET, type NinjaRuleset } from './ruleset.ts';

const H = HYMAR, A = HYMAR.attacks;

export class FrostWorld extends NinjaWorld {
  /** Hymar's own state (DES-023). `group` numbers the multi-line moves (one hit per group per tick). */
  hy = { group: 0 };

  constructor(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: NinjaRuleset = NINJA_STAGE2_FROST_RULESET) {
    super(seed, variant, ruleset);
    const b = this.boss;
    b.r = H.radius; b.maxHp = H.maxHp; b.hp = H.maxHp;
  }

  override bossNameTh(): string { return H.nameTh; }
  override bossPhaseTh(): string { return '⚠ ไฮมาร์ปลุกพายุหิมะ!'; }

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
      case 'approach': {
        const d = this.chase(a, H.speed, 3.4);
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
        if (a.st <= 0) { a.state = 'recover'; a.st = H.recover[a.atk as keyof typeof H.recover] ?? 0.6; }
        break;
      case 'charge': this.slide(a); break;
      case 'stunned':
        if (a.st <= 0) { a.state = 'recover'; a.st = 0.3; }
        break;
      case 'recover':
        if (a.st <= 0) { a.state = 'approach'; a.st = this.rng.range(0.5, 1.2); }
        break;
    }
  }

  /** warning-time multiplier (phase 2 shortens them a little; 1 in phase 1) */
  protected mul(): number { return 1; }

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
    } else if (id === 'glacier_slide') { // S3: the heavy line; the slide follows it
      const w = A.glacier_slide.windup * mul;
      this.tele2(a, A.glacier_slide, a.x, a.z, dx, dz, w, false, { w: 2 * (a.r + this.player.r) }); a.state = 'windup'; a.st = w;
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
