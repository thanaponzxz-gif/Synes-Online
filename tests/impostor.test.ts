// Wide camera plan step 3 (src/render/impostor.ts): far trees as cards. The bake itself needs a GPU (checked in the browser by
// tools/qa/perf-camzoom.mjs shots); here: each card copies its tree's place / turn / scale / foliage colour, carries its atlas row,
// the culler keeps working on cards, the far-fade bake switch restores the band, and the distance rules per mesh name.
import { describe, it, expect } from 'vitest';
import { BoxGeometry, Color, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Vector3, WebGLRenderTarget, Euler, PerspectiveCamera } from 'three';
import { buildCards, FarFade, FAR_FADE, type CardAtlas } from '../src/render/impostor.ts';
import { farRule, FAR_LOD } from '../src/render/farLod.ts';
import { InstanceCuller } from '../src/render/instanceCull.ts';
import type { ForestSet, Part } from '../src/render/forest.ts';

/** a forest group like forest.ts makes: per kind, one instanced mesh per model part (bark, leaves), item matrix x part matrix */
function fakeForest() {
  const geo = new BoxGeometry(1, 4, 1); geo.translate(0, 2, 0);
  const bark: Part = { geometry: geo, material: new MeshLambertMaterial({ name: 'bark' }), matrix: new Matrix4(), look: 'bark' };
  const leaf: Part = { geometry: geo, material: new MeshLambertMaterial({ name: 'leaf' }), matrix: new Matrix4().makeTranslation(0, 0.5, 0), look: 'leaf' };
  const set: ForestSet = { parts: new Map([['tree_a', [bark, leaf]], ['pine', [leaf]]]), dims: new Map([['tree_a', { h: 4.5, r: 1, lx: 2, lz: 2 }], ['pine', { h: 4.5, r: 1, lx: 2, lz: 2 }]]) };
  const items = [[3, -10, 0.4, 1.5], [-6, -30, 2.0, 2.0], [12, -44, 4.1, 1.2]] as const;
  const group = new Group();
  for (const [j, p] of set.parts.get('tree_a')!.entries()) {
    const im = new InstancedMesh(p.geometry, p.material, items.length); im.name = 'forest_tree_a';
    items.forEach(([x, z, yaw, s], i) => {
      const item = new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(s, s, s));
      im.setMatrixAt(i, item.multiply(p.matrix)); im.setColorAt(i, new Color(j === 1 ? 0.5 + i * 0.1 : 0.2, 0.9, 0.3));
    });
    group.add(im);
  }
  return { set, group, items };
}
const atlas = (): CardAtlas => ({ target: new WebGLRenderTarget(64 * 8, 64 * 2), size: new Map([['tree_a', { side: 5, mid: 2.25, row: 0 }], ['pine', { side: 5, mid: 2.25, row: 1 }]]), dispose() {} });

describe('far tree cards (impostor.ts)', () => {
  it('one card per tree: its place, turn and scale, the foliage colour, the atlas row in matrix element 3', () => {
    const { set, group, items } = fakeForest(), cards = buildCards(atlas(), set, group)!;
    expect(cards.count).toBe(items.length); expect(cards.name).toBe('forest_cards'); expect(cards.castShadow).toBe(false);
    const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(), C = new Color();
    items.forEach(([x, z, yaw, s], i) => {
      cards.getMatrixAt(i, M); expect(M.elements[3]).toBe(0);
      const m = M.clone(); m.elements[3] = 0; m.decompose(P, Q, S);
      expect(P.x).toBeCloseTo(x); expect(P.y).toBeCloseTo(0); expect(P.z).toBeCloseTo(z); expect(S.x).toBeCloseTo(s); expect(S.y).toBeCloseTo(s);
      expect(new Euler().setFromQuaternion(Q).y).toBeCloseTo(new Euler().setFromQuaternion(new Quaternion().setFromEuler(new Euler(0, yaw, 0))).y);
      cards.getColorAt(i, C); expect(C.r).toBeCloseTo(0.5 + i * 0.1); // the leaf part's tint, not the bark's
    });
  });
  it('the culler compacts cards like any mesh and keeps only the far ones (near rule); the row in element 3 survives and never moves the culling sphere', () => {
    const { set, group } = fakeForest(), cards = buildCards(atlas(), set, group)!;
    const M = new Matrix4();
    for (let i = 0; i < cards.count; i++) { cards.getMatrixAt(i, M); M.elements[3] = 1; cards.setMatrixAt(i, M); } // as if they were row-1 trees
    const cam = new PerspectiveCamera(48, 844 / 390, 0.5, 120); cam.position.set(0, 12, 8); cam.lookAt(0, 0, -20); cam.updateMatrixWorld();
    new InstanceCuller([cards], 2, (im) => farRule(im, true)).update(cam, null);
    const P = new Vector3(), kept: number[] = [];
    for (let i = 0; i < cards.count; i++) { cards.getMatrixAt(i, M); expect(M.elements[3]).toBe(1); P.setFromMatrixPosition(M); kept.push(P.z); expect(P.distanceTo(cam.position)).toBeGreaterThanOrEqual(FAR_LOD.cardNear); }
    expect(kept.sort((a, b) => a - b)).toEqual([-44, -30]); // the tree 19 m away is a model, the two far ones are cards
  });
  it('FarFade.bake turns the model fade off while baking and puts the band back after (even if the bake throws)', () => {
    const f = new FarFade();
    expect(f.bake(() => f.u.value.x)).toBeGreaterThan(1e5);
    expect([f.u.value.x, f.u.value.y]).toEqual([...FAR_FADE]);
    expect(() => f.bake(() => { throw new Error('x'); })).toThrow(); expect([f.u.value.x, f.u.value.y]).toEqual([...FAR_FADE]);
  });
  it('distance rules by mesh name: trees stop where the cards take over, small plants thin, unknown meshes untouched', () => {
    const im = (name: string) => Object.assign(new InstancedMesh(new BoxGeometry(), new MeshLambertMaterial(), 1), { name });
    expect(farRule(im('forest_tree_a'), true)).toEqual({ far: FAR_LOD.treeFar, nearGone: true });
    expect(farRule(im('forest_pine_w'), false)).toEqual({ nearGone: true });
    expect(farRule(im('forest_cards'), true)).toEqual({ near: FAR_LOD.cardNear });
    expect(farRule(im('forest_grass_s'), true)?.thin).toEqual(FAR_LOD.small);
    expect(farRule(im('forest_fl_white'), true)?.thin).toEqual(FAR_LOD.small);
    expect(farRule(im('forest_bush_rf'), true)?.thin).toEqual(FAR_LOD.low);
    expect(farRule(im('forest_rock_t'), true)).toEqual({ nearGone: true });
    expect(farRule(im('windleaf_crystals'), true)).toBeNull();
    expect(FAR_LOD.treeFar).toBeGreaterThan(FAR_FADE[1]); expect(FAR_LOD.cardNear).toBeLessThan(FAR_FADE[0]);
  });
});
