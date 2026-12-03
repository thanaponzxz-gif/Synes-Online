// DES-031 par.B (team A): the picture of the mage's basic attack, a flying bolt. Asset first: Kenney Particle Pack sprites (CC0,
// docs/ASSETS.md) tinted lumen / violet / gold. Picture only: it follows the sim's needle events that carry `bolt`, nothing goes back.
// No ground ring, no pillar, no full-screen light; never the reserved warning orange / red.
import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';

const lin = (hex: number) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const L = lin(0x5cf2e6), V = lin(0xa78bfa), K = lin(0xffc857), W = lin(0xc7faf6);
export const BOLT_FX = {
  y: 0.9, size: [0.24, 0.28, 0.34], alpha: 0.8, edge: 1.7, tail: { len: 0.45, a: 0.35 },
  release: { size: 0.35, ticks: 3 }, hit: { size: [0.6, 0.7, 0.9], ticks: 4 }, scene: { size: 0.3, ticks: 2, a: 0.35 },
  /** team B: the design sizes (0.24-0.34 m) are a few pixels from the high camera; drawn this many times larger (for team A's review) */
  scale: 3.4, gain: 1.8, halo: 2.4, tailK: 2.2, max: 48,
} as const;
const NAMES = ['circle_03', 'light_03', 'star_06', 'spark_05'] as const;
type Tex = (typeof NAMES)[number];
interface Bolt { step: number; x0: number; z0: number; x1: number; z1: number; dx: number; dz: number; at: number }
interface Puff { tex: Tex; col: number[]; x: number; z: number; t0: number; life: number; s0: number; s1: number; a: number }

export function withMageBolt(view: View, inner: SeyrinHero): SeyrinHero {
  const loader = new TextureLoader(), tex = {} as Record<Tex, Texture>;
  for (const n of NAMES) { const t = loader.load(`${import.meta.env.BASE_URL}assets/fx/kenney/fx_kenney_${n}.png`); t.colorSpace = SRGBColorSpace; tex[n] = t; }
  const geo = new PlaneGeometry(1, 1), pool: Mesh[] = [];
  for (let i = 0; i < BOLT_FX.max; i++) {
    const m = new Mesh(geo, new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; m.name = 'mage-bolt'; view.scene.add(m); pool.push(m);
  }
  const bolts = new Map<number, Bolt>(); let puffs: Puff[] = [], t = 0, now = 0, n = 0;
  const F = BOLT_FX;
  const put = (name: Tex, col: number[], x: number, y: number, z: number, w: number, h: number, a: number, flat?: number) => {
    if (n >= pool.length || a <= 0.01) return;
    const m = pool[n++], mat = m.material as MeshBasicMaterial, g = (view as unknown as { post?: unknown }).post ? F.gain : 1;
    if (mat.map !== tex[name]) { mat.map = tex[name]; mat.needsUpdate = true; }
    mat.color.setRGB(col[0] * g, col[1] * g, col[2] * g); mat.opacity = Math.min(1, a);
    m.position.set(x, y, z); m.scale.set(w, h, 1);
    if (flat === undefined) m.quaternion.copy(view.camera.quaternion); else m.rotation.set(-Math.PI / 2, 0, flat);
    m.visible = true;
  };
  function observe(w: World, events: readonly SimEvent[]) {
    now = w.tick - 1;
    for (const e of events) {
      if (e.t === 'needle-spawn' && e.bolt) {
        bolts.set(e.id, { step: e.step ?? 0, x0: e.x, z0: e.z, x1: e.x, z1: e.z, dx: e.dx, dz: e.dz, at: e.tick });
        puffs.push({ tex: 'star_06', col: W, x: e.x + e.dx * 0.5, z: e.z + e.dz * 0.5, t0: e.tick, life: F.release.ticks, s0: F.release.size, s1: F.release.size * 1.6, a: 0.9 });
      } else if (e.t === 'needle-move') { const b = bolts.get(e.id); if (b) { b.x0 = b.x1; b.z0 = b.z1; b.x1 = e.x; b.z1 = e.z; b.at = now; } }
      else if (e.t === 'needle-hit') { const b = bolts.get(e.id); if (b) { const s = F.hit.size[b.step] ?? F.hit.size[0];
        puffs.push({ tex: 'spark_05', col: L, x: e.x, z: e.z, t0: now, life: F.hit.ticks, s0: s * 0.6, s1: s * 1.5, a: 1 }, { tex: 'star_06', col: K, x: e.x, z: e.z, t0: now, life: F.hit.ticks, s0: s * 0.5, s1: s * 1.2, a: 0.9 }); } }
      else if (e.t === 'needle-despawn') { const b = bolts.get(e.id); if (b) { if (e.reason === 'scene') puffs.push({ tex: 'circle_03', col: L, x: b.x1, z: b.z1, t0: now, life: F.scene.ticks, s0: F.scene.size, s1: F.scene.size * 1.5, a: F.scene.a }); bolts.delete(e.id); } }
      else if (e.t === 'respawn') { bolts.clear(); puffs = []; }
    }
  }
  function draw() {
    n = 0; const k0 = F.scale;
    for (const b of bolts.values()) {
      const k = Math.min(1, Math.max(0, t - (b.at - 1))), x = b.x0 + (b.x1 - b.x0) * k, z = b.z0 + (b.z1 - b.z0) * k, s = (F.size[b.step] ?? F.size[0]) * k0;
      const tl = F.tail.len * k0 * F.tailK;
      put('light_03', L, x - b.dx * tl * 0.45, F.y, z - b.dz * tl * 0.45, tl, s * 1.1, F.tail.a * 1.6, Math.atan2(-b.dz, b.dx));
      put('light_03', L, x, F.y, z, s * F.halo, s * F.halo, 0.45); // team B: a soft halo so the bolt reads from the high camera // the tail lies along the flight
      put('circle_03', V, x, F.y, z, s * F.edge, s * F.edge, F.alpha * 0.7);
      put('circle_03', L, x, F.y, z, s, s, F.alpha);
      put('star_06', W, x, F.y, z, s * 0.9, s * 0.9, F.alpha);
    }
    puffs = puffs.filter((p) => t - p.t0 <= p.life);
    for (const p of puffs) { const age = t - p.t0; if (age < 0) continue; const k = age / p.life, s = (p.s0 + (p.s1 - p.s0) * k) * k0; put(p.tex, p.col, p.x, F.y, p.z, s, s, p.a * (1 - k)); }
    for (let i = n; i < pool.length; i++) pool[i].visible = false;
  }
  (window as unknown as Record<string, unknown>).__mageBolt = { count: () => bolts.size + puffs.length };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { bolts.clear(); puffs = []; inner.onRun(w); },
    afterStep(w: World, events: readonly SimEvent[]) { inner.afterStep(w, events); observe(w, events); },
    beforeRender(w: World, alpha: number, dt: number) { t = w.tick - 2 + alpha; inner.beforeRender(w, alpha, dt); draw(); },
  };
}
