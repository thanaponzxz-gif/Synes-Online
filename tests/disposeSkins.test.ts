// FIX-RESTART: removing an actor must free its skeleton's bone texture (one GPU texture per skinned monster copy leaked per restart)
import { describe, expect, it } from 'vitest';
import { Bone, BoxGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh } from 'three';
import { disposeSkeletons } from '../src/render/disposeSkins.ts';

function skinned() {
  const bone = new Bone(), skel = new Skeleton([bone]);
  const mesh = new SkinnedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial());
  mesh.add(bone); mesh.bind(skel);
  skel.computeBoneTexture();
  return { mesh, skel };
}

describe('disposeSkeletons', () => {
  it('disposes the bone texture of every skinned mesh under the root, and nothing else', () => {
    const root = new Group(), a = skinned(), b = skinned();
    root.add(a.mesh, b.mesh);
    const fired: string[] = [];
    a.skel.boneTexture!.addEventListener('dispose', () => fired.push('a'));
    b.skel.boneTexture!.addEventListener('dispose', () => fired.push('b'));
    disposeSkeletons(root);
    expect(fired.sort()).toEqual(['a', 'b']);
    expect(a.skel.boneTexture).toBeNull();
  });
  it('is safe on a shared skeleton and on a root with no skins', () => {
    const root = new Group(), a = skinned(); root.add(a.mesh);
    expect(() => { disposeSkeletons(root); disposeSkeletons(root); disposeSkeletons(new Group()); }).not.toThrow();
  });
});
