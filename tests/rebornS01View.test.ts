import { describe, expect, it } from 'vitest';
import { actorPose, dangerFit, groundAt, project, recoverZoom, stableYSort, touchGround } from '../spike/reborn-s01/view/projection';
import { inTelegraph, telegraphContours, triangulate } from '../spike/reborn-s01/view/geometry';
import { extractEvents, extractManifest, extractView } from '../spike/reborn-s01/view/extract';
import { makeWorld } from '../spike/reborn-s01/view/driver';
import type { CameraFrame, TelegraphView } from '../spike/reborn-s01/view/types';
import type { Telegraph } from '../shared/sim/world';

const camera: CameraFrame = { center: { x: 0, z: 0 }, origin: { x: 100, y: 100 }, k: 40, safe: { left: 0, top: 0, width: 800, height: 600 } };
const tele = (overrides: Partial<TelegraphView> = {}): TelegraphView => ({ id: 1, owner: 2, shape: 'circle', foot: { x: 0, z: 0 }, direction: { x: 1, z: 0 },
  r: 4, w: 2, cos: 0.5, remaining: 0.5, total: 1, area: true, innerRadius: 2, coneInner: 0.5, red: false, safe: [], exits: [], ...overrides });
function covered(triangles: readonly { x: number; z: number }[], p: { x: number; z: number }): boolean {
  const cross = (a: typeof p, b: typeof p) => (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x);
  for (let i = 0; i < triangles.length; i += 3) {
    const a = cross(triangles[i], triangles[i + 1]), b = cross(triangles[i + 1], triangles[i + 2]), c = cross(triangles[i + 2], triangles[i]);
    if ((a >= -1e-9 && b >= -1e-9 && c >= -1e-9) || (a <= 1e-9 && b <= 1e-9 && c <= 1e-9)) return true;
  }
  return false;
}
describe('S01 projection and stable foot ordering', () => {
  it('matches §3 checkpoint and inverse exactly', () => {
    expect(project({ x: 2, z: 3 }, camera)).toEqual({ x: 180, y: 178 });
    expect(groundAt({ x: 180, y: 178 }, camera)).toEqual({ x: 2, z: 3 });
    expect(project({ x: 2, z: 3 }, camera, 1).y).toBeCloseTo(147.6);
  });
  it.each([40, 60])('touch stays in canvas CSS units at k=%s regardless of backing DPR', k => {
    const c = { ...camera, k, center: { x: -2, z: 7 } }, p = { x: 1.5, z: -3.25 };
    const screen = project(p, c), offset = { left: 17, top: 23 };
    const got = touchGround({ x: screen.x + offset.left, y: screen.y + offset.top }, offset, c);
    expect(got.x).toBeCloseTo(p.x); expect(got.z).toBeCloseTo(p.z);
    const afterResize = dangerFit(k, { x0: -8, x1: 8, z0: -8, z1: 8 }, { left: 12, top: 150, width: 366, height: 600 });
    expect(groundAt(project(p, afterResize), afterResize).z).toBeCloseTo(p.z);
  });
  it('fits every bound inside portrait safe rect on the first warning frame; handles zero spans', () => {
    const safe = { left: 12, top: 130, width: 366, height: 650 }, b = { x0: -8, x1: 8, z0: -8, z1: 8 };
    const c = dangerFit(60, b, safe);
    expect(c.k).toBeCloseTo((366 - 24) / 16);
    for (const x of [b.x0, b.x1]) for (const z of [b.z0, b.z1]) {
      const p = project({ x, z }, c);
      expect(p.x).toBeGreaterThanOrEqual(safe.left + 12); expect(p.x).toBeLessThanOrEqual(safe.left + safe.width - 12);
      expect(p.y).toBeGreaterThanOrEqual(safe.top + 12); expect(p.y).toBeLessThanOrEqual(safe.top + safe.height - 12);
    }
    expect(dangerFit(40, { x0: 1, x1: 1, z0: 2, z1: 2 }, safe).k).toBe(40);
  });
  it('does not mutate input sorting and breaks ties by stable ID, then insertion', () => {
    const input = [3, 1, 2].map(stableId => ({ groundBand: 0, footZ: 4, tieOrder: 0, stableId }));
    expect(stableYSort(input).map(x => x.stableId)).toEqual([1, 2, 3]); expect(input[0].stableId).toBe(3);
    expect(stableYSort([...input, { groundBand: -1, footZ: 100, tieOrder: 9, stableId: 4 }])[0].stableId).toBe(4);
  });
  it('fits a new warning immediately and returns zoom gradually after it clears', () => {
    expect(recoverZoom({ ...camera, k: 60 }, camera, 0).k).toBe(40);
    const recovering = recoverZoom({ ...camera, k: 20 }, camera, 1 / 30).k;
    expect(recovering).toBeGreaterThan(20); expect(recovering).toBeLessThan(40);
  });
  it('interpolates only continuous IDs and preserves spawn/warp feet', () => {
    const a = extractView(makeWorld(), 'test').actors[0], b = { ...a, warp: false, foot: { x: a.foot.x + 2, z: a.foot.z + 4 } };
    expect(actorPose(a, b, 0.5).foot.x).toBe(a.foot.x + 1);
    expect(actorPose(a, { ...b, warp: true }, 0).foot).toEqual(b.foot);
    expect(actorPose(undefined, b, 0)).toBe(b);
  });
});
describe('S01 warning geometry, including holes and cone inner disc', () => {
  const cases = [tele(), tele({ shape: 'line' }), tele({ shape: 'cone' }), tele({ shape: 'cone', coneInner: 0 }),
    tele({ shape: 'ring' }), tele({ shape: 'ring', gap: { direction: { x: 1, z: 0 }, cos: 0.8 } }),
    tele({ shape: 'arena', safe: [{ foot: { x: 1, z: 0 }, r: 0.7 }, { foot: { x: -1, z: 0 }, r: 0.6 }] })];
  it.each(cases)('$shape containment agrees with the unchanged sim at pad=0', t => {
    const w = makeWorld();
    const sim = { ...t, x: t.foot.x, z: t.foot.z, dx: t.direction.x, dz: t.direction.z, ri: t.innerRadius, ci: t.coneInner,
      gap: t.gap && { dx: t.gap.direction.x, dz: t.gap.direction.z, cos: t.gap.cos }, safe: t.safe.map(s => ({ x: s.foot.x, z: s.foot.z, r: s.r })) } as unknown as Telegraph;
    for (let z = -4.8; z <= 4.8; z += 0.37) for (let x = -4.8; x <= 4.8; x += 0.41)
      expect(inTelegraph(t, { x, z })).toBe(w.insideTele(sim, x, z, 0));
  });
  it('triangulation leaves the ring centre, ring gap and safe discs empty', () => {
    const t = cases[5], triangles = triangulate(telegraphContours(t));
    expect(covered(triangles, { x: 0, z: 0 })).toBe(false);
    expect(covered(triangles, { x: 3, z: 0 })).toBe(false);
    expect(covered(triangles, { x: -3, z: 0 })).toBe(true);
    const arena = triangulate(telegraphContours(cases[6]));
    expect(covered(arena, { x: 1, z: 0 })).toBe(false); expect(covered(arena, { x: -1, z: 0 })).toBe(false);
    expect(covered(arena, { x: 0, z: 2 })).toBe(true);
    const cone = triangulate(telegraphContours(cases[2]));
    expect(covered(cone, { x: -0.2, z: 0 })).toBe(true); expect(covered(cone, { x: -2, z: 0 })).toBe(false);
  });
});
describe('S01 detached immutable DTOs', () => {
  it('extracts frozen snapshots/manifests without retaining or freezing sim objects', () => {
    const w = makeWorld(), before = JSON.stringify(w), snapshot = extractView(w, 'a'), manifest = extractManifest(w);
    expect(JSON.stringify(w)).toBe(before); expect(Object.isFrozen(w.player)).toBe(false);
    expect(Object.isFrozen(snapshot.actors[0].foot)).toBe(true); expect(Object.isFrozen(manifest.walkable[0])).toBe(true);
    const foot = { ...snapshot.actors[0].foot }; w.step({ mx: 0, mz: -64, b: 0 });
    expect(snapshot.actors[0].foot).toEqual(foot); expect(snapshot.tick).toBe(0);
    expect(snapshot.window.x1 - snapshot.window.x0).toBe(16); expect(snapshot.window.z1 - snapshot.window.z0).toBe(16);
  });
  it('assigns ordinal before filtering and copies event positions', () => {
    const source = [{ t: 'hint', id: 'test' }, { t: 'needle-spawn', id: 1, actionId: 1, tick: 7, x: 2, z: 3, dx: 1, dz: 0, bolt: true }] as const;
    const events = extractEvents(source, 'run', 8);
    expect(events[0].ordinal).toBe(1); expect(events[0].tick).toBe(8); expect(Object.isFrozen(events[0].payload)).toBe(true);
  });
});
