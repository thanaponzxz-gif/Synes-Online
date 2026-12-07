// The spring checkpoint's new look (owner 2026-12-07: "Keep, new look"). The old kit `lumen_spring` (a stone ring round a glowing
// lumen disc with crystals standing up out of it) read as a warp; the owner kept the spring and its potion refill and asked for a
// look that does not. Team B drew it under ADR-016; team A reviews it afterwards (docs/design/TEAMB-2026-12-07-owner-fixes.md §3).
// A low pool of clear water in a ring of mossy stones: no ring of light, no crystal, nothing floating. The water is the forest
// pond's colours (deep 0x1d5f7e -> shallow 0x4fb3c6 at the rim) with slow ripple rings, and a few small bubbles rise and pop now
// and then (a living spring) with a soft lumen tint (PM 2026-12-07: soft sparkle allowed, no rings, no crystals). About the old basin's size (stones out to 1.57 m; plants keep off r 1.7, forest.ts springClear 2.1).
// Render only (the sim's spring, its radius and the refill rule are unchanged). 3 draw calls: stones (one InstancedMesh), water,
// bubbles. Built from primitives and one 128 px canvas texture; no asset file. Ninja stages only (view.ts; ?spring=old = the kit prop).
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DynamicDrawUsage, Group, IcosahedronGeometry,
  InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshPhongMaterial, Points, PointsMaterial, Quaternion, SRGBColorSpace, Vector3,
} from 'three';

export const POOL = {
  stoneR: 1.15, stones: 14, water: 1.05, waterY: 0.07,
  deep: 0x1d5f7e, shallow: 0x4fb3c6, stone: [0x8d8aa3, 0xb9b4c7, 0x7f8f78] as const, moss: 0x6fa35a,
  bubbles: 10,
} as const;

/** stable pseudo-random in [0,1) from an integer (the pool looks the same every run) */
const h01 = (i: number) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function waterTexture(): CanvasTexture {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, h = S / 2;
  const deep = new Color(POOL.deep), sh = new Color(POOL.shallow);
  const css = (k: Color, a = 1) => `rgba(${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)},${a})`;
  const rad = g.createRadialGradient(h, h, 0, h, h, h);
  rad.addColorStop(0, css(deep)); rad.addColorStop(0.62, css(deep.clone().lerp(sh, 0.45))); rad.addColorStop(1, css(sh));
  g.fillStyle = rad; g.fillRect(0, 0, S, S);
  g.lineWidth = 1.4; // a few small drop ripples, off centre (no ring round the middle: nothing that reads as a warning or the warp gate)
  for (const [x, y, rs] of [[40, 50, [5, 10, 15]], [86, 38, [4, 8]], [72, 88, [5, 10, 14]], [34, 84, [4, 7]]] as const) {
    rs.forEach((r, k) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.strokeStyle = `rgba(230,252,255,${0.3 - k * 0.08})`; g.stroke(); });
  }
  for (let k = 0; k < 16; k++) { const a = h01(k + 400) * Math.PI * 2, r = 8 + h01(k + 440) * 48; g.fillStyle = 'rgba(200,255,250,0.55)'; g.fillRect(h + Math.cos(a) * r, h + Math.sin(a) * r, 1.6, 1.6); } // glints
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}

export interface HealingPool { group: Group; update(time: number): void }
export function makeHealingPool(): HealingPool {
  const group = new Group(); group.name = 'healing-pool';
  // stones: one InstancedMesh, flattened, a little jitter in size, place and turn; every third one mossy
  const geo = new IcosahedronGeometry(1, 0), mat = new MeshLambertMaterial({ flatShading: true });
  const stones = new InstancedMesh(geo, mat, POOL.stones), m = new Matrix4(), q = new Quaternion(), col = new Color();
  for (let i = 0; i < POOL.stones; i++) {
    const a = (i / POOL.stones) * Math.PI * 2 + (h01(i) - 0.5) * 0.25, r = POOL.stoneR + (h01(i + 40) - 0.5) * 0.16, s = 0.15 + h01(i + 80) * 0.1;
    q.setFromAxisAngle(new Vector3(0, 1, 0), h01(i + 120) * Math.PI * 2);
    m.compose(new Vector3(Math.cos(a) * r, s * 0.32, Math.sin(a) * r), q, new Vector3(s * (1.05 + h01(i + 160) * 0.3), s * 0.62, s));
    stones.setMatrixAt(i, m);
    stones.setColorAt(i, col.set(i % 3 === 2 ? POOL.moss : POOL.stone[i % 2]));
  }
  stones.castShadow = true; stones.receiveShadow = true;
  // water: a low disc, the pond's colours and ripple rings (the texture turns very slowly: the rings seem to drift)
  const tex = waterTexture();
  const water = new Mesh(new CircleGeometry(POOL.water, 40), new MeshPhongMaterial({ map: tex, transparent: true, opacity: 0.9, shininess: 90, specular: 0x9fe8f0, depthWrite: false }));
  water.rotation.x = -Math.PI / 2; water.position.y = POOL.waterY; water.receiveShadow = true; water.renderOrder = 2;
  // bubbles: a few small pale dots that rise 0.25 m from the water and vanish (not light: normal blending is too faint, additive is soft)
  const pos = new Float32Array(POOL.bubbles * 3), bg = new BufferGeometry();
  const attr = new BufferAttribute(pos, 3); attr.setUsage(DynamicDrawUsage); bg.setAttribute('position', attr);
  const bubbles = new Points(bg, new PointsMaterial({ color: 0xc8fff9, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false, blending: AdditiveBlending }));
  bubbles.frustumCulled = false;
  group.add(water, stones, bubbles);
  return {
    group,
    update(time: number) {
      tex.rotation = time * 0.05; tex.center.set(0.5, 0.5);
      for (let i = 0; i < POOL.bubbles; i++) {
        const period = 2.2 + h01(i + 200) * 2.4, ph = ((time + h01(i + 240) * period) % period) / period; // 0..1 over its life
        const a = h01(i + 280) * Math.PI * 2, r = 0.15 + h01(i + 320) * (POOL.water - 0.35);
        const up = ph < 0.35 ? (ph / 0.35) * 0.25 : -10; // rises for the first third of its cycle, then hidden under the ground
        pos.set([Math.cos(a) * r, POOL.waterY + up, Math.sin(a) * r], i * 3);
      }
      attr.needsUpdate = true;
    },
  };
}
