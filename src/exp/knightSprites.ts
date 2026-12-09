// DES-030 (team A): the knight's skills made grand with slash arcs and ground waves, asset first (owner 2026-12-03).
// Kenney Particle Pack sprites (CC0) tinted gold K / lumen L / white W, plus two Elemental Magic VFX LITE sheets in their own
// colours (both registered in docs/ASSETS.md). No arcane circle and no lightning pillars: those are the mage's. Never the
// reserved warning orange / red. Picture only: reads the sim's events, feeds nothing back.
// Per fragment (world XZ): the cone crop of a skill, and 25% strength within 0.65 m of the knight so the body stays readable.
import { AdditiveBlending, Color, DoubleSide, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, SRGBColorSpace, TextureLoader, Vector4, type Texture } from 'three';
import type { SimEvent, World } from '../../shared/sim/world.ts';
import type { View } from '../render/view.ts';
import type { SeyrinHero } from '../seyrin/ninjaHero.ts';
import { groundDark, setGroundDark, type DarkArea } from '../render/groundDark.ts';
import { fireUltLook } from './kaykitFx.ts';
import { NINJA } from '../../shared/data/tuning.ts';
import { spriteCap } from '../render/forestRef.ts';

const SHEETS = { zap: ['lightning_impact', 12], wind: ['wind_powerup', 14] } as const;
type Sheet = keyof typeof SHEETS;
const NAMES = ['twirl_01', 'star_06', 'circle_03', 'spark_05', 'magic_03'] as const;
type Tex = (typeof NAMES)[number];
type Mode = 'flat' | 'face' | 'up';
const lin = (hex: number) => { const c = new Color(hex); return [c.r, c.g, c.b]; };
const K = lin(0xffc857), L = lin(0x5cf2e6), W = lin(0xc7faf6), ONE = [1, 1, 1], TL = lin(0x2bb3a3);
export const KNIGHT_FX = {
  /** DES-030 asks flat .40 / face .30 / up .35; on the lit meadow gold at those levels could not be seen (team B, 2026-12-03, for team A's review) */
  level: { flat: 0.95, face: 0.6, up: 0.85 }, field: 0.3, fadeIn: 1, fadeOut: 3, gain: { C: 1.1, W: 1.15 },
  /** DES-029 par.2 dark ground under each skill: alpha, and how long one pulse holds it (ticks) */
  dark: { attack: 0.28, spin_slash: 0.48, resonant_knot: 0.58, chime_storm: 0.58, lumen_loom: 0.68, life: 10, out: 5 },
  y: { flat: 0.08, face: 1.0 }, near: { r: 0.65, k: 0.25 }, tele: 0.15, max: 32, maxLow: 12,
} as const;
const D2R = Math.PI / 180;

interface Spr {
  tex: Tex | Sheet; mode: Mode; col: number[]; t0: number; life: number; x: number; y: number; z: number;
  s0: number; s1: number; h?: number; a: number; rot: number; spin: number;
  /** cone crop: origin, direction, cos(half angle), max range */
  cone?: [ox: number, oz: number, dx: number, dz: number, cos: number, R: number];
  field?: number; action?: number; deco?: boolean;
}

export function withKnightSprites(view: View, inner: SeyrinHero): SeyrinHero {
  const loader = new TextureLoader(), B = import.meta.env.BASE_URL;
  const load = (url: string) => { const t = loader.load(url); t.colorSpace = SRGBColorSpace; return t; };
  const tex = {} as Record<Tex | Sheet, Texture>;
  for (const n of NAMES) tex[n] = load(`${B}assets/fx/kenney/fx_kenney_${n}.png`);
  for (const k of Object.keys(SHEETS) as Sheet[]) tex[k] = load(`${B}assets/fx/elemental/fx_elemental_${SHEETS[k][0]}_v01.png`);
  const geo = new PlaneGeometry(1, 1), upGeo = new PlaneGeometry(1, 1); upGeo.translate(0, 0.5, 0);
  const uPl = { value: new Vector4(0, 0, KNIGHT_FX.near.r, KNIGHT_FX.near.k) };
  interface U { uFr: { value: Vector4 }; uCo: { value: Vector4 }; uCk: { value: Vector4 } }
  const pool: { m: Mesh; mat: MeshBasicMaterial; u: U }[] = [];
  for (let i = 0; i < KNIGHT_FX.max; i++) {
    const mat = new MeshBasicMaterial({ transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false, toneMapped: false });
    const u: U = { uFr: { value: new Vector4(0, 0, 1, 1) }, uCo: { value: new Vector4() }, uCk: { value: new Vector4(-2, 1e6, 0, 0) } };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, { uPl });
      sh.vertexShader = 'uniform vec4 uFr; varying vec2 vKW;\n' + sh.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n\t#ifdef USE_MAP\n\t\tvMapUv = uv * uFr.zw + uFr.xy;\n\t#endif')
        .replace('#include <project_vertex>', '#include <project_vertex>\n\tvKW = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
      sh.fragmentShader = 'uniform vec4 uCo; uniform vec4 uCk; uniform vec4 uPl; varying vec2 vKW;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float kk = mix( uPl.w, 1.0, smoothstep( uPl.z - 0.1, uPl.z + 0.1, length( vKW - uPl.xy ) ) );
          if ( uCk.x > -1.5 ) { vec2 q = vKW - uCo.xy; float r = length( q );
            kk *= smoothstep( uCk.x - 0.04, uCk.x + 0.04, dot( q / max( r, 1e-4 ), uCo.zw ) ) * ( 1.0 - smoothstep( uCk.y - 0.25, uCk.y, r ) ); }
          diffuseColor.a *= kk; }`);
    };
    mat.customProgramCacheKey = () => 'knight-sprite';
    const m = new Mesh(geo, mat); m.visible = false; m.frustumCulled = false; m.renderOrder = 6; m.name = 'knight-sprite'; view.scene.add(m);
    pool.push({ m, mat, u });
  }
  const reducedQ = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  let live: Spr[] = [], t = 0, world: World | null = null, low = false, reduced = false;
  const darks: (DarkArea & { t0: number; field?: number })[] = [], darkNow: DarkArea[] = [];
  let hadDark = false;
  const dark = (kind: keyof typeof KNIGHT_FX.dark, t0: number, x: number, z: number, R: number, fx?: number, fz?: number, halfDeg?: number, field?: number) => {
    if (darks.length > 12) darks.shift();
    darks.push({ x, z, R, a: KNIGHT_FX.dark[kind], t0, field, th: fx === undefined ? undefined : Math.atan2(fz!, fx), half: halfDeg === undefined ? undefined : halfDeg * D2R });
  };
  const fields = new Map<number, number>(); // field id -> end tick (Infinity while it stands)
  const acts = new Map<number, { fx: number; fz: number; step: number }>();
  const isKnight = () => inner.look?.() === 'knight';
  const cap = () => (low ? KNIGHT_FX.maxLow : KNIGHT_FX.max);
  const add = (s: Partial<Spr> & Pick<Spr, 'tex' | 'mode' | 'col' | 't0' | 'life' | 'x' | 'z' | 's0'>) => {
    if (low && s.tex in SHEETS) return; // Low: no sheets
    if (live.length >= cap()) { // full: the oldest decorative star goes first, then the oldest arc; field rings stay
      let i = live.findIndex((p) => p.deco); if (i < 0) i = live.findIndex((p) => p.tex === 'twirl_01'); if (i < 0) i = live.findIndex((p) => p.field === undefined);
      if (i < 0) return; live.splice(i, 1);
    }
    live.push({ y: s.mode === 'flat' ? KNIGHT_FX.y.flat : s.mode === 'face' ? KNIGHT_FX.y.face : 0, s1: s.s0, a: 1, rot: 0, spin: 0, ...s });
  };
  const coneOf = (ox: number, oz: number, fx: number, fz: number, halfDeg: number, R: number): Spr['cone'] => [ox, oz, fx, fz, Math.cos(halfDeg * D2R), R];

  function observe(events: readonly SimEvent[]) {
    for (const e of events) {
      switch (e.t) {
        case 'action-start': acts.set(e.id, { fx: e.fx, fz: e.fz, step: e.step }); if (acts.size > 24) acts.delete(acts.keys().next().value as number); break;
        case 'action-cancel': live = live.filter((s) => !(s.action === e.id && s.t0 > e.tick)); break;
        case 'field-spawn':
          fields.set(e.id, Infinity);
          dark('chime_storm', e.tick, e.x, e.z, e.r, undefined, undefined, undefined, e.id);
          add({ tex: 'magic_03', mode: 'flat', col: L, t0: e.tick, life: 1e6, x: e.x, z: e.z, s0: e.r * 2, a: KNIGHT_FX.field / KNIGHT_FX.level.flat, field: e.id });
          break;
        case 'field-end': fields.set(e.id, e.tick); break;
        case 'attack-pulse': {
          const T = e.tick, id = e.actionId, a = acts.get(id), fx = a?.fx ?? e.fx, fz = a?.fz ?? e.fz, px = -fz, pz = fx, i = e.pulseIndex, x = e.x, z = e.z;
          const th = Math.atan2(-fz, fx); // a flat sprite's rotation that points its +x along the facing
          if (e.kind === 'attack') {
            dark('attack', T, x, z, 2.8, fx, fz, 45);
            add({ tex: 'twirl_01', mode: 'flat', col: K, t0: T, life: 4, x, z, s0: 1.8, s1: 2.8, rot: th, cone: coneOf(x, z, fx, fz, 45, 9), action: id });
            add({ tex: 'star_06', mode: 'face', col: W, t0: T, life: 3, x: x + fx * 1.2, z: z + fz * 1.2, s0: 0.5, s1: 1.2, action: id, deco: true });
            if ((a?.step ?? 0) >= 2) add({ tex: 'circle_03', mode: 'flat', col: L, t0: T, life: 5, x, z, s0: 1, s1: 3, action: id });
          } else if (e.kind === 'spin_slash') {
            dark('spin_slash', T, x, z, 2.4);
            add({ tex: 'twirl_01', mode: 'flat', col: K, t0: T, life: 6, x, z, s0: 3.8, s1: 4.8, rot: th, spin: reduced ? 0 : Math.PI / 6, action: id });
            add({ tex: 'circle_03', mode: 'flat', col: L, t0: T, life: 6, x, z, s0: 3, s1: 4.8, action: id });
            if (i === 0 && !reduced) add({ tex: 'wind', mode: 'up', col: ONE, t0: T, life: 8, x, z, s0: 2.8, h: 2, action: id });
          } else if (e.kind === 'resonant_knot') {
            const cone = coneOf(x, z, fx, fz, 45, 3.2);
            dark('resonant_knot', T, x, z, 3.2, fx, fz, 45);
            add({ tex: 'spark_05', mode: 'up', col: K, t0: T, life: 5, x: x + fx * 1.8, z: z + fz * 1.8, s0: 0.7, h: 3, action: id });
            add({ tex: 'twirl_01', mode: 'flat', col: K, t0: T, life: 6, x: x + fx * 1.6, z: z + fz * 1.6, s0: 3.2, rot: th, cone, action: id });
            add({ tex: 'zap', mode: 'flat', col: ONE, t0: T, life: 6, x: x + fx * 1.6, z: z + fz * 1.6, s0: 3.2, rot: th, cone, action: id });
          } else if (e.kind === 'chime_storm') {
            add({ tex: 'circle_03', mode: 'flat', col: K, t0: T, life: 8, x, z, s0: 1, s1: 9, action: id });
            const n = low ? 2 : 6;
            for (let j = 0; j < n; j++) { const an = (60 * j * (6 / n) + 17 * i) * D2R; add({ tex: 'star_06', mode: 'face', col: K, t0: T, life: 4, x: x + Math.cos(an) * 3.5, z: z + Math.sin(an) * 3.5, s0: 0.4, s1: 1, action: id, deco: true }); }
            if (i >= 6 && !reduced) add({ tex: 'wind', mode: 'up', col: ONE, t0: T, life: 10, x, z, s0: 3, h: 3, action: id });
          } else if (e.kind === 'lumen_loom' && fireUltLook('knight')) {
            // DES-040 §1: the red fire ult draws the rest; the ground darkens under the sim's whole hit area (the burst's circle, or the old cone)
            if (e.ring !== undefined) dark('lumen_loom', T, x, z, e.ring); else dark('lumen_loom', T, x, z, NINJA.loom.range, fx, fz, 60);
          } else if (e.kind === 'lumen_loom') {
            const h = [2.5, 3, 4][Math.min(2, i)];
            dark('lumen_loom', T, x, z, 3.6, fx, fz, 60);
            for (const o of [-0.9, 0, 0.9]) add({ tex: 'spark_05', mode: 'up', col: K, t0: T, life: 6, x: x + fx * 1.8 + px * o, z: z + fz * 1.8 + pz * o, s0: 0.5, h, action: id });
            add({ tex: 'circle_03', mode: 'flat', col: L, t0: T, life: 8, x, z, s0: 1, s1: 7.2, cone: coneOf(x, z, fx, fz, 60, 3.6), action: id });
            if (i >= 2) add({ tex: 'zap', mode: 'flat', col: ONE, t0: T, life: 8, x: x + fx * 1.8, z: z + fz * 1.8, s0: 3.6, rot: th, cone: coneOf(x, z, fx, fz, 60, 3.6), action: id });
          }
          break;
        }
        case 'respawn': case 'player-down': clear(); break;
      }
    }
  }

  function draw(w: World) {
    const hdr = !!(view as unknown as { post?: unknown }).post && !low, cam = view.camera.position, F = KNIGHT_FX;
    uPl.value.x = w.player.x; uPl.value.y = w.player.z;
    const tele = w.tele, inTele = (x: number, z: number) => { for (let i = 0; i < tele.length; i++) if (w.insideTele(tele[i], x, z, 0.2)) return true; return false; };
    let n = 0;
    const keep: Spr[] = [];
    for (const s of live) {
      const age = t - s.t0;
      let al = s.a;
      if (s.field !== undefined) { const end = fields.get(s.field); if (end === undefined) continue; if (end !== Infinity) { const out = t - end; if (out > 6) continue; al *= 1 - Math.max(0, out) / 6; } al *= Math.min(1, (age + 1) / 6); }
      else { if (age > s.life) continue; al *= Math.min(1, (age + 1) / F.fadeIn) * Math.min(1, (s.life - age) / F.fadeOut); }
      keep.push(s);
      if (age < 0 || n >= pool.length || al <= 0.01) continue;
      if (inTele(s.x, s.z)) al *= F.tele;
      const { m, mat, u } = pool[n++], k = s.field !== undefined ? 0 : Math.min(1, age / s.life), size = s.s0 + (s.s1 - s.s0) * k;
      const isSheet = s.tex in SHEETS, g = hdr ? (s.col === W ? F.gain.W : s.col === ONE ? 1 : F.gain.C) : 1, map = tex[s.tex];
      if (mat.map !== map) { mat.map = map; mat.needsUpdate = true; }
      mat.blending = isSheet ? NormalBlending : AdditiveBlending;
      if (isSheet) { const fr = Math.min(SHEETS[s.tex as Sheet][1] - 1, Math.floor(k * SHEETS[s.tex as Sheet][1])); u.uFr.value.set((fr % 8) / 8, fr < 8 ? 0.5 : 0, 1 / 8, 1 / 2); } else u.uFr.value.set(0, 0, 1, 1);
      if (s.cone) { u.uCo.value.set(s.cone[0], s.cone[1], s.cone[2], s.cone[3]); u.uCk.value.set(s.cone[4], s.cone[5], 0, 0); } else u.uCk.value.set(-2, 1e6, 0, 0);
      mat.color.setRGB(s.col[0] * g, s.col[1] * g, s.col[2] * g); mat.opacity = Math.min(1, al * F.level[s.mode] * (isSheet ? 2 : 1));
      if ((view.fr?.level ?? 0) >= 2) { const cp = spriteCap(s.tex, s.col === K, view.fr.trim); if (cp) { mat.opacity = Math.min(mat.opacity, cp.cap); if (cp.teal) mat.color.setRGB(TL[0] * g, TL[1] * g, TL[2] * g); } } // forest-ref-A2: ring sprites take the palette's cap (forestRef.ts spriteCap)
      m.geometry = s.mode === 'up' ? upGeo : geo; m.position.set(s.x, s.y, s.z);
      if (s.mode === 'flat') { m.rotation.set(-Math.PI / 2, 0, s.rot + s.spin * age); m.scale.set(size, size, 1); }
      else if (s.mode === 'face') { m.quaternion.copy(view.camera.quaternion); m.scale.set(size, size, 1); }
      else { m.rotation.set(0, Math.atan2(cam.x - s.x, cam.z - s.z), 0); m.scale.set(size, s.h ?? size, 1); }
      m.visible = true;
    }
    for (let i = n; i < pool.length; i++) pool[i].m.visible = false;
    live = keep;
    if (groundDark.patched && !low) { // DES-029 par.2: the same ground tint as the mage, under the real hit areas
      darkNow.length = 0;
      for (let i = darks.length - 1; i >= 0; i--) {
        const d = darks[i], age = t - d.t0, F2 = F.dark;
        let k: number;
        if (d.field !== undefined) { const end = fields.get(d.field); if (end === undefined) { darks.splice(i, 1); continue; } k = Math.min(1, (age + 1) / 4) * (end === Infinity ? 1 : Math.max(0, 1 - (t - end) / 6)); }
        else { if (age > F2.life) { darks.splice(i, 1); continue; } k = Math.min(1, age + 1) * Math.min(1, (F2.life - age) / F2.out); }
        if (age >= 0 && k > 0.01) darkNow.push({ x: d.x, z: d.z, R: d.R, a: d.a * k, th: d.th, half: d.half });
      }
      if (darkNow.length || hadDark) { setGroundDark(darkNow); hadDark = darkNow.length > 0; }
    }
    for (const [id, end] of fields) if (end !== Infinity && t - end > 12) fields.delete(id);
  }

  function clear() { live = []; darks.length = 0; if (hadDark) { setGroundDark([]); hadDark = false; } fields.clear(); for (const p of pool) p.m.visible = false; }
  (window as unknown as Record<string, unknown>).__knightSprites = { count: () => live.length, max: () => cap() };
  return {
    blade: () => inner.blade?.() ?? null,
    look: () => inner.look?.() ?? null,
    onRun(w: World) { clear(); acts.clear(); world = w; inner.onRun(w); },
    afterStep(w: World, events: readonly SimEvent[]) { inner.afterStep(w, events); if (isKnight()) observe(events); },
    beforeRender(w: World, alpha: number, dt: number) {
      t = w.tick - 2 + alpha; world = w; reduced = !!reducedQ?.matches; low = view.q.tier === 'low' || reduced;
      inner.beforeRender(w, alpha, dt);
      if (isKnight()) draw(w); else if (live.length) clear();
    },
  };
}
