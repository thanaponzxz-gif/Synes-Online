// Proof week (ADR-020): look.ts switches and tiers, and the textured model path of models.ts (texturize / shadingFor).
import { describe, it, expect } from 'vitest';
import { Group, Mesh, BoxGeometry, BufferGeometry, BufferAttribute, MeshStandardMaterial, MeshLambertMaterial, Texture, DoubleSide, FrontSide, SRGBColorSpace, NoColorSpace } from 'three';
import { lookFromQuery, highCamFromQuery, LOOK_TIERS, LOOK } from '../src/render/look.ts';
import { texturize, shadingFor, CUTOUT_ALPHA } from '../src/render/models.ts';

const q = (s: string) => new URLSearchParams(s);

describe('look switches', () => {
  it('on by default, ?look=0 turns everything off, ?cam=old keeps only the old camera', () => {
    expect(lookFromQuery(q(''))).toBe(true);
    expect(lookFromQuery(q('look=v2'))).toBe(true);
    expect(lookFromQuery(q('look=0'))).toBe(false);
    expect(lookFromQuery(q('look=off'))).toBe(false);
    expect(highCamFromQuery(q(''))).toBe(true);
    expect(highCamFromQuery(q('cam=old'))).toBe(false);
    expect(highCamFromQuery(q('look=0'))).toBe(false);
    expect(lookFromQuery(q('cam=old'))).toBe(true);
  });
  it('Low has no real shadows and no post; Medium/High have both', () => {
    expect(LOOK_TIERS.low.shadows || LOOK_TIERS.low.post).toBe(false);
    for (const t of ['medium', 'high'] as const) { expect(LOOK_TIERS[t].shadows).toBe(true); expect(LOOK_TIERS[t].post).toBe(true); }
  });
  it('camera looks down 45-50 degrees; the sun is a single warm-side light above the ground', () => {
    expect(LOOK.cam.pitch).toBeGreaterThanOrEqual(45); expect(LOOK.cam.pitch).toBeLessThanOrEqual(50);
    expect(LOOK.sun[1]).toBeGreaterThan(0);
    expect(LOOK.grade.warm[0]).toBeGreaterThan(LOOK.grade.warm[2]);
  });
});

describe('textured model path', () => {
  it('only the forest_v1 folder is textured by default; a manifest entry wins', () => {
    expect(shadingFor('/assets/models/forest_v1/tree_a.glb')).toBe('textured');
    expect(shadingFor('http://127.0.0.1:5311/assets/models/forest_v1/tree_a.glb')).toBe('textured');
    expect(shadingFor('assets/models/forest_v1/tree_a.glb')).toBe('textured');
    expect(shadingFor('/assets/models/synes_kit.glb')).toBe('flat');
    expect(shadingFor('/assets/models/forest_v1/rock.glb', { shading: 'flat' })).toBe('flat');
    expect(shadingFor('/assets/models/synes_kit.glb', { shading: 'textured' })).toBe('textured');
  });

  it('keeps maps (sRGB colour, linear normal), cuts leaves out, smooth shading, shares converted materials', () => {
    const map = new Texture(), normal = new Texture(), bark = new Texture();
    const leaves = new MeshStandardMaterial({ name: 'Leaves_mat', map, normalMap: normal, transparent: true });
    const trunk = new MeshStandardMaterial({ name: 'Bark', map: bark, flatShading: true });
    const water = new MeshStandardMaterial({ name: 'Water', transparent: true, opacity: 0.6 });
    const root = new Group();
    const a = new Mesh(new BoxGeometry(), leaves), b = new Mesh(new BoxGeometry(), leaves), c = new Mesh(new BoxGeometry(), trunk), d = new Mesh(new BoxGeometry(), water);
    root.add(a, b, c, d);
    texturize(root);
    const la = a.material as unknown as MeshLambertMaterial, lc = c.material as unknown as MeshLambertMaterial, ld = d.material as unknown as MeshLambertMaterial;
    expect(la).toBeInstanceOf(MeshLambertMaterial);
    expect(b.material).toBe(la);
    expect(la.map).toBe(map); expect(map.colorSpace).toBe(SRGBColorSpace);
    expect(la.normalMap).toBe(normal); expect(normal.colorSpace).toBe(NoColorSpace);
    expect(la.alphaTest).toBe(CUTOUT_ALPHA); expect(la.transparent).toBe(false); expect(la.side).toBe(DoubleSide); expect(la.depthWrite).toBe(true);
    expect(la.flatShading).toBe(false);
    expect(lc.map).toBe(bark); expect(lc.alphaTest).toBe(0); expect(lc.side).toBe(FrontSide); expect(lc.flatShading).toBe(false);
    expect(ld.transparent).toBe(true); expect(ld.opacity).toBeCloseTo(0.6); expect(ld.alphaTest).toBe(0);
    for (const m of [a, c]) { expect(m.castShadow).toBe(true); expect(m.receiveShadow).toBe(true); }
  });

  it('glTF alphaMode MASK keeps its own cutoff; a mesh without normals gets smooth ones', () => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const m = new Mesh(g, new MeshStandardMaterial({ name: 'card', map: new Texture(), alphaTest: 0.35 }));
    texturize(m);
    expect((m.material as unknown as MeshLambertMaterial).alphaTest).toBeCloseTo(0.35);
    expect(g.getAttribute('normal')).toBeTruthy();
  });
});
