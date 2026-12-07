// DES-043 pack leaders (team A design, owner "Approve DES-043" 2026-12-07), rulesets ninja-roam-3 / ninja-stage2-3 / ninja-windleaf-2.
// §9: packs (1 leader + 2, wake, leash, heal-reset, stage-1 whole-pack respawn), the leader's numbers, every leader hit behind its ring
// for the full warning (30 / 36 / 42 ticks), the punish window, cooldown 240, the shared gap 18 / at most 2 rings, the layout check,
// drops (1 right per fall, 45 cap) and replay through the server path. The bot sweep (30 seeds x 6 classes x 3 stages, with and
// without leaders) and the stage-1 kill-30 times are tools/qa/pack-leader-bots.ts (docs/qa/pack-leader/bots.md); a few seeds run here.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { FrostWorld } from '../shared/sim/frostWorld.ts';
import type { NinjaWorld, Pack } from '../shared/sim/ninjaWorld.ts';
import type { Actor, World } from '../shared/sim/world.ts';
import { NO_INPUT, BTN, InputLog, quantize, type TickInput } from '../shared/sim/input.ts';
import { NINJA, NINJA_HUNT, NINJA_LEADER, TICK, type LeaderType } from '../shared/data/tuning.ts';
import { levelFor, tuningHash, packFor, packRulesetOf, stageRulesetOf, PACK_RULESETS, type Ruleset } from '../shared/sim/ruleset.ts';
import { NINJA_HUNT_LEVEL } from '../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../shared/data/ninjaStage2.ts';
import { NINJA_WINDLEAF_LEVEL } from '../shared/data/ninjaWindleaf.ts';
import { replayRun, killsOf } from '../shared/rules/validate.ts';
import { dropRights, LOOT_CAPS } from '../shared/rules/loot.ts';
import { runPayout } from '../shared/rules/payout.ts';
import { LEADER_HEIGHT_MUL, leaderScale } from '../src/render/leaderLook.ts';
import { packLayout } from './packLayout.ts';
import { Bot } from './bot.ts';

const S1 = 'ninja-roam-3' as Ruleset, S2 = 'ninja-stage2-3' as Ruleset, S3 = 'ninja-windleaf-2' as Ruleset;
const mk = (rs: Ruleset, seed = 1, cls?: string) => createWorld(seed, { dodgeCdTicks: 17, start: 'normal', ...(cls ? { combatClass: cls as never } : {}) }, rs) as NinjaWorld;
const field = (w: World) => w.actors.filter((a) => a.kind !== 'player' && a.kind !== 'prismback');
const packs = (w: NinjaWorld) => w.packList() as readonly Pack[];
const steps = (w: World, n: number, inp: TickInput = NO_INPUT) => { for (let i = 0; i < n; i++) w.step(inp); };
const X = <T>(w: unknown) => w as T & Record<string, any>;
const LEAD_IDS = new Set([NINJA_LEADER.basic.id, ...Object.values(NINJA_LEADER.types).map((T) => T.skill.id)]);

/** only this pack is left standing (the others vanish without a kill), the player stands `d` m in front of its leader */
function isolate(w: NinjaWorld, packId: number, d = 2, alone = true) {
  const pk = packs(w)[packId], L = pk.members.find((m) => m.lead)!;
  for (const e of field(w)) if (!pk.members.includes(e) || (alone && e !== L)) { e.alive = false; e.hp = 0; e.state = 'dead'; }
  const p = w.player; p.x = L.x; p.z = L.z + d; p.fx = 0; p.fz = -1;
  return { pk, L };
}
/** step until the leader starts a round; returns its tick 0 */
function untilRound(w: NinjaWorld, L: Actor, max = 400): number {
  for (let i = 0; i < max; i++) { w.step(NO_INPUT); if (L.state === 'windup') return w.leaderRound(L.id)!.t0; }
  throw new Error('no round');
}
/** a spy on every hit queued on the player: tick, source actor, attack id, the ring (telegraph id) it came from */
function spyHurts(w: World) {
  const out: { tick: number; src: number; atk: string; token: number | null }[] = [];
  const W = X<NinjaWorld>(w), orig = W.hurtPlayer.bind(w);
  W.hurtPlayer = (dmg: number, th: string, atk: { id: string }, token: number | null = null) => { out.push({ tick: w.tick, src: W.src, atk: atk.id, token }); orig(dmg, th, atk, token); };
  return out;
}

describe('DES-043 rulesets and data', () => {
  it('three new rulesets, the leader versions of stage 1 hunt / stage 2 frost lake / wind-leaf; older ones untouched (packBaseGolden)', () => {
    expect([...PACK_RULESETS]).toEqual([S1, S2, S3]);
    expect([packRulesetOf('ninja-roam-2'), packRulesetOf('ninja-stage2-2'), packRulesetOf('ninja-windleaf-1'), packRulesetOf('ninja-roam-1')]).toEqual([S1, S2, S3, 'ninja-roam-1']);
    expect([stageRulesetOf(S1), stageRulesetOf(S2), stageRulesetOf(S3), stageRulesetOf('ninja-roam-2')]).toEqual(['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1', 'ninja-roam-2']);
    for (const r of PACK_RULESETS) { expect(packFor(r)).toBe(true); expect(tuningHash(r)).not.toBe(tuningHash(stageRulesetOf(r))); expect(levelFor(r).id).toBe(levelFor(stageRulesetOf(r)).id); }
    expect(mk(S2)).toBeInstanceOf(FrostWorld); // Hymar stays the stage 2 boss
    expect(levelFor(S1).hunt).toEqual(levelFor('ninja-roam-2').hunt);
  });

  it.each([
    [S1, NINJA_HUNT_LEVEL, 6, 18, ['crowncap', 'fangleaf', 'crowncap', 'crowncap', 'crowncap', 'crowncap']],
    [S2, NINJA_STAGE2_FROST_LEVEL, 6, 18, Array(6).fill('frostcrown')],
    [S3, NINJA_WINDLEAF_LEVEL, 7, 21, Array(7).fill('fangleaf')],
  ] as [Ruleset, typeof NINJA_HUNT_LEVEL, number, number, LeaderType[]][])('%s: packs of 1 leader + 2, leaders per DES-043 §2, minions keep their kind and group', (rs, base, nPacks, nMobs, leads) => {
    const w = mk(rs), L = levelFor(rs);
    expect(packs(w).length).toBe(nPacks);
    expect(field(w).length).toBe(nMobs);
    packs(w).forEach((pk, i) => {
      expect(pk.members.length).toBe(3);
      const ls = pk.members.filter((m) => m.lead);
      expect(ls.length).toBe(1);
      expect(ls[0].lead).toBe(leads[i]);
      expect([pk.ax, pk.az]).toEqual([ls[0].sx, ls[0].sz]);
      const T = NINJA_LEADER.types[leads[i]];
      expect([ls[0].kind, ls[0].maxHp, ls[0].hp, ls[0].r]).toEqual([T.base, 144, 144, T.radius]);
      for (const m of pk.members) if (!m.lead) { expect(m.maxHp).toBe(72); expect(m.r).toBe(NINJA.radius * 0 + (m.kind === 'puffcap' ? 0.55 : 0.5)); }
    });
    // the original spawns keep their index, kind and group; only the two non-anchor members of each pack moved; fills come after
    // (a leader replaces its pack's first member: that spawn takes the leader line's kind, at the same spot)
    base.spawns.forEach((s, i) => { const n = L.spawns[i]; expect(n.group).toBe(s.group); if (n.lead) { expect(n.kind).toBe(NINJA_LEADER.types[n.lead].base); expect([n.x, n.z]).toEqual([s.x, s.z]); } else expect(n.kind).toBe(s.kind); });
    for (const s of L.spawns.slice(base.spawns.length)) expect(s.kind).toBe(rs === S3 ? 'thornling' : 'puffcap');
    // every non-anchor at the anchor + (-1.8, +1.2) / (+1.8, +1.2)
    for (const pk of packs(w)) {
      const others = pk.members.filter((m) => !m.lead).map((m) => [Math.round((m.sx - pk.ax) * 100) / 100, Math.round((m.sz - pk.az) * 100) / 100]).sort((a, b) => a[0] - b[0]);
      expect(others).toEqual([[-1.8, 1.2], [1.8, 1.2]]);
    }
  });

  it('the leader drawn 1.5x its minion (48 px vs 32 px); hit radius and rings stay the sim\'s', () => {
    expect(LEADER_HEIGHT_MUL).toBe(NINJA_LEADER.heightMul);
    expect(leaderScale({ r: 0.55 }, 0.55, true)).toBe(1); // a minion
    expect(leaderScale({ lead: 'crowncap', r: 0.75 }, 0.55, true) * 0.75).toBeCloseTo(1.5 * 0.55, 12); // a library puppet grows with r: net 1.5x
    expect(leaderScale({ lead: 'fangleaf', r: 0.7 }, 0.5, false)).toBe(1.5); // the built-in model does not
  });

  it('DES-043 layout check: stage 1 passes; stage 2 and the wind-leaf forest have spots that go back to team A (not moved here)', () => {
    expect(packLayout(S1)).toMatchObject({ issues: [], gaps: [] });
    const s2 = packLayout(S2), s3 = packLayout(S3);
    expect(s2.issues).toEqual([]);
    expect(s2.gaps).toEqual([{ a: 2, b: 3, d: 7.21 }]); // clearing packs 2 (-2,-39) and 3 (-6,-45): anchors 7.21 m apart, < 8
    expect(s3.issues.map((x) => [x.pack, x.spawn, x.x, x.z])).toEqual([[1, 4, -16.1, -17], [2, 18, -4.2, -34.5]]); // off the glade's edge; inside a ridge crystal
    expect(s3.gaps).toEqual([{ a: 3, b: 5, d: 3.62 }]);
  });
});

describe('DES-043 §3-4 the leader\'s rounds', () => {
  it('basic sweep: ring from tick 0 for exactly 30 ticks (orange, red for the last 6), one hit on tick 30, then rest to 67 standing still', () => {
    const w = mk(S1), { L } = isolate(w, 1); // fangleaf (basic 12)
    X<NinjaWorld>(w).leadReady.set(L.id, 1e9); // its skill is not ready: the basic
    const hurts = spyHurts(w), hp0 = w.player.hp;
    const t0 = untilRound(w, L), R = w.leaderRound(L.id)!;
    expect(R.skill).toBe(false);
    expect([R.hit, R.end, R.r, R.cone, R.cos]).toEqual([30, 67, 2.2, true, 0.5]);
    const ring = w.tele.find((t) => t.owner === L.id)!;
    expect([ring.shape, ring.r, ring.cos, ring.ci, ring.red, ring.tk, ring.area]).toEqual(['cone', 2.2, 0.5, 0, 6, t0 + 30, true]);
    const x0 = L.x, z0 = L.z, f0 = [L.fx, L.fz];
    for (let k = 1; k < 30; k++) { w.step(NO_INPUT); expect(w.tele.includes(ring), `k ${k}`).toBe(true); expect(ring.t).toBeCloseTo((30 - k) * TICK, 12); expect(w.player.hp).toBe(hp0); }
    w.step(NO_INPUT); // tick 30
    expect(w.tele.includes(ring)).toBe(false);
    expect(w.player.hp).toBe(hp0 - 12);
    expect(hurts).toEqual([{ tick: t0 + 30, src: L.id, atk: 'lead_sweep', token: ring.id }]);
    for (let k = 31; k < 67; k++) { expect(L.state).toBe('recover'); expect(w.tele.some((t) => t.owner === L.id)).toBe(false); w.step(NO_INPUT); }
    expect([L.x, L.z, L.fx, L.fz]).toEqual([x0, z0, ...f0]);
    w.player.hp = w.player.maxHp;
    w.step(NO_INPUT); // tick 67: the rest is over and a new round may start on this very tick (the gap of 18 is long past)
    expect(L.state).toBe('windup'); expect(w.leaderRound(L.id)!.t0).toBe(t0 + 67);
    expect(hurts.length).toBe(1);
  });

  it.each([['crowncap', S1, 0, 36, 82, 21], ['fangleaf', S1, 1, 36, 82, 24], ['frostcrown', S2, 0, 42, 88, 21]] as [LeaderType, Ruleset, number, number, number, number][])(
    '%s: its skill first when ready and within 3 m, its own ring time and damage on the hit tick, a punish window of 45 ticks, cooldown 240 from tick 0', (type, rs, pack, hit, end, dmg) => {
      const w = mk(rs), { L } = isolate(w, pack, 2.9), S = NINJA_LEADER.types[type].skill;
      const hurts = spyHurts(w), hp0 = w.player.hp;
      const t0 = untilRound(w, L), R = w.leaderRound(L.id)!;
      expect(R.skill).toBe(true);
      expect([R.hit, R.end, end - hit - 1]).toEqual([hit, end, 45]);
      const ring = w.tele.find((t) => t.owner === L.id)!;
      expect([ring.atk.id, ring.shape, ring.r]).toEqual([S.id, S.shape, S.r]);
      if (S.at === 'player') expect([ring.x, ring.z]).toEqual([w.player.x, w.player.z]); else expect([ring.x, ring.z]).toEqual([L.x, L.z]);
      steps(w, hit - 1);
      expect(w.tele.includes(ring)).toBe(true);
      w.step(NO_INPUT);
      expect(w.tele.includes(ring)).toBe(false);
      expect(w.player.hp).toBe(hp0 - dmg);
      expect(hurts.map((h) => [h.tick - t0, h.atk, h.token])).toEqual([[hit, S.id, ring.id]]);
      // the next skill: not before t0 + 240 (the basic sweeps run between, each with its own ring)
      w.player.hp = w.player.maxHp;
      let next = -1;
      for (let i = 0; i < 400 && next < 0; i++) { w.step(NO_INPUT); w.player.hp = w.player.maxHp; const r = w.leaderRound(L.id); if (r?.skill && r.t0 > t0) next = r.t0; }
      expect(next).toBeGreaterThanOrEqual(t0 + NINJA_LEADER.skillCdTicks);
    });

  it('the hit area is the ring: edge in (no player radius added), just past it out; cones: angle edge in, behind out; nothing solid between', () => {
    const probe = (pack: number, at: (L: Actor, R: { ox: number; oz: number; fx: number; fz: number; r: number }) => [number, number], skill = false, block = false) => {
      const w = mk(S1), { L } = isolate(w, pack, 2);
      if (!skill) X<NinjaWorld>(w).leadReady.set(L.id, 1e9);
      const t0 = untilRound(w, L), R = w.leaderRound(L.id)!;
      steps(w, R.hit - 1 - (w.tick - 1 - t0));
      const [x, z] = at(L, R), p = w.player; p.x = x; p.z = z;
      if (block) { const W = X<NinjaWorld>(w), lb = W.lineBlocked.bind(w); W.lineBlocked = (x0: number, z0: number, x1: number, z1: number, id: number) => (x0 === R.ox && z0 === R.oz ? true : lb(x0, z0, x1, z1, id)); }
      const hp = p.hp; w.step(NO_INPUT);
      return hp - p.hp;
    };
    const along = (k: number) => (L: Actor, R: { ox: number; oz: number; fx: number; fz: number; r: number }): [number, number] => [R.ox + R.fx * R.r * k, R.oz + R.fz * R.r * k];
    expect(probe(1, along(0.999999))).toBe(12); // the sweep's edge (2.2 m)
    expect(probe(1, along(1.01))).toBe(0);
    // the cone's side edge: 60 degrees off the facing (cos 0.5), 1.5 m out; just inside / just outside
    const side = (c: number) => (_L: Actor, R: { ox: number; oz: number; fx: number; fz: number }): [number, number] => { const s = Math.sqrt(1 - c * c); return [R.ox + (R.fx * c - R.fz * s) * 1.5, R.oz + (R.fz * c + R.fx * s) * 1.5]; };
    expect(probe(1, side(0.5001))).toBe(12);
    expect(probe(1, side(0.4999))).toBe(0);
    expect(probe(1, (_L, R) => [R.ox - R.fx * 1.15, R.oz - R.fz * 1.15])).toBe(0); // right behind it (touching): a pure cone, no all-round disc
    expect(probe(0, along(0.999999), true)).toBe(21); // crowncap's circle R3 round itself
    expect(probe(0, along(1.01), true)).toBe(0);
    expect(probe(0, (_L, R) => [R.ox - R.fx * 2.9, R.oz - R.fz * 2.9], true)).toBe(21); // a circle: behind it too
    expect(probe(1, along(0.5), false, true)).toBe(0); // a tree / rock / closed gate between its centre and the player: no hit
  });

  it('a dodge through the hit is a perfect dodge (no damage); its death or the player\'s fall takes the ring and the hit away', () => {
    { const w = mk(S1), { L } = isolate(w, 1, 2); X<NinjaWorld>(w).leadReady.set(L.id, 1e9);
      untilRound(w, L); steps(w, 28); const hp = w.player.hp, ev = w.step(quantize(0, 0, BTN.DODGE)); w.step(NO_INPUT);
      expect(w.player.hp).toBe(hp); expect(ev.length + w.stats.perfect).toBeGreaterThan(0); expect(w.stats.perfect).toBe(1); }
    { const w = mk(S1), { L } = isolate(w, 1, 2); X<NinjaWorld>(w).leadReady.set(L.id, 1e9);
      untilRound(w, L); steps(w, 10); X<NinjaWorld>(w).kill(L);
      expect(w.tele.some((t) => t.owner === L.id)).toBe(false); const hp = w.player.hp; steps(w, 40); expect(w.player.hp).toBe(hp); }
    { const w = mk(S1), { L } = isolate(w, 1, 2); X<NinjaWorld>(w).leadReady.set(L.id, 1e9);
      const hurts = spyHurts(w); untilRound(w, L); steps(w, 10); X<NinjaWorld>(w).fall(w.tick);
      expect(w.tele.length).toBe(0); for (let i = 0; i < 60; i++) w.step(i % 2 ? quantize(0, 0, BTN.RETRY) : NO_INPUT); steps(w, 30);
      expect(hurts.length).toBe(0); expect(L.state).not.toBe('windup'); }
  });

  it('a stunner hit in its rest adds 6 ticks once per round (DES-036 rule); the knight\'s pull reaches it too', () => {
    const w = mk(S1), { L } = isolate(w, 1, 2); X<NinjaWorld>(w).leadReady.set(L.id, 1e9);
    const t0 = untilRound(w, L);
    steps(w, 31); expect(L.state).toBe('recover');
    const knot = () => X<NinjaWorld>(w).deal(999, 'resonant_knot', 0, [L], 1, false, null, w.tick);
    knot(); knot();
    let back = -1; for (let i = 0; i < 80 && back < 0; i++) { w.step(NO_INPUT); if (L.state !== 'recover') back = w.tick - 1; }
    expect(back - t0).toBe(67 + NINJA.mob.hitStunTicks); // (and on that tick it may start its next round)
    // the knight's spin (slot 1) picks a leader for its pull like any common monster
    const k = mk(S1, 1, 'knight'), { L: KL } = isolate(k, 1, 3.5);
    X<NinjaWorld>(k).leadReady.set(KL.id, 1e9); k.step(NO_INPUT); expect(KL.active).toBe(true);
    k.player.fx = 0; k.player.fz = -1;
    const ev = k.step(quantize(0, 0, BTN.SKILL));
    expect(ev.find((e) => e.t === 'pull')).toMatchObject({ ids: [KL.id] });
  });
});

describe('DES-043 §4 the shared queue: gap 18, at most 2 rings, every leader hit behind its full ring', () => {
  it.each(PACK_RULESETS.map((r) => [r]))('%s: slow bots (seeds 1-3) never see 3 rings, two rounds < 18 ticks apart, or a leader hit without its ring', (rs) => {
    let leaderHits = 0, rounds = 0;
    for (const seed of [1, 2, 3]) {
      const w = mk(rs, seed, seed === 2 ? 'mage' : 'knight'), bot = new Bot(0.5), hurts = spyHurts(w); // a slow player who never dodges
      const seen = new Map<number, { first: number; last: number; owner: number; tk: number }>(), state = new Map<number, string>();
      let lastStart = -1e9;
      for (let i = 0; i < 30 * 60 * 4 && !w.finished; i++) {
        const now = w.tick;
        const inp = bot.think(w); w.step({ ...inp, b: inp.b & ~BTN.DODGE });
        expect(X<NinjaWorld>(w).ringsUp()).toBeLessThanOrEqual(2);
        for (const t of w.tele) if (t.tk !== undefined) { const s = seen.get(t.id); if (s) s.last = now; else seen.set(t.id, { first: now, last: now, owner: t.owner, tk: t.tk }); }
        for (const e of field(w)) {
          const was = state.get(e.id); state.set(e.id, e.alive ? e.state : 'dead');
          if (e.alive && e.state === 'windup' && was !== 'windup' && was !== undefined) { expect(now - lastStart, `${rs} seed ${seed} tick ${now}`).toBeGreaterThanOrEqual(NINJA.mob.gapTicks); lastStart = now; rounds++; }
        }
      }
      for (const h of hurts) {
        const src = w.actors.find((a) => a.id === h.src);
        if (!src?.lead) continue;
        leaderHits++;
        expect(LEAD_IDS.has(h.atk)).toBe(true);
        const s = seen.get(h.token!)!;
        expect(s.owner).toBe(src.id);
        const hit = h.atk === NINJA_LEADER.basic.id ? 30 : NINJA_LEADER.types[src.lead].skill.hit;
        expect([s.first, s.last, s.tk]).toEqual([h.tick - hit, h.tick - 1, h.tick]); // up on every tick from tick 0 to the one before the hit
      }
    }
    expect(rounds).toBeGreaterThan(20);
    expect(leaderHits).toBeGreaterThan(0);
  });
});

describe('DES-043 §2 packs', () => {
  it('one member within 7 m wakes the whole pack at once; 7.05 m away nobody wakes', () => {
    const w = mk(S1), pk = packs(w)[2], m = pk.members.reduce((a, b) => (b.x < a.x ? b : a)); // meadowW: its west member, the player west of it
    for (const e of field(w)) if (!pk.members.includes(e)) { e.alive = false; e.state = 'dead'; }
    w.player.x = m.x - 7.05; w.player.z = m.z; steps(w, 3);
    expect([w.player.x, w.player.z]).toEqual([m.x - 7.05, m.z]); // open ground: nothing pushed her
    expect(pk.members.every((x) => x === m || Math.hypot(x.x - w.player.x, x.z - w.player.z) > 7.5)).toBe(true);
    expect(pk.members.every((x) => x.state === 'idle')).toBe(true);
    w.player.x = m.x - 6.95; w.step(NO_INPUT);
    expect(pk.mode).toBe('fight'); expect(pk.members.every((x) => x.active)).toBe(true);
  });

  it('a pack dragged past 10 m from its anchor walks home as a whole, then heals to full after 90 ticks out of the fight (no kill)', () => {
    const w = mk(S1), pk = packs(w)[2], L = pk.members.find((x) => x.lead)!;
    for (const e of field(w)) if (!pk.members.includes(e)) { e.alive = false; e.state = 'dead'; }
    w.player.x = L.x + 5; w.player.z = L.z; w.step(NO_INPUT);
    expect(pk.mode).toBe('fight');
    for (const m of pk.members) m.hp -= 20;
    let ret = -1;
    for (let i = 0; i < 600 && ret < 0; i++) { w.player.x = pk.ax + 13.5; w.player.z = pk.az; w.player.hp = w.player.maxHp; w.step(NO_INPUT); if (pk.mode === 'return') ret = w.tick - 1; }
    expect(ret).toBeGreaterThan(0);
    expect(pk.members.some((m) => Math.hypot(m.x - pk.ax, m.z - pk.az) > NINJA_LEADER.leashM - 0.1)).toBe(true); // (it already took one step home)
    w.player.x = L.sx + 40; w.player.z = L.sz; // far away: nothing wakes them again
    let home = -1;
    for (let i = 0; i < 900 && home < 0; i++) { w.step(NO_INPUT); if (pk.mode === 'idle') home = w.tick - 1; }
    expect(home).toBeGreaterThan(0);
    expect(pk.members.every((m) => m.state === 'idle' && !m.active)).toBe(true);
    const last = pk.fightAt;
    steps(w, last + NINJA_LEADER.resetTicks - w.tick); // the tick before the reset tick
    expect(pk.members.some((m) => m.hp < m.maxHp)).toBe(true);
    w.step(NO_INPUT);
    expect(pk.members.every((m) => m.hp === m.maxHp)).toBe(true);
    expect(w.kills).toBe(0);
  });

  it('stage 1: no member stands up alone; the whole pack does, 600 ticks after its last fell and with the player >= 15 m from all three spots', () => {
    const w = mk(S1), W = X<NinjaWorld>(w), pk = packs(w)[5], [a, b, c] = pk.members;
    for (const e of field(w)) if (!pk.members.includes(e)) { e.alive = false; e.state = 'dead'; } // (nobody else fights her meanwhile)
    w.player.x = 0; w.player.z = 0; // the camp: > 15 m from the clearing pack
    W.kill(a); W.kill(b); steps(w, NINJA_HUNT.respawnTicks + 60);
    expect([a.alive, b.alive]).toEqual([false, false]);
    W.kill(c); const died = w.tick;
    steps(w, died + NINJA_HUNT.respawnTicks - w.tick); // up to the tick before
    expect(pk.members.some((m) => m.alive)).toBe(false);
    w.step(NO_INPUT); // tick died + 600
    expect(pk.members.every((m) => m.alive && m.hp === m.maxHp && m.state === 'idle' && m.x === m.sx && m.z === m.sz)).toBe(true);
    expect(w.kills).toBe(3);
  });

  it('stage 1: a waiting pack does not stand up while the player is within 15 m of any of its spots', () => {
    const w = mk(S1), W = X<NinjaWorld>(w), pk = packs(w)[5], spot = pk.members[2];
    for (const e of field(w)) if (!pk.members.includes(e)) { e.alive = false; e.state = 'dead'; }
    for (const m of pk.members) W.kill(m);
    w.player.x = spot.sx + 14.9; w.player.z = spot.sz; X<World>(w).pushFromObstacles = () => false;
    for (let i = 0; i < NINJA_HUNT.respawnTicks + 30; i++) { w.player.x = spot.sx + 14.9; w.player.z = spot.sz; w.step(NO_INPUT); }
    expect(pk.members.some((m) => m.alive)).toBe(false);
  });

  it('stage 1: kill 30 opens the way and drops every waiting pack; stages 2 and 3 never bring anyone back', () => {
    const w = mk(S1), W = X<NinjaWorld>(w), pk = packs(w)[5];
    w.player.x = 0; w.player.z = 0;
    w.kills = NINJA_HUNT.need - 3;
    for (const m of pk.members) W.kill(m);
    w.step(NO_INPUT);
    expect(w.gates.clearingExit).toBe(true); expect(pk.reviveAt).toBe(-1);
    steps(w, NINJA_HUNT.respawnTicks * 2);
    expect(pk.members.some((m) => m.alive)).toBe(false);
    for (const rs of [S2, S3]) { const v = mk(rs), V = X<NinjaWorld>(v), q = packs(v)[0]; for (const m of q.members) V.kill(m); v.player.x = 0; v.player.z = 0; steps(v, NINJA_HUNT.respawnTicks + 60); expect(q.members.some((m) => m.alive)).toBe(false); }
  });

  it('a leader counts as 1 kill; with its minions dead it fights on alone; with it dead first nobody takes its place', () => {
    const w = mk(S1), W = X<NinjaWorld>(w), pk = packs(w)[1], L = pk.members.find((m) => m.lead)!;
    W.kill(L); expect(w.kills).toBe(1); expect(pk.members.filter((m) => m.lead).length).toBe(1); expect(pk.members.filter((m) => m.alive && m.lead).length).toBe(0);
    const v = mk(S1), V = X<NinjaWorld>(v), { L: L2 } = isolate(v, 1, 2);
    void V; expect(L2.alive).toBe(true); untilRound(v, L2); // alone, it still attacks
  });
});

describe('DES-043 §7 drops and §9 replay', () => {
  it('a bot run on ninja-roam-3 replays through the server path to the same result; 1 drop right per fall (leaders too), first 45 only', () => {
    const w = mk(S1, 5, 'knight'), bot = new Bot(1), log = new InputLog();
    for (let i = 0; i < 30 * 60 * 8 && !w.finished; i++) { const inp = bot.think(w); log.push(inp); w.step(inp); }
    const v = replayRun(5, log.data, undefined, { dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' }, S1);
    expect(v.ok).toBe(true);
    expect(v.summary).toEqual(w.summary());
    expect(v.kills).toEqual(killsOf(w, S1));
    expect(v.kills!.filter((k) => k !== 'boss').length).toBe(w.kills);
    expect(v.kills!.every((k) => k === 'boss' || /^s\d+#\d+$/.test(k))).toBe(true);
    const leaderSpawns = levelFor(S1).spawns.map((s, i) => (s.lead ? i : -1)).filter((i) => i >= 0);
    expect(v.kills!.some((k) => leaderSpawns.includes(Number(/^s(\d+)/.exec(k)?.[1])))).toBe(true);
    const pay = runPayout(w.summary(), v.kills!, 'knight', S1, () => 0);
    const rights = dropRights(v.kills!, w.victory);
    expect(rights.filter((r) => r.table === 'mob').length).toBe(Math.min(w.kills, LOOT_CAPS.killsPerRun));
    expect(pay.items.length).toBeGreaterThan(0);
    // 50 falls (more than any run): still 45 rights
    const many = Array.from({ length: 50 }, (_, i) => `s${i % 18}#${1 + Math.floor(i / 18)}`);
    expect(dropRights(many, false).length).toBe(LOOT_CAPS.killsPerRun);
  });

  it.each(PACK_RULESETS.map((r) => [r]))('%s is deterministic: two replays of the same log agree tick for tick', (rs) => {
    const log = new InputLog();
    for (let i = 0; i < 1500; i++) log.push({ mx: i % 240 < 120 ? 0 : 30, mz: -60, b: i % 7 === 0 ? BTN.ATTACK : i % 41 === 0 ? BTN.DODGE : 0 });
    const a = replayRun(9, log.data, undefined, undefined, rs), b = replayRun(9, log.data, undefined, undefined, rs);
    expect(a.ok).toBe(true); expect(a).toEqual(b);
  });
});

describe('DES-043 §9 the stages stay beatable (a few seeds here; the 30-seed sweep is tools/qa/pack-leader-bots.ts)', () => {
  it.each(PACK_RULESETS.flatMap((r) => (['knight', 'mage', 'rogue'] as const).map((c) => [r, c] as const)))('%s, %s: the test bot (seed 4) beats the boss', (rs, cls) => {
    const w = mk(rs, 4, cls), bot = new Bot(1);
    for (let i = 0; i < 30 * 60 * 10 && !w.finished; i++) w.step(bot.think(w));
    expect(w.victory).toBe(true);
  });
});
