import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import defs from './fireBolt.defs.json';
import { FIELD, OBSTACLES, DUMMIES } from './config.js';
import { aimDir, createField, fallbackSet, heroXZ, pickTarget, stepField } from './logic.js';
import { makeDirector, toEvents } from './vfxBridge';
import type { FxRequest } from './vfxBridge';
import { validateSet } from '../hero/logic.js';

const set = fallbackSet();
const NONE = { x: 0, y: 0, cast: false };
const CAST = { x: 0, y: 0, cast: true };
const EAST = { x: 1, y: 0, cast: false };

/** field with the obstacles removed and the dummies placed exactly where the test needs them (hero at 0,0 facing east after a turn) */
function open(dummies: [number, number][] = [[4, 0]]) {
  const f = createField();
  f.obstacles = [];
  f.dummies = dummies.map(([x, z], i) => ({ id: i, x, z, hp: FIELD.DUMMY_HP, alive: true, flash: 0, respawnAt: 0 }));
  // face east: turn takes ticks, then stop
  for (let i = 0; i < 6; i++) stepField(f, EAST, set);
  f.hero.pos = [0, 0]; f.hero.drawPos = [0, 0];
  for (let i = 0; i < 2; i++) stepField(f, NONE, set);
  return f;
}
const run = (f: ReturnType<typeof createField>, n: number, input = NONE) => { const out: FxRequest[] = []; for (let i = 0; i < n; i++) out.push(...stepField(f, input, set)); return out; };

describe('field test values', () => {
  it('fallback hero set is a valid sandbox set', () => expect(validateSet(set)).toEqual([]));
  it('3 dummies and obstacles start apart from the hero', () => {
    expect(DUMMIES.length).toBe(3);
    for (const [x, z, r] of OBSTACLES) expect(Math.hypot(x, z)).toBeGreaterThan(r + FIELD.HERO_RADIUS);
  });
});

describe('aim selection', () => {
  const ds = (list: [number, number][]) => list.map(([x, z], i) => ({ id: i, x, z, hp: 100, alive: true }));
  it('picks the nearest dummy in front', () => {
    expect(pickTarget([0, 0], [1, 0], ds([[6, 0], [3, 1], [-2, 0]]))!.id).toBe(1);
  });
  it('ignores dummies behind, outside the cone, out of range and dead', () => {
    const list = ds([[-3, 0], [1, 6], [20, 0], [5, 0]]);
    list[3].alive = false;
    expect(pickTarget([0, 0], [1, 0], list)).toBeNull();
  });
  it('no target: the bolt goes along the facing direction', () => {
    expect(aimDir([0, 0], [0, -1], ds([[5, 0]]))).toEqual({ dir: [0, -1], target: null });
  });
  it('target: unit vector towards it (not snapped to the 8 directions)', () => {
    const a = aimDir([0, 0], [1, 0], ds([[4, 1.5]]));
    expect(Math.hypot(a.dir[0], a.dir[1])).toBeCloseTo(1, 9);
    expect(a.dir[1]).toBeGreaterThan(0);
  });
  it('tie on distance picks the lower id', () => {
    expect(pickTarget([0, 0], [1, 0], ds([[3, 1], [3, -1]]))!.id).toBe(0);
  });
});

describe('cast and Fire Bolt', () => {
  it('releases on tick 3 of the cast, once', () => {
    const f = open();
    const start = f.tick + 1;
    const fx = run(f, 1, CAST);
    expect(fx.map((r) => r.actionId + ':' + r.kind)).toEqual(['fire_bolt:start']);
    run(f, FIELD.RELEASE_TICK - 1);
    expect(f.bolts).toHaveLength(0);
    const first = run(f, 1);
    expect(f.bolts).toHaveLength(1); // exactly one bolt, the very tick the cast releases
    const rest = [...first, ...run(f, 12)];
    const rel = rest.filter((r) => r.actionId === 'fire_bolt' && r.kind === 'pulse');
    expect(rel).toHaveLength(1);
    expect(rel[0].tick).toBe(start + FIELD.RELEASE_TICK);
    expect(f.stats.releases).toBe(1);
  });
  it('bolt flies east and hits the dummy: damage, flash, number, hit stop', () => {
    const f = open();
    run(f, 1, CAST);
    let hitTick = -1, flashSeen = 0;
    for (let i = 0; i < 40 && hitTick < 0; i++) {
      const fx = stepField(f, NONE, set);
      if (fx.some((r) => r.actionId === 'fire_bolt_hit')) hitTick = f.tick;
    }
    expect(hitTick).toBeGreaterThan(0);
    const d = f.dummies[0];
    expect(d.hp).toBe(FIELD.DUMMY_HP - FIELD.DAMAGE);
    expect(d.flash).toBe(FIELD.FLASH_TICKS);
    flashSeen = d.flash;
    expect(flashSeen).toBeGreaterThan(0);
    expect(f.numbers).toHaveLength(1);
    expect(f.numbers[0].value).toBe(FIELD.DAMAGE);
    expect(f.hitStop).toBe(FIELD.HIT_STOP_TICKS);
    expect(f.stats.hits).toBe(1);
  });
  it('hit stop freezes the world but not time-based effects', () => {
    const f = open();
    run(f, 1, CAST);
    while (f.hitStop === 0) stepField(f, NONE, set);
    const heroBefore = [...f.hero.pos], castT = f.cast ? f.cast.t : -1, tick = f.tick, numAge = f.numbers[0].age;
    const fx = stepField(f, { x: 1, y: 0, cast: false }, set);
    expect(fx).toHaveLength(0);
    expect(f.hero.pos).toEqual(heroBefore);
    expect(f.cast ? f.cast.t : -1).toBe(castT);
    expect(f.tick).toBe(tick + 1); // the clock (and so the VFX) keeps running
    expect(f.numbers[0].age).toBe(numAge + 1);
    expect(f.hitStop).toBe(FIELD.HIT_STOP_TICKS - 1);
    run(f, FIELD.HIT_STOP_TICKS - 1);
    expect(f.hitStop).toBe(0);
  });
  it('a bolt with no target flies the range and fizzles (no damage)', () => {
    const f = open([[-6, 8]]);
    run(f, 1, CAST);
    run(f, 60);
    expect(f.stats.fizzles).toBe(1);
    expect(f.stats.hits).toBe(0);
    expect(f.bolts).toHaveLength(0);
  });
  it('an obstacle stops the bolt', () => {
    const f = open([[8, 0]]);
    f.obstacles = [{ x: 3, z: 0, r: 0.5, kind: 'rock' }];
    run(f, 1, CAST);
    run(f, 40);
    expect(f.stats.fizzles).toBe(1);
    expect(f.dummies[0].hp).toBe(FIELD.DUMMY_HP);
  });
  it('cooldown blocks an immediate second cast', () => {
    const f = open();
    run(f, 1, CAST);
    run(f, FIELD.RELEASE_TICK);
    expect(f.cooldown).toBeGreaterThan(0);
    f.cast = null; // pose over (placeholder length is longer than the test needs)
    run(f, 1, CAST);
    expect(f.stats.casts).toBe(1);
  });
});

describe('cancel by moving', () => {
  it('moving before the release cancels: no bolt, a cancel event, no cooldown', () => {
    const f = open();
    run(f, 1, CAST);
    run(f, 1);
    const fx = stepField(f, EAST, set);
    expect(fx.some((r) => r.actionId === 'fire_bolt' && r.kind === 'cancel')).toBe(true);
    expect(f.cast).toBeNull();
    run(f, 20);
    expect(f.stats.releases).toBe(0);
    expect(f.bolts).toHaveLength(0);
    expect(f.cooldown).toBe(0);
    expect(f.stats.cancels).toBe(1);
  });
  it('moving after the release keeps the bolt and frees the hero', () => {
    const f = open();
    run(f, 1, CAST);
    run(f, FIELD.RELEASE_TICK);
    expect(f.stats.releases).toBe(1);
    stepField(f, { x: 0, y: 1, cast: false }, set);
    expect(f.cast).toBeNull();
    expect(f.stats.cancels).toBe(0);
    expect(f.bolts.length + f.stats.hits + f.stats.fizzles).toBeGreaterThan(0);
  });
  it('cast pressed while the stick is held does not start a cast (no flash, no cancel)', () => {
    const f = open();
    const fx = stepField(f, { x: 1, y: 0, cast: true }, set);
    expect(f.cast).toBeNull();
    expect(f.stats.casts).toBe(0);
    expect(f.stats.cancels).toBe(0);
    expect(fx.filter((r) => r.actionId === 'fire_bolt')).toEqual([]);
    // casting then moving still cancels
    const g = open();
    run(g, 1, CAST);
    stepField(g, { x: 1, y: 0, cast: true }, set);
    expect(g.stats.cancels).toBe(1);
    expect(g.cast).toBeNull();
    expect(g.stats.casts).toBe(1); // the pressed cast in the moving tick did not start a new one
  });
  it('a cast clip shorter than the release tick still releases before the cast ends', () => {
    const f = open();
    const short = { ...set, clips: { ...set.clips, cast: { loop: false, dirs: Object.fromEntries(['S','SE','E','NE','N','NW','W','SW'].map((d) => [d, { sheet: 'x.png', frames: [{ id: 'c', x: 0, y: 0, w: 1, h: 1, px: 0, py: 0, hold: 1 }] }])) } } };
    stepField(f, CAST, short);
    expect(f.cast!.len).toBeGreaterThanOrEqual(FIELD.RELEASE_TICK + 1);
    for (let i = 0; i < FIELD.RELEASE_TICK; i++) stepField(f, NONE, short);
    expect(f.stats.releases).toBe(1);
  });
  it('the cast pose locks the hero on the spot', () => {
    const f = open();
    run(f, 1, CAST);
    const p = [...f.hero.pos];
    run(f, 2);
    expect(f.hero.pos).toEqual(p);
  });
});

describe('training dummies', () => {
  it('die at 0 HP, come back after 3 s (90 ticks) with full HP', () => {
    const f = open();
    f.dummies[0].hp = FIELD.DAMAGE; // one bolt kills
    run(f, 1, CAST);
    while (f.stats.kills === 0 && f.tick < 400) stepField(f, NONE, set);
    const d = f.dummies[0];
    expect(d.alive).toBe(false);
    expect(d.hp).toBe(0);
    const died = f.tick;
    expect(d.respawnAt).toBe(died + FIELD.RESPAWN_TICKS);
    while (f.tick < died + FIELD.RESPAWN_TICKS - 1) stepField(f, NONE, set);
    expect(d.alive).toBe(false);
    stepField(f, NONE, set);
    expect(d.alive).toBe(true);
    expect(d.hp).toBe(FIELD.DUMMY_HP);
    expect(f.stats.respawns).toBe(1);
  });
  it('a dead dummy is not a target and does not block the hero', () => {
    const f = open([[1.2, 0]]);
    f.dummies[0].alive = false; f.dummies[0].respawnAt = 1e9;
    expect(pickTarget(heroXZ(f), [1, 0], f.dummies)).toBeNull();
    run(f, 40, EAST);
    expect(heroXZ(f)[0]).toBeGreaterThan(1.2);
  });
  it('four bolts kill a 100 HP dummy', () => {
    const f = open();
    for (let k = 0; k < 4; k++) {
      f.cooldown = 0; f.cast = null;
      const before = f.stats.hits;
      run(f, 1, CAST);
      for (let i = 0; i < 60 && f.stats.hits === before; i++) stepField(f, NONE, set);
      run(f, FIELD.HIT_STOP_TICKS + 1);
    }
    expect(f.stats.kills).toBe(1);
  });
});

describe('movement', () => {
  it('obstacles are solid and the field has an edge', () => {
    const f = createField();
    f.dummies = [];
    f.obstacles = [{ x: 2, z: 0, r: 1, kind: 'rock' }];
    for (let i = 0; i < 400; i++) stepField(f, EAST, set);
    const [x] = heroXZ(f);
    expect(x).toBeLessThan(2 - 1 - FIELD.HERO_RADIUS + 0.05);
    f.obstacles = [];
    for (let i = 0; i < 2000; i++) stepField(f, EAST, set);
    expect(heroXZ(f)[0]).toBeLessThanOrEqual(FIELD.HALF[0] + 1e-9);
  });
});

describe('determinism', () => {
  const script = (f: ReturnType<typeof createField>) => {
    const log: FxRequest[] = [];
    for (let i = 0; i < 300; i++) {
      const input = i % 50 === 5 ? CAST : i % 90 > 60 ? { x: 1, y: 0.2, cast: false } : NONE;
      log.push(...stepField(f, input, set));
    }
    return JSON.stringify({ log, d: f.dummies, h: f.hero.pos, s: f.stats });
  };
  it('the same inputs always give the same state and events', () => {
    expect(script(createField())).toBe(script(createField()));
  });
  it('matches a fixed snapshot hash (any logic change must be deliberate)', () => {
    expect(createHash('sha1').update(script(createField())).digest('hex')).toBe('6f94ee4334d2e4b08456ceaa05c5d3004e0e2a87');
  });
});

describe('VFX core integration', () => {
  it('the three definitions validate and use only layers 1, 2, 4 with fire-palette tints (no warning colours)', () => {
    const d = makeDirector(defs);
    expect(d).toBeTruthy();
    const FORBIDDEN = [0xff7a1a, 0xff3355];
    for (const def of defs as { components: { tint: number; layer: number }[] }[]) {
      for (const c of def.components) {
        expect(FORBIDDEN).not.toContain(c.tint);
        expect([1, 2, 4]).toContain(c.layer);
      }
    }
  });
  it('a cast draws charge, muzzle, bolt head and impact from events; nothing from the future; replay is identical', () => {
    const f = open();
    const reqs: FxRequest[] = [];
    reqs.push(...run(f, 1, CAST));
    for (let i = 0; i < 40; i++) reqs.push(...stepField(f, NONE, set));
    const dir = makeDirector(defs);
    expect(dir.ingest(toEvents(reqs))).toBe(reqs.length);
    const seen = new Set<string>();
    const frames: string[] = [];
    for (let t = 0; t <= f.tick; t++) {
      const items = dir.evaluate(t, 0);
      for (const it of items) { seen.add(it.assetId); expect(it.layer).not.toBe(5); }
      frames.push(JSON.stringify(items.map((i) => [i.id, i.x, i.z, i.opacity])));
    }
    for (const a of ['fb_charge', 'fb_muzzle', 'fb_head', 'fb_tail', 'fb_flash', 'fb_ring', 'fb_scorch']) expect(seen.has(a), a).toBe(true);
    const st = dir.stats();
    expect(st.poolRefused).toBe(0);
    expect(st.poolCoreRefused).toBe(0);
    // replay on a fresh director: identical frames
    const dir2 = makeDirector(defs);
    dir2.ingest(toEvents(reqs));
    for (let t = f.tick; t >= 0; t--) {
      const items = dir2.evaluate(t, 0);
      expect(JSON.stringify(items.map((i) => [i.id, i.x, i.z, i.opacity]))).toBe(frames[t]);
    }
  });
  it('a cancelled cast draws no muzzle flash and no bolt', () => {
    const f = open();
    const reqs: FxRequest[] = [];
    reqs.push(...run(f, 2, CAST));
    reqs.push(...stepField(f, EAST, set));
    reqs.push(...run(f, 20));
    const dir = makeDirector(defs);
    dir.ingest(toEvents(reqs));
    const seen = new Set<string>();
    for (let t = 0; t <= f.tick; t++) for (const it of dir.evaluate(t, 0)) seen.add(it.assetId);
    expect(seen.has('fb_muzzle')).toBe(false);
    expect(seen.has('fb_head')).toBe(false);
  });
});

describe('run and shoot (owner 2026-12-13, opt.runCast) and turning while running (opt.smoothTurn)', () => {
  const opt = { frameStep: true, runCast: true, smoothTurn: true };
  it('a press while running sends one bolt on the release tick and never stops the hero', () => {
    const f = open();
    for (let i = 0; i < 5; i++) stepField(f, EAST, set, opt);
    const x0 = f.hero.pos[0];
    stepField(f, { ...EAST, cast: true }, set, opt);
    expect(f.cast && f.cast.onMove).toBe(true);
    let bolts = 0;
    for (let i = 0; i < FIELD.RELEASE_TICK; i++) { expect(f.stats.releases).toBe(0); stepField(f, EAST, set, opt); expect(f.hero.state).toBe('walk'); }
    bolts = f.stats.releases;
    expect(bolts).toBe(1);
    expect(f.stats.cancels).toBe(0);
    expect(f.hero.pos[0]).toBeGreaterThan(x0);
  });
  it('moving before the release keeps the cast alive instead of cancelling it', () => {
    const f = open();
    stepField(f, CAST, set, opt);
    for (let i = 0; i < FIELD.RELEASE_TICK; i++) stepField(f, EAST, set, opt);
    expect(f.stats.releases).toBe(1);
    expect(f.stats.cancels).toBe(0);
  });
  it('turning round while running never shows the standing state and takes four ticks', () => {
    const f = open();
    for (let i = 0; i < 6; i++) stepField(f, EAST, set, opt);
    const west = { x: -1, y: 0, cast: false }, seen: string[] = [];
    for (let i = 0; i < 4; i++) { stepField(f, west, set, opt); seen.push(f.hero.state); }
    expect(seen).toEqual(['walk', 'walk', 'walk', 'walk']);
    expect(f.hero.facing).toBe(6);
  });
});
