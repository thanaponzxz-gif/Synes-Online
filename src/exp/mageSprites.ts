// Asset-first skill effects (owner 2026-12-03: "skills pull from assets first"): the mage's skills drawn with sprites of the
// Kenney Particle Pack 1.1 (CC0, public/assets/fx/kenney/, registered in docs/ASSETS.md) on top of the DES-028 layers.
// Picture only: it reads the sim's events (action start, pulses, the storm field) and never feeds anything back.
// White sprites tinted to the Synes palette only (violet / lumen / white); never the reserved warning orange / red.
// With the post chain on, colours go in as HDR so the DES-029 bloom picks them up.
import { AdditiveBlending, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, type Texture } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { fireUltLook } from './kaykitFx.ts';

// Animated sheets of Elemental Magic VFX LITE (walrussoundqueen.itch.io; free for games, not for resale as assets; the owner approved its use
// in this repo on 2026-12-03): 8 columns x 2 rows of 192 px, played once over the sprite's life. They keep their own violet / blue / teal.
const SHEETS = { arcane: ['arcane_circle', 16], zap: ['lightning_impact', 12], wind: ['wind_powerup', 14] } as const;
type Sheet = keyof typeof SHEETS;
const ONE = [1, 1, 1];
const NAMES = ['magic_01', 'magic_02', 'magic_03', 'light_03', 'twirl_01', 'spark_05', 'spark_06', 'star_09', 'star_06', 'circle_03'] as const;
type Tex = (typeof NAMES)[number];
type Mode = 'flat' | 'face' | 'up';
const V = [0.655, 0.545, 0.98], L = [0.36, 0.95, 0.9], W = [0.78, 0.98, 0.965];
/** HDR gain into the bloom (DES-029 fallback values: white 2, colour 1.6) */
const GAIN = { W: 1.15, C: 1.1 };
/** stage levels (team B): many additive sprites stack under the bloom, so each is drawn well below full strength and the caster stays readable */
const LEVEL = { flat: 0.55, face: 0.3, up: 0.6 };

interface Spr {
  tex: Tex | Sheet; mode: Mode; col: number[]; t0: number; life: number;
  x: number; y: number; z: number;
  /** size in metres at birth and at death (flat / face: square side; up: width, with `h` the height) */
  s0: number; s1: number; h?: number;
  a: number; fadeIn: number; fadeOut: number; rot: number; spin: number;
  /** follows the storm field with this id until its end */
  field?: number;
}
const MAX = 56;

export function withMageSprites(view: View, inner: SeyrinHero): SeyrinHero {
  const loader = new TextureLoader(), base = `${import.meta.env.BASE_URL}assets/fx/kenney/fx_kenney_`;
  const tex = {} as Record<Tex, Texture>;
  for (const n of NAMES) { const t = loader.load(`${base}${n}.png`); t.colorSpace = SRGBColorSpace; tex[n] = t; }
  const sheet = {} as Record<Sheet, Texture>;
  for (const k of Object.keys(SHEETS) as Sheet[]) { const t = loader.load(`${import.meta.env.BASE_URL}assets/fx/elemental/fx_elemental_${SHEETS[k][0]}_v01.png`); t.colorSpace = SRGBColorSpace; t.repeat.set(1 / 8, 1 / 2); sheet[k] = t; }
  const texOf = (n: Tex | Sheet): Texture => (n in SHEETS ? sheet[n as Sheet] : tex[n as Tex]);
  const geo = new PlaneGeometry(1, 1), upGeo = new PlaneGeometry(1, 1); upGeo.translate(0, 0.5, 0);
  const pool: Mesh[] = [];
  for (let i = 0; i < MAX; i++) {
    const m = new Mesh(geo, new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false }));
    m.visible = false; m.frustumCulled = false; m.renderOrder = 6; m.name = 'mage-sprite'; view.scene.add(m); pool.push(m);
    // a sheet texture is shared: each mesh points it at its own frame right before it is drawn
    m.onBeforeRender = () => { const fr = m.userData.frame as number, map = (m.material as MeshBasicMaterial).map; if (fr >= 0 && map) map.offset.set((fr % 8) / 8, fr < 8 ? 0.5 : 0); };
  }
  let live: Spr[] = [], t = 0, boltRun = false;
  const fields = new Map<number, { x: number; z: number; end: number; action: number }>();
  const acts = new Map<number, { x: number; z: number; fx: number; fz: number }>();
  const isMage = () => inner.look?.() === 'mage';
  const add = (s: Partial<Spr> & Pick<Spr, 'tex' | 'mode' | 'col' | 't0' | 'life' | 'x' | 'z' | 's0'>) => {
    if (live.length >= MAX) live.shift();
    live.push({ y: 0.06, s1: s.s0, a: 1, fadeIn: 2, fadeOut: 5, rot: 0, spin: 0, ...s });
  };
  /** an upright lightning bolt with a white core and a star at its top */
  const bolt = (x: number, z: number, h: number, t0: number, col: number[], w = 1.5) => {
    add({ tex: 'spark_05', mode: 'up', col, t0, life: 7, x, z, y: 0, s0: w, h, a: 1, fadeIn: 1, fadeOut: 4 });
    add({ tex: 'spark_06', mode: 'up', col: W, t0: t0 + 1, life: 6, x, z, y: 0, s0: w * 0.7, h: h * 0.92, a: 0.9, fadeIn: 1, fadeOut: 4 });
    add({ tex: 'star_06', mode: 'face', col: W, t0, life: 6, x, z, y: 0.5, s0: 1.2, s1: 2.6, a: 0.9, fadeIn: 1, fadeOut: 4 });
  };

  function observe(events: readonly SimEvent[]) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start': {
          acts.set(e.id, { x: e.x, z: e.z, fx: e.fx, fz: e.fz });
          if (acts.size > 24) acts.delete(acts.keys().next().value as number);
          const T = e.startTick;
          if (e.kind === 'spin_slash') { // a seal spinning under the feet and a vortex at waist height
            add({ tex: 'magic_03', mode: 'flat', col: L, t0: T, life: 20, x: e.x, z: e.z, s0: 3.4, s1: 5.6, spin: 0.22, fadeIn: 3, fadeOut: 6 });
            add({ tex: 'twirl_01', mode: 'flat', col: V, t0: T + 3, life: 16, x: e.x, z: e.z, y: 0.9, s0: 4.4, s1: 5.4, spin: -0.4, a: 0.9, fadeOut: 6 });
            add({ tex: 'twirl_01', mode: 'flat', col: L, t0: T + 3, life: 16, x: e.x, z: e.z, y: 1.5, s0: 3.2, s1: 4.4, spin: -0.4, rot: Math.PI, a: 0.7, fadeOut: 6 });
            add({ tex: 'wind', mode: 'up', col: ONE, t0: T, life: 20, x: e.x, z: e.z, y: 0, s0: 4.2, h: 4.2, a: 1.5, fadeIn: 1, fadeOut: 2 });
          } else if (e.kind === 'resonant_knot') { // the seal gathers in front while the knot is tied
            add({ tex: 'arcane', mode: 'flat', col: ONE, t0: T, life: 26, x: e.x + e.fx * 1.8, z: e.z + e.fz * 1.8, y: 0.1, s0: 5.4, a: 1.7, fadeIn: 1, fadeOut: 2 });
            add({ tex: 'magic_02', mode: 'flat', col: L, t0: T + 4, life: 20, x: e.x + e.fx * 1.8, z: e.z + e.fz * 1.8, y: 0.08, s0: 3.4, s1: 3.4, spin: -0.09, a: 0.8, fadeIn: 6, fadeOut: 6 });
          } else if (e.kind === 'lumen_loom' && !fireUltLook('mage')) { // DES-040 §1: with the red fire ult this is left out
            const cx = e.x + e.fx * 2, cz = e.z + e.fz * 2;
            add({ tex: 'magic_03', mode: 'flat', col: L, t0: T, life: 33, x: cx, z: cz, s0: 3, s1: 7.4, spin: 0.06, fadeIn: 5, fadeOut: 8 });
            add({ tex: 'arcane', mode: 'flat', col: ONE, t0: T, life: 34, x: cx, z: cz, y: 0.1, s0: 7.6, a: 1.7, fadeIn: 1, fadeOut: 2 });
            add({ tex: 'wind', mode: 'up', col: ONE, t0: T, life: 14, x: e.x, z: e.z, y: 0, s0: 3.6, h: 3.6, a: 1.4, fadeIn: 1, fadeOut: 2 });
            add({ tex: 'light_03', mode: 'face', col: V, t0: T, life: 10, x: e.x, z: e.z, y: 1.2, s0: 4.5, s1: 1.2, a: 0.7, fadeIn: 3, fadeOut: 2 }); // light drawn in before the first cut
          }
          break;
        }
        case 'field-spawn': {
          fields.set(e.id, { x: e.x, z: e.z, end: Infinity, action: e.actionId });
          const d = e.r * 2;
          add({ tex: 'magic_03', mode: 'flat', col: L, t0: e.tick, life: 1e6, x: e.x, z: e.z, s0: d * 1.02, spin: 0.012, a: 0.95, fadeIn: 6, fadeOut: 9, field: e.id });
          add({ tex: 'magic_02', mode: 'flat', col: V, t0: e.tick, life: 1e6, x: e.x, z: e.z, y: 0.09, s0: d * 0.74, spin: -0.02, a: 0.9, fadeIn: 6, fadeOut: 9, field: e.id });
          add({ tex: 'magic_01', mode: 'flat', col: W, t0: e.tick, life: 1e6, x: e.x, z: e.z, y: 0.12, s0: d * 0.42, spin: 0.035, a: 0.6, fadeIn: 6, fadeOut: 9, field: e.id });
          add({ tex: 'arcane', mode: 'flat', col: ONE, t0: e.tick, life: 30, x: e.x, z: e.z, y: 0.14, s0: d * 0.62, a: 1.6, fadeIn: 1, fadeOut: 2 });
          break;
        }
        case 'field-end': { const f = fields.get(e.id); if (f) f.end = e.tick; break; }
        case 'attack-pulse': {
          const T = e.tick, a = acts.get(e.actionId), fx = a?.fx ?? e.fx, fz = a?.fz ?? e.fz;
          if (e.kind === 'spin_slash') {
            add({ tex: 'zap', mode: 'flat', col: ONE, t0: T, life: 9, x: e.x, z: e.z, y: 0.22, s0: 5.8, a: 1.6, fadeIn: 1, fadeOut: 2 });
            add({ tex: 'star_09', mode: 'face', col: L, t0: T, life: 6, x: e.x, z: e.z, y: 1.1, s0: 2.2, s1: 4.6, a: 0.85, fadeIn: 1, fadeOut: 4 });
            for (let i = 0; i < 4; i++) { const an = Math.PI / 4 + (Math.PI / 2) * i + e.pulseIndex * 0.6; bolt(e.x + Math.cos(an) * 1.7, e.z + Math.sin(an) * 1.7, 3.8, T, i % 2 ? V : L, 1.1); }
          } else if (e.kind === 'resonant_knot') {
            const px = -fz, pz = fx; // the three chords of the knot land in front
            bolt(e.x + fx * 1.1, e.z + fz * 1.1, 4.5, T, L);
            bolt(e.x + fx * 1.9 + px * 0.8, e.z + fz * 1.9 + pz * 0.8, 5.5, T + 1, V, 1.7);
            bolt(e.x + fx * 2.5 - px * 0.9, e.z + fz * 2.5 - pz * 0.9, 6, T + 2, L, 1.9);
            add({ tex: 'star_09', mode: 'face', col: W, t0: T, life: 8, x: e.x + fx * 1.9, z: e.z + fz * 1.9, y: 1.4, s0: 2.5, s1: 6, a: 1, fadeIn: 1, fadeOut: 6 });
            add({ tex: 'circle_03', mode: 'flat', col: L, t0: T, life: 7, x: e.x + fx * 1.8, z: e.z + fz * 1.8, y: 0.2, s0: 1.5, s1: 6, a: 0.8, fadeIn: 1, fadeOut: 5 });
          } else if (e.kind === 'chime_storm') {
            const last = e.pulseIndex >= 6;
            add({ tex: 'zap', mode: 'flat', col: ONE, t0: T, life: 9, x: e.x, z: e.z, y: 0.22, s0: 9.6, a: 1.5, fadeIn: 1, fadeOut: 2 });
            for (let i = 0; i < 6; i++) { const an = ((60 * i + 17 * e.pulseIndex) * Math.PI) / 180; bolt(e.x + Math.cos(an) * 3, e.z + Math.sin(an) * 3, 5.5, T + (i % 3), i % 2 ? V : L, 1.4); }
            if (last) { bolt(e.x, e.z, 7, T, W, 2.6); add({ tex: 'star_09', mode: 'face', col: W, t0: T, life: 9, x: e.x, z: e.z, y: 2, s0: 3, s1: 8, a: 1, fadeIn: 1, fadeOut: 7 }); }
          } else if (e.kind === 'lumen_loom' && !fireUltLook('mage')) { // DES-040 §1: with the red fire ult this is left out
            const k = e.pulseIndex, fin = k >= 2, px = -fz, pz = fx, cx = e.x + fx * 2, cz = e.z + fz * 2;
            const fan = fin ? [-1.3, -0.65, 0, 0.65, 1.3] : [-0.9, 0, 0.9], hs = fin ? [6, 7, 8, 7, 6] : k ? [5.5, 5.5, 5.5] : [4.5, 4.5, 4.5];
            fan.forEach((o, i) => bolt(cx + px * o, cz + pz * o, hs[i], T + (i % 2), i % 2 ? V : L, fin ? 2.1 : 1.6));
            add({ tex: 'star_09', mode: 'face', col: W, t0: T, life: fin ? 10 : 7, x: cx, z: cz, y: 1.6, s0: 3, s1: fin ? 9 : 6, a: 1, fadeIn: 1, fadeOut: fin ? 8 : 5 });
            add({ tex: 'zap', mode: 'flat', col: ONE, t0: T, life: 9, x: cx, z: cz, y: 0.22, s0: fin ? 9.5 : 7, a: 1.6, fadeIn: 1, fadeOut: 2 });
          } else if (e.kind === 'attack' && !boltRun) {
            add({ tex: 'star_06', mode: 'face', col: L, t0: T, life: 5, x: e.x + fx * 1.5, z: e.z + fz * 1.5, y: 1.1, s0: 1.4, s1: 3, a: 0.8, fadeIn: 1, fadeOut: 3 });
          }
          break;
        }
        case 'respawn': case 'player-down': live = live.filter((s) => s.field !== undefined); break;
      }
    }
  }

  function draw() {
    const hdr = !!(view as unknown as { post?: unknown }).post, cam = view.camera.position;
    let n = 0;
    const keep: Spr[] = [];
    for (const s of live) {
      let age = t - s.t0, life = s.life, out = 0;
      if (s.field !== undefined) { const f = fields.get(s.field); if (!f) continue; if (f.end !== Infinity) { out = t - f.end; if (out > s.fadeOut) continue; } }
      else if (age > life) continue;
      keep.push(s);
      if (age < 0 || n >= MAX) continue;
      const k = s.field !== undefined ? 0 : Math.min(1, age / life);
      let al = s.a * Math.min(1, (age + 1) / s.fadeIn);
      al *= s.field !== undefined ? (out > 0 ? 1 - out / s.fadeOut : 1) : Math.min(1, (life - age) / s.fadeOut);
      if (al <= 0.01) continue;
      const m = pool[n++], mat = m.material as MeshBasicMaterial, size = s.s0 + (s.s1 - s.s0) * k, g = hdr ? (s.col === W ? GAIN.W : s.col === ONE ? 1.35 : GAIN.C) : 1;
      const map = texOf(s.tex);
      if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      m.userData.frame = s.tex in SHEETS ? Math.min(SHEETS[s.tex as Sheet][1] - 1, Math.floor(k * SHEETS[s.tex as Sheet][1])) : -1;
      mat.color.setRGB(s.col[0] * g, s.col[1] * g, s.col[2] * g); mat.opacity = Math.min(1, al * LEVEL[s.mode]);
      m.geometry = s.mode === 'up' ? upGeo : geo;
      m.position.set(s.x, s.y, s.z);
      if (s.mode === 'flat') { m.rotation.set(-Math.PI / 2, 0, s.rot + s.spin * age); m.scale.set(size, size, 1); }
      else if (s.mode === 'face') { m.quaternion.copy(view.camera.quaternion); m.scale.set(size, size, 1); }
      else { m.rotation.set(0, Math.atan2(cam.x - s.x, cam.z - s.z), 0); m.scale.set(size, (s.h ?? size) * Math.min(1, (age + 1) / 2), 1); }
      m.visible = true;
    }
    for (let i = n; i < MAX; i++) pool[i].visible = false;
    live = keep;
    for (const [id, f] of fields) if (f.end !== Infinity && t - f.end > 12) fields.delete(id);
  }

  const clear = () => { live = []; fields.clear(); acts.clear(); for (const m of pool) m.visible = false; };
  (window as unknown as Record<string, unknown>).__mageSprites = { count: () => live.length };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { clear(); inner.onRun(w); },
    afterStep(w: World, events: readonly SimEvent[]) { inner.afterStep(w, events); boltRun = (w as unknown as { variant?: { combatClass?: string } }).variant?.combatClass === 'mage'; if (isMage()) observe(events); },
    beforeRender(w: World, alpha: number, dt: number) { t = w.tick - 2 + alpha; inner.beforeRender(w, alpha, dt); if (isMage()) draw(); else if (live.length) clear(); },
  };
}
