// The warp gate to stage 2 (owner 2026-12-07 "ให้มีวาปขึ้นมาเพื่อไปด่าน2"; flow in src/stageWarp.ts). Team B chose the look under
// ADR-016, team A reviews it afterwards (docs/design/TEAMB-2026-12-07-owner-fixes.md):
//   a standing ring of lumen light (2.6 m across, its centre 1.55 m up) that always turns to face the camera, a slow violet swirl
//   inside it, a gold ring on the ground under it with a soft lumen pool, and a few lumen / gold motes rising through it.
//   It rises in WARP_RISE_S (ground ring first, then the standing ring grows with a small overshoot); `enter()` makes it flare.
// Palette lumen #5CF2E6 / violet #A78BFA / gold #FFC857 only (never the reserved warning orange #FF7A1A / red #FF3355).
// Unlit, additive, no fog, no depth write; built from primitives and one 128 px canvas texture (no asset file). 5 draw calls, only
// after the boss fell and the player chose the warp (nothing is built during play).
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial,
  Points, PointsMaterial, RingGeometry, SRGBColorSpace, TorusGeometry, type Camera, type Object3D,
} from 'three';
import { WARP_RISE_S } from '../stageWarp.ts';

export const WARP_COLOURS = { lumen: 0x5cf2e6, violet: 0xa78bfa, gold: 0xffc857 } as const;
const RING_R = 1.3, RING_Y = 1.55, MOTES = 22;

function swirlTexture(): CanvasTexture {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, h = S / 2;
  const rad = g.createRadialGradient(h, h, 0, h, h, h);
  rad.addColorStop(0, 'rgba(244,255,254,0.95)'); rad.addColorStop(0.28, 'rgba(167,139,250,0.85)');
  rad.addColorStop(0.7, 'rgba(92,242,230,0.35)'); rad.addColorStop(1, 'rgba(92,242,230,0)');
  g.fillStyle = rad; g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  for (let arm = 0; arm < 3; arm++) { // three spiral arms (drawn once here; the swirl turns by rotating the disc)
    g.beginPath();
    for (let k = 0; k <= 40; k++) { const t = k / 40, a = arm * (Math.PI * 2 / 3) + t * Math.PI * 1.6, r = 6 + t * (h - 10); const x = h + Math.cos(a) * r, y = h + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.strokeStyle = arm === 1 ? 'rgba(255,200,87,0.55)' : 'rgba(92,242,230,0.6)'; g.lineWidth = 5; g.stroke();
  }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
const dotTexture = (): CanvasTexture => {
  const S = 32, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.6)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, S, S);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
};
const glow = (color: number, map?: CanvasTexture, opacity = 1) => new MeshBasicMaterial({ color, map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide, toneMapped: false });

export class WarpGate {
  readonly root = new Group();
  private stand = new Group();
  private ring: Mesh; private disc: Mesh; private ground: Mesh; private pool: Mesh; private motes: Points;
  private tex = swirlTexture(); private dot = dotTexture();
  private mote = new Float32Array(MOTES * 3); private moteV: number[] = [];
  private t = 0; private flare = 0;
  constructor(parent: Object3D, readonly x: number, readonly z: number) {
    this.root.name = 'warp-gate'; this.root.position.set(x, 0, z); this.root.renderOrder = 6;
    this.ring = new Mesh(new TorusGeometry(RING_R, 0.11, 10, 48), glow(WARP_COLOURS.lumen));
    this.disc = new Mesh(new CircleGeometry(RING_R * 0.97, 40), glow(0xffffff, this.tex, 0.9));
    this.stand.position.y = RING_Y; this.stand.add(this.ring, this.disc);
    this.ground = new Mesh(new RingGeometry(1.25, 1.45, 48), glow(WARP_COLOURS.gold, undefined, 0.85));
    this.pool = new Mesh(new CircleGeometry(1.25, 40), glow(0xffffff, this.tex, 0.45));
    for (const m of [this.ground, this.pool]) { m.rotation.x = -Math.PI / 2; m.position.y = 0.04; }
    this.pool.position.y = 0.03;
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(this.mote, 3));
    const col = new Float32Array(MOTES * 3), cl = new Color();
    for (let i = 0; i < MOTES; i++) { this.respawn(i, Math.random() * 3); cl.set(i % 4 === 0 ? WARP_COLOURS.gold : WARP_COLOURS.lumen); col.set([cl.r, cl.g, cl.b], i * 3); }
    geo.setAttribute('color', new BufferAttribute(col, 3));
    this.motes = new Points(geo, new PointsMaterial({ size: 0.16, map: this.dot, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    for (const o of [this.ring, this.disc, this.ground, this.pool, this.motes]) { o.renderOrder = 6; o.frustumCulled = false; }
    this.root.add(this.pool, this.ground, this.stand, this.motes);
    this.root.scale.setScalar(1e-3);
    parent.add(this.root);
  }
  private respawn(i: number, y = 0) {
    const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 1.0;
    this.mote.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); this.moteV[i] = 0.6 + Math.random() * 0.9;
  }
  /** fully risen: it may take the hero */
  get ready(): boolean { return this.t >= WARP_RISE_S; }
  /** the hero stepped in: the gate flares (the page change follows) */
  enter() { this.flare = 1e-6; }
  update(dt: number, camera: Camera) {
    this.t += dt;
    const k = Math.min(1, this.t / WARP_RISE_S), g = Math.min(1, k * 2), s = Math.max(0, (k - 0.35) / 0.65);
    const back = 1 + 0.12 * Math.sin(Math.min(1, s) * Math.PI); // a small overshoot as the ring opens
    this.root.scale.setScalar(1);
    this.ground.scale.setScalar(Math.max(1e-3, g)); this.pool.scale.setScalar(Math.max(1e-3, g));
    this.stand.scale.setScalar(Math.max(1e-3, s * back));
    // the ring turns to the camera about the vertical (it reads as a door from any side)
    this.stand.rotation.y = Math.atan2(camera.position.x - this.x, camera.position.z - this.z);
    this.disc.rotation.z -= dt * 1.4; this.pool.rotation.z += dt * 0.8;
    const pulse = 0.85 + 0.15 * Math.sin(this.t * 5);
    if (this.flare > 0) this.flare = Math.min(1, this.flare + dt / 0.5);
    (this.ring.material as MeshBasicMaterial).opacity = Math.min(1, pulse + this.flare);
    (this.disc.material as MeshBasicMaterial).opacity = Math.min(1, 0.9 * pulse + this.flare);
    if (this.flare > 0) this.stand.scale.multiplyScalar(1 + 0.35 * this.flare);
    for (let i = 0; i < MOTES; i++) { const y = this.mote[i * 3 + 1] + this.moteV[i] * dt * (1 + 2 * this.flare); if (y > 3.1) this.respawn(i); else this.mote[i * 3 + 1] = y; }
    (this.motes.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
    (this.motes.material as PointsMaterial).opacity = g;
  }
  dispose() {
    this.root.removeFromParent();
    for (const m of [this.ring, this.disc, this.ground, this.pool]) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }
    this.motes.geometry.dispose(); (this.motes.material as PointsMaterial).dispose();
    this.tex.dispose(); this.dot.dispose();
  }
}
