// DES-028 §3: the scene's fires come alive. Render only (the sim is never touched).
//   - campfire: 3 additive flame quads crossed at 60 deg (0.65/0.5/0.4 wide, 1.4/1.1/0.85 m tall, base y 0.15), a 3 m ground glow
//     (alpha 0.22), sparks (one every 6 ticks, 24 ticks of life, so at most 4) and ONE flickering cream PointLight (not on Low)
//   - each lantern: one flame billboard 0.16 x 0.32 m at its wick + a 0.8 m ground glow (alpha 0.14); no sparks
//   - flicker every frame: scaleY = 1 + .12 sin(7s + id), scaleX = 1 + .08 sin(11s + id), s = render seconds (stops while paused)
// Colours: magic gold #F2DD54, cream core #FFF4D6, lumen edge #62DDCF. Never the warning orange / red.
// Two draw calls (flames + sparks on the `flame` canvas texture; ground glows on a radial glow), both additive, no depth write.
import { AdditiveBlending, Box3, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, DynamicDrawUsage, LinearFilter, Mesh, MeshBasicMaterial, NoColorSpace, PointLight } from 'three';
import type { Camera, Object3D, Scene, Texture } from 'three';

export const FIRE_HEX = { gold: 0xf2dd54, cream: 0xfff4d6, lumen: 0x62ddcf } as const;
/** DES-028 §3 numbers */
export const FIRE = {
  camp: { w: [0.65, 0.5, 0.4] as const, h: [1.4, 1.1, 0.85] as const, y: 0.15, glow: 3, glowA: 0.22 },
  lantern: { w: 0.16, h: 0.32, glow: 0.8, glowA: 0.14, front: 0.2 },
  glowY: 0.035,
  spark: { every: 6, life: 24, rise: 1.5, sway: 0.18, w: 0.035, h: 0.1, a: 0.7 },
  light: { intensity: 8, distance: 4, decay: 2, y: 1.6 }, // y: team B's choice (DES-028 gives none): at the flame top, so the logs below are not blown out
  /** per-plane alpha (team B's choice, DES-028 gives none): kept under 1 so gold + cream do not clip to white on the bright sand */
  planeA: [0.75, 0.6, 0.7] as const,
};

/** the flame shape (128x256, white, alpha along y 0 / .85 / 0 at 0 / .45 / 1): a drop with a sharp tip through
 *  (64,4), (112,176), (92,244), (36,244), (16,176), joined by quadratic curves and closed */
export function makeFlameTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(64, 4);
  g.quadraticCurveTo(104, 84, 112, 176); g.quadraticCurveTo(114, 230, 92, 244); g.quadraticCurveTo(64, 256, 36, 244);
  g.quadraticCurveTo(14, 230, 16, 176); g.quadraticCurveTo(24, 84, 64, 4);
  g.closePath(); g.fill();
  const t = new CanvasTexture(c); t.name = 'fx_scene_flame_v01'; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace;
  return t;
}
function makeGlowTexture(): CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c); t.name = 'fx_scene_fireglow_v01'; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.colorSpace = NoColorSpace;
  return t;
}

class Quads {
  readonly mesh: Mesh; n = 0; private o = 0;
  private pos: Float32Array; private uv: Float32Array; private col: Float32Array; private geo = new BufferGeometry();
  private cap: number;
  constructor(map: Texture, cap: number, order: number, name: string) {
    this.cap = cap;
    this.pos = new Float32Array(cap * 12); this.uv = new Float32Array(cap * 8); this.col = new Float32Array(cap * 16);
    const idx = new Uint16Array(cap * 6);
    for (let i = 0; i < cap; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.geo.setAttribute('position', new BufferAttribute(this.pos, 3).setUsage(DynamicDrawUsage));
    this.geo.setAttribute('uv', new BufferAttribute(this.uv, 2));
    this.geo.setAttribute('color', new BufferAttribute(this.col, 4).setUsage(DynamicDrawUsage));
    this.geo.setIndex(new BufferAttribute(idx, 1)); this.geo.setDrawRange(0, 0);
    this.mesh = new Mesh(this.geo, new MeshBasicMaterial({ map, vertexColors: true, transparent: true, blending: AdditiveBlending, depthTest: true, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false }));
    this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin() { this.n = 0; }
  quad(): boolean { if (this.n >= this.cap) return false; this.n++; this.o = 0; return true; }
  vert(x: number, y: number, z: number, u: number, v: number, c: Color, a: number) {
    const i = (this.n - 1) * 4 + this.o++;
    this.pos.set([x, y, z], i * 3); this.uv.set([u, v], i * 2); this.col.set([c.r, c.g, c.b, a], i * 4);
  }
  end() {
    this.geo.setDrawRange(0, this.n * 6);
    for (const nm of ['position', 'uv', 'color']) (this.geo.attributes[nm] as BufferAttribute).needsUpdate = true;
    this.mesh.visible = this.n > 0;
  }
  dispose() { this.geo.dispose(); (this.mesh.material as MeshBasicMaterial).dispose(); this.mesh.removeFromParent(); }
}

export class SceneFire {
  private camps: { x: number; z: number; id: number }[] = [];
  private lanterns: { x: number; y: number; z: number; id: number }[] = [];
  private flameTex = makeFlameTexture(); private glowTex = makeGlowTexture();
  private flames = new Quads(this.flameTex, 64, 6, 'scene-fire-flames');
  private glows = new Quads(this.glowTex, 24, 3, 'scene-fire-glow');
  private light: PointLight | null = null;
  private C = { gold: new Color(FIRE_HEX.gold), cream: new Color(FIRE_HEX.cream), lumen: new Color(FIRE_HEX.lumen) };
  /** camp flame heights / spark lift scale: 1, or less so the flame's top with its flicker stays under `pal.maxTop` (DES-046 §4) */
  private hk = 1;
  /** `pal` (DES-046 §4, `?evening=1` on stage 1): cream-gold + lumen flames whose top stays under maxTop; the same quads, no new draw */
  constructor(scene: Scene, low: boolean, pal?: { gold: number; lumen: number; maxTop: number }) {
    if (pal) {
      this.C.gold.set(pal.gold); this.C.lumen.set(pal.lumen);
      this.hk = Math.min(1, (pal.maxTop - FIRE.camp.y) / (Math.max(...FIRE.camp.h) * 1.12)); // 1.12 = the flicker's tallest scaleY
    }
    scene.add(this.flames.mesh, this.glows.mesh);
    if (!low) { // one real light for the campfire nearest the player (DES-028 §3); none on Low
      this.light = new PointLight(FIRE_HEX.cream, FIRE.light.intensity, FIRE.light.distance, FIRE.light.decay);
      this.light.castShadow = false; this.light.name = 'scene-fire-light'; this.light.visible = false; scene.add(this.light);
    }
  }
  addCamp(x: number, z: number) { this.camps.push({ x, z, id: this.camps.length * 3 }); if (this.light && !this.light.visible) { this.light.visible = true; this.light.position.set(x, FIRE.light.y, z); } }
  /** a lantern post: the flame sits at its lamp (the top of its bounding box less the lamp's half height) */
  addLantern(post: Object3D) {
    post.updateMatrixWorld(true);
    const b = new Box3().setFromObject(post), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
    this.lanterns.push({ x: cx, y: b.max.y - 0.22, z: cz, id: 7 + this.lanterns.length });
  }
  update(s: number, cam: Camera, px: number, pz: number) {
    const F = FIRE, C = this.C, e = cam.matrixWorld.elements;
    const hr = Math.hypot(e[0], e[2]) || 1, rx = e[0] / hr, rz = e[2] / hr; // horizontal camera right (billboards turn about Y)
    const hb = Math.hypot(e[8], e[10]) || 1, bx = e[8] / hb, bz = e[10] / hb; // horizontal direction toward the camera
    this.flames.begin(); this.glows.begin();
    const flick = 1 + 0.12 * Math.sin(7 * s);
    const ground = (x: number, z: number, d: number, a: number) => {
      if (!this.glows.quad()) return;
      const h = d / 2, y = F.glowY, c = C.gold, al = a * flick;
      this.glows.vert(x - h, y, z - h, 0, 0, c, al); this.glows.vert(x + h, y, z - h, 1, 0, c, al); this.glows.vert(x + h, y, z + h, 1, 1, c, al); this.glows.vert(x - h, y, z + h, 0, 1, c, al);
    };
    /** an upright flame quad centred on (x,z), along (dx,dz), from y0 up h */
    const flame = (x: number, z: number, dx: number, dz: number, w: number, y0: number, h: number, id: number, top: Color, bottom: Color, a: number) => {
      if (!this.flames.quad()) return;
      const sy = 1 + 0.12 * Math.sin(7 * s + id), sx = 1 + 0.08 * Math.sin(11 * s + id), hw = (w * sx) / 2, y1 = y0 + h * sy;
      this.flames.vert(x - dx * hw, y0, z - dz * hw, 0, 0, bottom, a); this.flames.vert(x + dx * hw, y0, z + dz * hw, 1, 0, bottom, a);
      this.flames.vert(x + dx * hw, y1, z + dz * hw, 1, 1, top, a); this.flames.vert(x - dx * hw, y1, z - dz * hw, 0, 1, top, a);
    };
    let near: { x: number; z: number } | null = null, nd = Infinity;
    for (const f of this.camps) {
      ground(f.x, f.z, F.camp.glow, F.camp.glowA);
      for (let i = 0; i < 3; i++) { // three crossed planes: gold with a lumen foot, gold, then the cream core
        const a = (i * Math.PI) / 3, top = i === 2 ? C.cream : C.gold, bottom = i === 0 ? C.lumen : i === 2 ? C.cream : C.gold;
        flame(f.x, f.z, Math.cos(a), Math.sin(a), F.camp.w[i], F.camp.y, F.camp.h[i] * this.hk, f.id + i, top, bottom, F.planeA[i]);
      }
      const T = s * 30, last = Math.floor(T / F.spark.every); // sparks: one born every 6 ticks, 24 ticks of life (at most 4 alive)
      for (let n = last; n > last - F.spark.life / F.spark.every; n--) {
        const age = T - n * F.spark.every;
        if (age < 0 || age >= F.spark.life) continue;
        const k = age / F.spark.life, x = f.x + F.spark.sway * Math.sin(n + age / 5), y = F.camp.y + (0.4 + F.spark.rise * k) * this.hk;
        if (!this.flames.quad()) break;
        const hw = F.spark.w / 2, al = F.spark.a * (1 - k);
        this.flames.vert(x - rx * hw, y, f.z - rz * hw, 0, 0, C.cream, al); this.flames.vert(x + rx * hw, y, f.z + rz * hw, 1, 0, C.cream, al);
        this.flames.vert(x + rx * hw, y + F.spark.h, f.z + rz * hw, 1, 1, C.cream, al); this.flames.vert(x - rx * hw, y + F.spark.h, f.z - rz * hw, 0, 1, C.cream, al);
      }
      const d = Math.hypot(f.x - px, f.z - pz);
      if (d < nd) { nd = d; near = f; }
    }
    for (const l of this.lanterns) {
      ground(l.x, l.z, F.lantern.glow, F.lantern.glowA);
      // the lamp is a closed box: the billboard sits on its camera-side face so the box does not hide it (team B placement)
      flame(l.x + bx * F.lantern.front, l.z + bz * F.lantern.front, rx, rz, F.lantern.w, l.y - F.lantern.h / 2, F.lantern.h, l.id, C.cream, C.gold, 1);
    }
    if (this.light && near) { this.light.position.set(near.x, F.light.y, near.z); this.light.intensity = F.light.intensity * flick; }
    this.flames.end(); this.glows.end();
  }
  dispose() {
    this.flames.dispose(); this.glows.dispose(); this.flameTex.dispose(); this.glowTex.dispose();
    if (this.light) { this.light.removeFromParent(); this.light.dispose(); this.light = null; }
    this.camps = []; this.lanterns = [];
  }
}
