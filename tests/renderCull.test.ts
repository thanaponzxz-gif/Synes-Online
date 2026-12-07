// Owner 2026-12-04 "แลค และเล่นจบด่าน1เครื่องร้อน" (iPhone, /seyrin/): set A of docs/qa/perf-stage1/README.md, work the player never sees.
//   A1 StillFrame: a paused scene (every clock gets dt 0) is drawn once, again only after a size change or an invalidate
//   A2 PuppetCuller: monster puppets off screen (plus a margin) are hidden; their clip choices go on, the pose catches up on return
//   A3 InstanceCuller: forest instances off screen (and out of the sun's shadow box) are left out, with the same draw calls
import { describe, it, expect } from 'vitest';
import { PerspectiveCamera, OrthographicCamera, InstancedMesh, BoxGeometry, MeshBasicMaterial, Matrix4, Color, Vector3, Group, AnimationClip, NumberKeyframeTrack } from 'three';
import { MonlibPuppet, type Species } from '../src/render/monlib.ts';
import { StillFrame } from '../src/render/stillFrame.ts';
import { PuppetCuller, PUPPET_MARGIN, type PuppetView } from '../src/render/puppetCull.ts';
import { InstanceCuller, placeHash, thinShare } from '../src/render/instanceCull.ts';

/** a game-like camera: high behind the player, looking down the stage (-z) */
const cam = (x = 0, z = 0) => { const c = new PerspectiveCamera(48, 844 / 390, 0.5, 90); c.position.set(x, 9, z + 9); c.lookAt(x, 0, z - 2); c.updateMatrixWorld(); return c; };

describe('A1 StillFrame', () => {
  it('draws every frame while the game runs', () => {
    const g = new StillFrame();
    for (let i = 0; i < 3; i++) expect(g.shouldDraw(false, '844x390')).toBe(true);
  });
  it('a still (paused) scene is drawn once, then not again', () => {
    const g = new StillFrame();
    expect(g.shouldDraw(true, '844x390')).toBe(true);
    expect(g.shouldDraw(true, '844x390')).toBe(false);
    expect(g.shouldDraw(true, '844x390')).toBe(false);
  });
  it('a size change (rotate, resize, pixel ratio) or invalidate() draws the still scene again', () => {
    const g = new StillFrame();
    g.shouldDraw(true, '844x390'); expect(g.shouldDraw(true, '390x844')).toBe(true); expect(g.shouldDraw(true, '390x844')).toBe(false);
    g.invalidate(); expect(g.shouldDraw(true, '390x844')).toBe(true); expect(g.shouldDraw(true, '390x844')).toBe(false);
  });
  it('after the game runs again, the next pause draws once again', () => {
    const g = new StillFrame();
    g.shouldDraw(true, 'a'); g.shouldDraw(true, 'a'); g.shouldDraw(false, 'a');
    expect(g.shouldDraw(true, 'a')).toBe(true);
  });
});

const puppet = (x: number, z: number, o: Partial<{ alive: boolean; deathT: number; extent: number }> = {}) => {
  const calls: [number, boolean][] = [];
  const v: PuppetView = { a: { alive: o.alive ?? true, state: 'idle', x, z, r: 0.6 }, root: { position: new Vector3(x, 0, z) }, flash: 0, deathT: o.deathT ?? 0,
    lib: { model: { visible: true }, extent: o.extent ?? 1.4, update: (_a, _s, _f, dt, animate = true) => { calls.push([dt, animate]); } } };
  return { v, calls };
};

describe('A2 PuppetCuller', () => {
  it('a monster in view is drawn and animated with this frame\'s dt', () => {
    const p = puppet(0, -4), c = new PuppetCuller();
    c.update([p.v], cam(), 1 / 60);
    expect(p.v.lib!.model.visible).toBe(true); expect(p.calls).toEqual([[1 / 60, true]]);
  });
  it('a monster far off screen is hidden; its states are still followed, its pose (mixer) is not run', () => {
    const p = puppet(60, 30), c = new PuppetCuller();
    c.update([p.v], cam(), 1 / 60);
    expect(p.v.lib!.model.visible).toBe(false); expect(p.calls).toEqual([[1 / 60, false]]);
  });
  it('just past the screen edge (inside the margin) it is still drawn, so no limb or shadow pops at the edge', () => {
    const camera = cam(), c = new PuppetCuller();
    // walk right along x until the model's own sphere leaves the view, then check a point PUPPET_MARGIN/2 further is still drawn
    let x = 0; for (; x < 80; x += 0.25) { const p = puppet(x, -4, { extent: 0.01 }); new PuppetCuller().update([p.v], camera, 0); if (!p.v.lib!.model.visible) break; }
    const inMargin = puppet(x - PUPPET_MARGIN / 2, -4, { extent: 0.01 }); c.update([inMargin.v], camera, 0);
    expect(x).toBeGreaterThan(PUPPET_MARGIN); expect(inMargin.v.lib!.model.visible).toBe(true);
  });
  it('coming back into view, a real puppet has the same pose as one that was animated all along', () => {
    // a one-bone stand-in species: its idle clip moves the body along x by 1 m per second (looping every 2 s)
    const species: Species = { name: 'test', cat: 'Blob', scene: new Group(), unit: 1, lift: 0,
      clips: { idle: new AnimationClip('idle', 2, [new NumberKeyframeTrack('.position[x]', [0, 2], [0, 2])]), walk: null, attack: null, hit: null, death: null } };
    const away = new MonlibPuppet(species, 1), always = new MonlibPuppet(species, 1), c = new PuppetCuller();
    const view = (lib: MonlibPuppet, x: number, z: number): PuppetView => ({ a: { alive: true, state: 'idle', x, z, r: 0.6 }, root: { position: new Vector3(x, 0, z) }, flash: 0, deathT: 0, lib });
    const steps: [number, number, number][] = [[60, 30, 0.5], [60, 30, 0.25], [60, 30, 0.4], [0, -4, 0.1]]; // 1.15 s away, then back
    for (const [x, z, dt] of steps) { c.update([view(away, x, z)], cam(), dt); always.update(true, 'idle', 0, dt); }
    const bx = (p: MonlibPuppet) => p.model.children[0].position.x;
    expect(away.model.visible).toBe(true); expect(bx(away)).toBeCloseTo(bx(always), 6); expect(bx(always)).toBeCloseTo(1.25, 6);
  });
  it('a clip change while off screen (idle -> walk, then back mid-fade) gives the same pose as an always-animated puppet', () => {
    const species: Species = { name: 'test2', cat: 'Blob', scene: new Group(), unit: 1, lift: 0,
      clips: { idle: new AnimationClip('idle', 2, [new NumberKeyframeTrack('.position[x]', [0, 2], [0, 2])]), walk: new AnimationClip('walk', 1, [new NumberKeyframeTrack('.position[x]', [0, 1], [5, 9])]),
        attack: null, hit: null, death: null } };
    const away = new MonlibPuppet(species, 1), always = new MonlibPuppet(species, 1), c = new PuppetCuller();
    const view = (lib: MonlibPuppet, st: string, x: number, z: number): PuppetView => ({ a: { alive: true, state: st, x, z, r: 0.6 }, root: { position: new Vector3(x, 0, z) }, flash: 0, deathT: 0, lib });
    const steps: [string, number, number, number][] = [['idle', 60, 30, 0.5], ['approach', 60, 30, 0.03], ['approach', 60, 30, 0.02], ['approach', 0, -4, 0.04]]; // back 0.06 s into a 0.12 s fade
    for (const [st, x, z, dt] of steps) { c.update([view(away, st, x, z)], cam(), dt); always.update(true, st, 0, dt); }
    const bx = (p: MonlibPuppet) => p.model.children[0].position.x;
    expect(bx(away)).toBeCloseTo(bx(always), 6);
  });
  it('showAll() shows hidden puppets with their pose caught up (the HUD portrait shot sees what it saw before)', () => {
    const species: Species = { name: 'test3', cat: 'Blob', scene: new Group(), unit: 1, lift: 0,
      clips: { idle: new AnimationClip('idle', 2, [new NumberKeyframeTrack('.position[x]', [0, 2], [0, 2])]), walk: null, attack: null, hit: null, death: null } };
    const away = new MonlibPuppet(species, 1), c = new PuppetCuller();
    const v: PuppetView = { a: { alive: true, state: 'idle', x: 60, z: 30, r: 0.6 }, root: { position: new Vector3(60, 0, 30) }, flash: 0, deathT: 0, lib: away };
    c.update([v], cam(), 0.7); expect(away.model.visible).toBe(false);
    c.showAll([v]); expect(away.model.visible).toBe(true); expect(away.model.children[0].position.x).toBeCloseTo(0.7, 6);
  });
  it('the same puppets as before are left alone: no picture puppet, or a dead one that has finished its fall', () => {
    const done = puppet(0, -4, { alive: false, deathT: 0.95 }), falling = puppet(0, -4, { alive: false, deathT: 0.3 }), c = new PuppetCuller();
    const plain: PuppetView = { a: { alive: true, state: 'idle', x: 0, z: -4, r: 0.6 }, root: { position: new Vector3(0, 0, -4) }, flash: 0, deathT: 0 };
    c.update([done.v, falling.v, plain], cam(), 0.1);
    expect(done.calls).toEqual([]); expect(falling.calls).toEqual([[0.1, true]]);
  });
});

/** N boxes on a 2 m grid over x -40..40, z -80..10; instance i has colour (i / N, 0, 0) so the pairing can be checked */
const grid = () => {
  const pts: [number, number][] = []; for (let z = -80; z <= 10; z += 2) for (let x = -40; x <= 40; x += 2) pts.push([x, z]);
  const im = new InstancedMesh(new BoxGeometry(1, 2, 1), new MeshBasicMaterial(), pts.length), M = new Matrix4(), C = new Color();
  pts.forEach(([x, z], i) => { im.setMatrixAt(i, M.makeTranslation(x, 1, z)); im.setColorAt(i, C.setRGB(i / pts.length, 0, 0)); });
  im.computeBoundingSphere();
  return { im, pts };
};

describe('A3 InstanceCuller', () => {
  it('keeps only the instances in view, matrices and colours still paired, the same mesh (same draw call)', () => {
    const { im, pts } = grid(), c = new InstanceCuller([im], 2);
    expect(c.update(cam(), null)).toBe(true);
    expect(im.count).toBeGreaterThan(10); expect(im.count).toBeLessThan(pts.length / 2);
    const M = new Matrix4(), C = new Color(), P = new Vector3();
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, M); im.getColorAt(i, C); P.setFromMatrixPosition(M);
      const k = Math.round(C.r * pts.length); expect(pts[k]).toEqual([P.x, P.z]);
    }
  });
  it('every instance whose box is in view is kept (nothing visible goes missing)', () => {
    const { im, pts } = grid(), camera = cam(6, -20), c = new InstanceCuller([im], 0);
    c.update(camera, null);
    const kept = new Set<string>(), M = new Matrix4(), P = new Vector3();
    for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); P.setFromMatrixPosition(M); kept.add(`${P.x},${P.z}`); }
    const v = new Vector3();
    for (const [x, z] of pts) { // any corner of the box projected inside the screen = visible
      let seen = false;
      for (const dx of [-0.5, 0.5]) for (const dy of [0, 2]) for (const dz of [-0.5, 0.5]) { v.set(x + dx, dy, z + dz).project(camera); if (Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && v.z >= -1 && v.z <= 1) seen = true; }
      if (seen) expect(kept.has(`${x},${z}`)).toBe(true);
    }
  });
  it('no change when the view keeps the same set (no upload), a change when the camera moves on', () => {
    const { im } = grid(), c = new InstanceCuller([im], 2);
    c.update(cam(), null); const v0 = im.instanceMatrix.version;
    expect(c.update(cam(), null)).toBe(false); expect(im.instanceMatrix.version).toBe(v0);
    expect(c.update(cam(0, -40), null)).toBe(true); expect(im.instanceMatrix.version).toBeGreaterThan(v0);
  });
  it('a shadow caster outside the view but inside the sun\'s shadow box is kept (its shadow can fall into view)', () => {
    const { im, pts } = grid(); im.castShadow = true;
    const sun = new OrthographicCamera(-30, 30, 30, -30, 1, 80); sun.position.set(0, 40, -60); sun.lookAt(0, 0, -60); sun.updateMatrixWorld();
    const without = new InstanceCuller([im], 2); without.update(cam(), null); const n0 = im.count;
    const { im: im2 } = grid(); im2.castShadow = true;
    const withSun = new InstanceCuller([im2], 2); withSun.update(cam(), sun);
    expect(im2.count).toBeGreaterThan(n0); expect(im2.count).toBeLessThanOrEqual(pts.length);
  });
  it('showAll() puts every instance back for a one-off shot from another camera (the HUD portrait); the next update culls again', () => {
    const { im, pts } = grid(), c = new InstanceCuller([im], 0), far = cam(0, -400);
    c.update(far, null); expect(im.count).toBe(0);
    c.showAll(); expect(im.count).toBe(pts.length); expect(im.visible).toBe(true);
    const M = new Matrix4(), P = new Vector3(); im.getMatrixAt(pts.length - 1, M); P.setFromMatrixPosition(M); expect([P.x, P.z]).toEqual(pts.at(-1));
    expect(c.update(far, null)).toBe(true); expect(im.count).toBe(0);
  });
  it('a mesh with nothing in view is hidden instead of drawn with 0 instances', () => {
    const { im } = grid(), c = new InstanceCuller([im], 0), far = cam(0, -400);
    c.update(far, null); expect(im.count).toBe(0); expect(im.visible).toBe(false);
    c.update(cam(), null); expect(im.visible).toBe(true);
  });
});

// Wide camera plan step 2 (docs/team/2026-12-05-wide-camera-plan.md): distance rules on top of the view test, measured from the eye
// to each instance's base; the kept set is worked out again only after the camera moved 0.5 m (or turned / the near fade moved).
describe('step 2 distance rules (InstanceCuller CullRule)', () => {
  const keptPts = (im: InstancedMesh) => { const M = new Matrix4(), P = new Vector3(), out: Vector3[] = []; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, M); out.push(P.setFromMatrixPosition(M).clone()); } return out; };
  it('far: no model past the distance, every model in view within it is kept (same as without the rule)', () => {
    const camera = cam(0, -20), a = grid(), b = grid();
    new InstanceCuller([a.im], 2).update(camera, null);
    new InstanceCuller([b.im], 2, () => ({ far: 25 })).update(camera, null);
    const near = keptPts(a.im).filter((p) => p.distanceTo(camera.position) <= 25).length, withRule = keptPts(b.im);
    expect(withRule.every((p) => p.distanceTo(camera.position) <= 25)).toBe(true);
    expect(withRule.length).toBe(near); expect(withRule.length).toBeLessThan(a.im.count);
  });
  it('near: only instances at least this far (the far cards)', () => {
    const camera = cam(0, -20), { im } = grid();
    new InstanceCuller([im], 2, () => ({ near: 25 })).update(camera, null);
    expect(im.count).toBeGreaterThan(0); expect(keptPts(im).every((p) => p.distanceTo(camera.position) >= 25)).toBe(true);
  });
  it('thin: all kept up to d0, the share falls with distance, none past d2; the same plants on every update (no flicker)', () => {
    expect(thinShare([10, 20, 0.25, 30], 5)).toBe(1); expect(thinShare([10, 20, 0.25, 30], 20)).toBeCloseTo(0.25); expect(thinShare([10, 20, 0.25, 30], 31)).toBe(0);
    expect(thinShare([10, 20, 0.25, 30], 15)).toBeCloseTo(0.625); expect(thinShare([10, 20, 0.25, 30], 25)).toBeCloseTo(0.125);
    const camera = cam(0, -20), a = grid(), b = grid();
    new InstanceCuller([a.im], 2).update(camera, null);
    const c = new InstanceCuller([b.im], 2, () => ({ thin: [12, 18, 0.25, 22] })); c.update(camera, null);
    const all = keptPts(a.im), kept = keptPts(b.im), d = (p: Vector3) => p.distanceTo(camera.position);
    expect(kept.filter((p) => d(p) <= 12).length).toBe(all.filter((p) => d(p) <= 12).length);
    expect(kept.some((p) => d(p) > 22)).toBe(false);
    expect(kept.length).toBeLessThan(all.length);
    const first = kept.map((p) => `${p.x},${p.z}`).join(';');
    c.update(cam(0, -24), null); c.update(camera, null); // away and back: the same plants
    expect(keptPts(b.im).map((p) => `${p.x},${p.z}`).join(';')).toBe(first);
  });
  it('placeHash: fixed per place, spread over [0, 1)', () => {
    expect(placeHash(3.25, -7.5)).toBe(placeHash(3.25, -7.5));
    const hs = Array.from({ length: 400 }, (_, i) => placeHash((i % 20) * 0.9, Math.floor(i / 20) * 0.9));
    expect(Math.min(...hs)).toBeGreaterThanOrEqual(0); expect(Math.max(...hs)).toBeLessThan(1);
    expect(hs.filter((h) => h < 0.5).length).toBeGreaterThan(150); expect(hs.filter((h) => h < 0.5).length).toBeLessThan(250);
  });
  it('nearGone: an instance wholly inside the near fade is left out (all its pixels are dithered away), not when it casts a real shadow', () => {
    const camera = cam(0, 0), a = grid(), b = grid();
    new InstanceCuller([a.im], 2).update(camera, null);
    new InstanceCuller([b.im], 2, () => ({ nearGone: true })).update(camera, null, 14);
    const R = Math.hypot(0.5, 1, 0.5); // the box's sphere
    const gone = keptPts(a.im).filter((p) => p.distanceTo(camera.position) + R + 0.5 < 14).length;
    expect(gone).toBeGreaterThan(0); expect(b.im.count).toBe(a.im.count - gone);
    const s = grid(); s.im.castShadow = true;
    const sun = new OrthographicCamera(-30, 30, 30, -30, 1, 80); sun.position.set(0, 40, 0); sun.lookAt(0, 0, 0); sun.updateMatrixWorld();
    const c0 = grid(); c0.im.castShadow = true; new InstanceCuller([c0.im], 2).update(camera, sun);
    new InstanceCuller([s.im], 2, () => ({ nearGone: true })).update(camera, sun, 14);
    expect(s.im.count).toBe(c0.im.count);
  });
  it('works the set out again only after the camera moved 0.5 m (the 2 m margin covers less), turned, or the near fade moved', () => {
    const { im } = grid(), c = new InstanceCuller([im], 2, () => ({ far: 30 }));
    const camera = cam(0, 0); expect(c.update(camera, null)).toBe(true);
    const v = im.instanceMatrix.version;
    camera.position.z -= 0.3; camera.updateMatrixWorld(); expect(c.update(camera, null)).toBe(false); expect(im.instanceMatrix.version).toBe(v);
    camera.position.z -= 6; camera.updateMatrixWorld(); expect(c.update(camera, null)).toBe(true);
    const n = im.count; camera.rotateY(0.2); camera.updateMatrixWorld(); expect(c.update(camera, null)).toBe(true); expect(im.count).not.toBe(n);
  });
});
