import { describe, expect, it } from 'vitest';
import { BaseAdapter } from '../spike/reborn-s01/renderers/base';
import { buildScene, type SceneFrame } from '../spike/reborn-s01/renderers/scene';
import { dangerFit } from '../spike/reborn-s01/view/projection';
import { extractManifest, extractView } from '../spike/reborn-s01/view/extract';
import { FixedDriver, makeInputLog, makeWorld } from '../spike/reborn-s01/view/driver';
import type { RenderStats, ViewEvent } from '../spike/reborn-s01/view/types';

class FakeAdapter extends BaseAdapter {
  frames: SceneFrame[] = []; cleaned = 0;
  init: () => Promise<void> = () => Promise.resolve();
  protected initGPU(): Promise<void> { return this.init(); }
  protected renderFrame(f: SceneFrame): void { this.frames.push(f); }
  protected resizeGPU(): void {}
  protected disposeGPU(): void { this.cleaned++; }
  stats(): RenderStats { return { ...this.commonStats(), draws: null, backend: 'fake' }; }
}
const options = () => ({ extra: 0, footprints: false });
const camera = () => dangerFit(40, { x0: -8, x1: 8, z0: -8, z1: 8 }, { left: 0, top: 0, width: 900, height: 700 });
describe('S01 adapter contract without a GPU', () => {
  it('consumes duplicate events/ticks once, draws never replay events, run changes clear VFX', async () => {
    const w = makeWorld(), manifest = extractManifest(w), a = new FakeAdapter({} as HTMLCanvasElement, options());
    await a.loadZone(manifest, new AbortController().signal);
    const v = { ...extractView(w, 'r'), tick: 1 };
    const event: ViewEvent = { runId: 'r', tick: 1, ordinal: 4, payload: { type: 'meteor', foot: w.level.start, pulse: 0 } };
    a.applyTick(v, v, [event, event]); a.draw(0, 0, camera());
    const count = () => a.frames.at(-1)!.items.filter(i => i.kind === 'sprite' && i.art === 'meteor').length;
    expect(count()).toBe(3);
    a.applyTick(v, v, [event]); a.draw(1, 0, camera()); expect(count()).toBe(3);
    a.applyTick(v, { ...v, tick: 20 }, []); a.draw(1, 0, camera()); expect(count()).toBe(0);
    a.applyTick(v, { ...v, runId: 'new', tick: 0 }, []); a.draw(1, 0, camera()); expect(count()).toBe(0);
    a.dispose(); a.dispose(); expect(a.cleaned).toBe(1); expect(a.stats().textures).toBe(0);
  });
  it('rejects stale/aborted loads and cleans a GPU that finishes after dispose', async () => {
    const manifest = extractManifest(makeWorld()), a = new FakeAdapter({} as HTMLCanvasElement, options());
    let release!: () => void; a.init = () => new Promise<void>(resolve => { release = resolve; });
    const first = a.loadZone(manifest, new AbortController().signal);
    const second = a.loadZone(manifest, new AbortController().signal);
    const firstCheck = expect(first).rejects.toMatchObject({ name: 'AbortError' });
    release(); await firstCheck; await second;
    const signal = new AbortController(); signal.abort(); await expect(a.loadZone(manifest, signal.signal)).rejects.toMatchObject({ name: 'AbortError' });
    const b = new FakeAdapter({} as HTMLCanvasElement, options());
    b.init = () => new Promise<void>(resolve => { release = resolve; });
    const pending = b.loadZone(manifest, new AbortController().signal), check = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    b.dispose(); release(); await check; expect(b.cleaned).toBe(2);
  });
  it('restores current warnings without historical one-shots and reports frame-local actor rectangles', async () => {
    const w = makeWorld(), original = extractView(w, 'r'), manifest = extractManifest(w);
    const v = { ...original, telegraphs: [{ id: 1, owner: 2, shape: 'circle' as const, foot: w.level.start, direction: { x: 1, z: 0 }, r: 2, w: 1, cos: 0.5,
      remaining: 1, total: 1, area: true, innerRadius: 0, coneInner: 0, red: false, safe: [], exits: [] }] };
    const a = new FakeAdapter({} as HTMLCanvasElement, options());
    await a.loadZone(manifest, new AbortController().signal); a.applyTick(v, v, []); a.draw(1, 0, camera());
    const rect = a.actorRect(v.playerId)!; const foot = a.project(v.actors[0].foot);
    expect(rect.left + rect.width / 2).toBeCloseTo(foot.x); expect(rect.top + rect.height).toBeCloseTo(foot.y);
    expect(a.groundAt(foot).z).toBeCloseTo(v.actors[0].foot.z); expect(a.actorRect(-1)).toBeNull();
    const restored = new FakeAdapter({} as HTMLCanvasElement, options());
    await restored.loadZone(manifest, new AbortController().signal); restored.applyTick(v, v, []); restored.draw(1, 0, camera());
    expect(restored.frames[0].items).toEqual(a.frames[0].items);
    expect(restored.frames[0].items.some(i => i.layer === 5)).toBe(true);
  });
});
describe('S01 fixed log and shared draw list', () => {
  it('keeps sim state identical with no rendering, multiple steps per frame, changed quality/zoom and repeated draws', async () => {
    const log = makeInputLog(180), driver = new FixedDriver(log), baseline = makeWorld();
    const a = new FakeAdapter({} as HTMLCanvasElement, options()); await a.loadZone(extractManifest(baseline), new AbortController().signal);
    const order: number[] = [];
    const consumer = { applyTick: (...args: Parameters<BaseAdapter['applyTick']>) => { order.push(args[1].tick); a.applyTick(...args); } };
    for (let i = 0; i < 20; i++) {
      driver.advance(0.1, consumer);
      for (let j = 0; j < 3; j++) baseline.step(log[i * 3 + j]);
      a.setQuality(i % 2 ? 'high' : 'low'); a.draw(0.5, 0, { ...camera(), k: i % 2 ? 60 : 40 }); a.draw(0.5, 0, camera());
    }
    expect(order).toEqual(Array.from({ length: 60 }, (_, i) => i + 1)); expect(JSON.stringify(driver.world)).toBe(JSON.stringify(baseline));
    expect(makeInputLog(180)).toEqual(log);
  });
  it('the 120-second unchanged Gen-1 run emits pack warnings, Fire Bolt and Meteor Storm events', () => {
    const log = makeInputLog(), w = makeWorld(); let warnings = 0, bolts = 0, meteors = 0;
    for (const input of log) {
      const events = w.step(input); warnings += w.tele.length;
      bolts += events.filter(e => e.t === 'needle-spawn' && e.bolt).length;
      meteors += events.filter(e => e.t === 'attack-pulse' && e.kind === 'lumen_loom').length;
    }
    expect(w.actors.some(a => a.lead)).toBe(true); expect(warnings).toBeGreaterThan(0); expect(bolts).toBeGreaterThan(0); expect(meteors).toBeGreaterThan(0);
  });
  it('all warnings follow canopy/VFX/footprints on every tier; decorative alpha is bounded', () => {
    const w = makeWorld(), v = extractView(w, 'r'), m = extractManifest(w);
    const warning = { id: 1, owner: 2, shape: 'circle' as const, foot: w.level.start, direction: { x: 1, z: 0 }, r: 3, w: 1, cos: 0.5,
      remaining: 1, total: 1, area: true, innerRadius: 0, coneInner: 0, red: false, safe: [], exits: [] };
    for (const tier of ['low', 'medium', 'high'] as const) {
      const frame = buildScene(m, v, { ...v, telegraphs: [warning] }, 0.5, camera(), tier, { extra: 100, footprints: true },
        { bolts: new Map([[1, w.level.start]]), meteors: [{ foot: w.level.start, tick: 0, pulse: 0 }] });
      const first = frame.items.findIndex(i => i.layer === 5);
      expect(first).toBeGreaterThan(0); expect(frame.items.slice(first).every(i => i.layer === 5)).toBe(true);
      expect(frame.items.filter(i => i.kind === 'sprite' && i.layer === 4).every(i => i.alpha <= 0.25)).toBe(true);
    }
  });
  it('restarts a short log with the same input and a fresh presentation run ID', () => {
    const driver = new FixedDriver(makeInputLog(2)); const runs: string[] = [];
    const adapter = { applyTick: (_: unknown, v: { runId: string }) => { runs.push(v.runId); } };
    driver.step(adapter); driver.step(adapter); const first = JSON.stringify(driver.world);
    driver.step(adapter); driver.step(adapter);
    expect(JSON.stringify(driver.world)).toBe(first); expect(runs).toEqual(['s01-0', 's01-0', 's01-1', 's01-1', 's01-1']);
  });
  it('fades only an overlapping canopy when the player foot is behind its trunk', () => {
    const w = makeWorld(), original = extractView(w, 'r'), player = original.actors.find(a => a.id === original.playerId)!;
    const v = { ...original, actors: [player] }, manifest = { ...extractManifest(w), props: [{ id: 10, kind: 'tree', foot: { x: player.foot.x, z: player.foot.z + 0.2 }, r: 0.5 }] };
    const effects = { bolts: new Map(), meteors: [] };
    const behind = buildScene(manifest, v, v, 1, camera(), 'low', options(), effects);
    expect(behind.items.find(i => i.kind === 'sprite' && i.art === 'canopy')!.alpha).toBe(0.22);
    expect(behind.items.find(i => i.kind === 'sprite' && i.art === 'trunk')!.alpha).toBe(1);
    const front = { ...v, actors: [{ ...player, foot: { x: player.foot.x, z: player.foot.z + 1 }, warp: true }] };
    expect(buildScene(manifest, front, front, 1, camera(), 'low', options(), effects).items.find(i => i.kind === 'sprite' && i.art === 'canopy')!.alpha).toBe(1);
  });
  it('caps combined decorative opacity over the hero and keeps requested extra count in every tier', () => {
    const w = makeWorld(), v = extractView(w, 'r'), manifest = extractManifest(w), p = w.player;
    for (const tier of ['low', 'medium', 'high'] as const) {
      const frame = buildScene(manifest, v, v, 1, camera(), tier, { extra: 100, footprints: false },
        { bolts: new Map([[1, { x: p.x, z: p.z }]]), meteors: [{ foot: p, tick: 0, pulse: 0 }, { foot: p, tick: 0, pulse: 1 }] });
      const r = frame.rects.get(v.playerId)!;
      const overlapping = frame.items.filter(i => i.kind === 'sprite' && i.layer === 4 && i.x < r.left + r.width && i.x + i.w > r.left && i.y < r.top + r.height && i.y + i.h > r.top);
      expect(overlapping.reduce((sum, i) => sum + i.alpha, 0)).toBeLessThanOrEqual(0.250000001);
      expect(frame.items.filter(i => i.kind === 'sprite' && i.art === 'leaf')).toHaveLength(100);
    }
  });
});
