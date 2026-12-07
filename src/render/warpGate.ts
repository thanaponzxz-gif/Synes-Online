// The post-boss warp gate (owner 2026-12-07; flow src/stageWarp.ts) in DES-050 §4's language (team A, owner-approved): an open upright
// frame 1.4 m wide and 2.2 m tall, its middle see-through (the hero stays visible in it), its foot out of the way, NO ring on the
// ground, no filled or flashing circle, nothing floating over a pool. Team B's details (ADR-016, team A reviews:
// docs/design/TEAMB-2026-12-07-owner-fixes.md): two slim posts and a round top as glowing tubes in the colour of where it leads (as
// the hub's warps: lumen = the meadow, violet = the frost lake, gold = the wind-leaf forest; the end of the route = lumen), a faint
// sheen inside that fades to nothing in the middle, a few motes rising through it, and its name on a small plate above. The frame
// turns to the camera about the vertical so it reads as a door from any side. It rises in WARP_RISE_S; `enter()` makes it flare.
// Never the reserved warning orange #FF7A1A / red #FF3355. Unlit, additive, no fog, no depth write; primitives + two small canvas
// textures, no asset file. 5 draw calls, only after a boss fell (nothing is built during play). No collision (the sim never sees it).
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  PlaneGeometry, Points, PointsMaterial, SRGBColorSpace, Sprite, SpriteMaterial, TorusGeometry, type Camera, type Object3D,
} from 'three';
import { WARP_RISE_S } from '../stageWarp.ts';

export const WARP_COLOURS = { lumen: 0x5cf2e6, violet: 0xa78bfa, gold: 0xffc857 } as const;
export type WarpColour = keyof typeof WARP_COLOURS;
const W = 1.4, H = 2.2, TUBE = 0.08, MOTES = 18;

function sheenTexture(): CanvasTexture { // brighter at the frame's edges, nothing in the middle (the hero shows through)
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d')!, x = g.createLinearGradient(0, 0, 64, 0);
  x.addColorStop(0, 'rgba(255,255,255,0.55)'); x.addColorStop(0.22, 'rgba(255,255,255,0.08)'); x.addColorStop(0.5, 'rgba(255,255,255,0)');
  x.addColorStop(0.78, 'rgba(255,255,255,0.08)'); x.addColorStop(1, 'rgba(255,255,255,0.55)');
  g.fillStyle = x; g.fillRect(0, 0, 64, 128);
  const y = g.createLinearGradient(0, 0, 0, 128); y.addColorStop(0, 'rgba(0,0,0,0)'); y.addColorStop(0.85, 'rgba(0,0,0,0)'); y.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = y; g.fillRect(0, 0, 64, 128); // fades out at the foot
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
function plateTexture(text: string, colour: number): CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96;
  const g = c.getContext('2d')!, k = new Color(colour);
  g.fillStyle = 'rgba(12,16,34,0.78)'; g.beginPath(); g.roundRect(8, 10, 496, 76, 14); g.fill();
  g.strokeStyle = `rgb(${Math.round(k.r * 255)},${Math.round(k.g * 255)},${Math.round(k.b * 255)})`; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#F4F1EA'; g.font = '700 40px system-ui, "Noto Sans Thai", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 50, 470);
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t;
}
const glow = (color: number, map?: CanvasTexture, opacity = 1) => new MeshBasicMaterial({ color, map, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false, side: DoubleSide, toneMapped: false });

export class WarpGate {
  readonly root = new Group();
  private frame = new Group();
  private tubes: Mesh; private arch: Mesh; private sheen: Mesh; private motes: Points; private plate: Sprite;
  private sheenTex = sheenTexture(); private plateTex: CanvasTexture; private dot: CanvasTexture;
  private mote = new Float32Array(MOTES * 3); private moteV: number[] = [];
  private t = 0; private flare = 0;
  readonly x: number; readonly z: number;
  constructor(parent: Object3D, x: number, z: number, colour: WarpColour, label: string) {
    this.x = x; this.z = z;
    const col = WARP_COLOURS[colour];
    this.root.name = 'warp-gate'; this.root.position.set(x, 0, z);
    // the two posts as one mesh (two cylinders merged by hand: one geometry, one draw call)
    const post = new CylinderGeometry(TUBE, TUBE, H - W / 2, 8, 1, true), n = post.attributes.position.count;
    const pos = new Float32Array(n * 6), src = post.attributes.position.array as Float32Array;
    for (let i = 0; i < n; i++) for (const [s, o] of [[-1, 0], [1, n]] as const) { pos[(o + i) * 3] = src[i * 3] + s * W / 2; pos[(o + i) * 3 + 1] = src[i * 3 + 1] + (H - W / 2) / 2; pos[(o + i) * 3 + 2] = src[i * 3 + 2]; }
    const idx = post.index!.array, both: number[] = []; for (const o of [0, n]) for (let i = 0; i < idx.length; i++) both.push(idx[i] + o);
    const posts = new BufferGeometry(); posts.setAttribute('position', new BufferAttribute(pos, 3)); posts.setIndex(both); post.dispose();
    // the tubes are solid colour (additive washed them to white over the bright arena floor); the sheen inside stays a soft glow
    const solid = new MeshBasicMaterial({ color: col, fog: false, toneMapped: false, transparent: true });
    this.tubes = new Mesh(posts, solid);
    this.arch = new Mesh(new TorusGeometry(W / 2, TUBE, 8, 24, Math.PI), solid); this.arch.position.y = H - W / 2;
    this.sheen = new Mesh(new PlaneGeometry(W, H), glow(col, this.sheenTex, 0.7)); this.sheen.position.y = H / 2;
    this.frame.add(this.tubes, this.arch, this.sheen);
    // motes rising inside the frame
    this.dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d')!, r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; return t; })();
    const geo = new BufferGeometry(); geo.setAttribute('position', new BufferAttribute(this.mote, 3));
    for (let i = 0; i < MOTES; i++) this.respawn(i, Math.random() * H);
    this.motes = new Points(geo, new PointsMaterial({ color: col, size: 0.09, map: this.dot, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    this.frame.add(this.motes);
    // the name above the frame (always facing the camera)
    this.plateTex = plateTexture(label, col);
    this.plate = new Sprite(new SpriteMaterial({ map: this.plateTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.plate.scale.set(3.2, 0.6, 1); this.plate.position.y = H + 0.55; // sized for the high boss-arena camera (readable at 844x390)
    for (const o of [this.tubes, this.arch, this.sheen, this.motes, this.plate]) { o.renderOrder = 6; o.frustumCulled = false; }
    this.root.add(this.frame, this.plate);
    this.root.scale.setScalar(1e-3);
    parent.add(this.root);
  }
  private respawn(i: number, y = 0) { this.mote.set([(Math.random() - 0.5) * (W - 0.3), y, (Math.random() - 0.5) * 0.2], i * 3); this.moteV[i] = 0.5 + Math.random() * 0.7; }
  /** fully risen: it may take the hero */
  get ready(): boolean { return this.t >= WARP_RISE_S; }
  /** the hero goes through: the frame flares (the travel follows) */
  enter() { this.flare = 1e-6; }
  update(dt: number, camera: Camera) {
    this.t += dt;
    const k = Math.min(1, this.t / WARP_RISE_S), e = 1 - (1 - k) * (1 - k);
    this.root.scale.set(1, Math.max(1e-3, e), 1); // grows up out of the ground
    this.frame.rotation.y = Math.atan2(camera.position.x - this.x, camera.position.z - this.z);
    if (this.flare > 0) this.flare = Math.min(1, this.flare + dt / 0.5);
    const pulse = 0.82 + 0.18 * Math.sin(this.t * 4);
    (this.tubes.material as MeshBasicMaterial).opacity = Math.min(1, 0.85 + 0.15 * pulse + this.flare); // (one material for the posts and the top)
    (this.sheen.material as MeshBasicMaterial).opacity = Math.min(1, 0.7 * pulse + this.flare * 0.6);
    (this.plate.material as SpriteMaterial).opacity = k;
    for (let i = 0; i < MOTES; i++) { const y = this.mote[i * 3 + 1] + this.moteV[i] * dt * (1 + 2 * this.flare); if (y > H) this.respawn(i); else this.mote[i * 3 + 1] = y; }
    (this.motes.geometry.getAttribute('position') as BufferAttribute).needsUpdate = true;
  }
  dispose() {
    this.root.removeFromParent();
    for (const m of [this.tubes, this.arch, this.sheen]) { m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); } // (the shared tube material: dispose twice is harmless)
    this.motes.geometry.dispose(); (this.motes.material as PointsMaterial).dispose(); (this.plate.material as SpriteMaterial).dispose();
    this.sheenTex.dispose(); this.plateTex.dispose(); this.dot.dispose();
  }
}
