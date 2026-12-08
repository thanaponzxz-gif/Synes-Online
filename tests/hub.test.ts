// DES-050 hub (team A, owner approved 2026-12-07): the route table matches the levels and the design's numbers, the walk stays in the
// camp and out of its props, a warp's card opens once per approach, and the progress marks are display-only, kept apart per mode and
// survive damaged storage.
import { describe, expect, it } from 'vitest';
import { STAGES, CAMP_LUMEN as HUB, TOWN_ID, townOf, stage, stageKeyOf, destLabel, nextStage, parseDest, STAGE_KEYS } from '../src/hub/route.ts';
import { townColliders, walkStep as walk, GateTrigger as Trigger, nearShop as nearShopOf, type Circle } from '../src/hub/walk.ts';
import { HubProgress, parseHubSave, HUB_KEY, HUB_OFFLINE_LABEL } from '../src/hub/progress.ts';
import { NINJA_HUNT_LEVEL } from '../shared/data/ninjaStage.ts';
import { NINJA_STAGE2_FROST_LEVEL } from '../shared/data/ninjaStage2.ts';
import { NINJA_WINDLEAF_LEVEL } from '../shared/data/ninjaWindleaf.ts';
import { AXIS } from '../shared/sim/input.ts';
import { stageLabel } from '../src/ui/titleV2.ts';

const RESERVED = [0xff7a1a, 0xff3355];
// the camp town (CAMP_LUMEN) bound into the town-generic helpers
const WARPS = HUB.warps, gateOf = (k: string) => WARPS.find((w) => w.key === k)!;
const hubColliders = (obs: readonly { x: number; z: number; r: number }[]) => townColliders(obs, HUB.area);
const walkStep = (x: number, z: number, fx: number, fz: number, mx: number, mz: number, dt: number, cols: readonly Circle[], pr: number) => walk(x, z, fx, fz, mx, mz, dt, cols, pr, HUB.area, HUB.speed);
class GateTrigger extends Trigger { constructor(g: readonly { x: number; z: number }[]) { super(g, HUB.enterR, HUB.rearmR); } }
const nearShop = (x: number, z: number) => nearShopOf(HUB, x, z);

describe('DES-050 route table', () => {
  it('three warps with the design spots, rulesets and level names; wind-leaf has no number', () => {
    expect(STAGES.map((s) => [s.key, s.ruleset, gateOf(s.key).x, gateOf(s.key).z])).toEqual([
      ['meadow', 'ninja-roam-2', -4, -4], ['frost', 'ninja-stage2-2', 0, -5.5], ['windleaf', 'ninja-windleaf-1', 4.5, -3.5],
    ]);
    expect(stage('meadow')!.th).toBe(NINJA_HUNT_LEVEL.nameTh);
    expect(stage('frost')!.th).toBe(NINJA_STAGE2_FROST_LEVEL.nameTh);
    expect(stage('windleaf')!.th).toBe(NINJA_WINDLEAF_LEVEL.nameTh);
    expect(stage('windleaf')!.no).toBe('');
    // the loading screen shows the same numbers / names as the game's own labels
    for (const s of STAGES) expect(destLabel(s.key)).toEqual(stageLabel(s.ruleset));
  });
  it('the hub label is "เมือง · แคมป์ลูเมน", never the stage 1 fallback', () => {
    expect(destLabel('hub')).toEqual({ no: 'เมือง', name: 'แคมป์ลูเมน' });
    expect(destLabel('hub').no).not.toBe('ด่าน 1');
  });
  it('palette only: lumen / violet / gold, never a reserved warning colour', () => {
    expect(STAGES.map((s) => s.colour)).toEqual([0x5cf2e6, 0xa78bfa, 0xffc857]);
    for (const s of STAGES) { expect(RESERVED).not.toContain(s.colour); expect(parseInt(s.css.slice(1), 16)).toBe(s.colour); }
  });
  it('glyphs differ (colour is never the only cue)', () => { expect(new Set(STAGES.map((s) => s.glyph)).size).toBe(3); });
  it('stage keys are fixed and map from rulesets (the old stage 1 ruleset counts as the meadow)', () => {
    expect(STAGE_KEYS).toEqual(['meadow', 'frost', 'windleaf']);
    expect(stageKeyOf('ninja-roam-1')).toBe('meadow');
    expect(stageKeyOf('ninja-stage2-2')).toBe('frost');
    expect(stageKeyOf('ninja-stage3-1')).toBeNull();
  });
  it('demo route meadow -> frost -> windleaf -> end', () => {
    expect(nextStage('meadow')).toBe('frost'); expect(nextStage('frost')).toBe('windleaf'); expect(nextStage('windleaf')).toBeNull();
  });
  it('"back to town" is one id: the town config, not camp coordinates (a city scene takes over by naming its own)', () => {
    expect(townOf()).toBe(townOf(TOWN_ID)); expect(townOf().id).toBe('camp-lumen');
    expect(townOf('no-such-town')).toBe(HUB);
    expect(HUB.area).toEqual({ x: 0, z: 0, r: 8 }); expect(HUB.spawn).toEqual({ x: 0, z: 1.5 }); expect(HUB.shop).toEqual({ x: 2.6, z: -4.2, r: 1.5 });
    expect(HUB.speed).toBe(4); expect([HUB.enterR, HUB.rearmR, HUB.gateW, HUB.gateH]).toEqual([1, 1.5, 1.4, 2.2]);
    expect(new Set(WARPS.map((w) => w.key))).toEqual(new Set(STAGE_KEYS));
    const city = { ...HUB, id: 'city', label: { no: 'เมือง', name: 'นครทดสอบ' } };
    expect(destLabel('hub', city)).toEqual({ no: 'เมือง', name: 'นครทดสอบ' });
  });
  it('only the four destinations pass a travel request', () => {
    for (const d of ['hub', 'meadow', 'frost', 'windleaf']) expect(parseDest(d)).toBe(d);
    for (const d of ['town', 'stage2', '', null, 2, { to: 'hub' }]) expect(parseDest(d)).toBeNull();
  });
  it('every warp frame sits inside the camp, apart from the others, and not on a camp prop', () => {
    const cols = hubColliders(NINJA_HUNT_LEVEL.obstacles);
    for (const s of WARPS) {
      expect(Math.hypot(s.x - HUB.area.x, s.z - HUB.area.z) + HUB.gateW / 2).toBeLessThan(HUB.area.r);
      for (const t of WARPS) if (t !== s) expect(Math.hypot(s.x - t.x, s.z - t.z)).toBeGreaterThan(2 * HUB.rearmR);
      // the frame's opening (the enter circle) is free of collision: the hero can reach its centre
      for (const c of cols) expect(Math.hypot(s.x - c.x, s.z - c.z)).toBeGreaterThan(c.r + 0.42);
    }
  });
});

describe('hub walk', () => {
  const cols = hubColliders(NINJA_HUNT_LEVEL.obstacles);
  const pr = 0.42, dt = 1 / 30;
  it('copies only the camp\'s colliders (tent, fire, signpost, posts, ...) and leaves the level data alone', () => {
    const before = JSON.stringify(NINJA_HUNT_LEVEL.obstacles);
    expect(cols.length).toBeGreaterThan(5);
    for (const c of cols) expect(Math.hypot(c.x, c.z) - c.r).toBeLessThan(HUB.area.r);
    expect(cols.some((c) => c.x === -3.6 && c.z === -1.2)).toBe(true); // the main tent
    cols[0].x += 99; expect(JSON.stringify(NINJA_HUNT_LEVEL.obstacles)).toBe(before);
  });
  it('4 m/s with the stick full; stands in the dead zone and keeps its facing', () => {
    const w = walkStep(0, 1.5, 0, 1, AXIS, 0, dt, [], pr);
    expect(w.x).toBeCloseTo(4 * dt, 6); expect(w.fx).toBe(1);
    const s = walkStep(1, 1, 0.6, 0.8, 2, 1, dt, [], pr);
    expect([s.x, s.z, s.fx, s.fz]).toEqual([1, 1, 0.6, 0.8]);
  });
  it('never leaves the camp disc, and says so at the edge', () => {
    let x = 0, z = 1.5, edge = false;
    for (let i = 0; i < 300; i++) { const w = walkStep(x, z, 0, 1, 0, AXIS, dt, cols, pr); x = w.x; z = w.z; edge ||= w.edge; }
    expect(Math.hypot(x, z)).toBeLessThanOrEqual(HUB.area.r - pr + 1e-9); expect(edge).toBe(true);
  });
  it('never walks into a camp prop (walking at the tent from every side)', () => {
    const tent = cols.find((c) => c.x === -3.6 && c.z === -1.2)!;
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2; let x = tent.x + Math.cos(ang) * 4, z = tent.z + Math.sin(ang) * 4;
      if (Math.hypot(x, z) > HUB.area.r - pr) continue;
      for (let i = 0; i < 90; i++) { const w = walkStep(x, z, 0, 1, Math.round(-Math.cos(ang) * AXIS), Math.round(-Math.sin(ang) * AXIS), dt, cols, pr); x = w.x; z = w.z; }
      for (const c of cols) expect(Math.hypot(x - c.x, z - c.z)).toBeGreaterThanOrEqual(c.r + pr - 1e-6);
    }
  });
  it('each warp can be reached from the spawn by walking straight at it', () => {
    for (const s of WARPS) {
      let x = HUB.spawn.x, z = HUB.spawn.z; const trig = new GateTrigger([s]); let opened = false;
      for (let i = 0; i < 200 && !opened; i++) {
        const dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz) || 1;
        const w = walkStep(x, z, 0, 1, Math.round((dx / d) * AXIS), Math.round((dz / d) * AXIS), dt, cols, pr); x = w.x; z = w.z;
        opened = trig.check(x, z) === 0;
      }
      expect(opened, s.key).toBe(true);
    }
  });
});

describe('warp trigger', () => {
  const gates = WARPS;
  it('opens once on entering 1.0 m, not again until the hero has left 1.5 m', () => {
    const t = new GateTrigger(gates);
    expect(t.check(0, 1.5)).toBe(-1);
    expect(t.check(-4, -3.1)).toBe(0);           // 0.9 m from the meadow frame
    expect(t.check(-4, -3.1)).toBe(-1);          // standing there: no second card
    expect(t.check(-4, -2.7)).toBe(-1);          // 1.3 m: still shut
    expect(t.check(-4, -2.4)).toBe(-1);          // 1.6 m: armed again
    expect(t.check(-4, -3.2)).toBe(0);
  });
  it('arriving inside a frame does not open its card', () => {
    const t = new GateTrigger(gates); t.reset(0, -5.5);
    expect(t.check(0, -5.5)).toBe(-1);
    expect(t.check(-4, -4)).toBe(0); // the others are open
  });
  it('the supply point is the old signpost, 1.5 m', () => {
    expect(nearShop(2.6, -4.2 + 1.4)).toBe(true); expect(nearShop(2.6, -4.2 + 1.6)).toBe(false);
  });
});

class MemStore { m = new Map<string, string>(); fail = false;
  getItem(k: string) { if (this.fail) throw new Error('denied'); return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { if (this.fail) throw new Error('denied'); this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); } }

describe('hub progress (display only)', () => {
  it('offline: a win marks the stage, kept in this browser under synes.offlineHub', () => {
    const st = new MemStore(), p = new HubProgress('offline', st);
    p.markCleared('frost'); p.setLast('frost');
    expect(JSON.parse(st.m.get(HUB_KEY)!)).toEqual({ v: 1, cleared: ['frost'], lastStage: 'frost' });
    const again = new HubProgress('offline', st);
    expect(again.cleared('frost')).toBe(true); expect(again.cleared('meadow')).toBe(false); expect(again.last).toBe('frost');
    expect(again.label()).toBe(HUB_OFFLINE_LABEL);
  });
  it('holds no loot / gold / EXP: only cleared keys and the last stage', () => {
    const st = new MemStore(), p = new HubProgress('offline', st); p.markCleared('meadow');
    expect(Object.keys(JSON.parse(st.m.get(HUB_KEY)!)).sort()).toEqual(['cleared', 'lastStage', 'v']);
  });
  it('online: never writes the trial record, and a local record does not count', () => {
    const st = new MemStore(); st.m.set(HUB_KEY, JSON.stringify({ v: 1, cleared: ['meadow', 'frost', 'windleaf'], lastStage: 'meadow' }));
    const p = new HubProgress('online', st);
    expect(p.cleared('meadow')).toBe(false);
    p.markCleared('frost'); p.setLast('frost');
    expect(p.cleared('frost')).toBe(false);
    expect(JSON.parse(st.m.get(HUB_KEY)!).cleared).toEqual(['meadow', 'frost', 'windleaf']); // untouched
    p.fromServer(['windleaf', 'bogus']); expect(p.cleared('windleaf')).toBe(true);
    expect(p.label()).toBe('');
  });
  it('damaged or another version: a new record, said once, nothing else touched', () => {
    for (const raw of ['{oops', JSON.stringify({ v: 2, cleared: [] }), JSON.stringify({ v: 1, cleared: ['stage9'], lastStage: null })]) {
      expect(parseHubSave(raw).damaged).toBe(true);
      const st = new MemStore(); st.m.set(HUB_KEY, raw); st.m.set('synes.offlineVault', 'VAULT');
      const p = new HubProgress('offline', st);
      expect(p.takeNotice()).toMatch(/อ่านไม่ได้/); expect(p.takeNotice()).toBeNull();
      expect(p.cleared('meadow')).toBe(false); expect(st.m.get('synes.offlineVault')).toBe('VAULT');
    }
    expect(parseHubSave(null).damaged).toBe(false);
  });
  it('no storage: kept in memory and says the page will forget', () => {
    const st = new MemStore(); st.fail = true;
    const p = new HubProgress('offline', st); p.markCleared('meadow');
    expect(p.cleared('meadow')).toBe(true); expect(p.persistent).toBe(false); expect(p.label()).toMatch(/ปิดหน้าแล้วหาย/);
  });
  it('clearing the trial vault clears the trial hub record', () => {
    const st = new MemStore(), p = new HubProgress('offline', st); p.markCleared('meadow');
    p.clear(); expect(st.m.has(HUB_KEY)).toBe(false); expect(p.cleared('meadow')).toBe(false);
  });
});
