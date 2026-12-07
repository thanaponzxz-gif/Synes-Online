// Auto for `ninja-roam-1`, rebuilt for DES-025 §4 (owner 2026-12-03: "เปลี่ยนระบบออโต้เป็นใหม่ทั้งหมด", Auto may use skills 1-2 only; owner later that day: skills 1-3, the ult by hand).
// The base class (auto.ts) still owns the settings, the zones, manual-input-wins, death / respawn and switching off in the boss
// area. Everything decided per tick is here:
//  - telegraphs (DES-025 §8 rev 2) stop the walking only: no step while one covers the body ('inside') and no step into one
//    ('path'); targets, facing, the combo and skills 1-2 go on as usual. Auto never walks out of a ring and never dodges;
//  - targets: alive, kind filter, inside the area, with a route to a standing point; nearest centre first, then the lowest id.
//    DES-025 §9 rev 3: "whole hall" = every saved zone; otherwise the radius is measured from where the player is NOW, not from
//    where Auto was switched on. With no target Auto stands where it is: it never walks back, never explores;
//  - walking: breadth-first search on a 0.5 m world grid (+X,+Z,-X,-Z, no diagonals) around trees, rocks, gates and zone edges;
//    no route = the target rests for `banTicks`. Team B addition (not in DES-025, for team A to review): while following the route
//    Auto heads for the farthest of the next `look` waypoints it can reach in a straight line, so it does not walk in stair steps;
//  - skills: knot (slot 2) on a stunned target in reach -> spin slash (slot 1) when the target is inside its radius -> combo.
//    Slot 3 (the magic circle) goes between the two when the target is within `stormM` of where she stands.
//    The ult, dodge, potion and retry are never sent, whatever the settings bits say.
//  - DES-042 boss mode (`bossFight` rulesets only, once the boss fight has started): the boss is the only target (no kind filter, no
//    radius, never rested), the arena is the only ground, and the knot also goes in on the boss's other opening, its rest after a move
//    ('recover'). The telegraph rule is the same as above: Auto never walks into a warning (nor into the line a charging boss still has
//    ahead of it), never walks out of one and never dodges, so every boss move is the player's to dodge (DES-042 §2).
// Pure and deterministic: + - * / sqrt and comparisons only, no random, no clock.
import { NINJA, NINJA_SKILL_AIM, TICK, HYMAR } from '../data/tuning.ts';
import { BTN, quantize, type TickInput } from './input.ts';
import { norm, dist, dist2 } from './math.ts';
import { AutoState, zonesAt } from './auto.ts';
import type { World, Actor, Telegraph } from './world.ts';
import { NINJA_ENEMIES } from '../data/ninjaStage.ts';
import type { LevelDef, Shape } from '../data/level.ts';
import type { NinjaWorld } from './ninjaWorld.ts';

const N = NINJA, A = N.auto;
const KEY = (i: number, j: number) => (i + 1024) * 4096 + (j + 1024);
interface Search { order: Map<number, number>; prev: Map<number, number>; }
/** DES-042: the arena shape of a level (the boss fight's ground), null when the level has none */
const ARENA = new Map<LevelDef, Shape | null>();
const arenaOf = (L: LevelDef): Shape | null => { let a = ARENA.get(L); if (a === undefined) ARENA.set(L, (a = L.walkable.find((s) => s.id === 'arena') ?? null)); return a; };

export class NinjaAuto extends AutoState {
  /** why Auto is not walking although it is on ('' = nothing holds it): a telegraph covers the body / the next step; the HUD shows it */
  hold: '' | 'inside' | 'path' = '';
  /** why Auto has no target although it is on (DES-031 par.A; the HUD shows it): every common monster of the saved zones is dead /
   *  some live but none passes the settings / some pass but are resting or have no route */
  wait: '' | 'cleared' | 'filtered' | 'blocked' = '';
  override resolve(w: World, inp: TickInput): TickInput { this.hold = ''; if (!this.s.enabled) this.wait = ''; return super.resolve(w, inp); } // cleared whenever Auto is off, paused by hand or down
  /** route as x,z pairs, and the waypoint Auto is heading for */
  private path: number[] = [];
  private pathI = 0;
  /** actor id the route leads to (0 = the centre, -1 = no route) and the tick it was planned on */
  private planFor = -1;
  private planAt = -1e9;
  private remainRef = 1e9; private hpRef = 0; private stuckN = 0;
  /** standable grid points, cached per gate state and zone mask */
  private okKey = ''; private ok = new Map<number, boolean>();

  // ---------------------------------------------------------------- geometry
  /** DES-042: the boss fight has started on a ruleset where Auto fights the boss (the boss is the target, the arena the ground) */
  bossMode(w: World): boolean { return this.bossFight && w.bossStarted && w.boss.alive; }
  /** (x,z) is on the ground Auto may use: the saved zones, or in boss mode the arena circle */
  private ground(w: World, x: number, z: number): boolean {
    if (!this.bossMode(w)) return (zonesAt(w, x, z) & this.zones) !== 0;
    const s = arenaOf(w.level);
    return !s || s.type !== 'circle' || dist2(x, z, s.x, s.z) <= s.r * s.r;
  }
  /** the player's full body can stand at (x,z): open walkable ground of the saved zones, clear of obstacles and standing pillars */
  private standable(w: World, x: number, z: number): boolean {
    if (!this.ground(w, x, z)) return false;
    const pr = w.player.r, [cx, cz] = w.clampWalk(x, z, pr);
    if (dist2(cx, cz, x, z) > 1e-12) return false;
    for (const o of w.level.obstacles) if (dist2(x, z, o.x, o.z) < (o.r + pr) * (o.r + pr)) return false;
    for (const pl of w.pillars) if (pl.alive && dist2(x, z, pl.x, pl.z) < (pl.r + pr) * (pl.r + pr)) return false;
    return true;
  }
  private node(w: World, i: number, j: number): boolean {
    const k = KEY(i, j), v = this.ok.get(k);
    if (v !== undefined) return v;
    const x = i * A.cell, z = j * A.cell;
    const r = this.standable(w, x, z); // the whole saved zone set: the radius limits targets, not the way to them (§9)
    this.ok.set(k, r);
    return r;
  }
  /** a straight walk from (x0,z0) to (x1,z1) keeps the body on standable ground (sampled every `sampleM`) */
  private segFree(w: World, x0: number, z0: number, x1: number, z1: number): boolean {
    const d = dist(x0, z0, x1, z1), n = Math.max(1, Math.ceil(d / A.sampleM));
    for (let k = 1; k <= n; k++) { const t = k / n; if (!this.standable(w, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t)) return false; }
    return true;
  }

  /** breadth-first search from the player's position over the whole reachable grid (one search serves every target) */
  private search(w: World): Search {
    const key = `${this.bossMode(w) ? 'B' : this.zones}|${Object.keys(w.gates).sort().map((g) => (w.gates[g] ? 1 : 0)).join('')}|${w.pillars.map((p) => (p.alive ? 1 : 0)).join('')}`;
    if (key !== this.okKey) { this.okKey = key; this.ok.clear(); }
    const p = w.player, order = new Map<number, number>(), prev = new Map<number, number>(), qi: number[] = [], qj: number[] = [];
    const i0 = Math.ceil((p.x - A.linkM) / A.cell), i1 = Math.floor((p.x + A.linkM) / A.cell), j0 = Math.ceil((p.z - A.linkM) / A.cell), j1 = Math.floor((p.z + A.linkM) / A.cell);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (!this.node(w, i, j) || !this.segFree(w, p.x, p.z, i * A.cell, j * A.cell)) continue;
      order.set(KEY(i, j), order.size); prev.set(KEY(i, j), -1); qi.push(i); qj.push(j);
    }
    const DI = [1, 0, -1, 0], DJ = [0, 1, 0, -1]; // +X, +Z, -X, -Z
    for (let h = 0; h < qi.length; h++) {
      const i = qi[h], j = qj[h], k = KEY(i, j);
      for (let d = 0; d < 4; d++) {
        const ni = i + DI[d], nj = j + DJ[d], nk = KEY(ni, nj);
        if (order.has(nk) || !this.node(w, ni, nj)) continue;
        order.set(nk, order.size); prev.set(nk, k); qi.push(ni); qj.push(nj);
      }
    }
    return { order, prev };
  }
  /** x,z pairs from the first grid point to the grid point `k` */
  private trace(s: Search, k: number): number[] {
    const out: number[] = [];
    for (let c = k; c !== -1; c = s.prev.get(c)!) { const i = Math.floor(c / 4096) - 1024, j = (c % 4096) - 1024; out.push(j * A.cell, i * A.cell); }
    out.reverse(); // pushed as z,x so the reversed list reads x,z from the start
    return out;
  }
  /** how far from the target's edge Auto stands: 1.6 m, or 4.5 m with the mage's bolt (DES-031) */
  private standM(w: World): number { return (w as NinjaWorld).ranged ? N.mageBolt.standM : A.standM; }
  /** Auto may attack `e` from (x,z): within `standM` of its edge with nothing solid on the line to its centre */
  private canHitFrom(w: World, x: number, z: number, e: Actor): boolean {
    return dist(x, z, e.x, e.z) - e.r <= this.standM(w) && !(w as NinjaWorld).lineBlocked(x, z, e.x, e.z, 0);
  }
  /** route to the first-found (= shortest, ties by queue order) standing point for `e`; [] = already there; null = none */
  private routeTo(w: World, s: Search, e: Actor): number[] | null {
    const p = w.player;
    if (this.canHitFrom(w, p.x, p.z, e)) return [];
    const R = this.standM(w) + e.r, i0 = Math.ceil((e.x - R) / A.cell), i1 = Math.floor((e.x + R) / A.cell), j0 = Math.ceil((e.z - R) / A.cell), j1 = Math.floor((e.z + R) / A.cell);
    let best = -1, bo = 1e18;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const o = s.order.get(KEY(i, j));
      if (o === undefined || o >= bo || !this.canHitFrom(w, i * A.cell, j * A.cell, e)) continue;
      bo = o; best = KEY(i, j);
    }
    return best < 0 ? null : this.trace(s, best);
  }
  /** route to the saved centre (the grid point nearest to it that was reached, then the centre itself); null = none */
  private routeHome(w: World, s: Search): number[] | null {
    const p = w.player;
    if (this.segFree(w, p.x, p.z, this.cx, this.cz)) return [this.cx, this.cz];
    const ci = Math.round(this.cx / A.cell), cj = Math.round(this.cz / A.cell);
    let best = -1, bd = 1e18;
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) {
      if (!s.order.has(KEY(i, j))) continue;
      const d = dist2(i * A.cell, j * A.cell, this.cx, this.cz);
      if (d < bd) { bd = d; best = KEY(i, j); }
    }
    if (best < 0) return null;
    const r = this.trace(s, best);
    r.push(this.cx, this.cz);
    return r;
  }
  private setPath(path: number[], who: number, w: World) {
    this.path = path; this.pathI = 0; this.planFor = who; this.planAt = w.tick;
    this.remainRef = this.remaining(w); // a new plan resets the reference distance, not the stuck count (DES-025 §4.7)
  }
  /** walking distance left along the route */
  private remaining(w: World): number {
    const p = w.player, P = this.path;
    if (this.pathI * 2 >= P.length) return 0;
    let d = dist(p.x, p.z, P[this.pathI * 2], P[this.pathI * 2 + 1]);
    for (let k = this.pathI + 1; k * 2 < P.length; k++) d += dist(P[k * 2 - 2], P[k * 2 - 1], P[k * 2], P[k * 2 + 1]);
    return d;
  }

  // ---------------------------------------------------------------- targets
  private wanted(w: World, e: Actor): boolean {
    if (this.bossMode(w)) return e === w.boss; // DES-042: in the boss fight the boss is the only target (no kind filter, no radius)
    if (e.kind === 'player' || !e.alive || !this.kindOk(e) || (this.banned.get(e.id) ?? 0) > w.tick || !(zonesAt(w, e.x, e.z) & this.zones)) return false;
    return this.s.hall || dist2(e.x, e.z, w.player.x, w.player.z) <= this.s.radius * this.s.radius;
  }
  private rest(w: World, e: Actor) {
    if (!this.bossMode(w)) this.banned.set(e.id, w.tick + A.banTicks); // DES-042: the boss is never rested (it is the only target): just plan again
    if (this.target === e.id) this.target = 0;
  }
  /** keep `cur` when it still has a route, else the nearest wanted enemy that has one (distance, then id); sets the route */
  private plan(w: World, cur: Actor | null): Actor | null {
    const s = this.search(w), p = w.player;
    if (this.bossMode(w)) { // DES-042: the boss or nothing; with no way to it Auto stands where it is and looks again in `replanTicks`
      const b = w.boss, r = this.routeTo(w, s, b);
      if (!r) { this.target = 0; this.wait = 'blocked'; this.setPath([], -1, w); return null; }
      if (this.target !== b.id) { this.target = b.id; this.hpRef = b.hp; this.stuckN = 0; }
      this.wait = ''; this.setPath(r, b.id, w); return b;
    }
    if (cur) { const r = this.routeTo(w, s, cur); if (r) { this.wait = ''; this.setPath(r, cur.id, w); return cur; } this.rest(w, cur); }
    const list = w.actors.filter((e) => this.wanted(w, e)).sort((a, b) => dist2(a.x, a.z, p.x, p.z) - dist2(b.x, b.z, p.x, p.z) || a.id - b.id);
    for (const e of list) {
      const r = this.routeTo(w, s, e);
      if (r) { this.target = e.id; this.hpRef = e.hp; this.stuckN = 0; this.wait = ''; this.setPath(r, e.id, w); return e; }
      this.rest(w, e);
    }
    this.target = 0;
    const live = w.actors.filter((e) => e.kind !== 'player' && e.kind !== 'prismback' && e.alive && (zonesAt(w, e.x, e.z) & this.zones) !== 0);
    this.wait = live.length === 0 ? 'cleared' : live.some((e) => this.kindOk(e) && (this.s.hall || dist2(e.x, e.z, p.x, p.z) <= this.s.radius * this.s.radius)) ? 'blocked' : 'filtered';
    this.setPath([], -1, w); // nothing to fight: stand here and look again in `replanTicks` (§9: no way home)
    return null;
  }

  // ---------------------------------------------------------------- one tick
  private idle(): TickInput { this.lastB = 0; return quantize(0, 0, 0); }
  private covered(w: World, x: number, z: number): boolean { const pr = w.player.r; return w.tele.some((t) => w.insideTele(t, x, z, pr)) || this.rushing(w, x, z, pr); }
  /** DES-034 par.C (DES-036 par.B): a thornling still rushing keeps the rest of its line as a danger area, although its ring ended when
   *  the rush began: from where it is now, along its locked direction, for the distance it has left plus its body, as wide as the band */
  private rushing(w: World, x: number, z: number, pad: number): boolean {
    const T = NINJA_ENEMIES.thornling, sp = T.rushSpeed ?? 0, bw = T.attacks.rush?.w ?? 0;
    for (const a of w.actors) {
      if (!a.alive || a.kind !== 'thornling' || a.state !== 'rush') continue;
      const line = { shape: 'line', x: a.x, z: a.z, dx: a.dx, dz: a.dz, r: Math.max(0, a.st) * sp + a.r, w: bw } as Telegraph;
      if (w.insideTele(line, x, z, pad)) return true;
    }
    const b = w.boss; // DES-042: a charging / sliding boss keeps the rest of its line (its warning ended when the charge began), as wide as it hits
    if (this.bossFight && b.alive && b.state === 'charge') {
      const L = b.atk === 'glacier_slide' ? HYMAR.attacks.glacier_slide.r : NINJA_ENEMIES.prismback.attacks.charge.r;
      const line = { shape: 'line', x: b.x, z: b.z, dx: b.dx, dz: b.dz, r: Math.max(0, L - b.travel) + b.r, w: 2 * (b.r + w.player.r) } as Telegraph;
      if (w.insideTele(line, x, z, pad)) return true;
    }
    return false;
  }

  /** one step along the route; null = the route is broken (replan) */
  private step(w: World): TickInput | null {
    const p = w.player, P = this.path;
    while (this.pathI * 2 < P.length && dist(p.x, p.z, P[this.pathI * 2], P[this.pathI * 2 + 1]) <= A.arriveM) this.pathI++;
    if (this.pathI * 2 >= P.length) return this.idle();
    let k = Math.min(this.pathI + A.look, P.length / 2 - 1);
    while (k > this.pathI && !this.segFree(w, p.x, p.z, P[k * 2], P[k * 2 + 1])) k--;
    if (k === this.pathI && !this.segFree(w, p.x, p.z, P[k * 2], P[k * 2 + 1])) return null;
    this.pathI = k;
    const [dx, dz] = norm(P[k * 2] - p.x, P[k * 2 + 1] - p.z), sp = N.speed * TICK;
    if (this.hold) return this.idle(); // inside a ring: no walking, and no walking out
    if (this.covered(w, p.x + dx * sp, p.z + dz * sp) || this.covered(w, p.x + dx * sp / 2, p.z + dz * sp / 2)) { this.hold = 'path'; return this.idle(); } // never walks into a telegraph, never around it
    this.lastB = 0;
    return quantize(dx, dz, 0);
  }

  protected override think(w: World): TickInput {
    const nw = w as NinjaWorld, p = w.player, sk = this.s.skills;
    this.hold = this.covered(w, p.x, p.z) ? 'inside' : '';
    if (nw.ns.action) return this.idle(); // no new command and no buffered press while an action runs

    let e: Actor | null = this.target ? (w.actors.find((a) => a.id === this.target) ?? null) : null;
    const lost = this.target !== 0 && (!e || !this.wanted(w, e));
    if (lost) { e = null; this.target = 0; this.path = []; this.pathI = 0; this.planFor = -1; } // dead / filtered / out of the area: the old way is dropped at once
    const stale = lost || w.tick - this.planAt >= A.replanTicks || (e ? this.planFor !== e.id : this.planFor > 0);
    if (stale) e = this.plan(w, e);

    if (!e) return this.idle(); // no target: wait where she stands
    const d = dist(p.x, p.z, e.x, e.z), edge = d - e.r;
    const sight = !nw.lineBlocked(p.x, p.z, e.x, e.z, 0);
    let want = 0, aim: [number, number] = [0, 0];
    const opening = e.state === 'stunned' || (this.bossMode(w) && e.state === 'recover'); // DES-042: on the boss also its rest after a move
    // DES-049: a class-identity kit is used as the hand would use it (same mechanics, same damage; Auto reads nothing ahead): the
    // ranger's arrows (slots 1 / 2) from the bolt's range with a clear line, slot 3 when its circle can be laid on the target
    const kit = nw.ciKit, bolt = N.mageBolt.aimRange;
    if (kit && sk[1] && nw.ready(2) && opening && sight && (kit === 'ranger' ? edge <= bolt : d <= N.knot.range + e.r)) { want = BTN.SKILL2; aim = norm(e.x - p.x, e.z - p.z); }
    else if (kit && sk[2] && nw.ready(3) && sight && d <= NINJA_SKILL_AIM.castReach) want = BTN.SKILL3;
    else if (kit === 'ranger' && sk[0] && nw.ready(1) && sight && edge <= bolt) want = BTN.SKILL;
    else if (kit === 'ranger') { if (sight && edge <= (this.hold ? bolt : N.mageBolt.standM)) want = BTN.ATTACK; }
    else if (kit) { if (sk[0] && nw.ready(1) && d <= N.spin.radius + e.r) want = BTN.SKILL; else if (sight && edge <= N.combo.steps[0].range) want = BTN.ATTACK; }
    else if (sk[1] && nw.ready(2) && opening && sight && d <= N.knot.range + e.r) { want = BTN.SKILL2; aim = norm(e.x - p.x, e.z - p.z); } // the stick only turns her: skills do not walk
    else if (sk[2] && nw.ready(3) && d <= A.stormM + e.r) want = BTN.SKILL3; // owner 2026-12-03: Auto uses slots 1-3 (the circle is laid where she stands); the ult stays manual
    else if (sk[0] && nw.ready(1) && d <= N.spin.radius + e.r) want = BTN.SKILL;
    else if (sight && edge <= (nw.ranged ? (this.hold ? N.mageBolt.aimRange : N.mageBolt.standM) : N.combo.steps[0].range)) want = BTN.ATTACK; // mage: shoots from the standing range, or from up to 6 m while a telegraph stops the walk // the combo aims itself; a centred stick = no drift
    if (want) {
      const q = quantize(aim[0], aim[1], 0);
      q.b = want & ~this.lastB; this.lastB = q.b;
      return q;
    }
    if (sight && edge <= this.standM(w)) return this.idle();
    // walking: no progress along the route and no damage for `stuckTicks` -> the target rests
    const rem = this.remaining(w);
    if (rem < this.remainRef - A.progressM || e.hp < this.hpRef) this.stuckN = 0; else this.stuckN++;
    if (rem < this.remainRef) this.remainRef = rem;
    this.hpRef = e.hp;
    if (this.stuckN >= A.stuckTicks) { this.rest(w, e); this.stuckN = 0; this.planAt = -1e9; return this.idle(); }
    let q = this.step(w);
    if (!q) { e = this.plan(w, e); q = e ? this.step(w) : null; }
    if (this.hold) this.stuckN = Math.max(0, this.stuckN - 1); // waiting for a telegraph is not being stuck
    return q ?? this.idle();
  }
}
