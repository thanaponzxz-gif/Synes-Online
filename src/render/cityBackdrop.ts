// DES-019 stage 4 "ชานเมืองระฆังทอง" GRAYBOX backdrop (team B in team A's place, ADR-016): the bell city beyond the road, built from
// primitive shapes (boxes, cylinders, cones, octahedra) and merged into ONE vertex-coloured mesh = +1 draw call, no shadow casting.
// Placeholder art: the real walls / bell towers / gate come from Blender scripts and need the owner's approval (ADR-003, ADR-006).
// Everything stands outside the walkable ground of shared/data/ninjaStage4.ts: the east wall at x 14 (the road's edge is x <= 5.2,
// the clearing's x <= 9), the north wall at z -95 behind the boss arena (its edge is z -91) with the city gate at x 0.
// Colours: pale stone, lumen crystal veins and bells, teal / violet / slate roofs. No orange near #FF7A1A and no red (warnings only).
import { BoxGeometry, ConeGeometry, CylinderGeometry, OctahedronGeometry, BufferGeometry, Float32BufferAttribute, Mesh, MeshLambertMaterial, Color, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const STONE = 0xe9e1cf, STONE_D = 0xcfc5b0, VEIN = 0x5cf2e6, ROOFS = [0x2bb3a3, 0x8b78d8, 0x6f7f9a, 0x3f9f9a], HOUSE = [0xf1e8d6, 0xe2d8c4, 0xd9d2c6], WOOD = 0x8a6e55;

/** deterministic 0..1 from an integer (no Math.random: the backdrop is the same on every load) */
const h01 = (n: number) => { let x = (n * 374761393 + 668265263) | 0; x = (x ^ (x >>> 13)) * 1274126177; return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };

export function makeCityBackdrop(fade: (m: Material) => Material): Mesh {
  const parts: BufferGeometry[] = [];
  const put = (g: BufferGeometry, x: number, y: number, z: number, col: number, ry = 0) => {
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    const ng = g.index ? g.toNonIndexed() : g, c = new Color(col), n = ng.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    ng.setAttribute('color', new Float32BufferAttribute(a, 3)); ng.deleteAttribute('uv');
    parts.push(ng);
  };
  // a wall run along x (dir 'x') or z (dir 'z'): body, crenellations on top, one lumen vein on the road-facing side
  const wall = (dir: 'x' | 'z', fixed: number, from: number, to: number, face: number) => {
    const L = Math.abs(to - from), mid = (from + to) / 2, H = 4.6, T = 1.4;
    if (dir === 'z') put(new BoxGeometry(T, H, L), fixed, H / 2, mid, STONE); else put(new BoxGeometry(L, H, T), mid, H / 2, fixed, STONE);
    for (let u = Math.min(from, to) + 0.5; u < Math.max(from, to) - 0.3; u += 1.6) {
      if (dir === 'z') put(new BoxGeometry(T + 0.1, 0.8, 0.75), fixed, H + 0.4, u, STONE_D); else put(new BoxGeometry(0.75, 0.8, T + 0.1), u, H + 0.4, fixed, STONE_D);
    }
    if (dir === 'z') put(new BoxGeometry(0.08, 0.2, L - 0.4), fixed + face * (T / 2 + 0.03), 2.3, mid, VEIN);
    else put(new BoxGeometry(L - 0.4, 0.2, 0.08), mid, 2.3, fixed + face * (T / 2 + 0.03), VEIN);
  };
  const tower = (x: number, z: number, r: number, h: number, k: number) => {
    put(new CylinderGeometry(r, r * 1.08, h, 12), x, h / 2, z, STONE);
    put(new CylinderGeometry(r * 1.12, r * 1.12, 0.5, 12), x, h - 0.2, z, STONE_D);
    put(new ConeGeometry(r * 1.3, r * 1.9, 12), x, h + r * 0.95, z, ROOFS[k % ROOFS.length]);
    put(new OctahedronGeometry(r * 0.32), x, h - 1.3, z + 0, VEIN); // the crystal bell under the roof
  };
  const house = (x: number, z: number, n: number) => {
    const w = 3 + h01(n) * 2.2, d = 3 + h01(n + 7) * 2.2, h = 3 + h01(n + 13) * 3, ry = h01(n + 21) < 0.5 ? 0 : Math.PI / 2;
    put(new BoxGeometry(w, h, d), x, h / 2, z, HOUSE[n % HOUSE.length], ry);
    const roof = new ConeGeometry(Math.max(w, d) * 0.78, 2 + h01(n + 3) * 1.2, 4); roof.rotateY(Math.PI / 4);
    put(roof, x, h + 1 + h01(n + 3) * 0.6, z, ROOFS[(n * 3) % ROOFS.length], ry);
  };

  // east wall along the road, towers every 16 m
  wall('z', 14, 6, -95, -1);
  for (let i = 0, z = 4; z > -95; i++, z -= 16) tower(14, z, 1.7, 7.5, i);
  // north wall behind the arena with the city gate at x 0: two gate towers and a lintel with a big bell crystal
  wall('x', -95, -30, -3.4, 1); wall('x', -95, 3.4, 14, 1);
  tower(14, -95, 2, 8.5, 2); tower(-30, -95, 1.7, 7, 3);
  tower(-4.4, -95, 1.9, 9, 1); tower(4.4, -95, 1.9, 9, 1);
  put(new BoxGeometry(7, 1.4, 1.6), 0, 5.6, -95, STONE_D);
  put(new OctahedronGeometry(0.75), 0, 4.3, -95, VEIN);
  put(new BoxGeometry(5.6, 4.6, 0.3), 0, 2.3, -95.6, WOOD); // the closed gate leaves
  // the city: rows of houses east of the wall and north of the gate, a grand bell tower and a keep
  let n = 1;
  for (let x = 19; x <= 37; x += 6.2) for (let z = 4; z > -92; z -= 7.4) { if (h01(n * 5) < 0.18) { n++; continue; } house(x + (h01(n) - 0.5) * 1.2, z, n++); }
  for (let x = -26; x <= 10; x += 6.6) for (let z = -101; z > -116; z -= 7.2) { if (Math.abs(x) < 4) { n++; continue; } house(x, z + (h01(n) - 0.5) * 1.2, n++); }
  tower(27, -52, 2.6, 18, 1); put(new OctahedronGeometry(1.3), 27, 15.2, -52, VEIN);
  put(new BoxGeometry(11, 10, 11), 26, 5, -104, STONE);
  for (const [dx, dz] of [[-5.5, -5.5], [5.5, -5.5], [-5.5, 5.5], [5.5, 5.5]]) tower(26 + dx, -104 + dz, 1.8, 14, 2);
  tower(26, -104, 2.4, 20, 0);

  const geo = mergeGeometries(parts, false)!; geo.computeVertexNormals();
  for (const p of parts) p.dispose();
  const mesh = new Mesh(geo, fade(new MeshLambertMaterial({ vertexColors: true, flatShading: true })));
  mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'cityBackdrop';
  return mesh;
}
