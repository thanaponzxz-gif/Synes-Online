// Synes Online — the `ninja-roam-1` sim (DES-007 rev 4 §3, §8.3, §8.4.3; ADR-014): Seyrin, the ninja.
// Same rules as world.ts: deterministic, runs on client and server, no engine/DOM, no Math.random/Date/trig (+ - * / sqrt only).
// Enemies, telegraphs, gates, triggers and checkpoints are World's, run on this ruleset's own snapshot tables (ninjaStage.ts).
// New here: the player's actions, the order of a tick, the damage rules both ways, needles, the sound mark, counterEcho and the
// meter. Integer ticks: an action accepted on tick t0 runs on local ticks [0, end) and "hit 5" happens on tick t0+5.
//
// One tick (DES-007 §3.3):  end actions / expire marks -> accept one command or a dodge cancel -> move the player + scenery ->
// enemies think and move, telegraphs count down, bodies push -> player pulses and flying needles (older source first) ->
// enemy damage on the player (by source actor id; a source killed this tick does nothing) -> meter, triggers.
//
// The fields the renderer / HUD / Auto / test bot already read (`ps`) are mirrored from `ns` at the end of every tick.
import { NINJA, NINJA_SKILL_AIM, NINJA_DES042, NINJA_LEADER, NINJA_CLASS_ID, TICK, type AttackDef, type LeaderType } from '../data/tuning.ts';
import { World, type Actor, type NinjaActionKind, type SimEvent, type Telegraph } from './world.ts';
import { BTN, AXIS, type TickInput } from './input.ts';
import { DEFAULT_VARIANT, dodgeCdSeconds, type RunVariant } from './variant.ts';
import { len, norm, dist, dist2, turnToward } from './math.ts';
import { NINJA_RULESET, skillAimFor, autoBossFor, classIdFor, classIdRule, type NinjaRuleset } from './ruleset.ts';
import { rayCircle, segmentCrossesCircle, walkReach } from './ninjaGeom.ts';
import { NinjaAuto } from './ninjaAuto.ts';
import { classNumbers, classIdKit, classIdNumbers, classIdField, type ClassNums, type ClassField, type ClassIdKit } from './ninjaClass.ts';
import { loadoutPct, type Loadout } from './loadout.ts';

const N = NINJA, CI = NINJA_CLASS_ID;
/** DES-037 par.D: the damage the weapon's % applies to: the basic attack (and the bolt), skills 1-3 and the ult */
const WEAPON_KINDS: ReadonlySet<NinjaActionKind> = new Set<NinjaActionKind>(['attack', 'spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom']);
const freshNeedles = (): number[] => Array.from({ length: N.needle.charges }, () => 0);

export interface NinjaAction {
  id: number; kind: NinjaActionKind; step: number; start: number; end: number;
  /** the command came from Auto (DES-031 par.C: the HUD marks it; nothing in the sim reads it) */
  auto?: boolean;
  /** where it started, and the direction it is locked to (dodge: the dash direction) */
  x: number; z: number; fx: number; fz: number;
  /** dodge: a perfect was already given for this dodge */
  perfect: boolean;
  /** the meter already gave its +1 for this action hitting a stunned target */
  stunGain: boolean;
  /** DES-035: the knight's spin: ids picked on tick 0 (ascending) and how far each was pulled so far */
  pull?: { id: number; m: number }[];
  /** DES-040 §3: skill 3 aimed at a locked enemy: where its circle will be laid (absent = where she stands, the old rule) */
  tx?: number; tz?: number;
  /** DES-049 knight slot 2: the damage its spent ตราปราการ add (set on the press; absent = none) */
  bonus?: number;
}
/** skill 2's magic circle: appeared on tick `at` at (x,z); pulses on its own after the cast is over */
export interface Field { id: number; actionId: number; x: number; z: number; at: number; stunGain: boolean; /** DES-049 slot 3 (class-identity kit): its own size, pulses and life (absent = the chime storm) */ ci?: ClassField; }
export interface Needle { id: number; actionId: number; x: number; z: number; dx: number; dz: number; moves: number; stunGain: boolean; /** DES-031 mage bolt: its combo step (undefined = the old needle) */ step?: number;
  /** DES-049 ranger (class-identity kit only): the arrow of slot 1 / 2, and where any of her arrows was released */ sk?: 1 | 2; ox?: number; oz?: number; }
/** DES-043: a pack (shared/data/packs.ts): members in spawn order, its anchor (the leader's spot), `mode` (idle at home / fighting /
 *  walking home), the last tick of fighting (a member woke, started or landed a round, or was hit), and (stage 1 hunt) the tick the
 *  whole pack may stand up again (-1 = not waiting) */
export interface Pack { id: number; members: Actor[]; ax: number; az: number; mode: 'idle' | 'fight' | 'return'; fightAt: number; reviveAt: number; }
/** DES-043: a leader's attack round: basic or skill, tick 0, hit and end ticks (from tick 0), the shape locked on tick 0, its ring */
export interface LeadRound { skill: boolean; t0: number; hit: number; end: number; ox: number; oz: number; fx: number; fz: number; r: number; cone: boolean; cos: number; tele: Telegraph | null; atk: AttackDef; }
/** DES-043: one monster asking to start an attack round this tick (the shared queue grants at most one per tick) */
interface AtkCand { a: Actor; d: number; kind?: 'puffcap' | 'thornling'; skill?: boolean; }
/** `pierce` (DES-023 ult only): the dodge's i-frames do not stop this hit */
export interface Hurt { src: number; dmg: number; enemyTh: string; atk: AttackDef; token: number | null; pierce?: boolean; }

export class NinjaWorld extends World {
  override auto: NinjaAuto = new NinjaAuto();
  /** DES-036 par.C: whole-run numbers for the result screen. Kept through retries; nothing outside the sim resets them.
   *  start = the first tick with a walk / fight command (or Auto on), end = the victory tick; dmg = HP really taken off (no overkill) by kind */
  run = { start: -1, end: -1, ults: 0, dmg: {} as Record<string, number> };
  /** the ninja's own state (the `ps` fields are a mirror of it for the old readers) */
  ns = {
    action: null as NinjaAction | null,
    potions: N.potion.charges as number,
    /** เส้นเสียง 0..4 */
    meter: 0,
    /** counterEcho is ready while tick < counterUntil */
    counterUntil: 0,
    /** one sound mark per player */
    mark: null as { target: number; at: number } | null,
    needles: [] as Needle[],
    fields: [] as Field[],
    down: false, downTick: 0,
    dodgeReadyAt: 0,
    /** skill 1..3 are ready when tick >= readyAt[slot - 1]; for skill 1 that is the earliest of needleAt */
    readyAt: [0, 0, 0] as number[],
    /** skill 1 needles: each one is ready again when tick >= its own entry (cdTicks from its own throw) */
    needleAt: freshNeedles(),
    /** last combo step started (-1 none) and the tick before which the next press continues the combo */
    lastStep: -1, chainUntil: 0,
    /** tick of the stored attack press (one press, valid for bufferTicks) */
    bufAttack: -1e9,
    /** id source for actions and needles */
    seq: 1,
  };
  /** DES-049: the class-identity kit this run plays ('knight' / 'ranger' on a class-identity ruleset, else null = today's kit) */
  readonly ciKit: ClassIdKit | null;
  /** DES-049 rule version of this run's ruleset (classIdRule): from 2 on, a ranger's basic arrow that hits another enemy clears the mark */
  readonly ciRule: 0 | 1 | 2;
  /** DES-049 class state (not part of `ns`: the older rulesets' state stays what it was). wards = the knight's ตราปราการ, all gone at
   *  wardUntil; trail = the ranger's ตราเปลี่ยนมุม: the marked enemy, its end tick, the reference point and the tick of the last bonus */
  ci = { wards: 0, wardUntil: 0, trail: null as { target: number; until: number; x: number; z: number; lastAt: number } | null };
  /** actor whose AI is running (enemy hits are queued with it as the source) */
  protected src = 0;
  protected hurtQ: Hurt[] = [];
  protected meterGain = 0;
  protected died = false;

  /** DES-037 par.D/E: the weapon's damage % of this run (rarity % + 2 x plus %), fixed by the server when it opened the run. 0 = the
   *  DES-036 baseline (common +0 or no weapon): every hit is then bit-for-bit what it was. */
  readonly weaponPct: number;
  /** DES-040 §3: this ruleset sends skills 1-3 and the ult to the locked enemy (skillAimFor) */
  readonly skillAim: boolean;
  /** DES-040 §3: the last enemy a player hit landed on, and the tick (only kept on a skill-aim ruleset; not part of `ns`) */
  protected lastHit = { id: 0, at: -1e9 };
  constructor(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: NinjaRuleset = NINJA_RULESET, loadout: Loadout | null = null) {
    super(seed, variant, ruleset);
    this.weaponPct = loadoutPct(loadout);
    this.skillAim = skillAimFor(ruleset);
    this.ciKit = classIdFor(ruleset) ? classIdKit(variant.combatClass) : null;
    this.ciRule = classIdRule(ruleset);
    const d41 = autoBossFor(ruleset); // DES-042: more HP, and Auto fights the boss
    this.auto.bossFight = d41;
    const p = this.player;
    p.r = N.radius; p.maxHp = d41 ? NINJA_DES042.maxHp : N.maxHp; p.hp = p.maxHp;
    if (this.level.spawns.some((sp) => sp.pack !== undefined)) this.setupPacks(); // DES-043: only the PACK_RULESETS levels have packs
    this.mirror(-1);
  }

  override step(inp: TickInput): SimEvent[] {
    this.events = this.events.length && this.tick === 0 ? this.events : [];
    if (this.finished) return this.events;
    if (inp.auto) this.auto.apply(this, inp.auto);
    const ns = this.ns, now = this.tick;
    if (this.run.start < 0 && (inp.mx !== 0 || inp.mz !== 0 || inp.b !== 0 || (this.auto.s.enabled && !this.auto.paused))) this.run.start = now;
    // ends and expiries first, so Auto chooses from this tick's state (team A, DES-009 §10.5)
    if (!ns.down) { this.expire(now); inp = this.auto.resolve(this, inp); }
    const edges = inp.b & ~this.prevB;
    this.prevB = inp.b;
    this.hurtQ = []; this.meterGain = 0; this.died = false;
    if (ns.down) { // the world waits; needles already flying go on (damage only)
      if (edges & BTN.RETRY && now - ns.downTick >= N.retryTicks) this.respawn();
      else this.sources(null, now);
      this.mirror(now); this.tick++;
      return this.events;
    }
    this.accept(inp, edges, now);
    this.movePlayer(inp, now);
    if (this.packs) this.packPre(now);
    for (const a of this.actors) {
      if (a.kind === 'player') continue;
      if (!a.alive) { a.deadT += TICK; continue; }
      if (a.flinch > 0) a.flinch -= TICK;
      this.src = a.id;
      if (this.packs && a.state === 'return') this.walkHome(a, now); // DES-043: a pack going home (pack levels only)
      else if (a.lead) this.leader(a, now); // DES-043: a pack leader (pack levels only)
      else if (a.kind === 'puffcap') this.common(a, 'puffcap', now);
      else if (a.kind === 'thornling') this.common(a, 'thornling', now);
      else this.prismback(a);
    }
    this.src = 0;
    if (this.packs) this.grantAttack(now); // DES-043: the queue starts at most one round, before the knight's pull (as before)
    this.pullStep(now);
    this.updateTelegraphs();
    this.resolveCollisions();
    this.pulses(now);
    this.enemyDamage(now);
    if (!this.died && this.meterGain > 0) this.setMeter(Math.min(N.meter.max, ns.meter + this.meterGain));
    this.triggers();
    this.mirror(now);
    this.tick++;
    return this.events;
  }

  /** remaining/total cooldown of skill slot 1..3 in seconds; remaining <= 0 = a press on the next tick is accepted */
  override skillCooldown(slot: 1 | 2 | 3): { remaining: number; total: number } {
    return { remaining: (this.ns.readyAt[slot - 1] - this.tick) * TICK, total: [this.C.spin.cdTicks, this.C.knot.cdTicks, this.C.storm.cdTicks][slot - 1] * TICK }; // DES-025: 1 spin, 2 knot, 3 storm (DES-035: per class)
  }
  /** a press of skill `slot` would be accepted on the next tick (when nothing else is running) */
  ready(slot: 1 | 2 | 3): boolean { return this.tick >= this.ns.readyAt[slot - 1]; }
  /** skill 1 needles ready for a press on the next tick, out of N.needle.charges; other slots have one charge */
  skillCharges(slot: 1 | 2 | 3): { ready: number; max: number } {
    return { ready: this.ready(slot) ? 1 : 0, max: 1 }; // DES-025: every slot has one charge (the needle charges are gone)
  }

  // ---------------------------------------------------------------- 1. ends
  protected expire(now: number) {
    const ns = this.ns, a = ns.action;
    if (a && now >= a.start + a.end) ns.action = null;
    if (ns.mark && now >= ns.mark.at + N.mark.ticks) this.dropMark('time', now);
    if (this.ci.wards > 0 && now >= this.ci.wardUntil) this.setWards(0, 'time', now);
    if (this.ci.trail && now >= this.ci.trail.until) this.dropTrail('time', now);
  }

  // ---------------------------------------------------------------- DES-049 class state
  protected setWards(n: number, reason: 'gain' | 'spend' | 'time' | 'fall', now: number, bonus?: number) {
    if (n === this.ci.wards && reason !== 'gain') return;
    this.ci.wards = n;
    this.events.push(bonus === undefined ? { t: 'class-ward', n, tick: now, reason } : { t: 'class-ward', n, tick: now, reason, bonus });
  }
  protected dropTrail(reason: 'moved' | 'time' | 'target-death' | 'fall', now: number) {
    const t = this.ci.trail;
    if (!t) return;
    this.ci.trail = null;
    this.events.push({ t: 'class-trail', target: t.target, tick: now, reason });
  }
  /** the ranger's bonus for a basic arrow released at (ox, oz) that hit `e`: checked at the hit, against the stored release point */
  protected trailBonus(e: Actor, ox: number, oz: number, now: number): number {
    const t = this.ci.trail, T = CI.ranger.trail;
    if (!t || t.target !== e.id || now - t.lastAt < T.gapTicks || dist2(ox, oz, t.x, t.z) < T.minM * T.minM) return 0;
    t.x = ox; t.z = oz; t.lastAt = now;
    this.events.push({ t: 'class-trail', target: e.id, tick: now, reason: 'bonus', x: ox, z: oz });
    return T.bonus;
  }
  /** READ ONLY, for the HUD / pictures (DES-049 §6): the class state as numbers; null = this run has no class-identity kit */
  classState(): { kit: ClassIdKit; wards: number; wardMax: number; wardLeft: number; trailTarget: number; trailLeft: number; trailReady: boolean; trailX: number; trailZ: number; trailMinM: number } | null {
    if (!this.ciKit) return null;
    const c = this.ci, t = c.trail, T = CI.ranger.trail;
    return { kit: this.ciKit, wards: c.wards, wardMax: CI.knight.ward.max, wardLeft: c.wards > 0 ? Math.max(0, c.wardUntil - this.tick) : 0,
      trailTarget: t?.target ?? 0, trailLeft: t ? Math.max(0, t.until - this.tick) : 0, trailReady: !!t && this.tick - t.lastAt >= T.gapTicks, trailX: t?.x ?? 0, trailZ: t?.z ?? 0, trailMinM: T.minM };
  }

  // ---------------------------------------------------------------- 2. commands
  /** the stick as a unit direction, or null when it is exactly centred */
  protected stick(inp: TickInput): [number, number] | null { return inp.mx !== 0 || inp.mz !== 0 ? norm(inp.mx, inp.mz) : null; }

  protected accept(inp: TickInput, edges: number, now: number) {
    const ns = this.ns, p = this.player;
    if (edges & BTN.ATTACK) ns.bufAttack = now;
    // a ready dodge always gets in, cancelling whatever runs (before this tick's hits); priority over everything when idle
    if (edges & BTN.DODGE && now >= ns.dodgeReadyAt) { this.cancelAction(now); this.startDodge(inp, now); return; }
    if (ns.action) return; // only a dodge or a buffered attack press gets past a running action
    const aim = this.stick(inp) ?? [p.fx, p.fz];
    // DES-040 §3: on a skill-aim ruleset the skills turn to the locked enemy (it wins over the stick, as for the basic attack)
    const lock = this.skillAim && edges & (BTN.ULT | BTN.SKILL | BTN.SKILL2 | BTN.SKILL3) ? this.skillLock() : null;
    const sAim: [number, number] = lock && dist2(lock.x, lock.z, p.x, p.z) > 1e-12 ? norm(lock.x - p.x, lock.z - p.z) : aim;
    if (edges & BTN.POTION && ns.potions > 0 && p.hp < p.maxHp) {
      ns.potions--; this.stats.potionsUsed++; this.events.push({ t: 'potion' });
      this.begin('potion', 0, N.potion.end, p.fx, p.fz, now);
    } else if (edges & BTN.ULT && ns.meter >= N.loom.meterCost) {
      this.setMeter(ns.meter - N.loom.meterCost); this.run.ults++;
      // DES-040 §3: on a skill-aim ruleset the ult is a burst round the locked enemy (no lock: round the player); elsewhere the old cone
      this.face(sAim); this.begin('lumen_loom', 0, N.loom.end, sAim[0], sAim[1], now, this.skillAim ? (lock ? this.castPoint(lock, sAim) : { x: p.x, z: p.z }) : undefined);
    } else if (edges & BTN.SKILL3 && now >= ns.readyAt[2]) { // DES-025: slot 3 = the magic circle (manual only: Auto never sends it)
      ns.readyAt[2] = now + this.C.storm.cdTicks;
      this.face(sAim); this.begin('chime_storm', 0, this.C.storm.end, sAim[0], sAim[1], now, lock ? this.castPoint(lock, sAim) : undefined);
    } else if (edges & BTN.SKILL2 && now >= ns.readyAt[1]) { // slot 2 = the knot
      ns.readyAt[1] = now + this.C.knot.cdTicks;
      this.face(sAim); const kn = this.begin('resonant_knot', 0, this.C.knot.end, sAim[0], sAim[1], now);
      if (this.ciKit === 'knight' && this.ci.wards > 0) { kn.bonus = this.ci.wards * CI.knight.ward.bonus; this.setWards(0, 'spend', now, kn.bonus); } // DES-049 §3: spent on the press, hit or miss
    } else if (this.ciKit === 'ranger' && edges & BTN.SKILL && now >= ns.readyAt[0]) { // DES-049 ranger slot 1 = one marking arrow
      ns.readyAt[0] = now + this.C.spin.cdTicks;
      this.face(sAim); this.begin('echo_needle', 0, CI.ranger.seal.end, sAim[0], sAim[1], now);
    } else if (edges & BTN.SKILL && now >= ns.readyAt[0]) { // slot 1 = spin slash
      ns.readyAt[0] = now + this.C.spin.cdTicks;
      this.face(sAim); const sp = this.begin('spin_slash', 0, N.spin.end, sAim[0], sAim[1], now);
      if (this.knight) { // DES-035 par.B: picked once, by centre, in the front cone, with open ground between
        const K = N.knightPull, p = this.player;
        sp.pull = this.actors.filter((e) => { if (e.kind === 'player' || e.kind === 'prismback' || !e.alive || !e.active) return false; const dx = e.x - p.x, dz = e.z - p.z, d = Math.sqrt(dx * dx + dz * dz); return d <= K.range && d > 1e-9 && (dx * sp.fx + dz * sp.fz) / d >= K.cosHalf && !this.lineBlocked(p.x, p.z, e.x, e.z, 0); }).sort((x, y) => x.id - y.id).map((e) => ({ id: e.id, m: 0 }));
        if (sp.pull.length) this.events.push({ t: 'pull', actionId: sp.id, ids: sp.pull.map((x) => x.id), x: p.x, z: p.z });
      }
    } else if (now - ns.bufAttack < N.combo.bufferTicks) {
      const step = ns.lastStep >= 0 && ns.lastStep < 2 && now < ns.chainUntil ? ns.lastStep + 1 : 0, S = this.C.combo[step];
      const tgt = this.ranged ? this.boltTarget() : this.comboTarget();
      const dir: [number, number] = tgt ? norm(tgt.x - p.x, tgt.z - p.z) : aim;
      ns.bufAttack = -1e9; ns.lastStep = step; ns.chainUntil = now + S.end + N.combo.resetTicks;
      this.face(dir); this.begin('attack', step, S.end, dir[0], dir[1], now);
    }
  }

  protected face(d: [number, number]) { this.player.fx = d[0]; this.player.fz = d[1]; }

  /** READ ONLY, for the picture (target ring, owner 2026-12-04): the enemy the next basic attack would aim at, the same choice the
   *  attack itself makes (Auto's target while Auto drives, else the bolt / combo pick); 0 = none. Never called by the sim. */
  aimTargetId(): number { return this.aimTarget()?.id ?? 0; }
  protected aimTarget(): Actor | null {
    if (this.auto.s.enabled && !this.auto.paused && this.auto.target) { const t = this.actors.find((e) => e.id === this.auto.target); if (t?.alive) return t; }
    return this.ranged ? this.boltTarget() : this.comboTarget();
  }

  /** READ ONLY (DES-040 §3): the enemy skills 1-3 and the ult go to on a skill-aim ruleset, 0 = none (they then go where the stick /
   *  the facing points). Always 0 on the other rulesets. The gold target ring shows this enemy on those rulesets. */
  skillTargetId(): number { return this.skillLock()?.id ?? 0; }
  /** the basic attack's own pick (aimTarget), else the last enemy a player hit landed on, while it is hittable and for
   *  NINJA_SKILL_AIM.lingerTicks after that hit (the ring's 1.5 s linger, in ticks) */
  protected skillLock(): Actor | null {
    if (!this.skillAim) return null;
    const a = this.aimTarget();
    if (a) return a;
    const L = this.lastHit;
    if (!L.id || this.tick - L.at > NINJA_SKILL_AIM.lingerTicks) return null;
    const e = this.actors.find((x) => x.id === L.id);
    return e && this.hittable(e) ? e : null;
  }
  /** where skill 3's circle / the ult's burst goes for a locked enemy: on it, or at most castReach m toward it, and no further than open ground reaches */
  protected castPoint(e: Actor, dir: [number, number]): { x: number; z: number } {
    const p = this.player, d = dist(p.x, p.z, e.x, e.z), L = Math.min(d, NINJA_SKILL_AIM.castReach);
    const reach = L > 0 ? this.walkLimit(p.x, p.z, dir[0], dir[1], L, 0) : 0;
    return reach >= d ? { x: e.x, z: e.z } : { x: p.x + dir[0] * reach, z: p.z + dir[1] * reach };
  }

  /** nearest active enemy whose edge is within the combo aim range; equal distance -> lowest actor id */
  protected comboTarget(): Actor | null {
    const p = this.player;
    let best: Actor | null = null, bd = Infinity;
    for (const e of this.actors) {
      if (e.kind === 'player' || !e.alive || !e.active) continue;
      const d = dist(e.x, e.z, p.x, p.z) - e.r;
      if (d <= N.combo.aimRange && (d < bd || (d === bd && best !== null && e.id < best.id))) { bd = d; best = e; } // id compared, not array order (team A Q5)
    }
    return best;
  }

  /** DES-031: this run's basic attack is the flying bolt */
  get mage(): boolean { return this.variant.combatClass === 'mage'; }
  /** DES-035: the numbers of this run's class (fixed for the run) */
  private cn: ClassNums | null = null;
  get C(): ClassNums { return (this.cn ??= this.ciKit ? classIdNumbers(this.ciKit) : classNumbers(this.variant.combatClass)); }
  /** the basic attack is a flying bolt (DES-031 mage, DES-035 ranger) */
  get ranged(): boolean { return this.C.ranged; }
  get knight(): boolean { return this.variant.combatClass === 'knight'; }
  /** DES-035 par.B: after the AI, before damage. A target that began a tell this tick is already in 'windup' and is left alone. */
  protected pullStep(now: number) {
    const a = this.ns.action, K = N.knightPull;
    if (!a || a.kind !== 'spin_slash' || !a.pull) return;
    const k = now - a.start;
    if (k < K.from || k >= K.to) return;
    for (const t of a.pull) {
      const e = this.actors.find((x) => x.id === t.id);
      if (!e || !e.alive || (e.state !== 'idle' && e.state !== 'approach' && e.state !== 'recover')) continue;
      const dx = a.x - e.x, dz = a.z - e.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d <= K.stopM) continue;
      const s = Math.min(K.stepM, d - K.stopM, K.maxM - t.m);
      if (s <= 0) continue;
      const nx = e.x + (dx / d) * s, nz = e.z + (dz / d) * s, [cx, cz] = this.clampWalk(nx, nz, e.r);
      if (dist2(cx, cz, nx, nz) > 1e-12) continue; // the ground edge / a closed gate: it stays
      const probe = { x: nx, z: nz, r: e.r };
      if (this.pushFromObstacles(probe) || this.pillars.some((pl) => pl.alive && dist2(nx, nz, pl.x, pl.z) < (pl.r + e.r) * (pl.r + e.r))) continue; // scenery stops it
      if (this.actors.some((o) => o !== e && o.alive && dist2(nx, nz, o.x, o.z) < (o.r + e.r) * (o.r + e.r) && dist2(nx, nz, o.x, o.z) < dist2(e.x, e.z, o.x, o.z))) continue; // never into another body
      e.x = nx; e.z = nz; t.m += s;
    }
  }
  /** where a bolt is aimed when the attack is accepted: Auto's own target while Auto drives; else the nearest active enemy whose
   *  edge is within aimRange with a clear line (centre distance, then the lowest id) */
  protected boltTarget(): Actor | null {
    const p = this.player, R = N.mageBolt.aimRange;
    const ok = (e: Actor) => this.hittable(e) && e.active && dist(e.x, e.z, p.x, p.z) - e.r <= R && !this.lineBlocked(p.x, p.z, e.x, e.z, 0);
    if (this.auto.s.enabled && !this.auto.paused && this.auto.target) { const t = this.actors.find((e) => e.id === this.auto.target); if (t && ok(t)) return t; }
    let best: Actor | null = null, bd = Infinity;
    for (const e of this.actors) {
      if (!ok(e)) continue;
      const d = dist2(e.x, e.z, p.x, p.z);
      if (d < bd || (d === bd && best !== null && e.id < best.id)) { bd = d; best = e; }
    }
    return best;
  }

  /** `at` (DES-040 §3, skill 3 aimed at a locked enemy): where the circle will be laid; it rides on the action and its start event */
  protected begin(kind: NinjaActionKind, step: number, end: number, fx: number, fz: number, now: number, at?: { x: number; z: number }): NinjaAction {
    const p = this.player;
    const a: NinjaAction = { id: this.ns.seq++, kind, step, start: now, end, x: p.x, z: p.z, fx, fz, perfect: false, stunGain: false, auto: this.auto.s.enabled && !this.auto.paused };
    if (at) { a.tx = at.x; a.tz = at.z; }
    this.ns.action = a;
    this.events.push(at
      ? { t: 'action-start', id: a.id, kind, step, startTick: now, x: p.x, z: p.z, fx: p.fx, fz: p.fz, tx: at.x, tz: at.z }
      : { t: 'action-start', id: a.id, kind, step, startTick: now, x: p.x, z: p.z, fx: p.fx, fz: p.fz });
    return a;
  }

  protected cancelAction(now: number) {
    const a = this.ns.action;
    if (!a) return;
    this.events.push({ t: 'action-cancel', id: a.id, kind: a.kind, tick: now });
    this.ns.action = null;
  }

  /** dodgeFacingMode hold-start: the facing stays what it was for the whole dodge; the dash goes where the stick points */
  protected startDodge(inp: TickInput, now: number) {
    const p = this.player, ns = this.ns;
    const dash = this.stick(inp) ?? [p.fx, p.fz];
    ns.dodgeReadyAt = now + N.dodge.cdTicks;
    const a = this.begin('dodge', 0, N.dodge.end, dash[0], dash[1], now);
    this.seenAtk.clear();
    for (const t of this.tele) this.seenAtk.add(t.id);
    for (const e of this.actors) if (e.alive && (e.state === 'rush' || e.state === 'charge')) { const k = this.atkToken.get(e.id); if (k !== undefined) this.seenAtk.add(k); }
    for (const [id, k] of this.basicTok) { const e = this.actors.find((x) => x.id === id); if (e?.alive && e.atk === 'basic' && e.state === 'windup') this.seenAtk.add(k); }
    this.stats.dodges++;
    this.events.push({ t: 'dodge', id: a.id, preFx: p.fx, preFz: p.fz, dashX: dash[0], dashZ: dash[1] });
  }

  // ---------------------------------------------------------------- 3. the player moves
  protected movePlayer(inp: TickInput, now: number) {
    const p = this.player, ps = this.ps, a = this.ns.action;
    let mx = inp.mx / AXIS, mz = inp.mz / AXIS;
    const ml = len(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    ps.moving = ml > 0.15;
    if (a?.kind === 'dodge') {
      if (now - a.start <= N.dodge.lastMoveTick) { p.x += a.fx * N.dodge.stepM; p.z += a.fz * N.dodge.stepM; }
    } else if (!a || a.kind === 'attack' || a.kind === 'potion') {
      const sp = N.speed * (!a ? 1 : a.kind === 'attack' ? N.combo.moveMul : N.potion.moveMul);
      p.x += mx * sp * TICK; p.z += mz * sp * TICK;
      if (!a && ps.moving) this.face(norm(mx, mz));
    } // skills 1-3 and the ult: no walking
    this.pushFromPillars(p); this.pushFromObstacles(p);
    [p.x, p.z] = this.clampWalk(p.x, p.z, p.r);
  }

  /** how far (<= L) a circle of radius r can go from (sx,sz) along (dx,dz) and stand on open walkable ground all the way */
  protected walkLimit(sx: number, sz: number, dx: number, dz: number, L: number, r: number): number {
    return walkReach(this.level.walkable.filter((s) => this.shapeOpen(s)), sx, sz, dx, dz, L, r);
  }
  protected walkableAt(x: number, z: number, r: number): boolean { const [cx, cz] = this.clampWalk(x, z, r); return dist2(cx, cz, x, z) <= 1e-18; }

  // ---------------------------------------------------------------- 4. enemies (World's AI; hits on the player are queued)
  protected override hurtPlayer(dmg: number, enemyTh: string, atk: AttackDef, token: number | null = null) {
    this.hurtQ.push({ src: this.src, dmg, enemyTh, atk, token });
  }

  /** DES-034: the earliest tick the next common attack may start, and the start tick of each running basic attack */
  protected mobNext = 0;
  protected mobT0 = new Map<number, number>();
  /** DES-036 par.B: the extra rest ticks this attack round already got from a hit-stun (one per round) */
  protected mobStun = new Map<number, number>();
  /** DES-034 par.B: the threat token of each running basic attack, unique for the run (negative: never a telegraph id); it is no ring,
   *  so neither Auto nor the renderer sees it. A dodge started while it is up and still hit by it reports 'dodge-early'. */
  protected basicTok = new Map<number, number>(); protected basicSeq = 0;
  /** DES-034: walk in to `startR`, then one attack round: the ringed skill by chance (while fewer than `ringCap` common rings
   *  are up), else the ring-less basic attack. The skill itself (tell, hop / rush, rest) is World's own code. */
  protected common(a: Actor, kind: 'puffcap' | 'thornling', now: number) {
    const D = this.E[kind], M = N.mob[kind], B = M.basic, p = this.player;
    if (a.state === 'idle') { if (!this.packs) this.aggroCheck(a, D.aggro); return; } // DES-043: a pack wakes as a whole (packPre)
    if (a.state !== 'recover') this.mobStun.delete(a.id); // a new round may be hit-stunned again
    if (a.atk === 'basic' && (a.state === 'windup' || a.state === 'recover')) {
      const t0 = this.mobT0.get(a.id);
      if (t0 === undefined) { a.atk = ''; a.state = 'approach'; return; }
      const k = now - t0;
      if (a.state === 'windup') {
        a.st = (B.hit - k) * TICK;
        if (k >= B.hit) { // one check, at the hit tick: the player's centre inside the cone locked at the start, nothing solid between
          const dx = p.x - a.x, dz = p.z - a.z, d = Math.sqrt(dx * dx + dz * dz);
          if (d <= B.r && (d < 1e-6 || (dx * a.fx + dz * a.fz) / d >= B.cosHalf) && !this.lineBlocked(a.x, a.z, p.x, p.z, 0))
            this.hurtPlayer(B.dmg, D.nameTh, { id: B.id, nameTh: B.nameTh, shape: 'cone', windup: B.hit * TICK, dmg: B.dmg, r: B.r, w: B.cosHalf, tipTh: B.tipTh }, this.basicTok.get(a.id) ?? null);
          this.basicTok.delete(a.id);
          this.events.push({ t: 'mob-strike', id: a.id });
          a.state = 'recover'; a.st = (B.end - k) * TICK; this.hint('counter');
        }
      } else { a.st -= TICK; if (k >= B.end + (this.mobStun.get(a.id) ?? 0) || a.st <= 0) { a.state = 'approach'; a.atk = ''; this.mobT0.delete(a.id); } } // an interrupt shortens the rest (World.interrupt)
      return;
    }
    if (a.state !== 'approach') { if (kind === 'puffcap') this.puffcap(a); else this.thornling(a); return; }
    a.st -= TICK;
    const slow = this.ciKit ? this.fieldSlow(a) : 0; // DES-049 knight slot 3: only this walk-in is slowed, never a tell, a hop or a rush
    const d = this.chase(a, slow ? (D.speed * (100 - slow)) / 100 : D.speed, M.startR - 0.2);
    if (this.packs) { // DES-043: ask the shared queue (grantAttack); the gap and the ring cap are checked there
      this.request(a, d <= M.startR && a.flinch <= 0 && !this.bossStarted && !this.lineBlocked(a.x, a.z, p.x, p.z, 0), { a, d, kind });
      return;
    }
    if (d > M.startR || a.flinch > 0 || now < this.mobNext || this.bossStarted || this.lineBlocked(a.x, a.z, p.x, p.z, 0)) return;
    this.mobNext = now + N.mob.gapTicks;
    this.commonStart(a, kind, d, now);
  }

  /** DES-034: one attack round of a common monster: the ringed skill by chance (while fewer than `ringCap` rings are up), else the
   *  ring-less basic attack */
  protected commonStart(a: Actor, kind: 'puffcap' | 'thornling', d: number, now: number) {
    const D = this.E[kind], M = N.mob[kind], B = M.basic, p = this.player;
    const rings = this.ringsUp();
    const skill = this.rng.int(100) < M.skillPct && rings < N.mob.ringCap; // one roll per round; a roll lost to the cap is not kept
    if (!skill) {
      const [fx, fz] = d > 1e-6 ? norm(p.x - a.x, p.z - a.z) : [a.fx, a.fz];
      a.fx = fx; a.fz = fz; a.atk = 'basic'; a.state = 'windup'; a.st = B.hit * TICK; this.mobT0.set(a.id, now); this.basicTok.set(a.id, -++this.basicSeq);
      this.events.push({ t: 'mob-tell', id: a.id, tick: now, hit: B.hit, dx: fx, dz: fz });
      this.hint('dodge');
    } else if (kind === 'puffcap') {
      const atk = (D.attacks as { hop: AttackDef }).hop, [tx, tz] = this.clampWalk(p.x, p.z, a.r);
      a.atk = 'hop'; a.tx = tx; a.tz = tz; a.ox = a.x; a.oz = a.z; a.state = 'windup'; a.st = atk.windup - 0.3;
      this.addTele(a, D.nameTh, atk, tx, tz, 0, 1, atk.windup, true);
    } else {
      const atk = (D.attacks as { rush: AttackDef }).rush, [dx, dz] = d > 1e-6 ? norm(p.x - a.x, p.z - a.z) : [a.fx, a.fz];
      a.atk = 'rush'; a.dx = dx; a.dz = dz; a.fx = dx; a.fz = dz; a.state = 'windup'; a.st = atk.windup;
      this.addTele(a, D.nameTh, atk, a.x, a.z, dx, dz, atk.windup, false);
      this.hint('line');
    }
  }

  /** DES-049: the slow (%) of the strongest class field whose circle touches this monster's, 0 = none */
  protected fieldSlow(e: Actor): number {
    let s = 0;
    for (const f of this.ns.fields) if (f.ci && f.ci.slowPct > s && dist2(e.x, e.z, f.x, f.z) <= (f.ci.radius + e.r) * (f.ci.radius + e.r)) s = f.ci.slowPct;
    return s;
  }

  protected override updateTelegraphs() {
    const p = this.player, keep: Telegraph[] = [];
    for (const t of this.tele) {
      if (t.tk !== undefined) { keep.push(t); continue; } // DES-043: a leader's ring, resolved by its owner (leader())
      t.t -= TICK;
      if (t.t > 0) { keep.push(t); continue; }
      if (t.area && this.insideTele(t, p.x, p.z, p.r * 0.5)) this.hurtQ.push({ src: t.owner, dmg: t.atk.dmg, enemyTh: t.enemyTh, atk: t.atk, token: t.id });
    }
    this.tele = keep;
  }

  /** exact stun windows (DES-007 §3.3): 78 ticks after a pillar, 27 after a miss; a pillar break fills the meter by 2 */
  protected override prismback(a: Actor) {
    const before = a.state;
    super.prismback(a);
    if (before === 'charge' && a.state === 'stunned') {
      const pillar = a.st === this.E.prismback.stunPillar;
      a.st = ((pillar ? N.bossStunTicks.pillar : N.bossStunTicks.miss) - 0.5) * TICK;
      if (pillar) this.meterGain += N.meter.pillar;
    }
  }

  /** DES-038: a revived common monster starts with no attack round in flight */
  protected override revive(e: Actor) {
    this.mobT0.delete(e.id); this.mobStun.delete(e.id); this.basicTok.delete(e.id);
    this.leadRound.delete(e.id); this.leadReady.delete(e.id); this.atkReq.delete(e.id); this.homeProg.delete(e.id); // DES-043 (pack levels)
    super.revive(e);
  }

  protected override kill(e: Actor) {
    super.kill(e);
    if (this.victory && this.run.end < 0) this.run.end = this.tick;
    if (this.ns.mark?.target === e.id) this.dropMark('target-death', this.tick);
    if (this.ci.trail?.target === e.id) this.dropTrail('target-death', this.tick);
    const pk = this.packOf.get(e.id);
    if (pk) { // DES-043 §2: no single monster comes back; on the hunt stage the whole pack does, once its last member fell
      this.reviveAt.delete(e.id); this.atkReq.delete(e.id); this.leadRound.delete(e.id); this.homeProg.delete(e.id);
      const H = this.level.hunt;
      if (H && !this.gates[H.gate] && pk.members.every((m) => !m.alive)) pk.reviveAt = this.tick + H.respawnTicks;
    }
  }

  /** DES-043 §2 (hunt stage with packs): a fallen pack stands up again as a whole once `respawnTicks` passed since its last member fell
   *  and the player is at least `respawnMinDist` from every one of its spots; the way opening (30 kills) drops every waiting pack */
  protected override triggers() {
    super.triggers();
    const H = this.level.hunt;
    if (!this.packs || !H) return;
    const p = this.player, open = this.gates[H.gate];
    for (const pk of this.packs) {
      if (pk.reviveAt < 0) continue;
      if (open) { pk.reviveAt = -1; continue; }
      if (this.tick < pk.reviveAt || pk.members.some((m) => dist(p.x, p.z, m.sx, m.sz) < H.respawnMinDist)) continue;
      pk.reviveAt = -1; pk.mode = 'idle'; pk.fightAt = -1e9;
      for (const m of pk.members) this.revive(m);
    }
  }

  // ---------------------------------------------------------------- DES-043 packs and their leaders (pack levels only)
  /** the packs of this level (null = a level without packs: none of the code below runs) */
  protected packs: Pack[] | null = null;
  protected packOf = new Map<number, Pack>();
  protected leadRound = new Map<number, LeadRound>();
  /** a leader's skill is ready again on this tick (absent = ready: the first aggro) */
  protected leadReady = new Map<number, number>();
  /** the attack queue: actor id -> the tick it first asked (kept while it keeps asking every tick) */
  protected atkReq = new Map<number, number>();
  protected cands: AtkCand[] = [];
  /** a member walking home: its best distance so far and the tick of it (no headway for 30 ticks = it stops where it is) */
  protected homeProg = new Map<number, { best: number; at: number }>();
  private leadAtks = new Map<string, AttackDef>();

  /** READ ONLY: the packs (tests and the QA tools) */
  packList(): readonly Pack[] { return this.packs ?? []; }
  /** READ ONLY: a leader's attack round in flight (tests) */
  leaderRound(id: number): LeadRound | undefined { return this.leadRound.get(id); }

  protected setupPacks() {
    const by = new Map<number, Pack>();
    this.level.spawns.forEach((sp, i) => {
      const a = this.actors[1 + i]; // World made the level's spawns right after the player, in order
      if (sp.pack === undefined) return;
      a.pack = sp.pack;
      let pk = by.get(sp.pack);
      if (!pk) by.set(sp.pack, (pk = { id: sp.pack, members: [], ax: a.sx, az: a.sz, mode: 'idle', fightAt: -1e9, reviveAt: -1 }));
      pk.members.push(a); this.packOf.set(a.id, pk);
      if (sp.lead) { const T = NINJA_LEADER.types[sp.lead]; a.lead = sp.lead; a.r = T.radius; a.maxHp = T.maxHp; a.hp = T.maxHp; pk.ax = a.sx; pk.az = a.sz; }
    });
    this.packs = [...by.values()].sort((x, y) => x.id - y.id);
  }

  /** the rings up now: minion hop / rush rings (DES-034) and leader rings (DES-043, from tick 0 to the hit) */
  protected ringsUp(): number {
    return this.actors.reduce((n, e) => n + (e.alive && e.kind !== 'prismback' && (((e.atk === 'hop' || e.atk === 'rush') && (e.state === 'windup' || e.state === 'hop' || e.state === 'rush')) || (e.lead !== undefined && e.state === 'windup')) ? 1 : 0), 0);
  }

  /** before the monsters think: packs wake as a whole, leash home as a whole, and heal when home and out of the fight */
  protected packPre(now: number) {
    const L = NINJA_LEADER, p = this.player;
    for (const pk of this.packs!) {
      const live = pk.members.filter((m) => m.alive);
      if (!live.length) continue;
      if (pk.mode === 'idle') {
        if (live.some((m) => m.active || (dist(m.x, m.z, p.x, p.z) < L.wakeM && (m.group !== 'clearing' || this.clearingTriggered)))) {
          for (const m of live) { m.active = true; if (m.state === 'idle') { m.state = 'approach'; m.st = 0; } }
          pk.mode = 'fight'; pk.fightAt = now; this.hint('attack');
        } else if (now - pk.fightAt >= L.resetTicks) {
          for (const m of live) { if (m.hp < m.maxHp) m.hp = m.maxHp; this.leadReady.delete(m.id); } // reset: no reward, nothing else
        }
      } else if (pk.mode === 'fight') {
        if (live.some((m) => m.state === 'approach' && dist(m.x, m.z, pk.ax, pk.az) > L.leashM)) { pk.mode = 'return'; for (const m of live) if (m.state === 'approach') this.goHome(m, now); }
      } else {
        for (const m of live) if (m.state === 'approach') this.goHome(m, now); // its round is over: home too
        if (live.every((m) => m.state === 'idle')) pk.mode = 'idle';
      }
    }
  }
  protected goHome(m: Actor, now: number) {
    m.state = 'return'; m.atk = ''; m.st = 0; this.atkReq.delete(m.id); this.leadRound.delete(m.id);
    this.homeProg.set(m.id, { best: dist(m.x, m.z, m.sx, m.sz), at: now });
  }
  /** a member walks straight back to its own spot (it can be hit on the way and does not fight); home = idle and not active */
  protected walkHome(a: Actor, now: number) {
    const sp = (a.lead ? NINJA_LEADER.types[a.lead].speed : this.E[a.kind as 'puffcap' | 'thornling'].speed) * TICK;
    const dx = a.sx - a.x, dz = a.sz - a.z, d = Math.sqrt(dx * dx + dz * dz), h = this.homeProg.get(a.id);
    const home = () => { a.state = 'idle'; a.active = false; a.st = 0; this.homeProg.delete(a.id); };
    if (d <= Math.max(NINJA_LEADER.arriveM, sp)) { a.x = a.sx; a.z = a.sz; home(); return; }
    if (h) { if (d < h.best - 0.02) { h.best = d; h.at = now; } else if (now - h.at >= 30) { home(); return; } } // scenery in the way: it stays there
    [a.fx, a.fz] = turnToward(a.fx, a.fz, dx / d, dz / d, 0.25);
    a.x += (dx / d) * sp; a.z += (dz / d) * sp;
  }

  /** one monster asks to start a round this tick (ok) or stops asking (!ok); asking keeps its place in the queue */
  protected request(a: Actor, ok: boolean, c: AtkCand) {
    if (!ok) { this.atkReq.delete(a.id); return; }
    if (!this.atkReq.has(a.id)) this.atkReq.set(a.id, this.tick);
    this.cands.push(c);
  }
  /** DES-043 §4: after every monster thought: at most one round starts, NINJA.mob.gapTicks after the last one, to the earliest asker
   *  (then the lowest actor id). A leader always needs a ring: while `ringCap` rings are up it keeps its place and waits (it never
   *  attacks without one); a minion behind it may start (its skill roll then loses to the cap: the ring-less basic, DES-034). */
  protected grantAttack(now: number) {
    const cs = this.cands;
    this.cands = [];
    if (!cs.length || now < this.mobNext) return;
    cs.sort((x, y) => this.atkReq.get(x.a.id)! - this.atkReq.get(y.a.id)! || x.a.id - y.a.id);
    const full = this.ringsUp() >= N.mob.ringCap;
    const c = cs.find((x) => !x.a.lead || !full);
    if (!c) return;
    this.mobNext = now + N.mob.gapTicks;
    this.atkReq.delete(c.a.id);
    const pk = this.packOf.get(c.a.id);
    if (pk) pk.fightAt = now;
    if (c.a.lead) this.leadStart(c.a, !!c.skill, c.d, now);
    else this.commonStart(c.a, c.kind!, c.d, now);
  }

  /** a leader's move as an AttackDef (telegraph, defeat cause): the basic sweep with this type's damage, or its skill */
  protected leadAtk(type: LeaderType, skill: boolean): AttackDef {
    const key = type + (skill ? ':skill' : ':basic');
    let atk = this.leadAtks.get(key);
    if (!atk) {
      const L = NINJA_LEADER, T = L.types[type], S = T.skill, B = L.basic;
      atk = skill ? { id: S.id, nameTh: S.nameTh, shape: S.shape, windup: S.hit * TICK, dmg: S.dmg, r: S.r, ...(S.shape === 'cone' ? { w: S.cosHalf } : {}), tipTh: S.tipTh }
        : { id: B.id, nameTh: B.nameTh, shape: 'cone', windup: B.hit * TICK, dmg: T.basicDmg, r: B.r, w: B.cosHalf, tipTh: B.tipTh };
      this.leadAtks.set(key, atk);
    }
    return atk;
  }

  /** tick 0 of a leader's round: the skill if it is ready and the player is within skillStartR, else the basic sweep. Root, centre and
   *  facing are fixed now; the ring goes up at once and holds a ring slot until the hit */
  protected leadStart(a: Actor, skill: boolean, d: number, now: number) {
    const L = NINJA_LEADER, T = L.types[a.lead!], S = T.skill, p = this.player;
    const [fx, fz] = d > 1e-6 ? norm(p.x - a.x, p.z - a.z) : [a.fx, a.fz];
    a.fx = fx; a.fz = fz;
    const atk = this.leadAtk(a.lead!, skill);
    let ox = a.x, oz = a.z;
    if (skill) { this.leadReady.set(a.id, now + L.skillCdTicks); if (S.at === 'player') [ox, oz] = this.clampWalk(p.x, p.z, 0); }
    const cone = skill ? S.shape === 'cone' : true, hit = skill ? S.hit : L.basic.hit;
    a.state = 'windup'; a.atk = atk.id; a.st = hit * TICK;
    const t = this.addTele(a, T.nameTh, atk, ox, oz, cone ? fx : 0, cone ? fz : 1, hit * TICK, true);
    t.tk = now + hit; t.red = L.redTicks; if (cone) t.ci = 0;
    this.leadRound.set(a.id, { skill, t0: now, hit, end: skill ? S.end : L.basic.end, ox, oz, fx, fz, r: atk.r, cone, cos: cone ? atk.w! : 0, tele: t, atk });
  }

  /** the player's centre inside the round's shape (edge included, no player radius), with nothing solid between its centre and her */
  protected leadHits(R: LeadRound, x: number, z: number): boolean {
    const dx = x - R.ox, dz = z - R.oz, d = Math.sqrt(dx * dx + dz * dz);
    if (d > R.r) return false;
    if (R.cone && d > 1e-6 && (dx * R.fx + dz * R.fz) / d < R.cos) return false;
    return !this.lineBlocked(R.ox, R.oz, x, z, 0);
  }

  /** DES-043 §3-4: a pack leader. Walks in; asks the queue for a round (skill first when ready and within skillStartR, else the sweep
   *  within startR); ring [0, hit) with no walking or turning, one hit on tick `hit` (only while its ring is still up: a fall or its
   *  death took both away), then it rests (the punish window, ✦) until `end` (+ one hit-stun of NINJA.mob.hitStunTicks per round) */
  protected leader(a: Actor, now: number) {
    const L = NINJA_LEADER, T = L.types[a.lead!], p = this.player;
    if (a.state === 'idle') return; // the pack wakes it (packPre)
    if (a.state !== 'recover') this.mobStun.delete(a.id); // a new round may be hit-stunned again
    const R = this.leadRound.get(a.id);
    if (R && (a.state === 'windup' || a.state === 'recover')) {
      const k = now - R.t0;
      if (a.state === 'windup') {
        if (k < R.hit) { a.st = (R.hit - k) * TICK; if (R.tele) R.tele.t = a.st; return; }
        const t = R.tele, up = t !== null && this.tele.includes(t);
        if (t) this.tele = this.tele.filter((x) => x !== t);
        R.tele = null;
        if (up && this.leadHits(R, p.x, p.z)) this.hurtPlayer(R.atk.dmg, T.nameTh, R.atk, t!.id);
        this.events.push({ t: 'mob-strike', id: a.id });
        a.state = 'recover'; a.st = (R.end - k) * TICK; this.hint('counter');
        const pk = this.packOf.get(a.id); if (pk) pk.fightAt = now;
        return;
      }
      a.st -= TICK;
      if (k < R.end + (this.mobStun.get(a.id) ?? 0)) return;
      a.state = 'approach'; a.atk = ''; this.leadRound.delete(a.id); // the rest is over: a new round may start on this very tick
    }
    if (a.state === 'recover' && !R) { a.st -= TICK; if (a.st > 0) return; } // a rest it did not start itself (an interrupt): as World's monsters
    if (a.state !== 'approach') { a.state = 'approach'; a.atk = ''; this.leadRound.delete(a.id); }
    // it stops short of the player, unless a tree or rock stands between them: then it keeps walking in (round it; World pushes it off)
    const d = this.chase(a, T.speed, this.lineBlocked(a.x, a.z, p.x, p.z, 0) ? 0 : L.basic.startR - 0.2);
    const skill = now >= (this.leadReady.get(a.id) ?? 0) && d <= L.skillStartR;
    this.request(a, (skill || d <= L.basic.startR) && a.flinch <= 0 && !this.bossStarted && !this.lineBlocked(a.x, a.z, p.x, p.z, 0), { a, d, skill });
  }

  // ---------------------------------------------------------------- 5. player pulses and needles
  protected pulses(now: number) { this.sources(this.ns.action, now); }

  /** flying needles, standing fields and the running action, older source (lower id) first; a needle or a field made this tick
   *  first acts next tick */
  protected sources(a: NinjaAction | null, now: number) {
    const src: { id: number; run: () => void }[] = [];
    for (const n of this.ns.needles) src.push({ id: n.id, run: () => this.moveNeedle(n, now) });
    for (const f of this.ns.fields) src.push({ id: f.id, run: () => this.fieldPulse(f, now) });
    if (a) src.push({ id: a.id, run: () => this.actionPulse(a, now) });
    src.sort((x, y) => x.id - y.id);
    for (const q of src) q.run();
  }

  protected actionPulse(a: NinjaAction, now: number) {
    const k = now - a.start, p = this.player;
    switch (a.kind) {
      case 'attack': {
        const S = this.C.combo[a.step];
        if (k !== S.hit) break;
        if (this.ranged) { // one bolt along the direction fixed at the start; no melee pulse
          const n: Needle = { id: this.ns.seq++, actionId: a.id, x: p.x, z: p.z, dx: a.fx, dz: a.fz, moves: 0, stunGain: false, step: a.step };
          if (this.ciKit === 'ranger') { n.ox = p.x; n.oz = p.z; } // DES-049: the release point, for the mark's angle rule
          this.ns.needles.push(n);
          this.events.push({ t: 'needle-spawn', id: n.id, actionId: a.id, tick: now, x: n.x, z: n.z, dx: n.dx, dz: n.dz, bolt: true, step: a.step });
        } else this.areaPulse(a, 0, p.x, p.z, S.range, N.combo.cosHalf, S.dmg, now);
        break;
      }
      case 'spin_slash': { // all around the player where she stands on the hit tick; cos -2 = no angle check
        const j = (N.spin.hits as readonly number[]).indexOf(k);
        if (j >= 0) this.areaPulse(a, j, p.x, p.z, N.spin.radius, -2, this.C.spin.dmg, now);
        break;
      }
      case 'echo_needle':
        if (this.ciKit === 'ranger') { if (k === CI.ranger.seal.release) this.classArrow(a, 1, now); break; }
        if (k === N.needle.releaseTick) {
          const n: Needle = { id: this.ns.seq++, actionId: a.id, x: p.x, z: p.z, dx: a.fx, dz: a.fz, moves: 0, stunGain: false };
          this.ns.needles.push(n);
          this.events.push({ t: 'needle-spawn', id: n.id, actionId: a.id, tick: now, x: n.x, z: n.z, dx: n.dx, dz: n.dz });
        }
        break;
      case 'chime_storm':
        if (k === this.C.storm.spawnTick) {
          const f: Field = { id: this.ns.seq++, actionId: a.id, x: a.tx ?? a.x, z: a.tz ?? a.z, at: now, stunGain: false }; // DES-040 §3: on the locked enemy when aimed
          this.ns.fields.push(f);
          if (this.ciKit) f.ci = classIdField(this.ciKit);
          this.events.push({ t: 'field-spawn', id: f.id, actionId: a.id, tick: now, x: f.x, z: f.z, r: f.ci ? f.ci.radius : N.storm.radius });
          if (f.ci) this.fieldPulse(f, now); // DES-049: the first pulse falls on the tick it appears (10 from the press)
        }
        break;
      case 'shadow_thread': break;
      case 'resonant_knot':
        if (k !== this.C.knot.hit) break;
        if (this.ciKit === 'ranger') this.classArrow(a, 2, now); // DES-049: one arrow, no cone
        else this.areaPulse(a, 0, a.x, a.z, N.knot.range, N.knot.cosHalf, this.C.knot.dmg + (a.bonus ?? 0), now);
        break;
      case 'lumen_loom': {
        const j = (N.loom.hits as readonly number[]).indexOf(k);
        if (j >= 0 && a.tx !== undefined) this.areaPulse(a, j, a.tx, a.tz!, NINJA_SKILL_AIM.ultR, -2, N.loom.dmg[j], now, NINJA_SKILL_AIM.ultR); // DES-040 §3: the burst, all round its centre
        else if (j >= 0) this.areaPulse(a, j, a.x, a.z, N.loom.range, N.loom.cosHalf, N.loom.dmg[j], now);
        break;
      }
      case 'potion':
        if (k === N.potion.healTick) { const h = Math.min(N.potion.heal, p.maxHp - p.hp); p.hp += h; this.events.push({ t: 'heal', amount: h }); }
        break;
      case 'dodge': break;
    }
  }

  /** DES-049 ranger slots 1 / 2: one arrow along the direction locked on the press, flying as the basic bolt does */
  protected classArrow(a: NinjaAction, sk: 1 | 2, now: number) {
    const p = this.player;
    const n: Needle = { id: this.ns.seq++, actionId: a.id, x: p.x, z: p.z, dx: a.fx, dz: a.fz, moves: 0, stunGain: false, sk, ox: p.x, oz: p.z };
    this.ns.needles.push(n);
    this.events.push({ t: 'needle-spawn', id: n.id, actionId: a.id, tick: now, x: n.x, z: n.z, dx: n.dx, dz: n.dz, bolt: true });
  }

  protected hittable(e: Actor): boolean { return e.kind !== 'player' && e.alive && (e.kind !== 'prismback' || this.bossStarted); }

  /** combo / knot / loom area: d <= range + target radius; inside target radius + touchPad no angle check, else dot/len >= cosHalf */
  /** `ring` (DES-040 §3, the ult's burst): rides on the pulse event so the pictures draw a burst all round (x, z), not a cone */
  protected areaPulse(a: NinjaAction, idx: number, ox: number, oz: number, range: number, cos: number, base: number, now: number, ring?: number) {
    this.events.push(ring === undefined ? { t: 'attack-pulse', actionId: a.id, kind: a.kind, pulseIndex: idx, tick: now, x: ox, z: oz, fx: a.fx, fz: a.fz }
      : { t: 'attack-pulse', actionId: a.id, kind: a.kind, pulseIndex: idx, tick: now, x: ox, z: oz, fx: a.fx, fz: a.fz, ring });
    const targets: Actor[] = [];
    for (const e of this.actors) {
      if (!this.hittable(e)) continue;
      const dx = e.x - ox, dz = e.z - oz, d = len(dx, dz);
      if (d > range + e.r) continue;
      if (d > e.r + N.touchPad && (dx * a.fx + dz * a.fz) / d < cos) continue;
      targets.push(e);
    }
    this.deal(a.id, a.kind, idx, targets, base, true, a, now);
  }

  /** chime_storm field: on pulse ticks every enemy whose circle touches the radius takes a hit (the rain falls from above: no line
   *  of sight); after the owner fell it still hurts but gives no meter; gone `life` ticks after it appeared */
  protected fieldPulse(f: Field, now: number) {
    if (f.ci) { // DES-049 slot 3: its own pulse ticks, size and life; no line of sight, no counter (as the chime storm)
      const k = now - f.at, idx = f.ci.pulses.indexOf(k), R = f.ci.radius;
      if (k >= f.ci.life) { this.removeField(f, 'time', now); return; }
      if (idx < 0) return;
      this.events.push({ t: 'attack-pulse', actionId: f.actionId, kind: 'chime_storm', pulseIndex: idx, tick: now, x: f.x, z: f.z, fx: 0, fz: 0 });
      this.deal(f.actionId, 'chime_storm', idx, this.actors.filter((e) => this.hittable(e) && dist2(e.x, e.z, f.x, f.z) <= (R + e.r) * (R + e.r)), f.ci.dmg, false, this.ns.down ? null : f, now);
      return;
    }
    const S = N.storm, k = now - f.at, j = k - S.firstPulse;
    if (k >= S.life) { this.removeField(f, 'time', now); return; }
    if (j < 0 || j % S.every !== 0 || j / S.every >= S.pulses) return;
    const idx = j / S.every, R = S.radius;
    this.events.push({ t: 'attack-pulse', actionId: f.actionId, kind: 'chime_storm', pulseIndex: idx, tick: now, x: f.x, z: f.z, fx: 0, fz: 0 });
    const targets = this.actors.filter((e) => this.hittable(e) && dist2(e.x, e.z, f.x, f.z) <= (R + e.r) * (R + e.r));
    this.deal(f.actionId, 'chime_storm', idx, targets, this.C.storm.dmg, true, this.ns.down ? null : f, now);
  }

  protected removeField(f: Field, reason: 'time' | 'respawn', now: number) {
    this.ns.fields = this.ns.fields.filter((x) => x !== f);
    this.events.push({ t: 'field-end', id: f.id, tick: now, reason });
  }

  /** a straight line (radius 0) is blocked: it leaves open ground on the way (the walkable edge, a closed gate; team A Q10, DES-009
   *  §10.6), or crosses a solid: an obstacle, a standing pillar, or (when given) that actor */
  lineBlocked(x0: number, z0: number, x1: number, z1: number, actorId: number): boolean {
    const d = dist(x0, z0, x1, z1);
    if (d > 0 && this.walkLimit(x0, z0, (x1 - x0) / d, (z1 - z0) / d, d, 0) < d) return true;
    for (const o of this.level.obstacles) if (segmentCrossesCircle(x0, z0, x1, z1, o)) return true;
    for (const pl of this.pillars) if (pl.alive && segmentCrossesCircle(x0, z0, x1, z1, pl)) return true;
    if (actorId) { const b = this.actors.find((x) => x.id === actorId); if (b?.alive && segmentCrossesCircle(x0, z0, x1, z1, b)) return true; }
    return false;
  }

  /** the boss's damage multiplier for a hit (1 = none): x1.5 while it is stunned. FrostWorld (DES-023) adds the open crystal heart. */
  protected bossMul(e: Actor, stunned: boolean): number { return e.kind === 'prismback' && stunned ? N.bossStunMul : 1; }

  /** One damage pulse on `targets` (in actor id order). Bonuses come from the state before the pulse; then the mark and the counter
   *  are spent, then the damage lands: floor((base + mark 8 + knot-on-stunned 12) x counter 1.5 x stunned boss 1.5), then x (100 + weapon %) / 100
   *  (DES-037; after the floor, so +0 % is the DES-036 number and every hit grows by exactly the weapon's %). */
  protected deal(actionId: number, kind: NinjaActionKind, idx: number, targets: Actor[], base: number, eatsMark: boolean, gain: { stunGain: boolean } | null, now: number) {
    if (!targets.length) return;
    const ns = this.ns, counter = now < ns.counterUntil && kind !== 'chime_storm' && kind !== 'lumen_loom', mark = ns.mark; // DES-034 par.B / DES-035 par.D1: the circle and the ult neither get nor use up the counter
    const weapon = this.weaponPct !== 0 && (WEAPON_KINDS.has(kind) || (this.ciKit !== null && kind === 'echo_needle')); // DES-037 par.D: never the old echo needle or a source that is not the weapon (DES-049: the ranger kit's slot 1 arrow is the bow, so it counts)
    const plan = targets.map((e) => {
      const stunned = e.state === 'stunned', markHit = eatsMark && mark !== null && mark.target === e.id;
      const knot = kind === 'resonant_knot' && stunned ? this.C.knot.stunnedBonus : 0;
      const boss = this.bossMul(e, stunned); // DES-023: Hymar's own multipliers in FrostWorld (prismback: N.bossStunMul when stunned)
      const floored = Math.floor((base + (markHit ? N.mark.bonus : 0) + knot) * (counter ? N.counterEcho.mul : 1) * boss);
      const amount = weapon ? (floored * (100 + this.weaponPct)) / 100 : floored; // DES-037 par.E: not rounded in the sim (the UI rounds)
      return { e, stunned, markHit, amount, crit: counter || boss > 1 };
    });
    if (counter) ns.counterUntil = 0;
    const stunner = kind === 'resonant_knot' || (kind === 'attack' && (gain as { step?: number } | null)?.step === 2); // DES-036 par.B
    const eaten = plan.find((h) => h.markHit);
    if (eaten) { ns.mark = null; this.events.push({ t: 'mark-consume', target: eaten.e.id, tick: now, actionId }); }
    for (const h of plan) {
      const e = h.e;
      if (h.amount > 0 && e.hp > 0) this.run.dmg[kind] = (this.run.dmg[kind] ?? 0) + Math.min(h.amount, e.hp); // DES-036 par.C: effective damage
      e.hp = weapon ? Math.round((e.hp - h.amount) * 100) / 100 : e.hp - h.amount; e.flinch = 0.15; // weapon hits are whole hundredths: keep HP exact so 0 is 0
      const pk = this.packOf.get(e.id); if (pk) pk.fightAt = now; // DES-043: a hit keeps its pack in the fight (no heal-reset yet)
      this.stats.hitsLanded++;
      if (stunner && e.hp > 0 && e.kind !== 'prismback' && e.state === 'recover' && !this.mobStun.has(e.id)) {
        this.mobStun.set(e.id, N.mob.hitStunTicks); e.st += N.mob.hitStunTicks * TICK; // DES-036 par.B: rest only, never a tell
        this.events.push({ t: 'mob-stun', id: e.id, tick: now, ticks: N.mob.hitStunTicks });
      }
      if (!e.active && e.kind !== 'prismback') { e.active = true; if (e.state === 'idle') { e.state = 'approach'; e.st = 0; } }
      this.events.push({ t: 'hit', target: e.id, amount: h.amount, x: e.x, z: e.z, crit: h.crit, byPlayer: true,
        sourceActionId: actionId, sourceActionKind: kind, pulseIndex: idx, counterApplied: counter, targetStunnedAtHit: h.stunned, markConsumed: h.markHit });
      if (this.skillAim) { this.lastHit.id = e.id; this.lastHit.at = now; } // DES-040 §3: the lock's linger (the ring's "last enemy hit")
      if (e.hp <= 0) this.kill(e);
    }
    // DES-028 par.4: one meter gain per (action, pulse) that took HP off at least one enemy; never the ult, never after the owner fell
    if (!ns.down && plan.some((h) => h.amount > 0)) {
      const M = N.meter;
      this.meterGain += kind === 'attack' ? M.attack[(gain as { step?: number } | null)?.step ?? 0] ?? 0 : kind === 'spin_slash' ? M.spin : kind === 'resonant_knot' ? M.knot : kind === 'chime_storm' ? M.storm : this.ciKit !== null && kind === 'echo_needle' ? M.spin : 0; // DES-049: the ranger's slot 1 arrow = slot 1's gain
    }
    // + stunnedHit once per action for hurting a stunned target (combo, skills 1-3; never the ult; never after the owner fell)
    if (gain && !gain.stunGain && kind !== 'lumen_loom' && !ns.down && plan.some((h) => h.stunned)) { gain.stunGain = true; this.meterGain += N.meter.stunnedHit; }
  }

  /** one move of a needle: a swept circle 0.5 m along its line; it stops at the first thing it touches, counting contacts up to
   *  contactEpsilonM past the end of the move; contacts within contactEpsilonM of the nearest are one tie, won by scenery, then by
   *  the lowest actor id (team A, DES-009 §10.6). It never moves more than 0.5 m, never breaks a pillar, and is gone after 12 moves
   *  (6 m). The edge of the walkable ground counts as scenery. */
  protected moveNeedle(n: Needle, now: number) {
    const R = N.needle.radius, L: number = N.needle.stepM, eps = N.contactEpsilonM, reach = L + eps;
    n.moves++;
    const scenery: number[] = [], foes: { s: number; e: Actor }[] = [];
    for (const o of this.level.obstacles) scenery.push(rayCircle(n.x, n.z, n.dx, n.dz, o.x, o.z, o.r + R));
    for (const pl of this.pillars) if (pl.alive) scenery.push(rayCircle(n.x, n.z, n.dx, n.dz, pl.x, pl.z, pl.r + R));
    const w = this.walkLimit(n.x, n.z, n.dx, n.dz, reach, R);
    if (w < reach) scenery.push(w);
    // a bolt born inside an enemy's circle (the enemy stands on the mage) touches it at once: the ray test only sees circles ahead (team B fix, DES-031)
    for (const e of this.actors) if (this.hittable(e)) foes.push({ s: (n.step !== undefined || n.sk !== undefined) && dist2(n.x, n.z, e.x, e.z) <= (e.r + R) * (e.r + R) ? 0 : rayCircle(n.x, n.z, n.dx, n.dz, e.x, e.z, e.r + R), e });
    let first = Infinity;
    for (const s of scenery) if (s <= reach && s < first) first = s;
    for (const f of foes) if (f.s <= reach && f.s < first) first = f.s;
    const tie = first + eps;
    const scene = scenery.some((s) => s <= reach && s <= tie);
    let hit: Actor | null = null;
    if (!scene) for (const f of foes) if (f.s <= reach && f.s <= tie && (hit === null || f.e.id < hit.id)) hit = f.e;
    const t = first < L ? first : L;
    n.x += n.dx * t; n.z += n.dz * t;
    this.events.push({ t: 'needle-move', id: n.id, x: n.x, z: n.z });
    if (hit) {
      this.events.push({ t: 'needle-hit', id: n.id, target: hit.id, x: n.x, z: n.z });
      this.removeNeedle(n, 'hit');
      const owner = !this.ns.down; // after the owner fell a needle still hurts, but leaves no mark and no meter
      if (n.sk !== undefined) { // DES-049 ranger: slot 1 marks the one enemy it really hit; slot 2 is damage only
        this.deal(n.actionId, n.sk === 1 ? 'echo_needle' : 'resonant_knot', 0, [hit], n.sk === 1 ? this.C.spin.dmg : this.C.knot.dmg, false, owner ? n : null, now);
        if (n.sk === 1 && owner && hit.alive) {
          if (this.ci.trail && this.ci.trail.target !== hit.id) this.dropTrail('moved', now);
          this.ci.trail = { target: hit.id, until: now + CI.ranger.trail.lifeTicks, x: n.ox!, z: n.oz!, lastAt: -1e9 };
          this.events.push({ t: 'class-trail', target: hit.id, tick: now, reason: 'set', x: n.ox!, z: n.oz! });
        }
      } else if (n.step !== undefined) {
        // team A review 2026-12-08 row 2 (`ci2` on): a basic arrow that really hit ANOTHER enemy clears the mark at once, before the
        // hit is dealt. A miss, a pillar / scenery hit, skills 2-3 and the ult move nothing; after the owner fell nothing changes.
        if (this.ciRule >= 2 && owner && this.ci.trail && this.ci.trail.target !== hit.id) this.dropTrail('moved', now);
        this.deal(n.actionId, 'attack', 0, [hit], (this.C.boltDmg[n.step] ?? this.C.boltDmg[0]) + (owner && n.ox !== undefined ? this.trailBonus(hit, n.ox, n.oz!, now) : 0), false, owner ? n : null, now); // DES-031: counts as the combo step; no mark
      } else {
        this.deal(n.actionId, 'echo_needle', 0, [hit], N.needle.dmg, false, owner ? n : null, now);
        if (owner && hit.alive) this.setMark(hit.id, now);
      }
    } else if (scene) this.removeNeedle(n, 'scene');
    else if (n.moves >= N.needle.moves) this.removeNeedle(n, 'range');
  }

  protected removeNeedle(n: Needle, reason: 'hit' | 'scene' | 'range' | 'respawn') {
    this.ns.needles = this.ns.needles.filter((x) => x !== n);
    this.events.push({ t: 'needle-despawn', id: n.id, reason });
  }

  // ---------------------------------------------------------------- the sound mark and the meter
  protected setMark(target: number, now: number) {
    const m = this.ns.mark, refresh = m !== null && m.target === target;
    if (m && !refresh) this.dropMark('moved', now);
    this.ns.mark = { target, at: now };
    this.events.push({ t: 'mark-set', target, tick: now, refresh });
  }
  protected dropMark(reason: 'time' | 'moved' | 'target-death' | 'player-death', now: number) {
    const m = this.ns.mark;
    if (!m) return;
    this.ns.mark = null;
    this.events.push({ t: 'mark-expire', target: m.target, tick: now, reason });
  }
  protected setMeter(v: number) {
    if (v === this.ns.meter) return;
    this.ns.meter = v;
    this.events.push({ t: 'meter-change', value: v });
  }

  // ---------------------------------------------------------------- 6. enemy damage
  protected enemyDamage(now: number) {
    const ns = this.ns, p = this.player, a = ns.action;
    const q = this.hurtQ.slice().sort((x, y) => x.src - y.src); // stable: one source keeps its own order
    for (const h of q) {
      if (ns.down) break;
      const owner = this.actors.find((x) => x.id === h.src);
      if (!owner || !owner.alive) continue; // killed by a player pulse this tick: its hit never lands
      if (a && a.kind === 'dodge' && now - a.start <= N.dodge.lastIframeTick && !h.pierce) {
        if (now - a.start <= N.dodge.lastPerfectTick && !a.perfect) {
          a.perfect = true; this.stats.perfect++;
          ns.counterUntil = now + N.counterEcho.ticks; this.meterGain += N.meter.perfect;
          this.events.push({ t: 'perfect', x: p.x, z: p.z, dodgeId: a.id });
          if (this.ciKit === 'knight') { this.ci.wardUntil = now + CI.knight.ward.lifeTicks; this.setWards(Math.min(CI.knight.ward.max, this.ci.wards + 1), 'gain', now); } // DES-049 §3: only a perfect dodge gives one
          this.hint('perfect');
        }
        continue;
      }
      p.hp -= h.dmg; this.stats.damageTaken += h.dmg;
      this.ps.cause = { enemyTh: h.enemyTh, attackTh: h.atk.nameTh, tipTh: h.atk.tipTh, attackId: h.atk.id };
      this.events.push({ t: 'hit', target: p.id, amount: h.dmg, x: p.x, z: p.z, crit: false, byPlayer: false });
      if (h.token !== null && this.seenAtk.has(h.token)) this.events.push({ t: 'dodge-early', x: p.x, z: p.z });
      if (p.hp <= 0) this.fall(now);
    }
  }

  protected fall(now: number) {
    const ns = this.ns, p = this.player;
    p.hp = 0; ns.down = true; ns.downTick = now; this.stats.deaths++; this.died = true;
    this.cancelAction(now);
    this.dropMark('player-death', now);
    this.setWards(0, 'fall', now); this.dropTrail('fall', now);
    ns.counterUntil = 0; this.setMeter(0);
    this.tele = [];
    this.auto.onDown(this);
    this.events.push({ t: 'player-down', cause: this.ps.cause! });
  }

  protected override respawn() {
    for (const n of this.ns.needles.slice()) this.removeNeedle(n, 'respawn');
    for (const f of this.ns.fields.slice()) this.removeField(f, 'respawn', this.tick);
    this.lastHit.id = 0; this.lastHit.at = -1e9;
    this.ci.wards = 0; this.ci.wardUntil = 0; this.ci.trail = null;
    super.respawn();
    this.mobNext = 0; this.mobT0.clear(); this.mobStun.clear(); this.basicTok.clear(); for (const e of this.actors) if (e.kind !== 'player' && e.kind !== 'prismback') e.atk = '';
    if (this.packs) { // DES-043: every pack is home again (World put the living ones back on their spots); dead ones keep their revive time
      this.leadRound.clear(); this.leadReady.clear(); this.atkReq.clear(); this.homeProg.clear(); this.cands = [];
      for (const pk of this.packs) { pk.mode = 'idle'; pk.fightAt = -1e9; }
    }
    Object.assign(this.ns, { action: null, potions: N.potion.charges, down: false, mark: null, counterUntil: 0, dodgeReadyAt: 0, readyAt: [0, 0, 0], needleAt: freshNeedles(), lastStep: -1, chainUntil: 0, bufAttack: -1e9 });
    this.setMeter(0);
  }

  protected override refillAtSpring() { this.ns.potions = N.potion.charges; }

  // ---------------------------------------------------------------- Auto helper
  // ---------------------------------------------------------------- the mirror for old readers
  /** `ps` as the renderer, HUD, Auto and the test bot read it. `now` = the tick just simulated (-1 before the first). */
  protected mirror(now: number) {
    const ps = this.ps, ns = this.ns, a = ns.action, next = now + 1;
    const left = a ? Math.max(0, a.start + a.end - next) * TICK : 0;
    ps.down = ns.down; ps.downT = ns.down ? (next - ns.downTick) * TICK : 0;
    ps.potions = ns.potions;
    ps.empowered = next < ns.counterUntil;
    ps.combo = ns.lastStep;
    ps.swingT = a?.kind === 'attack' ? left : 0;
    if (a?.kind === 'attack') ps.swingDur = a.end * TICK;
    ps.dodgeT = a?.kind === 'dodge' ? left : 0; ps.iframes = ps.dodgeT;
    if (a?.kind === 'dodge') { ps.dashx = a.fx; ps.dashz = a.fz; }
    ps.drinkT = a?.kind === 'potion' ? left : 0;
    ps.castT = a && a.kind !== 'attack' && a.kind !== 'dodge' && a.kind !== 'potion' ? left : 0;
    ps.cast = null;
    ps.dodgeCd = (Math.max(0, ns.dodgeReadyAt - next) / N.dodge.cdTicks) * dodgeCdSeconds(this.variant);
    ps.skillCd = (ns.readyAt[0] - next) * TICK;
    ps.cdT = [0, Math.max(0, ns.readyAt[1] - next), Math.max(0, ns.readyAt[2] - next)];
    ps.bufAttack = next - ns.bufAttack < N.combo.bufferTicks ? 1 : 0; ps.bufDodge = 0;
  }
}
