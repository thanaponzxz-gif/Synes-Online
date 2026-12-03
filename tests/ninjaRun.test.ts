// `ninja-roam-1` end to end: whole runs, determinism, the server's replay, Auto, and the server's review gate (DES-009 §3).
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import { createWorld } from '../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../shared/sim/world.ts';
import { InputLog, quantize, BTN, type TickInput } from '../shared/sim/input.ts';
import type { LevelDef, Obstacle } from '../shared/data/level.ts';
import { dummy } from './ninjaLab.ts';
import { PLAYER, SKILLS, ULT, ENEMIES } from '../shared/data/tuning.ts';
import { packAuto, defaultAuto } from '../shared/sim/auto.ts';
import { replayRun } from '../shared/rules/validate.ts';
import { NINJA_RULESET, tuningHash } from '../shared/sim/ruleset.ts';
import { server } from '../server/index.ts';
import { Bot } from './bot.ts';

function botRun(seed: number, start: 'normal' | 'boss' = 'normal') {
  const w = createWorld(seed, { dodgeCdTicks: 17, start }, NINJA_RULESET) as NinjaWorld, bot = new Bot(1), log = new InputLog();
  const kinds: Record<string, number> = {}, trace: string[] = [];
  while (!w.finished && w.tick < 30 * 60 * 10) {
    const i = bot.think(w); log.push(i);
    for (const e of w.step(i)) { trace.push(JSON.stringify(e)); if (e.t === 'action-start') kinds[e.kind] = (kinds[e.kind] ?? 0) + 1; }
  }
  return { w, log, kinds, trace };
}

describe('whole ninja runs', () => {
  it('the scripted player can win, using the combo, dodges and the spin', () => {
    const { w, kinds } = botRun(1);
    expect(w.victory).toBe(true);
    expect(kinds.attack).toBeGreaterThan(20);
    expect(kinds.dodge).toBeGreaterThan(3);
    expect(kinds.spin_slash).toBeGreaterThan(0);
  });
  it('is deterministic, and the server replay of the log gives the same summary', () => {
    for (const seed of [1, 2]) {
      const a = botRun(seed), b = botRun(seed);
      expect(b.trace).toEqual(a.trace);
      const v = replayRun(seed, a.log.data, undefined, { dodgeCdTicks: 17, start: 'normal' }, NINJA_RULESET);
      expect(v.ok).toBe(true);
      expect(v.summary).toEqual(a.w.summary());
    }
  });
  it('a boss-start run replays the same as well', () => {
    const a = botRun(4, 'boss');
    expect(replayRun(4, a.log.data, undefined, { dodgeCdTicks: 17, start: 'boss' }, NINJA_RULESET).summary).toEqual(a.w.summary());
  });
  it('the same log under a Wayfarer ruleset is a different game', () => {
    const a = botRun(1);
    expect(replayRun(1, a.log.data, undefined, undefined, 'roam-1').summary).not.toEqual(a.w.summary());
  });
});

describe('Auto with the ninja', () => {
  it('fights with the combo, the spin and the circle (owner 2026-12-03: slots 1-3); never dodges, drinks or uses the ult, even with every skill bit set', () => {
    const w = createWorld(3, undefined, NINJA_RULESET) as NinjaWorld, kinds = new Set<string>();
    const ev: SimEvent[] = [];
    for (let i = 0; i < 30 * 40 && !w.finished; i++) {
      const inp = i === 0 ? { ...quantize(0, 0, 0), auto: packAuto({ ...defaultAuto(), enabled: true, hall: true, skills: [true, true, true] }) } : quantize(0, 0, 0);
      for (const e of w.step(inp)) { ev.push(e); if (e.t === 'action-start') kinds.add(e.kind); }
    }
    expect(kinds.has('attack')).toBe(true);
    expect(kinds.has('spin_slash')).toBe(true);
    expect(kinds.has('chime_storm')).toBe(true);
    for (const k of ['dodge', 'potion', 'lumen_loom', 'echo_needle']) expect(kinds.has(k), k).toBe(false);
    expect(ev.some((e) => e.t === 'death')).toBe(true);
  });
});

// DES-025 §4 / §6.4-6.7: the rebuilt Auto on an empty piece of the field, with only the scenery and enemies a test puts there
describe('Auto rebuilt (DES-025)', () => {
  type Inner = { target: number; banned: Map<number, number>; hold: string };
  const inner = (w: NinjaWorld) => w.auto as unknown as Inner;
  const field = (obstacles: Obstacle[] = []) => {
    const w = createWorld(1, undefined, NINJA_RULESET) as NinjaWorld;
    for (const a of w.actors) if (a.kind !== 'player') { a.alive = false; a.hp = 0; }
    w.tele = [];
    (w as unknown as { level: LevelDef }).level = { ...w.level, obstacles };
    Object.assign(w.player, { x: -3, z: -10, fx: 0, fz: -1 });
    return w;
  };
  const on = (skills: [boolean, boolean, boolean] = [true, true, false]) => ({ ...quantize(0, 0, 0), auto: packAuto({ ...defaultAuto(), enabled: true, hall: true, skills }) });
  const run = (w: NinjaWorld, ticks: number, first: TickInput = on(), each?: () => void) => {
    const ev: SimEvent[] = [];
    for (let i = 0; i < ticks; i++) { ev.push(...w.step(i === 0 ? first : quantize(0, 0, 0))); each?.(); }
    return ev;
  };
  const starts = (ev: SimEvent[]) => ev.flatMap((e) => (e.t === 'action-start' ? [e.kind] : []));
  const tele = (w: NinjaWorld, x: number, z: number, r: number) => w.tele.push({ id: 7000, owner: 0, atk: { id: 'lab', nameTh: 'lab', shape: 'circle', windup: 1, dmg: 1, r, tipTh: '' },
    enemyTh: 'lab', shape: 'circle', x, z, dx: 0, dz: 1, r, w: 0, cos: 0, t: 1e4, total: 1e4, area: true });

  it('walks round a rock that stands on the straight line and then hits the target', () => {
    const rock: Obstacle = { kind: 'rock', x: -3, z: -13, r: 1.2 };
    const w = field([rock]), t = dummy(w, 'puffcap', 0, -6);
    let nearest = 1e9, sideways = 0;
    const ev = run(w, 300, on(), () => { nearest = Math.min(nearest, Math.hypot(w.player.x - rock.x, w.player.z - rock.z)); sideways = Math.max(sideways, Math.abs(w.player.x + 3)); });
    expect(ev.some((e) => e.t === 'hit' && e.byPlayer && e.target === t.id)).toBe(true);
    expect(nearest).toBeGreaterThanOrEqual(rock.r + w.player.r - 1e-9);
    expect(sideways).toBeGreaterThan(1); // it really went round
  });
  it('a target with no way to a standing point rests 90 ticks and Auto stays where it is', () => {
    const ring: Obstacle[] = [[3, 0], [2.12, 2.12], [0, 3], [-2.12, 2.12], [-3, 0], [-2.12, -2.12], [0, -3], [2.12, -2.12]].map(([dx, dz]) => ({ kind: 'rock', x: -3 + dx, z: -16 + dz, r: 1.2 }));
    const w = field(ring), t = dummy(w, 'puffcap', 0, -6);
    const ev = run(w, 5);
    const until = inner(w).banned.get(t.id)!;
    expect(until - w.tick).toBeGreaterThan(80);
    expect(until - w.tick).toBeLessThanOrEqual(90);
    ev.push(...run(w, 60, quantize(0, 0, 0)));
    expect(starts(ev)).toEqual([]);
    expect(Math.hypot(w.player.x + 3, w.player.z + 10)).toBeLessThan(0.3);
  });
  it('of two targets at the same distance it takes the lower id', () => {
    const w = field(), a = dummy(w, 'puffcap', 3, 0), b = dummy(w, 'puffcap', -3, 0);
    run(w, 3);
    expect(inner(w).target).toBe(Math.min(a.id, b.id));
  });
  it('knot first on a stunned target, spin on one inside its radius, and with both off the combo without drifting', () => {
    const stunned = field(), s = dummy(stunned, 'puffcap', 0, -2); s.state = 'stunned'; s.st = 1e9;
    expect(starts(run(stunned, 4))[0]).toBe('resonant_knot');
    const plain = field(); dummy(plain, 'puffcap', 0, -2);
    expect(starts(run(plain, 4))[0]).toBe('spin_slash');
    const off = field(); dummy(off, 'puffcap', 0, -2);
    const kinds = starts(run(off, 90, on([false, false, false])));
    expect(new Set(kinds)).toEqual(new Set(['attack']));
    expect(kinds.length).toBeGreaterThan(3);
    expect([off.player.x, off.player.z]).toEqual([-3, -10]);
  });
  it('a warning ring stops the walking only (DES-025 §8): Auto fights on inside one, never walks out, and stops before stepping into one', () => {
    const under = field(); dummy(under, 'puffcap', 0, -2); tele(under, -3, -10, 2);
    const kinds = starts(run(under, 210));
    expect(kinds[0]).toBe('spin_slash');
    expect(kinds).toContain('attack');
    for (const k of ['dodge', 'potion', 'lumen_loom', 'chime_storm']) expect(kinds).not.toContain(k);
    expect(inner(under).hold).toBe('inside');
    expect([under.player.x, under.player.z]).toEqual([-3, -10]);
    const far = field(); dummy(far, 'puffcap', 0, -6); tele(far, -3, -10, 2); // target out of reach: it stays in the ring and does nothing
    expect(starts(run(far, 60))).toEqual([]);
    expect([far.player.x, far.player.z]).toEqual([-3, -10]);
    const mid = field(), t = dummy(mid, 'puffcap', 0, -2); // a ring that starts during the spin does not cancel its pulses
    const ev = [...run(mid, 4), ...(tele(mid, -3, -10, 2), run(mid, 20, quantize(0, 0, 0)))];
    expect(ev.filter((e) => e.t === 'hit' && e.byPlayer && e.target === t.id && e.sourceActionKind === 'spin_slash').length).toBe(2);
    const ahead = field(); dummy(ahead, 'puffcap', 0, -9); tele(ahead, -3, -14.5, 1.5);
    let inside = false, held = false;
    run(ahead, 200, on(), () => { inside ||= ahead.insideTele(ahead.tele[0], ahead.player.x, ahead.player.z, ahead.player.r); held ||= inner(ahead).hold === 'path'; });
    expect([inside, held]).toEqual([false, true]);
    expect(ahead.player.z).toBeLessThan(-10.5); // it did walk up to the ring
    const z = ahead.player.z; ahead.tele = []; run(ahead, 10, quantize(0, 0, 0));
    expect(ahead.player.z).toBeLessThan(z - 1); // the ring is gone: it walks on at once
  });
  it('a thornling still rushing counts as a danger line for Auto (DES-034 par.C, DES-036 par.B): its body ahead, not behind or beside', () => {
    const w = field(), t = dummy(w, 'thornling', -3, -2); // at (-6, -12), rushing east
    Object.assign(t, { state: 'rush', atk: 'rush', dx: 1, dz: 0, st: 0.3 }); // 4.2 m left + its body
    const cov = (x: number, z: number) => (w.auto as unknown as { covered(w: NinjaWorld, x: number, z: number): boolean }).covered(w, x, z);
    expect(cov(-3, -12)).toBe(true);
    expect(cov(-1.5, -12.5)).toBe(true);
    expect(cov(-3, -14)).toBe(false); // 2 m to the side: outside the 1.84 m band and the body
    expect(cov(-8, -12)).toBe(false); // behind it
    expect(cov(0, -12)).toBe(false); // past where the rush ends
    t.state = 'recover'; expect(cov(-3, -12)).toBe(false);
  });
  it('after a kill it goes on to the next target and never walks back to where it was switched on (DES-025 §9)', () => {
    const w = field(), b = dummy(w, 'puffcap', 0, -3, { hp: 20 }), c = dummy(w, 'puffcap', 0, -14);
    let back = 0, z = w.player.z, killed = -1;
    const ev = run(w, 500, on(), () => { if (killed < 0 && !b.alive) killed = w.tick; if (killed >= 0 && w.player.z > z + 1e-9) back++; z = w.player.z; });
    expect(killed).toBeGreaterThan(0);
    expect(back).toBe(0);
    expect(ev.some((e) => e.t === 'hit' && e.byPlayer && e.target === c.id)).toBe(true);
  });
  it('with nothing left it stands where it is; the radius is measured from the player, not from the start (DES-025 §9)', () => {
    const near = (hall: boolean) => ({ ...quantize(0, 0, 0), auto: packAuto({ ...defaultAuto(), enabled: true, hall, radius: 8, skills: [true, true, false] }) });
    const w = field(), far = dummy(w, 'puffcap', 0, -8.01);
    const ev = run(w, 90, near(false));
    expect(starts(ev)).toEqual([]);
    expect([w.player.x, w.player.z]).toEqual([-3, -10]);
    for (let i = 0; i < 10; i++) w.step(quantize(0, -1, 0)); // the player walks 1.7 m towards it by hand
    const p0 = w.player.z;
    const ev2 = run(w, 200, quantize(0, 0, 0));
    expect(ev2.some((e) => e.t === 'hit' && e.byPlayer && e.target === far.id)).toBe(true);
    expect(p0).toBeLessThan(-11);
    const edge = field(); dummy(edge, 'puffcap', 0, -8); // exactly 8.00 m: inside
    expect(run(edge, 200, near(false)).some((e) => e.t === 'hit' && e.byPlayer)).toBe(true);
  });
  it('the player presses and wins: slot 3 by hand works while Auto is on', () => {
    const w = field(); dummy(w, 'puffcap', 0, -8);
    run(w, 3);
    const ev = w.step(quantize(0, 0, BTN.SKILL3));
    expect(starts([...ev])).toEqual(['chime_storm']);
    expect(w.auto.s.enabled).toBe(true);
  });
});

/** Multiplies every number reachable from `roots` (each object once); returns the undo. */
function scaleNumbers(roots: object[], k: number): () => void {
  const undo: (() => void)[] = [], seen = new Set<object>();
  const walk = (o: Record<string, unknown>) => {
    if (seen.has(o)) return; seen.add(o);
    for (const key of Object.keys(o)) {
      const v = o[key];
      if (typeof v === 'number') { o[key] = v * k; undo.push(() => { o[key] = v; }); }
      else if (v && typeof v === 'object') walk(v as Record<string, unknown>);
    }
  };
  for (const r of roots) walk(r as Record<string, unknown>);
  return () => { for (const u of undo.reverse()) u(); };
}

describe('the ninja reads only its own tables (team A review, round 1)', () => {
  const trace = (w: NinjaWorld, inputs: Iterable<TickInput>) => {
    const t: string[] = [];
    for (const i of inputs) { t.push(JSON.stringify(w.step(i)), JSON.stringify([w.player.x, w.player.z, w.player.hp, w.ns.meter, w.ns.mark])); if (w.finished) break; }
    return t;
  };
  const autoInputs = function* () {
    yield { ...quantize(0, 0, 0), auto: packAuto({ ...defaultAuto(), enabled: true, hall: true, skills: [true, true, true] }) };
    for (let i = 1; i < 30 * 60; i++) yield quantize(0, 0, 0);
  };
  it('changing every Wayfarer number (and the shared enemy table) changes nothing in a ninja game, Auto included', () => {
    const recorded = botRun(2).log.data;
    const play = () => [
      ...trace(createWorld(3, undefined, NINJA_RULESET) as NinjaWorld, autoInputs()),
      ...trace(createWorld(2, { dodgeCdTicks: 17, start: 'normal' }, NINJA_RULESET) as NinjaWorld, InputLog.iterate(recorded)),
    ];
    const base = play();
    const undo = scaleNumbers([PLAYER, SKILLS, ULT, ENEMIES], 3);
    let changed: string[];
    try { changed = play(); } finally { undo(); }
    expect(changed.length).toBe(base.length);
    expect(changed.findIndex((s, i) => s !== base[i])).toBe(-1);
    expect(play()).toEqual(base);
  });
});

describe('server: ninja-roam-1 is in review', () => {
  let base = '';
  beforeAll(async () => { await new Promise<void>((r) => server.listen(0, r)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`; });
  afterAll(() => { server.close(); delete process.env.SYNES_REVIEW_RULESETS; });
  const post = (p: string, b: unknown) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then(async (r) => ({ status: r.status, body: await r.json() }));

  it('refuses to start it unless the server runs in review mode', async () => {
    delete process.env.SYNES_REVIEW_RULESETS;
    const r = await post('/api/run/start', { rulesetVersion: NINJA_RULESET });
    expect([r.status, r.body.error]).toEqual([422, 'ruleset-in-review']);
  });
  it('in review mode it replays the run and gives no reward', async () => {
    process.env.SYNES_REVIEW_RULESETS = '1';
    const { status, body: start } = await post('/api/run/start', { rulesetVersion: NINJA_RULESET, tuningHash: tuningHash(NINJA_RULESET) });
    expect(status).toBe(200);
    expect(start.rulesetVersion).toBe(NINJA_RULESET);
    const fin = await post('/api/run/finish', { runId: start.runId, rulesetVersion: NINJA_RULESET, log: [30, 0, 0, 0] });
    expect(fin.status).toBe(200);
    expect(fin.body).toMatchObject({ verified: true, review: true, reward: null, rulesetVersion: NINJA_RULESET });
    expect(fin.body.summary.ticks).toBe(30);
  });
  it('the Wayfarer dodge-cooldown variant and a stale tuning hash are refused', async () => {
    process.env.SYNES_REVIEW_RULESETS = '1';
    expect((await post('/api/run/start', { rulesetVersion: NINJA_RULESET, variant: { dodgeCdTicks: 26 } })).body.error).toBe('bad-variant');
    expect((await post('/api/run/start', { rulesetVersion: NINJA_RULESET, tuningHash: tuningHash('roam-1') })).body.error).toBe('tuning-mismatch');
  });
  it('the Wayfarer rulesets are unchanged: still rewarded', async () => {
    const { body: start } = await post('/api/run/start', { rulesetVersion: 'roam-1' });
    const fin = await post('/api/run/finish', { runId: start.runId, log: [30, 0, 0, 0] });
    expect(fin.status).toBe(200);
    expect(fin.body.review).toBeUndefined();
    expect(fin.body.reward).toMatchObject({ gold: 0 });
  });
});
