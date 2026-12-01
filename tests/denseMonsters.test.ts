// Owner 2026-12-01 "ตอนนี้มอนสุ่มเกินไป ต้องการกรุ้ปตัวที่เหมือนกัน 3 ตัวต่อกลุ่ม และมีระยะห่างระหว่างกลุ่ม": the extra monsters of an
// offline Seyrin run (src/exp/denseMonsters.ts) on the real ninja stage.
import { describe, it, expect } from 'vitest';
import { createWorld } from '../shared/sim/createWorld.ts';
import { NINJA_RULESET } from '../shared/sim/ruleset.ts';
import { addDense, denseLayout, GROUP } from '../src/exp/denseMonsters.ts';

const fresh = () => createWorld(1234, undefined, NINJA_RULESET);

describe('monster groups of the meadows', () => {
  it.each([1, 2, 3])('level %i: every group is 3 of one kind, whole, on the meadow, off the scenery', (lv) => {
    const w = fresh(), before = w.actors.length, { added, groups } = addDense(w, lv);
    expect(added).toBe(groups * GROUP.size);
    expect(w.actors.length - before).toBe(added);
    const by = new Map<string, typeof w.actors>();
    for (const a of w.actors.slice(before)) by.set(a.group, [...(by.get(a.group) ?? []), a]);
    expect(by.size).toBe(groups);
    for (const [name, list] of by) {
      expect(list.length, name).toBe(3);
      expect(new Set(list.map((a) => a.kind)).size, name).toBe(1);
      for (const a of list) {
        for (const o of w.level.obstacles) expect(Math.hypot(o.x - a.x, o.z - a.z), `${name} on ${o.kind}`).toBeGreaterThan(o.r + a.r);
        const meadow = w.level.walkable.find((s) => s.id === name.split('-')[1]);
        expect(meadow?.type).toBe('circle');
        if (meadow?.type === 'circle') expect(Math.hypot(meadow.x - a.x, meadow.z - a.z), name).toBeLessThanOrEqual(meadow.r - a.r);
      }
      // a group stands together: members about 2 m apart, never on top of each other
      for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) {
        const d = Math.hypot(list[i].x - list[j].x, list[i].z - list[j].z);
        expect(d, name).toBeGreaterThan(list[i].r + list[j].r + 0.5);
        expect(d, name).toBeLessThan(2.5);
      }
    }
  });
  it.each([1, 2, 3])('level %i: groups stand at least 8 m apart, and 8 m from the enemies the level places', (lv) => {
    const w = fresh(), gs = denseLayout(w, lv);
    for (let i = 0; i < gs.length; i++) {
      for (let j = i + 1; j < gs.length; j++) expect(Math.hypot(gs[i].x - gs[j].x, gs[i].z - gs[j].z), `${gs[i].name} / ${gs[j].name}`).toBeGreaterThanOrEqual(GROUP.gap - 0.01);
      for (const s of w.level.spawns) expect(Math.hypot(gs[i].x - s.x, gs[i].z - s.z), gs[i].name).toBeGreaterThanOrEqual(GROUP.gap - 0.01);
    }
  });
  it('the default (level 2) has no more monsters than the 12 pairs before, mostly puffcaps, the same on every run', () => {
    const a = denseLayout(fresh(), 2), b = denseLayout(createWorld(99, undefined, NINJA_RULESET), 2);
    expect(a).toEqual(b);
    expect(a.length * GROUP.size).toBeLessThanOrEqual(24);
    expect(a.length).toBeGreaterThanOrEqual(6);
    expect(a.filter((g) => g.kind === 'thornling').length).toBeLessThanOrEqual(1);
    expect(denseLayout(fresh(), 1).length).toBeLessThan(a.length);
    expect(denseLayout(fresh(), 3).length).toBeGreaterThan(a.length);
  });
});

describe('one look per group (monlib.ts)', () => {
  it('the three of a group draw as one species; groups differ; an enemy with no group keeps its old pick', async () => {
    const { speciesIndex } = await import('../src/render/monlib.ts');
    const w = fresh(), before = w.actors.length;
    addDense(w, 2);
    for (const n of [13, 16, 19]) {
      const looks = new Map<string, Set<number>>();
      for (const a of w.actors.slice(before)) looks.set(a.group, (looks.get(a.group) ?? new Set()).add(speciesIndex(n, a.id, a.group, a.kind)));
      for (const [g, s] of looks) expect(s.size, `${g} with ${n} species`).toBe(1);
      expect(new Set([...looks.values()].map((s) => [...s][0])).size, `${n} species`).toBeGreaterThanOrEqual(4);
    }
    for (const id of [1, 7, 42]) expect(speciesIndex(19, id)).toBe(((Math.imul(id ^ 0x9e3779b1, 0x85ebca6b) >>> 0) >>> 8) % 19);
    expect(speciesIndex(0, 1, 'g')).toBe(-1);
  });
  it('no two groups share a species while one is unused, a group keeps its species, and the picks repeat run to run', async () => {
    const { GroupLooks } = await import('../src/render/monlib.ts');
    const run = () => {
      const w = fresh(), L = new GroupLooks(), out = new Map<string, number>();
      addDense(w, 3);
      for (const a of w.actors) if (a.kind === 'puffcap' || a.kind === 'thornling') out.set(`${a.group}/${a.kind}`, L.pick(19, a.id, a.group, a.kind));
      // the same group again (a new round): the same species
      for (const a of w.actors) if (a.kind === 'puffcap' || a.kind === 'thornling') expect(L.pick(19, a.id + 1000, a.group, a.kind)).toBe(out.get(`${a.group}/${a.kind}`));
      return out;
    };
    const a = run();
    expect(a.size).toBeLessThanOrEqual(19);
    expect(new Set(a.values()).size).toBe(a.size);
    expect([...run()]).toEqual([...a]);
    const few = new GroupLooks(), picks = ['a', 'b', 'c', 'd'].map((g) => few.pick(3, 1, g, 'puffcap'));
    expect(new Set(picks.slice(0, 3)).size).toBe(3); // three species, three groups: all different; the fourth shares
    expect(picks[3]).toBeGreaterThanOrEqual(0);
  });
});
