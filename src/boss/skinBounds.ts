// World bounds of a skinned mesh in the pose it is shown in, without skinning on the CPU (DES-010 §11.2 item 3).
// Once per geometry: for every joint, the box (in that bone's own space) of every vertex the joint has a share of. Per frame: each
// box rides its bone to world space and the boxes are joined. A skinned vertex is a weighted mean (weights > 0, sum 1) of where its
// bones would each put it, and each of those points is inside its bone's box, so the joined box always holds the surface.
import { Box3, Matrix4, Vector3, type SkinnedMesh } from 'three';

export interface JointBox { joint: number; box: Box3 }

const V = new Vector3(), M = new Matrix4();
const made = new WeakMap<object, JointBox[]>();

/** one box per joint that moves at least one vertex, in the bone's own space. Cached per geometry + skeleton (instances share both shapes) */
export function jointBoxes(mesh: SkinnedMesh): JointBox[] {
  const geo = mesh.geometry, cached = made.get(geo);
  if (cached) return cached;
  const pos = geo.attributes.position, ji = geo.attributes.skinIndex, jw = geo.attributes.skinWeight, inv = mesh.skeleton.boneInverses;
  const boxes: (Box3 | null)[] = inv.map(() => null);
  for (let v = 0; v < pos.count; v++) for (let k = 0; k < 4; k++) {
    if (!(jw.getComponent(v, k) > 0)) continue;
    const j = ji.getComponent(v, k);
    if (!inv[j]) continue;
    V.fromBufferAttribute(pos, v).applyMatrix4(mesh.bindMatrix).applyMatrix4(inv[j]);
    (boxes[j] ??= new Box3()).expandByPoint(V);
  }
  const out = boxes.flatMap((box, joint) => (box ? [{ joint, box }] : []));
  made.set(geo, out);
  return out;
}

/** joins the boxes at their bones' places now into `out` (world space). The bones' world matrices must be this frame's. false = nothing to show */
export function shownBounds(mesh: SkinnedMesh, boxes: readonly JointBox[], out: Box3, add = false): boolean {
  if (!add) out.makeEmpty();
  const bones = mesh.skeleton.bones;
  for (const b of boxes) {
    const bone = bones[b.joint];
    if (!bone) continue;
    M.copy(bone.matrixWorld);
    const { min, max } = b.box;
    for (let i = 0; i < 8; i++) out.expandByPoint(V.set(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(M));
  }
  return !out.isEmpty();
}
