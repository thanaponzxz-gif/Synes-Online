// Synes Online — deterministic gameplay simulation (runs identically on client and server).
// Rules: no engine/DOM imports, no Math.random/Date, no trig. Fixed tick = 1/30 s.
import { PLAYER, TICK, SKILLS, CONE_INNER_R, type AttackDef, type EnemyKind, type EnemyTable, type LeaderType } from '../data/tuning.ts';
import { type LevelDef, type Shape } from '../data/level.ts';
import { Rng } from './rng.ts';
import { BTN, AXIS, type TickInput } from './input.ts';
import { DEFAULT_VARIANT, dodgeCdSeconds, type RunVariant } from './variant.ts';
import { len, norm, dist, dist2, turnToward, DIRS16 } from './math.ts';
import { AutoState } from './auto.ts';
import { DEFAULT_RULESET, comboFor, levelFor, enemiesFor, isNinja, type Ruleset, type TickCombo } from './ruleset.ts';

export interface DefeatCause { enemyTh: string; attackTh: string; tipTh: string; attackId: string; }

/** `ninja-roam-1` actions (DES-007 §3) */
export type NinjaActionKind = 'attack' | 'dodge' | 'potion' | 'spin_slash' | 'echo_needle' | 'shadow_thread' | 'chime_storm' | 'resonant_knot' | 'lumen_loom';

/** What a `ninja-roam-1` hit came from (DES-007 §8.3): the renderer picks sparks / camera from these, never from the pose. */
export interface HitSource {
  sourceActionId: number; sourceActionKind: NinjaActionKind; pulseIndex: number;
  counterApplied: boolean; targetStunnedAtHit: boolean; markConsumed: boolean;
}

export type SimEvent =
  | ({ t: 'hit'; target: number; amount: number; x: number; z: number; crit: boolean; byPlayer: boolean } & Partial<HitSource>)
  /** dodgeId: ninja-roam-1 only */
  | { t: 'perfect'; x: number; z: number; dodgeId?: number }
  | { t: 'telegraph'; id: number }
  /** DES-034: a common monster began its ring-less basic attack (the hit lands `hit` ticks after `tick`, in a cone along dx,dz) / it struck */
  | { t: 'mob-tell'; id: number; tick: number; hit: number; dx: number; dz: number }
  | { t: 'mob-strike'; id: number }
  /** DES-035: the knight's spin began pulling these common monsters toward (x,z) */
  | { t: 'pull'; actionId: number; ids: number[]; x: number; z: number }
  | { t: 'death'; id: number }
  /** DES-038 (ninja-roam-2 only): a fallen enemy stood up again at its own spot */
  | { t: 'revive'; id: number }
  | { t: 'hint'; id: string }
  | { t: 'gate'; id: string; open: boolean }
  | { t: 'boss-start' } | { t: 'boss-phase' } | { t: 'boss-roar' }
  | { t: 'stun'; id: number; long: boolean }
  | { t: 'pillar-break'; i: number } | { t: 'pillars-regrow' }
  /** DES-023 S6 (Hymar, ninja-stage2-2 only): the ice prison rose round (x,z) / burst; a wall shard took an S2 lance (its telegraph id) */
  | { t: 'prison-rise'; x: number; z: number } | { t: 'prison-burst'; x: number; z: number } | { t: 'lance-block'; tele: number; x: number; z: number }
  | { t: 'swing'; step: number } | { t: 'skill' } | { t: 'potion' }
  /** ninja-roam-1 adds the dodge's action id, the facing kept during it (hold-start) and the dash direction the sim moves along */
  | { t: 'dodge'; id?: number; preFx?: number; preFz?: number; dashX?: number; dashZ?: number }
  | { t: 'skill-start'; slot: 1 | 2 | 3; x: number; z: number; dx: number; dz: number }
  | { t: 'skill-hit'; slot: 1 | 2 | 3; x: number; z: number; dx: number; dz: number; hits: number }
  | { t: 'skill-cancel'; slot: 1 | 2 | 3 }
  /** the player dodged while this attack was already telegraphed/active, i-frames ended, then the same attack hit */
  | { t: 'dodge-early'; x: number; z: number }
  | { t: 'heal'; amount: number } | { t: 'interrupt'; id: number } | { t: 'mob-stun'; id: number; tick: number; ticks: number }
  | { t: 'player-down'; cause: DefeatCause } | { t: 'respawn'; at: string }
  /** Auto attack turned itself off: the player entered the boss area ('boss') or was defeated without keep-after-respawn ('down') */
  | { t: 'auto-off'; reason: 'boss' | 'down' }
  | { t: 'checkpoint'; id: string } | { t: 'victory' }
  // ---- ninja-roam-1 (DES-007 §8.3): payloads are sim values; ticks are the sim tick the thing happened on
  /** DES-049 (class-identity rulesets only): the knight's ตราปราการ count changed / the ranger's ตราเปลี่ยนมุม was set, gave its bonus or ended */
  | { t: 'class-ward'; n: number; tick: number; reason: 'gain' | 'spend' | 'time' | 'fall'; /** spend: the damage slot 2 got */ bonus?: number }
  | { t: 'class-trail'; target: number; tick: number; reason: 'set' | 'bonus' | 'moved' | 'time' | 'target-death' | 'fall'; /** set / bonus: the new reference point */ x?: number; z?: number }
  | { t: 'action-start'; id: number; kind: NinjaActionKind; step: number; startTick: number; x: number; z: number; fx: number; fz: number; /** DES-040 §3: skill 3 aimed at a locked enemy: where its circle will be laid */ tx?: number; tz?: number }
  | { t: 'action-cancel'; id: number; kind: NinjaActionKind; tick: number }
  /** a damage moment of an action, sent even when it hits nothing (x,z = origin; shadow_thread: the walked segment x,z -> ex,ez) */
  /** skill 2 chime_storm: its magic circle appeared (centre x,z, radius r) / is gone */
  | { t: 'field-spawn'; id: number; actionId: number; tick: number; x: number; z: number; r: number }
  | { t: 'field-end'; id: number; tick: number; reason: 'time' | 'respawn' }
  | { t: 'attack-pulse'; actionId: number; kind: NinjaActionKind; pulseIndex: number; tick: number; x: number; z: number; fx: number; fz: number; ex?: number; ez?: number; /** DES-040 §3: the ult as a burst all round (x, z), this radius (skill-aim rulesets only) */ ring?: number }
  /** bolt: the mage's basic attack (DES-031), with its combo step; absent = the old needle */
  | { t: 'needle-spawn'; id: number; actionId: number; tick: number; x: number; z: number; dx: number; dz: number; bolt?: true; step?: number }
  | { t: 'needle-move'; id: number; x: number; z: number }
  | { t: 'needle-hit'; id: number; target: number; x: number; z: number }
  | { t: 'needle-despawn'; id: number; reason: 'hit' | 'scene' | 'range' | 'respawn' }
  | { t: 'mark-set'; target: number; tick: number; refresh: boolean }
  | { t: 'mark-consume'; target: number; tick: number; actionId: number }
  | { t: 'mark-expire'; target: number; tick: number; reason: 'time' | 'moved' | 'target-death' | 'player-death' }
  | { t: 'meter-change'; value: number };

export interface Telegraph {
  id: number; owner: number; atk: AttackDef; enemyTh: string;
  shape: 'circle' | 'cone' | 'line' | 'ring' | 'arena'; x: number; z: number; dx: number; dz: number;
  r: number; w: number; cos: number; t: number; total: number; area: boolean;
  /** DES-023 (Hymar, ninja-stage2-2 only; absent everywhere else): ring inner radius, the ring's safe gap sector (unit direction +
   *  cos of its half-angle), the arena warning's safe discs, and a group id: telegraphs of one group that resolve on the same tick
   *  hit at most once */
  ri?: number; gap?: { dx: number; dz: number; cos: number }; safe?: { x: number; z: number; r: number }[]; group?: number;
  /** DES-023 S6: the ice prison's exit gaps, as the point in the middle of each gap on the wall line (outside the warned disc) */
  exits?: { x: number; z: number }[];
  /** DES-043 pack leaders (PACK_RULESETS only; absent everywhere else): `tk` = the tick the owner resolves it on (updateTelegraphs
   *  leaves it alone; its owner keeps `t` exact in whole ticks and removes it on that tick); `ci` = the radius of the all-round disc of a
   *  cone (absent = CONE_INNER_R; 0 = a pure cone); `red` = it is drawn #FF3355 once this many ticks or fewer are left */
  tk?: number; ci?: number; red?: number;
}

export interface Actor {
  id: number; kind: 'player' | EnemyKind; x: number; z: number; fx: number; fz: number; r: number;
  hp: number; maxHp: number; alive: boolean; active: boolean; state: string; st: number;
  group: string; sx: number; sz: number; // spawn
  tx: number; tz: number; ox: number; oz: number; dx: number; dz: number; travel: number;
  hitDone: boolean; atk: string; lastAtk: string; repeat: number; flinch: number; deadT: number;
  /** DES-043 (PACK_RULESETS only; absent everywhere else): the actor's pack (shared/data/packs.ts) and, on a leader, its leader type.
   *  A leader keeps its base kind (puffcap / thornling: its picture and drop table are the minion's) with NINJA_LEADER's numbers. */
  pack?: number; lead?: LeaderType;
}

/** Active skill cast. tick = ticks elapsed since the start tick (0 on the start tick). Position/direction are locked at start. */
export interface Cast { slot: 1 | 2 | 3; tick: number; hitTick: number; endTick: number; x: number; z: number; dx: number; dz: number; }

export interface Stats { damageTaken: number; perfect: number; deaths: number; dodges: number; potionsUsed: number; hitsLanded: number; }

const P = PLAYER;

export class World {
  tick = 0;
  rng: Rng;
  actors: Actor[] = [];
  player: Actor;
  tele: Telegraph[] = [];
  events: SimEvent[] = [];
  gates: Record<string, boolean> = {};
  /** the level this run plays on (decided by the ruleset: roam-1 = free-roam meadow) */
  readonly level: LevelDef;
  pillars: { x: number; z: number; r: number; alive: boolean }[];
  boss: Actor;
  bossStarted = false;
  phase = 1;
  /** forced next boss move (phase 2: charge after every shard rain) */
  bossNext: string | null = null;
  protected p2Moves = 0;
  clearingTriggered = false;
  /** field enemies the player has felled this run (every ruleset counts; only a level with `hunt`, DES-038, acts on it) */
  kills = 0;
  /** DES-039 step A: the actor id of every field enemy felled, in the order they fell (a revived one falls again = a second entry).
   *  Read by the server's replay only (shared/rules/validate.ts killsOf); nothing in the sim reads it, so no ruleset plays differently. */
  readonly killLog: number[] = [];
  /** DES-038: fallen enemies waiting to stand up again (actor id -> the first tick it may), in the order they fell */
  protected reviveAt = new Map<number, number>();
  checkpoint: { id: string; x: number; z: number };
  finished = false;
  victory = false;
  stats: Stats = { damageTaken: 0, perfect: 0, deaths: 0, dodges: 0, potionsUsed: 0, hitsLanded: 0 };
  ps = {
    combo: -1, swingT: 0, swingDur: 0, hitAt: 0, hitDone: true, comboTimer: 0,
    /** integer-tick combo rulesets only (comboTimer/bufAttack then count ticks; swingT/swingDur stay seconds for the renderer) */
    swingTk: 0, swingLen: 0, hitTk: 0,
    bufAttack: 0, bufDodge: 0, dodgeT: 0, dodgeCd: 0, iframes: 0, dashx: 0, dashz: 1,
    skillCd: 0, castT: 0, potions: P.potion.charges, drinkT: 0, empowered: false,
    down: false, downT: 0, cause: null as DefeatCause | null, moving: false,
    /** active skill cast (all slots; slot 1 keeps its legacy castT timer too) */
    cast: null as Cast | null,
    /** integer-tick cooldowns indexed slot-1 (slot 1 uses skillCd seconds, its entry stays 0) */
    cdT: [0, 0, 0] as number[],
  };
  /** attack instances (telegraph ids) that were telegraphed/active when the current dodge started: for the 'dodge-early' event */
  protected seenAtk = new Set<number>();
  /** latest non-area attack instance (telegraph id) per owner actor: lets rush/charge hits be traced to their telegraph */
  protected atkToken = new Map<number, number>();
  protected prevB = 0;
  protected nextId = 1;
  protected hints = new Set<string>();

  /** Auto attack (DES-001 §4): settings + controller state. Off by default, so runs that never enable it are unchanged. */
  auto = new AutoState();
  seed: number;
  variant: RunVariant;
  ruleset: Ruleset;
  /** integer-tick combo (rulesets combo-A/B/C) or null = legacy `combat-1` */
  protected tc: TickCombo | null;
  /** the enemy numbers this run plays with (the ruleset decides; ninja-roam-1 has its own snapshot) */
  protected readonly E: EnemyTable;
  constructor(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: Ruleset = DEFAULT_RULESET) {
    if (isNinja(ruleset) && new.target === World) throw new Error(`ruleset ${ruleset} has its own sim: make the world with createWorld()`);
    this.seed = seed;
    this.ruleset = ruleset; this.tc = comboFor(ruleset); this.E = enemiesFor(ruleset);
    const LEVEL = (this.level = levelFor(ruleset));
    this.pillars = LEVEL.pillars.map((p) => ({ ...p, alive: true }));
    this.checkpoint = { id: 'camp', x: LEVEL.start.x, z: LEVEL.start.z };
    this.variant = variant;
    this.rng = new Rng(seed);
    for (const g of LEVEL.gates) this.gates[g.id] = g.startsOpen;
    this.player = this.mkActor('player', LEVEL.start.x, LEVEL.start.z, P.radius, P.maxHp, 'player');
    this.player.fz = -1;
    for (const s of LEVEL.spawns) { const d = this.E[s.kind]; this.mkActor(s.kind, s.x, s.z, d.radius, d.maxHp, s.group); }
    const b = this.E.prismback;
    this.boss = this.mkActor('prismback', LEVEL.boss.x, LEVEL.boss.z, b.radius, b.maxHp, 'boss');
    this.boss.fz = 1;
    if (variant.start === 'boss') this.startAtBoss();
    this.hint('move');
  }

  /** 'boss' variant: the state a player is in when respawning at the spring checkpoint after clearing the trail and clearing
   *  (the real pre-boss checkpoint; same mechanism as respawn()). Earlier enemies are dead, the clearing exit gate is open. */
  protected startAtBoss() {
    for (const e of this.actors) if (e.kind !== 'player' && e.kind !== 'prismback') { e.alive = false; e.hp = 0; }
    this.clearingTriggered = true;
    this.gates.clearingExit = true;
    const s = this.level.spring;
    this.checkpoint = { id: 'spring', x: s.x, z: s.z + 1.2 };
    this.player.x = this.checkpoint.x; this.player.z = this.checkpoint.z; this.player.fx = 0; this.player.fz = -1;
  }

  protected mkActor(kind: Actor['kind'], x: number, z: number, r: number, hp: number, group: string): Actor {
    const a: Actor = { id: this.nextId++, kind, x, z, fx: 0, fz: 1, r, hp, maxHp: hp, alive: true, active: false, state: 'idle', st: 0,
      group, sx: x, sz: z, tx: x, tz: z, ox: x, oz: z, dx: 0, dz: 1, travel: 0, hitDone: false, atk: '', lastAtk: '', repeat: 0, flinch: 0, deadT: 0 };
    this.actors.push(a);
    return a;
  }

  protected hint(id: string) { if (!this.hints.has(id)) { this.hints.add(id); this.events.push({ t: 'hint', id }); } }

  /** Advance one fixed tick. Returns events produced in this tick. */
  step(inp: TickInput): SimEvent[] {
    this.events = this.events.length && this.tick === 0 ? this.events : [];
    if (this.finished) return this.events;
    if (inp.auto) this.auto.apply(this, inp.auto); // settings change from the input log, effective from this tick
    if (!this.ps.down) inp = this.auto.resolve(this, inp); // Auto turns "no manual input" into a normal TickInput
    const edges = inp.b & ~this.prevB;
    this.prevB = inp.b;
    const ps = this.ps;
    if (ps.down) {
      ps.downT += TICK;
      if (edges & BTN.RETRY && ps.downT > 0.8) this.respawn();
      this.tick++;
      return this.events;
    }
    this.updatePlayer(inp, edges);
    for (const a of this.actors) {
      if (a.kind === 'player') continue;
      if (!a.alive) { a.deadT += TICK; continue; }
      if (a.flinch > 0) a.flinch -= TICK;
      if (a.kind === 'puffcap') this.puffcap(a);
      else if (a.kind === 'thornling') this.thornling(a);
      else this.prismback(a);
    }
    this.updateTelegraphs();
    this.resolveCollisions();
    this.triggers();
    this.tick++;
    return this.events;
  }

  // ---------------------------------------------------------------- player
  protected updatePlayer(inp: TickInput, edges: number) {
    const ps = this.ps, p = this.player;
    let mx = inp.mx / AXIS, mz = inp.mz / AXIS;
    const ml = len(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    ps.moving = ml > 0.15;
    // timers
    ps.dodgeCd -= TICK; ps.skillCd -= TICK; ps.iframes -= TICK; ps.bufDodge -= TICK;
    const tc = this.tc;
    if (tc) {
      ps.comboTimer--; ps.bufAttack--;
      if (ps.swingT > 0) { // integer swing clock: a swing occupies ticks 0..len-1 from its start tick
        ps.swingTk++;
        ps.swingT = ps.swingTk >= ps.swingLen ? 0 : (ps.swingLen - ps.swingTk) * TICK;
      }
    } else { ps.comboTimer -= TICK; ps.bufAttack -= TICK; }
    if (ps.cdT[1] > 0) ps.cdT[1]--;
    if (ps.cdT[2] > 0) ps.cdT[2]--;
    if (ps.cast) {
      ps.cast.tick++;
      if (ps.cast.slot !== 1) {
        if (ps.cast.tick === ps.cast.hitTick) this.resolveCast(ps.cast);
        if (ps.cast.tick >= ps.cast.endTick) ps.cast = null;
      }
    }
    if (edges & BTN.ATTACK) ps.bufAttack = tc ? tc.bufferTicks : P.inputBufferS;
    if (edges & BTN.DODGE) ps.bufDodge = 0.2;
    // dodge (highest priority, cancels swing/drink)
    if (ps.bufDodge > 0 && ps.dodgeCd <= 0 && ps.castT <= 0) {
      const [dx, dz] = ps.moving ? norm(mx, mz) : [p.fx, p.fz];
      ps.dashx = dx; ps.dashz = dz; ps.dodgeT = P.dodge.dur; ps.iframes = P.dodge.iframes; ps.dodgeCd = dodgeCdSeconds(this.variant);
      ps.swingT = 0; ps.drinkT = 0; ps.bufDodge = 0; p.fx = dx; p.fz = dz;
      if (ps.cast) { if (ps.cast.tick < ps.cast.hitTick) this.events.push({ t: 'skill-cancel', slot: ps.cast.slot }); ps.cast = null; }
      this.seenAtk.clear();
      for (const t of this.tele) this.seenAtk.add(t.id);
      for (const e of this.actors) if (e.alive && (e.state === 'rush' || e.state === 'charge')) { const k = this.atkToken.get(e.id); if (k !== undefined) this.seenAtk.add(k); }
      this.stats.dodges++; this.events.push({ t: 'dodge' });
    }
    // skill
    if (edges & BTN.SKILL && ps.skillCd <= 0 && ps.dodgeT <= 0 && ps.castT <= 0 && !ps.cast) {
      ps.castT = P.skill.cast; ps.skillCd = P.skill.cooldown; ps.swingT = 0; ps.drinkT = 0;
      this.beginCast(1, p.fx, p.fz);
      this.events.push({ t: 'skill' });
    }
    // slots 2-3 (integer-tick skills; position + horizontal facing locked at start; BTN.ULT is ignored)
    for (const slot of [2, 3] as const) {
      if (edges & (slot === 2 ? BTN.SKILL2 : BTN.SKILL3) && ps.cdT[slot - 1] <= 0 && ps.dodgeT <= 0 && ps.castT <= 0 && !ps.cast) {
        const [dx, dz] = ps.moving ? norm(mx, mz) : [p.fx, p.fz];
        p.fx = dx; p.fz = dz; ps.swingT = 0; ps.drinkT = 0;
        ps.cdT[slot - 1] = SKILLS[slot - 1].cdTicks;
        this.beginCast(slot, dx, dz);
      }
    }
    // potion
    if (edges & BTN.POTION && ps.potions > 0 && p.hp < p.maxHp && ps.drinkT <= 0 && ps.castT <= 0 && !ps.cast) {
      ps.drinkT = P.potion.dur; ps.potions--; this.stats.potionsUsed++; this.events.push({ t: 'potion' });
    }
    // attack start
    const swingProgress = ps.swingT > 0 ? 1 - ps.swingT / ps.swingDur : 1;
    if (ps.bufAttack > 0 && ps.dodgeT <= 0 && ps.castT <= 0 && !ps.cast && ps.drinkT <= 0 && (tc ? ps.swingT <= 0 : swingProgress >= 0.62)) {
      const step = ps.comboTimer > 0 && ps.combo < 2 ? ps.combo + 1 : 0;
      if (tc) {
        ps.combo = step; ps.swingLen = tc.dur[step]; ps.hitTk = tc.hit[step]; ps.swingTk = 0; ps.hitDone = false;
        ps.swingT = ps.swingLen * TICK; ps.swingDur = ps.swingLen * TICK; ps.hitAt = ps.hitTk / ps.swingLen;
        ps.comboTimer = ps.swingLen + tc.resetTicks; ps.bufAttack = 0;
      } else {
        const c = P.combo[step];
        ps.combo = step; ps.swingT = c.dur; ps.swingDur = c.dur; ps.hitAt = c.hitAt; ps.hitDone = false;
        ps.comboTimer = c.dur + P.comboResetS; ps.bufAttack = 0;
      }
      const tgt = this.nearestEnemy(p.x, p.z, P.autoAimRange);
      if (tgt) { const [fx, fz] = norm(tgt.x - p.x, tgt.z - p.z); p.fx = fx; p.fz = fz; }
      else if (ps.moving) { const [fx, fz] = norm(mx, mz); p.fx = fx; p.fz = fz; }
      this.events.push({ t: 'swing', step });
    }
    // movement
    let vx = 0, vz = 0;
    if (ps.dodgeT > 0) {
      ps.dodgeT -= TICK; vx = ps.dashx * P.dodge.speed; vz = ps.dashz * P.dodge.speed;
    } else if (ps.castT <= 0 && !ps.cast) {
      let sp = P.speed;
      if (ps.swingT > 0) sp *= P.attackMoveMul;
      if (ps.drinkT > 0) sp *= 0.4;
      vx = mx * sp; vz = mz * sp;
      if (ps.moving && ps.swingT <= 0) { const [fx, fz] = norm(mx, mz); p.fx = fx; p.fz = fz; }
    }
    p.x += vx * TICK; p.z += vz * TICK;
    // swing hit
    if (ps.swingT > 0) {
      if (!tc) ps.swingT -= TICK;
      if (!ps.hitDone && (tc ? ps.swingTk >= ps.hitTk : 1 - ps.swingT / ps.swingDur >= ps.hitAt)) {
        ps.hitDone = true;
        const c = P.combo[ps.combo];
        let any = false;
        for (const e of this.actors) {
          if (e.kind === 'player' || !e.alive) continue;
          if (e.kind === 'prismback' && !this.bossStarted) continue;
          const dx = e.x - p.x, dz = e.z - p.z, d = len(dx, dz);
          if (d > c.range + e.r) continue;
          if (d > e.r + 0.6 && (dx * p.fx + dz * p.fz) / d < P.arcCos) continue;
          this.damageEnemy(e, c.dmg, ps.empowered);
          any = true;
          if (e.kind !== 'prismback' && d > 1e-6) this.knock(e, dx / d, dz / d, 0.35);
        }
        if (any && ps.empowered) ps.empowered = false;
      }
    }
    // skill cast resolution
    if (ps.castT > 0) {
      ps.castT -= TICK;
      if (ps.castT <= 0) {
        let hits = 0;
        for (const e of this.actors) {
          if (e.kind === 'player' || !e.alive) continue;
          if (e.kind === 'prismback' && !this.bossStarted) continue;
          if (dist(e.x, e.z, p.x, p.z) > P.skill.radius + e.r) continue;
          this.damageEnemy(e, P.skill.dmg, ps.empowered);
          hits++;
          if (e.kind !== 'prismback' && e.alive && (e.state === 'windup')) this.interrupt(e);
        }
        ps.empowered = false;
        const c = ps.cast;
        this.events.push({ t: 'skill-hit', slot: 1, x: c ? c.x : p.x, z: c ? c.z : p.z, dx: c ? c.dx : p.fx, dz: c ? c.dz : p.fz, hits });
        ps.cast = null;
      }
    }
    // potion resolution
    if (ps.drinkT > 0) {
      ps.drinkT -= TICK;
      if (ps.drinkT <= 0) { const h = Math.min(P.potion.heal, p.maxHp - p.hp); p.hp += h; this.events.push({ t: 'heal', amount: h }); }
    }
  }

  protected beginCast(slot: 1 | 2 | 3, dx: number, dz: number) {
    const D = SKILLS[slot - 1], p = this.player;
    this.ps.cast = { slot, tick: 0, hitTick: D.hitTick, endTick: D.endTick, x: p.x, z: p.z, dx, dz };
    this.events.push({ t: 'skill-start', slot, x: p.x, z: p.z, dx, dz });
  }

  /** Hit tick of slot 2/3: targets come from the real state now; at most one hit per target. */
  protected resolveCast(c: Cast) {
    const ps = this.ps, D = SKILLS[c.slot - 1];
    let hits = 0;
    const ax = c.slot === 3 ? c.x + c.dx * (D.ahead ?? 0) : c.x, az = c.slot === 3 ? c.z + c.dz * (D.ahead ?? 0) : c.z;
    for (const e of this.actors) {
      if (e.kind === 'player' || !e.alive) continue;
      if (e.kind === 'prismback' && !this.bossStarted) continue;
      const dx = e.x - ax, dz = e.z - az, d = len(dx, dz);
      if (d > D.radius + e.r) continue; // inclusive edge, target radius included (Q1)
      if (c.slot === 2 && d > 1e-6 && (dx * c.dx + dz * c.dz) / d < (D.cosHalf ?? 0)) continue;
      this.damageEnemy(e, D.dmg, ps.empowered);
      hits++;
    }
    ps.empowered = false;
    this.events.push({ t: 'skill-hit', slot: c.slot, x: c.x, z: c.z, dx: c.dx, dz: c.dz, hits });
  }

  /** Remaining/total cooldown of a skill slot in seconds (remaining <= 0 = ready). Slot 1 uses its legacy seconds timer. */
  skillCooldown(slot: 1 | 2 | 3): { remaining: number; total: number } {
    if (slot === 1) return { remaining: this.ps.skillCd, total: P.skill.cooldown };
    const n = SKILLS[slot - 1].cdTicks;
    return { remaining: this.ps.cdT[slot - 1] * TICK, total: n * TICK };
  }

  protected nearestEnemy(x: number, z: number, range: number): Actor | null {
    let best: Actor | null = null, bd = 1e9;
    for (const e of this.actors) {
      if (e.kind === 'player' || !e.alive || !e.active) continue;
      const d = dist(e.x, e.z, x, z) - e.r;
      if (d < range && d < bd) { bd = d; best = e; }
    }
    return best;
  }

  protected damageEnemy(e: Actor, base: number, empowered: boolean) {
    let mul = empowered ? P.perfect.critMul : 1;
    if (e.kind === 'prismback' && e.state === 'stunned') mul *= this.E.prismback.stunDmgMul;
    const amount = Math.round(base * mul);
    e.hp -= amount; e.flinch = 0.15;
    this.stats.hitsLanded++;
    if (!e.active && e.kind !== 'prismback') { e.active = true; if (e.state === 'idle') { e.state = 'approach'; e.st = 0; } }
    this.events.push({ t: 'hit', target: e.id, amount, x: e.x, z: e.z, crit: mul > 1, byPlayer: true });
    if (e.hp <= 0) this.kill(e);
  }

  protected kill(e: Actor) {
    e.hp = 0; e.alive = false; e.deadT = 0; e.state = 'dead';
    this.tele = this.tele.filter((t) => t.owner !== e.id);
    this.events.push({ t: 'death', id: e.id });
    if (e.kind === 'prismback') { this.victory = true; this.finished = true; this.events.push({ t: 'victory' }); }
    else if (e.kind !== 'player') {
      this.kills++; this.killLog.push(e.id);
      const H = this.level.hunt; // DES-038: until the way opens, a fallen enemy comes back
      if (H && !this.gates[H.gate]) this.reviveAt.set(e.id, this.tick + H.respawnTicks);
    }
  }

  /** DES-038: stand a fallen enemy up again at its own spot, fresh (full HP, idle, not yet aggroed) */
  protected revive(e: Actor) {
    e.alive = true; e.hp = e.maxHp; e.x = e.sx; e.z = e.sz; e.fx = 0; e.fz = 1;
    e.state = 'idle'; e.st = 0; e.active = false; e.flinch = 0; e.deadT = 0; e.atk = ''; e.hitDone = false; e.travel = 0;
    this.events.push({ t: 'revive', id: e.id });
  }

  protected interrupt(e: Actor) {
    this.tele = this.tele.filter((t) => t.owner !== e.id);
    e.state = 'recover'; e.st = 0.8;
    this.events.push({ t: 'interrupt', id: e.id });
  }

  protected knock(e: Actor, dx: number, dz: number, d: number) {
    if (e.state === 'rush' || e.state === 'hop') return;
    e.x += dx * d; e.z += dz * d;
  }

  protected hurtPlayer(dmg: number, enemyTh: string, atk: AttackDef, token: number | null = null) {
    const ps = this.ps, p = this.player;
    if (ps.down) return;
    if (ps.iframes > 0) {
      this.stats.perfect++; ps.empowered = true; ps.skillCd -= P.perfect.skillCdRefund;
      this.events.push({ t: 'perfect', x: p.x, z: p.z });
      this.hint('perfect');
      return;
    }
    p.hp -= dmg; this.stats.damageTaken += dmg;
    ps.cause = { enemyTh, attackTh: atk.nameTh, tipTh: atk.tipTh, attackId: atk.id };
    this.events.push({ t: 'hit', target: p.id, amount: dmg, x: p.x, z: p.z, crit: false, byPlayer: false });
    if (token !== null && this.seenAtk.has(token)) this.events.push({ t: 'dodge-early', x: p.x, z: p.z });
    if (p.hp <= 0) {
      if (ps.cast && ps.cast.tick < ps.cast.hitTick) this.events.push({ t: 'skill-cancel', slot: ps.cast.slot });
      ps.cast = null;
      p.hp = 0; ps.down = true; ps.downT = 0; this.stats.deaths++;
      this.tele = [];
      this.auto.onDown(this);
      this.events.push({ t: 'player-down', cause: ps.cause });
    }
  }

  protected respawn() {
    const ps = this.ps, p = this.player;
    ps.down = false; p.hp = p.maxHp; ps.potions = P.potion.charges;
    ps.swingT = 0; ps.dodgeT = 0; ps.castT = 0; ps.drinkT = 0; ps.skillCd = 0; ps.dodgeCd = 0; ps.empowered = false;
    ps.cast = null; ps.cdT = [0, 0, 0]; this.seenAtk.clear();
    p.x = this.checkpoint.x; p.z = this.checkpoint.z; p.fx = 0; p.fz = -1;
    this.tele = [];
    for (const e of this.actors) {
      if (e.kind === 'player' || !e.alive) continue;
      e.x = e.sx; e.z = e.sz; e.hp = e.maxHp; e.state = 'idle'; e.st = 0; e.active = false; e.fx = 0; e.fz = 1;
    }
    if (this.bossStarted) {
      this.bossStarted = false; this.phase = 1; this.bossNext = null; this.p2Moves = 0; this.gates.arenaEntry = true;
      for (const pl of this.pillars) pl.alive = true;
      this.events.push({ t: 'gate', id: 'arenaEntry', open: true });
    }
    if (this.clearingTriggered && this.actors.some((e) => e.group === 'clearing' && e.alive)) this.clearingTriggered = false;
    this.auto.onRespawn(this);
    this.events.push({ t: 'respawn', at: this.checkpoint.id });
  }

  // ---------------------------------------------------------------- enemies
  protected addTele(owner: Actor, enemyTh: string, atk: AttackDef, x: number, z: number, dx: number, dz: number, total: number, area: boolean): Telegraph {
    const t: Telegraph = { id: this.nextId++, owner: owner.id, atk, enemyTh, shape: atk.shape, x, z, dx, dz, r: atk.r, w: atk.w ?? 0,
      cos: atk.shape === 'cone' ? (atk.w ?? 0.5) : 0, t: total, total, area };
    this.tele.push(t);
    if (!area) this.atkToken.set(owner.id, t.id);
    this.events.push({ t: 'telegraph', id: t.id });
    this.hint('dodge');
    return t;
  }

  protected chase(a: Actor, speed: number, stopAt: number) {
    const p = this.player, dx = p.x - a.x, dz = p.z - a.z, d = len(dx, dz);
    if (d > 1e-6) { [a.fx, a.fz] = turnToward(a.fx, a.fz, dx / d, dz / d, 0.25); }
    if (d > stopAt) { a.x += (dx / d) * speed * TICK; a.z += (dz / d) * speed * TICK; }
    return d;
  }

  protected aggroCheck(a: Actor, range: number) {
    if (a.active) return true;
    if (dist(a.x, a.z, this.player.x, this.player.z) < range && (a.group !== 'clearing' || this.clearingTriggered)) {
      a.active = true; a.state = 'approach'; a.st = 0; this.hint('attack');
    }
    return a.active;
  }

  protected puffcap(a: Actor) {
    const D = this.E.puffcap, atk = D.attacks.hop;
    if (a.state === 'idle') { this.aggroCheck(a, D.aggro); return; }
    a.st -= TICK;
    if (a.state === 'approach') {
      const d = this.chase(a, D.speed, D.attackRange * 0.8);
      if (d < D.attackRange && a.flinch <= 0) {
        const [tx, tz] = this.clampWalk(this.player.x, this.player.z, a.r);
        a.tx = tx; a.tz = tz; a.ox = a.x; a.oz = a.z; a.state = 'windup'; a.st = atk.windup - 0.3;
        this.addTele(a, D.nameTh, atk, tx, tz, 0, 1, atk.windup, true);
      }
    } else if (a.state === 'windup') {
      if (a.st <= 0) { a.state = 'hop'; a.st = 0.3; a.ox = a.x; a.oz = a.z; }
    } else if (a.state === 'hop') {
      const k = 1 - Math.max(0, a.st) / 0.3;
      a.x = a.ox + (a.tx - a.ox) * k; a.z = a.oz + (a.tz - a.oz) * k;
      if (a.st <= 0) { a.state = 'recover'; a.st = D.recover; this.hint('counter'); }
    } else if (a.state === 'recover') {
      if (a.st <= 0) a.state = 'approach';
    }
  }

  protected thornling(a: Actor) {
    const D = this.E.thornling, atk = D.attacks.rush;
    if (a.state === 'idle') { this.aggroCheck(a, D.aggro); return; }
    a.st -= TICK;
    if (a.state === 'approach') {
      const d = this.chase(a, D.speed, 4);
      if (d < D.attackRange && a.flinch <= 0) {
        const [dx, dz] = norm(this.player.x - a.x, this.player.z - a.z);
        a.dx = dx; a.dz = dz; a.fx = dx; a.fz = dz; a.state = 'windup'; a.st = atk.windup;
        this.addTele(a, D.nameTh, atk, a.x, a.z, dx, dz, atk.windup, false);
        this.hint('line');
      }
    } else if (a.state === 'windup') {
      if (a.st <= 0) { a.state = 'rush'; a.st = atk.r / D.rushSpeed; a.hitDone = false; }
    } else if (a.state === 'rush') {
      const nx = a.x + a.dx * D.rushSpeed * TICK, nz = a.z + a.dz * D.rushSpeed * TICK;
      const [cx, cz] = this.clampWalk(nx, nz, a.r);
      a.x = cx; a.z = cz;
      const blocked = this.pushFromObstacles(a); // free roam: a rush into a tree/rock ends there
      if (!a.hitDone && dist(a.x, a.z, this.player.x, this.player.z) < a.r + this.player.r) { a.hitDone = true; this.hurtPlayer(atk.dmg, D.nameTh, atk, this.atkToken.get(a.id) ?? null); }
      if (a.st <= 0 || blocked || dist2(cx, cz, nx, nz) > 0.01) { a.state = 'recover'; a.st = D.recover; this.atkToken.delete(a.id); this.hint('counter'); }
    } else if (a.state === 'recover') {
      if (a.st <= 0) a.state = 'approach';
    }
  }

  protected prismback(a: Actor) {
    const D = this.E.prismback, A = D.attacks;
    if (!this.bossStarted) return;
    const mul = this.phase === 2 ? D.windupMulP2 : 1;
    a.st -= TICK;
    const p = this.player;
    switch (a.state) {
      case 'intro':
        if (a.st <= 0) { a.state = 'approach'; a.st = 0.6; }
        break;
      case 'roar':
        if (a.st <= 0) { a.state = 'approach'; a.st = 0.4; }
        break;
      case 'approach': {
        const d = this.chase(a, this.phase === 2 ? D.speedP2 : D.speed, 3.4);
        if (a.st <= 0) this.bossChoose(a, d, mul);
        break;
      }
      case 'windup':
        if (a.st <= 0) {
          if (a.atk === 'charge') { a.state = 'charge'; a.travel = 0; a.hitDone = false; }
          else { a.state = 'recover'; a.st = a.atk === 'slam' ? 1.0 : 0.7; }
        }
        break;
      case 'cast':
        if (a.st <= 0) {
          a.state = 'recover'; a.st = 0.6;
          if (this.phase === 2 && D.p2FollowCharge && this.pillars.some((pl) => pl.alive)) { this.bossNext = 'charge'; this.hint('pillarP2'); }
        }
        break;
      case 'charge': {
        const step = D.chargeSpeed * TICK;
        a.x += a.dx * step; a.z += a.dz * step; a.travel += step;
        if (!a.hitDone && dist(a.x, a.z, p.x, p.z) < a.r + this.player.r) { a.hitDone = true; this.hurtPlayer(A.charge.dmg, D.nameTh, A.charge, this.atkToken.get(a.id) ?? null); }
        for (let i = 0; i < this.pillars.length; i++) {
          const pl = this.pillars[i];
          if (pl.alive && dist(a.x, a.z, pl.x, pl.z) < a.r + pl.r) {
            pl.alive = false; this.atkToken.delete(a.id); a.state = 'stunned'; a.st = D.stunPillar;
            this.events.push({ t: 'pillar-break', i }, { t: 'stun', id: a.id, long: true });
            return;
          }
        }
        const [cx, cz] = this.clampArena(a.x, a.z, a.r);
        const hitWall = dist2(cx, cz, a.x, a.z) > 1e-4;
        a.x = cx; a.z = cz;
        if (hitWall || a.travel >= A.charge.r) { this.atkToken.delete(a.id); a.state = 'stunned'; a.st = D.stunMiss; this.events.push({ t: 'stun', id: a.id, long: false }); }
        break;
      }
      case 'stunned':
        if (a.st <= 0) { a.state = 'recover'; a.st = 0.3; }
        break;
      case 'recover':
        if (a.st <= 0) {
          if (this.phase === 1 && a.hp <= a.maxHp * D.phase2At) {
            this.phase = 2; a.state = 'roar'; a.st = D.roar;
            // broken pillars regrow so the lure mechanic carries into phase 2
            if (this.pillars.some((pl) => !pl.alive)) { for (const pl of this.pillars) pl.alive = true; this.events.push({ t: 'pillars-regrow' }); }
            this.events.push({ t: 'boss-phase' }); this.hint('phase2');
          } else { a.state = 'approach'; a.st = this.rng.range(0.5, 1.2) * (this.phase === 2 ? 0.75 : 1); }
        }
        break;
    }
  }

  protected bossChoose(a: Actor, d: number, mul: number) {
    const D = this.E.prismback, A = D.attacks, p = this.player;
    const opts: [string, number][] = [];
    if (d < 5.2) { opts.push(['sweep', 3], ['slam', 2]); if (this.phase === 2) opts.push(['shard', 1]); }
    else { opts.push(['charge', d > 7 ? 3 : 1]); if (this.phase === 2) opts.push(['shard', 2]); if (d < 7.5) opts.push(['slam', 1]); }
    let pick = opts.filter(([id]) => !(id === a.lastAtk && a.repeat >= 1));
    if (!pick.length) pick = opts;
    let total = 0; for (const [, w] of pick) total += w;
    let r = this.rng.next() * total, id = pick[0][0];
    for (const [k, w] of pick) { if (r < w) { id = k; break; } r -= w; }
    const forced = this.bossNext !== null;
    if (forced) { id = this.bossNext!; this.bossNext = null; }
    else if (this.phase === 2 && ++this.p2Moves >= D.p2ShardEvery) id = 'shard';
    if (id === 'shard') this.p2Moves = 0;
    a.repeat = id === a.lastAtk ? a.repeat + 1 : 0; a.lastAtk = id; a.atk = id;
    const [dx, dz] = norm(p.x - a.x, p.z - a.z);
    if (id === 'sweep') {
      a.fx = dx; a.fz = dz; const w = A.sweep.windup * mul;
      this.addTele(a, D.nameTh, A.sweep, a.x, a.z, dx, dz, w, true); a.state = 'windup'; a.st = w;
    } else if (id === 'slam') {
      const w = A.slam.windup * mul;
      this.addTele(a, D.nameTh, A.slam, a.x, a.z, 0, 1, w, true); a.state = 'windup'; a.st = w;
    } else if (id === 'charge') {
      a.fx = dx; a.fz = dz; a.dx = dx; a.dz = dz; const w = forced ? D.followChargeWindup : A.charge.windup * mul;
      this.addTele(a, D.nameTh, A.charge, a.x, a.z, dx, dz, w, false); a.state = 'windup'; a.st = w;
    } else {
      const n = 5;
      for (let i = 0; i < n; i++) {
        let sx = p.x, sz = p.z;
        if (i > 0) { const v = DIRS16[this.rng.int(16)]; sx += v[0] * 2.4; sz += v[1] * 2.4; }
        const [cx, cz] = this.clampArena(sx, sz, 0.5);
        this.addTele(a, D.nameTh, A.shard, cx, cz, 0, 1, (A.shard.windup + i * D.shardStagger) * mul, true);
      }
      a.state = 'cast'; a.st = 0.9;
    }
  }

  // ---------------------------------------------------------------- telegraphs
  protected updateTelegraphs() {
    const p = this.player, keep: Telegraph[] = [];
    for (const t of this.tele) {
      t.t -= TICK;
      if (t.t > 0) { keep.push(t); continue; }
      if (t.area && this.insideTele(t, p.x, p.z, P.radius * 0.5)) this.hurtPlayer(t.atk.dmg, t.enemyTh, t.atk, t.id);
      if (this.ps.down) return; // hurtPlayer cleared all telegraphs
    }
    this.tele = keep;
  }

  insideTele(t: Telegraph, x: number, z: number, pad: number): boolean {
    const dx = x - t.x, dz = z - t.z;
    if (t.shape === 'circle') return dx * dx + dz * dz <= (t.r + pad) * (t.r + pad);
    if (t.shape === 'ring') { // DES-023: the band ri..r grown by pad on both sides; the gap sector (by angle, from the centre) is safe
      const d2 = dx * dx + dz * dz, ri = (t.ri ?? 0) - pad;
      if (d2 > (t.r + pad) * (t.r + pad) || (ri > 0 && d2 < ri * ri)) return false;
      if (t.gap) { const d = Math.sqrt(d2); if (d > 1e-9 && (dx * t.gap.dx + dz * t.gap.dz) / d >= t.gap.cos) return false; }
      return true;
    }
    if (t.shape === 'arena') { // DES-023 ult: everything within r + pad, except a body wholly inside a safe disc (its radius less pad)
      if (dx * dx + dz * dz > (t.r + pad) * (t.r + pad)) return false;
      for (const s of t.safe ?? []) { const sx = x - s.x, sz = z - s.z, rr = s.r - pad; if (rr > 0 && sx * sx + sz * sz <= rr * rr) return false; }
      return true;
    }
    if (t.shape === 'cone') {
      const d = len(dx, dz);
      if (d > t.r + pad) return false;
      if (d < (t.ci ?? CONE_INNER_R)) return true;
      return (dx * t.dx + dz * t.dz) / d >= t.cos;
    }
    const along = dx * t.dx + dz * t.dz;
    if (along < -pad || along > t.r + pad) return false;
    const perp = Math.abs(dx * -t.dz + dz * t.dx);
    return perp <= t.w / 2 + pad;
  }

  // ---------------------------------------------------------------- world geometry
  protected shapeOpen(s: Shape) { return !s.gate || this.gates[s.gate]; }

  clampWalk(x: number, z: number, r: number): [number, number] {
    let bx = x, bz = z, bd = 1e18;
    for (const s of this.level.walkable) {
      if (!this.shapeOpen(s)) continue;
      let cx: number, cz: number;
      if (s.type === 'circle') { cx = s.x; cz = s.z; }
      else {
        const abx = s.bx - s.ax, abz = s.bz - s.az;
        let k = ((x - s.ax) * abx + (z - s.az) * abz) / (abx * abx + abz * abz);
        k = k < 0 ? 0 : k > 1 ? 1 : k;
        cx = s.ax + abx * k; cz = s.az + abz * k;
      }
      const R = s.r - r, dx = x - cx, dz = z - cz, d = len(dx, dz);
      if (d <= R) return [x, z];
      const px = cx + (dx / d) * R, pz = cz + (dz / d) * R, pd = dist2(px, pz, x, z);
      if (pd < bd) { bd = pd; bx = px; bz = pz; }
    }
    return [bx, bz];
  }

  protected clampArena(x: number, z: number, r: number): [number, number] {
    const A = this.level.walkable.find((s) => s.id === 'arena')!;
    if (A.type !== 'circle') return [x, z];
    const dx = x - A.x, dz = z - A.z, d = len(dx, dz), R = A.r - r;
    return d <= R ? [x, z] : [A.x + (dx / d) * R, A.z + (dz / d) * R];
  }

  protected resolveCollisions() {
    const p = this.player;
    for (const e of this.actors) {
      if (e.kind === 'player' || !e.alive || e.state === 'hop') continue;
      const dx = p.x - e.x, dz = p.z - e.z, d = len(dx, dz), m = p.r + e.r;
      if (d < m && d > 1e-6) {
        const push = m - d;
        if (e.kind === 'prismback') { p.x += (dx / d) * push; p.z += (dz / d) * push; }
        else { p.x += (dx / d) * push * 0.5; p.z += (dz / d) * push * 0.5; e.x -= (dx / d) * push * 0.5; e.z -= (dz / d) * push * 0.5; }
      }
      if (e.kind === 'prismback') { this.pushFromPillars(e); [e.x, e.z] = this.clampArena(e.x, e.z, e.r); }
      else { this.pushFromObstacles(e); [e.x, e.z] = this.clampWalk(e.x, e.z, e.r); }
    }
    this.pushFromPillars(p);
    this.pushFromObstacles(p);
    [p.x, p.z] = this.clampWalk(p.x, p.z, p.r);
  }

  /** Free roam: trees, rocks, ruins and water are solid circles. Pushes `a` out along the line from the centre (it slides around).
   *  Returns true when it moved. No obstacles in the path-only level, so old runs are unchanged. */
  pushFromObstacles(a: { x: number; z: number; r: number }): boolean {
    let moved = false;
    // two passes: touching obstacles (fence posts, pond lobes) can push back into the one just resolved
    for (let pass = 0; pass < 2; pass++) {
      let any = false;
      for (const o of this.level.obstacles) {
        const dx = a.x - o.x, dz = a.z - o.z, m = a.r + o.r, d2 = dx * dx + dz * dz;
        if (d2 >= m * m) continue;
        const d = Math.sqrt(d2);
        if (d > 1e-6) { a.x = o.x + (dx / d) * m; a.z = o.z + (dz / d) * m; } else { a.x = o.x; a.z = o.z + m; }
        any = true;
      }
      if (!any) break;
      moved = true;
    }
    return moved;
  }

  protected pushFromPillars(a: Actor) {
    if (a.kind === 'prismback' && a.state === 'charge') return;
    for (const pl of this.pillars) {
      if (!pl.alive) continue;
      const dx = a.x - pl.x, dz = a.z - pl.z, d = len(dx, dz), m = a.r + pl.r;
      if (d < m && d > 1e-6) { a.x = pl.x + (dx / d) * m; a.z = pl.z + (dz / d) * m; }
    }
  }

  /** the spring refills the potions */
  protected refillAtSpring() { this.ps.potions = P.potion.charges; }

  protected triggers() {
    const p = this.player, L = this.level;
    if (!this.clearingTriggered && dist(p.x, p.z, L.clearingTrigger.x, L.clearingTrigger.z) < L.clearingTrigger.r) {
      this.clearingTriggered = true;
      for (const e of this.actors) if (e.group === 'clearing' && e.alive) { e.active = true; e.state = 'approach'; e.st = 0; }
      this.hint('skill');
    }
    const H = L.hunt;
    if (!H && !this.gates.clearingExit && !this.actors.some((e) => e.group === 'clearing' && e.alive)) {
      this.gates.clearingExit = true; this.events.push({ t: 'gate', id: 'clearingExit', open: true });
    }
    if (H) { // DES-038: the kill count opens the way; until then fallen enemies come back, out of the player's sight range
      if (!this.gates[H.gate] && this.kills >= H.need) { this.gates[H.gate] = true; this.reviveAt.clear(); this.events.push({ t: 'gate', id: H.gate, open: true }); }
      for (const [id, due] of this.reviveAt) {
        if (this.tick < due) continue;
        const e = this.actors.find((a) => a.id === id);
        if (!e || e.alive) { this.reviveAt.delete(id); continue; }
        if (dist(p.x, p.z, e.sx, e.sz) < H.respawnMinDist) continue; // waits until the player has moved on
        this.reviveAt.delete(id); this.revive(e);
      }
    }
    if (dist(p.x, p.z, L.spring.x, L.spring.z) < L.spring.r) {
      if (this.checkpoint.id !== 'spring') { this.checkpoint = { id: 'spring', x: L.spring.x, z: L.spring.z + 1.2 }; this.events.push({ t: 'checkpoint', id: 'spring' }); this.hint('spring'); }
      if (p.hp < p.maxHp) { const h = Math.min(2, p.maxHp - p.hp); p.hp += h; }
      this.refillAtSpring();
    }
    const bt = L.boss.trigger;
    if (!this.bossStarted && this.boss.alive && dist(p.x, p.z, bt.x, bt.z) < bt.r) {
      this.bossStarted = true; this.gates.arenaEntry = false;
      const b = this.boss; b.active = true; b.state = 'intro'; b.st = 1.6; b.x = b.sx; b.z = b.sz; b.hp = b.maxHp;
      this.events.push({ t: 'gate', id: 'arenaEntry', open: false }, { t: 'boss-start' });
      this.hint('pillar');
    }
  }

  /** DES-036 par.C: where the stage stands, read from the state only (no clock, no camera): camp -> clearing (n of `of` guards down)
   *  -> gate (the clearing exit is open) -> arena (the spring was reached) -> boss -> victory */
  objective(): { id: 'camp' | 'clearing' | 'hunt' | 'gate' | 'arena' | 'boss' | 'victory'; n: number; of: number } {
    if (this.victory) return { id: 'victory', n: 0, of: 0 };
    if (this.bossStarted) return { id: 'boss', n: 0, of: 0 };
    if (this.checkpoint.id === 'spring') return { id: 'arena', n: 0, of: 0 };
    if (this.gates.clearingExit) return { id: 'gate', n: 0, of: 0 };
    const H = this.level.hunt; // DES-038: kills so far of the number that opens the way
    if (H && !this.gates[H.gate]) return { id: 'hunt', n: Math.min(this.kills, H.need), of: H.need };
    if (this.clearingTriggered) {
      let n = 0, of = 0;
      for (const e of this.actors) if (e.group === 'clearing') { of++; if (!e.alive) n++; }
      return { id: 'clearing', n, of };
    }
    return { id: 'camp', n: 0, of: 0 };
  }
  /** the boss's name for the HP bar / banners (DES-023: the stage 2 frost ruleset has its own boss) */
  bossNameTh(): string { return this.E.prismback.nameTh; }
  /** the banner when the boss enters its phase 2 */
  bossPhaseTh(): string { return '⚠ ปริซึมแบ็กเกรี้ยวกราด!'; }
  /** the banner of a long stun (the boss hit a pillar; DES-032 stage 1 wording, main) */
  bossStunTh(): string { return '✦ ช่องสวน · บอสชนเสา ตีสวนเลย!'; }
  /** the banner when the boss starts its ultimate (null = it has none; DES-023 Hymar has one) */
  bossUltTh(): string | null { return null; }

  /** Summary used by server (authoritative) and client (display). */
  summary() {
    return { victory: this.victory, ticks: this.tick, seconds: this.tick * TICK, ...this.stats, bossHpLeft: this.boss.hp, phase: this.phase };
  }
}
