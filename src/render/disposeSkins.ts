import type { Object3D, SkinnedMesh } from 'three';

/** Free the GPU bone texture of every skinned mesh under `root` (Skeleton.dispose). A removed actor otherwise keeps one
 *  texture per skeleton on the GPU: scene removal alone never releases it. Safe to call twice; three rebuilds the texture lazily if reused. */
export function disposeSkeletons(root: Object3D) {
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) (o as SkinnedMesh).skeleton.dispose(); });
}
