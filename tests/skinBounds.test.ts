// DES-010 §11.2 item 3: the screen rect of the boss covers the skinned surface that is really shown. Per joint, a box (in that
// bone's own space) of every vertex the joint moves is made once; per frame the boxes ride their bones and are joined in world
// space. Weights are positive and sum to 1, so the joined box always holds the skinned surface, without skinning on the CPU.
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { jointBoxes, shownBounds } from '../src/boss/skinBounds.ts';

function rig() {
  const root = new THREE.Bone(), arm = new THREE.Bone(), tip = new THREE.Bone();
  root.add(arm); arm.add(tip); arm.position.set(0, 1, 0); tip.position.set(0, 1, 0);
  // a column of points up the y axis, 0.2 m wide: the lower ones on the root, the middle ones shared, the upper ones on the arm; bone 2 moves nothing
  const pos: number[] = [], ji: number[] = [], jw: number[] = [];
  for (let i = 0; i <= 20; i++) for (const x of [-0.1, 0.1]) {
    const y = i * 0.1; pos.push(x, y, 0);
    const w = y < 0.8 ? 0 : y > 1.2 ? 1 : (y - 0.8) / 0.4;
    ji.push(0, 1, 2, 0); jw.push(1 - w, w, 0, 0);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(jw, 4));
  const mesh = new THREE.SkinnedMesh(geo, new THREE.MeshBasicMaterial());
  const holder = new THREE.Group(); holder.add(root, mesh);
  holder.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([root, arm, tip]));
  return { holder, mesh, root, arm };
}
const skinned = (mesh: THREE.SkinnedMesh) => {
  const out: THREE.Vector3[] = [], v = new THREE.Vector3();
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) { mesh.getVertexPosition(i, v); out.push(v.clone().applyMatrix4(mesh.matrixWorld)); }
  return out;
};

describe('bounds of the skinned surface that is shown', () => {
  it('a joint that moves no vertex has no box; the others hold exactly their own vertices in the bind pose', () => {
    const { mesh } = rig(), boxes = jointBoxes(mesh);
    expect(boxes.map((b) => b.joint)).toEqual([0, 1]);
    expect(boxes[0].box.min.y).toBeCloseTo(0, 6); expect(boxes[0].box.max.y).toBeCloseTo(1.1, 6);  // root: everything it has a share of (y < 1.2)
    expect(boxes[1].box.min.y).toBeCloseTo(0.9 - 1, 6); expect(boxes[1].box.max.y).toBeCloseTo(2 - 1, 6); // arm space starts 1 m up
  });
  it('bind pose: the joined box is the surface itself', () => {
    const { mesh } = rig(), out = new THREE.Box3();
    expect(shownBounds(mesh, jointBoxes(mesh), out)).toBe(true);
    expect([out.min.x, out.min.y, out.max.x, out.max.y].map((v) => +v.toFixed(6))).toEqual([-0.1, 0, 0.1, 2]);
  });
  it('a bent, moved and scaled pose: every skinned vertex is inside, and the box follows the pose', () => {
    const { holder, mesh, arm } = rig(), boxes = jointBoxes(mesh), out = new THREE.Box3();
    arm.rotation.z = -Math.PI / 2; holder.position.set(5, 0, -3); holder.rotation.y = 0.7; holder.scale.setScalar(1.05);
    holder.updateMatrixWorld(true); mesh.skeleton.update();
    shownBounds(mesh, boxes, out);
    for (const p of skinned(mesh)) expect(out.clone().expandByScalar(1e-5).containsPoint(p)).toBe(true);
    expect(out.max.y).toBeLessThan(1.3 * 1.05); // the arm now lies sideways: the top is near the elbow, not 2 m up
    expect(out.max.x - out.min.x).toBeGreaterThan(0.8);
  });
  it('a second call into another box gives the same result', () => {
    const { mesh } = rig(), boxes = jointBoxes(mesh), out = new THREE.Box3();
    shownBounds(mesh, boxes, out);
    const again = new THREE.Box3(); shownBounds(mesh, boxes, again);
    expect(again.equals(out)).toBe(true);
  });
});
