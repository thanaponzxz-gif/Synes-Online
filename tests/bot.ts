// Scripted test player used by QA tests (and the in-browser ?bot=1 autoplay). Reads sim state, emits quantized input.
import { World } from '../shared/sim/world.ts';
import { BTN, quantize, type TickInput } from '../shared/sim/input.ts';
import { len, norm } from '../shared/sim/math.ts';
import { SKILLS } from '../shared/data/tuning.ts';
import { STAGE2_ROUTE } from '../shared/data/ninjaStage2.ts';
import { STAGE3_ROUTE } from '../shared/data/ninjaStage3.ts';
import { STAGE4_ROUTE } from '../shared/data/ninjaStage4.ts';
import { STAGE5_ROUTE } from '../shared/data/ninjaStage5.ts';
import { WINDLEAF_ROUTE } from '../shared/data/ninjaWindleaf.ts';

const ROUTES: Record<string, [number, number][]> = { 'windleaf-forest-graybox': STAGE2_ROUTE, 'frostglass-lake-graybox': STAGE2_ROUTE, 'chimewind-canyon-graybox': STAGE3_ROUTE, 'goldbell-outskirts-graybox': STAGE4_ROUTE, 'sunbloom-woods-graybox': STAGE5_ROUTE, 'windleaf-forest-1': WINDLEAF_ROUTE };
const ROUTE1: [number, number][] = [[0, -4], [1.5, -15], [3, -28], [3, -37], [3, -44], [-0.4, -52], [-2, -60], [-2, -70]];

type Tele = World['tele'][number];
/** DES-023 ring: through the gap when it is near (along the arc), else straight to the nearer edge of the band (inward or outward) */
function ringEscape(t: Tele, x: number, z: number): [number, number] {
  const d = len(x - t.x, z - t.z) || 1e-6, ox = (x - t.x) / d, oz = (z - t.z) / d, ri = t.ri ?? 0;
  const radial: [number, number] = ri > 0 && d - ri < t.r - d ? [-ox, -oz] : [ox, oz], radialM = Math.min(ri > 0 ? d - ri : Infinity, t.r - d);
  if (!t.gap) return radial;
  const ang = Math.acos(Math.max(-1, Math.min(1, ox * t.gap.dx + oz * t.gap.dz))) - Math.acos(t.gap.cos);
  if (ang * d > radialM) return radial;
  const side = ox * t.gap.dz - oz * t.gap.dx; // which way round to the gap
  return side > 0 ? [oz, -ox] : [-oz, ox];
}
/** DES-023 ult: the nearest safe disc; walk to it, around the pillar that stands in front of it */
function safeSpot(w: World, t: Tele, x: number, z: number): [number, number] {
  let best: { x: number; z: number; r: number } | null = null, bd = Infinity;
  for (const s of t.safe ?? []) { const d = len(s.x - x, s.z - z); if (d < bd) { bd = d; best = s; } }
  if (!best) return norm(x - t.x, z - t.z);
  if (bd < best.r * 0.35) return [0, 0];
  let [ux, uz] = norm(best.x - x, best.z - z);
  for (const pl of w.pillars) {
    if (!pl.alive) continue;
    const px = pl.x - x, pz = pl.z - z, along = px * ux + pz * uz, perp = px * -uz + pz * ux;
    if (along > 0 && along < bd && Math.abs(perp) < pl.r + 0.9) { // go round it, on the side we already lean to
      const side = perp > 0 ? -1 : 1, wx = pl.x + -uz * side * (pl.r + 1.3), wz = pl.z + ux * side * (pl.r + 1.3);
      [ux, uz] = norm(wx - x, wz - z);
    }
  }
  return [ux, uz];
}

/** DES-023 S6 ice prison: the walls stop a straight run outward; head for a point just past the nearest exit gap */
function prisonEscape(t: Tele, x: number, z: number): [number, number] {
  let best: { x: number; z: number } | null = null, bd = Infinity;
  for (const e of t.exits ?? []) { const d = len(e.x - x, e.z - z); if (d < bd) { bd = d; best = e; } }
  if (!best) return norm(x - t.x, z - t.z);
  const [gx, gz] = norm(best.x - t.x, best.z - t.z), R = len(best.x - t.x, best.z - t.z) + 1.2;
  return norm(t.x + gx * R - x, t.z + gz * R - z);
}

export class Bot {
  wp = -1; t = 0; skill: number; useSkills: boolean; route?: [number, number][]; unstick: boolean;
  /** DES-038 hunt: the enemy it walks to, where it stood 2 s ago, and enemies it could not reach (id -> skip until tick) */
  preyId = 0; huntX = 0; huntZ = 0; skip = new Map<number, number>();
  /** DES-043 (2026-12-07): a fight that makes no headway (its target's HP has not dropped for 3 s, e.g. bolts that keep hitting a tree
   *  or a rock between them) makes it walk right in on the target for 1.5 s */
  fightId = 0; fightHp = 0; fightT = 0; pressUntil = 0;
  /** DES-043 (2026-12-07): walking with no headway for 2 s (wedged between a tree and a rock): step sideways 1 s */
  walkX = 0; walkZ = 0; detourUntil = 0; detourSide = 1;
  /** skill<1 = slower reactions. useSkills (default off) also fires slots 2-3 when a target is inside their hit area (demo clips). */
  /** route overrides the level's default route (e.g. the east fork of stage 5) */
  /** unstick (DES-043 sweep, off by default so every older bot run and its goldens stay the same): press a stalled fight, chase the
   *  clearing guards left once the clearing is triggered, step sideways when wedged on scenery */
  constructor(skill = 1, opts: { useSkills?: boolean; route?: [number, number][]; unstick?: boolean } = {}) { this.skill = skill; this.useSkills = !!opts.useSkills; this.route = opts.route; this.unstick = !!opts.unstick; }
  think(w: World): TickInput {
    this.t++;
    const WAYPOINTS = this.route ?? ROUTES[w.level.id] ?? ROUTE1;
    const p = w.player, ps = w.ps;
    if (ps.down) { this.wp = -1; return quantize(0, 0, this.t % 2 ? BTN.RETRY : 0); }
    if (this.wp < 0) { let bi = 0, bd = 1e9; WAYPOINTS.forEach(([x, z], i) => { const d = len(x - p.x, z - p.z); if (d < bd) { bd = d; bi = i; } }); this.wp = bi; }
    let mx = 0, mz = 0, b = 0;
    // 1. threats
    let threat = false;
    const delay = 0.25 / this.skill; // perception + decision delay of a human
    for (const t of w.tele) {
      if (t.total - t.t < delay) continue;
      const inside = w.insideTele(t, p.x, p.z, 0.7);
      const charging = !t.area;
      if (!inside) continue;
      threat = true;
      let ax: number, az: number;
      if (t.shape === 'line') { const s = (p.x - t.x) * -t.dz + (p.z - t.z) * t.dx; [ax, az] = s >= 0 ? [-t.dz, t.dx] : [t.dz, -t.dx]; }
      else if (t.shape === 'ring') [ax, az] = ringEscape(t, p.x, p.z); // DES-023 (Hymar): rings and their gaps
      else if (t.shape === 'arena') [ax, az] = safeSpot(w, t, p.x, p.z); // DES-023 ult: run to the nearest safe disc behind a pillar
      else if (t.exits) [ax, az] = prisonEscape(t, p.x, p.z); // DES-023 S6: out through an exit gap of the ice prison
      else [ax, az] = norm(p.x - t.x, p.z - t.z);
      mx += ax; mz += az;
      const react = 0.45 / this.skill;
      if (t.t < react && t.t > 0.05 && ps.dodgeCd <= 0 && !t.atk.pierce) b |= BTN.DODGE; // (a pierce attack: i-frames do not help, keep running)
      if (charging && t.t < 0.3) b |= BTN.DODGE;
    }
    // boss charging right at us
    if (w.boss.state === 'charge' && len(w.boss.x - p.x, w.boss.z - p.z) < 4 && ps.dodgeCd <= 0) { b |= BTN.DODGE; [mx, mz] = [-w.boss.dz, w.boss.dx]; }
    if (!threat) {
      // 2. fight
      let target = null as null | (typeof w.actors)[number], bd = 1e9;
      for (const e of w.actors) {
        if (e.kind === 'player' || !e.alive) continue;
        if (e.kind === 'prismback' && !w.bossStarted) continue;
        if (!e.active && e.kind !== 'prismback') continue;
        const d = len(e.x - p.x, e.z - p.z);
        if (d < bd) { bd = d; target = e; }
      }
      if (target && bd < 12) {
        if (target.id !== this.fightId || target.hp < this.fightHp) { this.fightId = target.id; this.fightHp = target.hp; this.fightT = this.t; }
        else if (this.unstick && this.t - this.fightT >= 90) { this.pressUntil = this.t + 45; this.fightT = this.t; }
        const reach = target.r + (this.t < this.pressUntil ? 0.3 : 1.6);
        if (bd > reach) { [mx, mz] = norm(target.x - p.x, target.z - p.z); }
        if (bd < reach + 0.6 && this.t % 3 === 0) b |= BTN.ATTACK;
        const near = w.actors.filter((e) => e.alive && e.kind !== 'player' && e.active && len(e.x - p.x, e.z - p.z) < 3.8).length;
        if ((near >= 2 || target.kind === 'prismback') && bd < 3.8 && ps.skillCd <= 0) b |= BTN.SKILL;
        if (this.useSkills && !ps.cast && ps.castT <= 0 && !(b & BTN.SKILL)) {
          const C = SKILLS[1], K = SKILLS[2], cx = p.x + p.fx * K.ahead!, cz = p.z + p.fz * K.ahead!;
          const foes = w.actors.filter((e) => e.kind !== 'player' && e.alive && (e.active || e.kind === 'prismback') && (e.kind !== 'prismback' || w.bossStarted));
          if (ps.cdT[2] <= 0 && foes.some((e) => len(e.x - cx, e.z - cz) <= K.radius + e.r)) b |= BTN.SKILL3;
          else if (ps.cdT[1] <= 0 && foes.some((e) => { const d = len(e.x - p.x, e.z - p.z); return d <= C.radius + e.r && (d < 1e-6 || ((e.x - p.x) * p.fx + (e.z - p.z) * p.fz) / d >= C.cosHalf!); })) b |= BTN.SKILL2;
        }
      } else {
        const [wx, wz] = WAYPOINTS[Math.min(this.wp, WAYPOINTS.length - 1)];
        if (len(wx - p.x, wz - p.z) < 1.5 && this.wp < WAYPOINTS.length - 1) this.wp++;
        [mx, mz] = norm(wx - p.x, wz - p.z);
        // DES-038 hunt (ninja-roam-2): while the way to the boss is still shut, go and find the nearest standing enemy. DES-043 (pack
        // leaders go home past 10 m): elsewhere too, once the clearing is triggered and its exit is still shut, the nearest clearing guard
        const hunt = w.level.hunt;
        const shut = hunt ? !w.gates[hunt.gate] : this.unstick && w.clearingTriggered && !w.gates.clearingExit;
        if (shut) {
          // it walks straight, so a tree or rock can stop it: no headway for 2 s = skip that enemy for 10 s (a player walks round)
          if (this.t % 60 === 0) { if (this.preyId && len(p.x - this.huntX, p.z - this.huntZ) < 0.5) this.skip.set(this.preyId, this.t + 300); this.huntX = p.x; this.huntZ = p.z; }
          let prey = null as null | (typeof w.actors)[number], pd = 1e9;
          for (const e of w.actors) if (e.alive && e.kind !== 'player' && e.kind !== 'prismback' && (hunt || e.group === 'clearing') && (this.skip.get(e.id) ?? 0) <= this.t) { const d = len(e.x - p.x, e.z - p.z); if (d < pd) { pd = d; prey = e; } }
          this.preyId = prey?.id ?? 0;
          if (prey) [mx, mz] = norm(prey.x - p.x, prey.z - p.z);
        }
      }
    }
    // walking (to a waypoint, a prey or a foe it presses) with no headway for 2 s: wedged on scenery, step sideways for 1 s
    if (this.unstick && !threat && (mx !== 0 || mz !== 0)) {
      if (this.t % 60 === 0) { if (len(p.x - this.walkX, p.z - this.walkZ) < 0.5) { this.detourUntil = this.t + 30; this.detourSide = -this.detourSide; } this.walkX = p.x; this.walkZ = p.z; }
      if (this.t < this.detourUntil) [mx, mz] = [-mz * this.detourSide, mx * this.detourSide];
    }
    if (p.hp < 45 && ps.potions > 0 && !threat) b |= BTN.POTION;
    // waypoint progress also while fighting
    const [wx, wz] = WAYPOINTS[Math.min(this.wp, WAYPOINTS.length - 1)];
    if (len(wx - p.x, wz - p.z) < 2 && this.wp < WAYPOINTS.length - 1) this.wp++;
    const l = len(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    // release buttons every other tick so the sim sees edges
    if (this.t % 2 === 0) b &= ~(BTN.DODGE | BTN.SKILL | BTN.SKILL2 | BTN.SKILL3 | BTN.POTION);
    return quantize(mx, mz, b);
  }
}
