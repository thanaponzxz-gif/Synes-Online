// P-D · DES-022 §2 L1 "Rendering V2" (team B, Claude). Render-only: never reads or writes the sim.
// Proof week (ADR-020): on by default; `?look=0` turns it off with the rest of the proof-week look (look.ts).
//   1. far backdrop: ONE mesh drawn at the far plane (gl_Position.z = w, so camera.far never clips it): gradient sky, three mountain
//      silhouette layers and a far forest band, all hazed toward the live fog colour = +1 call (round 2: no clouds, no floating island,
//      only the azimuth/elevation sector the game camera can see; hidden once the arena weight reaches 1)
//   2. tone: lighter fog (pushed back), warmer sun, cooler sky light, a greener ground bounce, more saturated grass (0 calls)
//   3. gradient shading on trees/bushes (darker cool base -> warm lit top) and a glow boost + own-hue rim on crystals (0 calls)
//   4. rim light on the hero and the companions only (an allowlist; never monsters or the boss), weaker, never on reserved-hue texels (0 calls)
//   5. field light shafts, Medium/High only: ONE additive draw that also holds the DES-004 shrine shafts, so the two never draw together
//   6. large soft colour variation painted into the ground canvas (build time only, the path is left untouched) (0 calls)
//   7. the existing pond: ripples, a deep-to-shallow tint and a soft edge (not on Low) (0 calls)
// Arena: every v2 part fades with the arena weight (backdrop -> fog colour, shafts/rim -> 0), so the boss arena keeps the DES-004 look.
// Every colour/number below is "ค่าทดลอง รอทีม A" (DES-022 §11 items 1, 3, 10): team B picked conservative values to make the flag
// reviewable; none of them is a design decision. No colour is near the warning orange #FF7A1A / red #FF3355 (tests/lookV2.test.ts).
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial, SRGBColorSpace, type Material,
} from 'three';
import type { Tone } from './tones.ts';
import type { Tier } from './quality.ts';

/** on by default since the proof week (look.ts lookFromQuery: `?look=0` = off) */

/** per tier: what is on (DES-022 §2: shafts Medium/High only; Low keeps the cheapest parts) */
export interface V2Tier { shafts: boolean; rim: boolean; water: boolean }
export const V2_TIERS: Readonly<Record<Tier, V2Tier>> = {
  low: { shafts: false, rim: false, water: false },
  medium: { shafts: true, rim: true, water: true },
  high: { shafts: true, rim: true, water: true },
};

/** ค่าทดลอง รอทีม A (DES-022 §11 items 1 and 3). sRGB hex. */
export const V2 = {
  sky: { horizon: 0xd6edf9, mid: 0x7cc0f2, zenith: 0x3d8fe3 },
  /** far, mid, near: [colour, haze at the ridge] */
  mountains: [[0x9db3e2, 0.42], [0x7c9fd0, 0.3], [0x5f8fb4, 0.22]] as [number, number][],
  forest: [0x3c7c5c, 0.32] as [number, number],
  tone: {
    fog: 0xc9e8f6, fogNear: 34, fogFar: 60, hemiSky: 0xa9c4e8, hemiGround: 0x4e7a45, hemiI: 1.24, sun: 0xffe5bb, sunI: 3.0, // 2026-12-03 designer review: less fill light so shadows hold
  },
  /** trees/bushes: colour multiplier at the base and at the top of the crown */
  foliage: { lo: [0.8, 0.85, 0.94] as [number, number, number], hi: [1.1, 1.08, 0.97] as [number, number, number] },
  crystal: { glow: 1.3, rim: 0.9, rimPow: 2.0 },
  /** round 2 (DES-023 R3): #E4F6FF stays for testing, half the round-1 strength (k 0.5 -> 0.25); texels whose own colour is near the warning hues take none */
  rim: { color: 0xe4f6ff, k: 0.25, pow: 2.5 },
  shaft: { color: 0xfff0c8, i: 0.13 },
  water: { deep: 0x1f6f97, shallow: 0x58c3df, foam: 0xeefcff, opacity: [0.74, 0.5] as [number, number] },
  /** soft ground patches (painted, soft-light): sunny yellow-green, deep blue-green, fresh green. They are painted only while the ground is
   *  more than `fadeFrom` m of z from the arena and are gone at `fadeTo` (DES-023 R5: the arena ground keeps its DES-004 paint) */
  ground: { cols: [0xc2df78, 0x2f7a55, 0x86d466], alpha: 0.42, fadeFrom: -42, fadeTo: -62 },
} as const;

/** every colour of the v2 look, for the reserved-colour test */
export function v2Colors(): number[] {
  return [V2.sky.horizon, V2.sky.mid, V2.sky.zenith, ...V2.mountains.map((m) => m[0]), V2.forest[0],
    V2.tone.fog, V2.tone.hemiSky, V2.tone.hemiGround, V2.tone.sun, V2.rim.color, V2.shaft.color,
    V2.water.deep, V2.water.shallow, V2.water.foam, ...V2.ground.cols];
}

/** v2 tone: only the stage-1 meadow tone (dewlight, also after envTone); every other tone is returned unchanged (and v2 stays off) */
export function lookV2Tone(t: Tone): Tone {
  if (!t.id.startsWith('dewlight') || t.id.endsWith('-v2')) return t;
  const v = V2.tone;
  return { ...t, id: t.id + '-v2', fog: v.fog, fogNear: v.fogNear, fogFar: v.fogFar, hemiSky: v.hemiSky, hemiGround: v.hemiGround, hemiI: v.hemiI, sun: v.sun, sunI: v.sunI };
}
export const isV2Tone = (t: Tone) => t.id.endsWith('-v2');

// ------------------------------------------------------------------ deterministic helpers (render-only: trig and an own PRNG are fine)
function prng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const D2R = Math.PI / 180;
/** unit direction for azimuth (deg, 0 = −z = the default view, + to the right/+x) and elevation (deg) */
function dir(az: number, el: number): [number, number, number] { const c = Math.cos(el * D2R); return [Math.sin(az * D2R) * c, Math.sin(el * D2R), -Math.cos(az * D2R) * c]; }
const srgb = (hex: number, k = 1): [number, number, number] => [Math.min(1, ((hex >> 16) & 255) / 255 * k), Math.min(1, ((hex >> 8) & 255) / 255 * k), Math.min(1, (hex & 255) / 255 * k)];

// ------------------------------------------------------------------ 1. far backdrop
export interface BackdropData { position: Float32Array; col: Float32Array; haze: Float32Array; kind: Float32Array; tris: number; layers: { name: string; first: number; count: number }[] }
/** Triangles in draw order (later ones paint over earlier ones; all sit at the far plane): sky dome, far mountains, mid mountains,
 *  near mountains, forest band. kind 0 = sky (colour from the view direction per pixel), 1 = vertex colour hazed by aHaze.
 *  Angles: at the field camera (22.5° down, fov 48) the top of the screen is ~1.5° above the horizon and the fogged ground ends ~3.9°
 *  below it, so everything is placed in that band (−4°..+2.5°). Round 2 (DES-023 R2/R7): nothing is built for what the game camera
 *  cannot see: no cloud banks (they sat 0.35°..1.6° up: a few pixels at the top edge), no floating island, only the azimuth sector
 *  ±AZ_SPAN around the view direction (the camera never turns) and the elevation band that can reach the screen. */
export const AZ_SPAN = 105;
export function buildBackdrop(o: { seed?: number } = {}): BackdropData {
  const P: number[] = [], C: number[] = [], H: number[] = [], K: number[] = [], layers: BackdropData['layers'] = [];
  const tri = (a: number[], b: number[], c: number[], ca: number[], cb: number[], cc: number[], ha: number, hb: number, hc: number, kind: number) => {
    P.push(...a, ...b, ...c); C.push(...ca, ...cb, ...cc); H.push(ha, hb, hc); K.push(kind, kind, kind);
  };
  const begin = (name: string) => layers.push({ name, first: P.length / 9, count: 0 });
  const end = () => { const l = layers[layers.length - 1]; l.count = P.length / 9 - l.first; };
  const rnd = prng((o.seed ?? 1) * 7349 + 3);
  const wrap = (az: number) => ((az % 360) + 540) % 360 - 180; // -180..180, 0 = the view direction
  const inSpan = (az: number) => Math.abs(wrap(az)) <= AZ_SPAN;
  // sky dome (colour per pixel in the shader): below -6° the fog colour is the background anyway, so the dome starts there
  begin('sky');
  const rings = [-6, -2, 1, 4, 10, 25, 90], SEG = 30, Z: number[] = [0, 0, 0];
  for (let i = 0; i + 1 < rings.length; i++) for (let a0 = -Math.ceil(AZ_SPAN / SEG) * SEG; a0 < Math.ceil(AZ_SPAN / SEG) * SEG; a0 += SEG) {
    const a1 = a0 + SEG, e0 = rings[i], e1 = rings[i + 1];
    const p00 = dir(a0, e0), p10 = dir(a1, e0), p01 = dir(a0, e1), p11 = dir(a1, e1);
    tri(p00, p10, p11, Z, Z, Z, 0, 0, 0, 0); tri(p00, p11, p01, Z, Z, Z, 0, 0, 0, 0);
  }
  end();
  // a slow base line: periodic sum of sines (integer frequencies, so it closes at 360°)
  const wave = (base: number, amp: number) => {
    const f = [2 + Math.floor(rnd() * 2), 5 + Math.floor(rnd() * 3)], p = [rnd() * 6.283, rnd() * 6.283];
    return (az: number) => base + amp * (0.65 * Math.sin(az * D2R * f[0] + p[0]) + 0.35 * Math.sin(az * D2R * f[1] + p[1]));
  };
  /** crown line over 360° sampled every 360/segs degrees: the highest of many overlapping shapes (mountain peaks, pines, round trees)
   *  standing on base(az); each shape keeps its own value (light/dark). The whole circle is still drawn from the random stream so the
   *  silhouette in front of the camera does not depend on AZ_SPAN. */
  const crownOf = (segs: number, base: (az: number) => number, shape: () => { hw: number; h: number; kind: 'peak' | 'pine' | 'round'; v: number; gap: number }) => {
    const step = 360 / segs, crown = new Float32Array(segs + 1).fill(-99), val = new Float32Array(segs + 1).fill(1);
    for (let az = -6; az < 360;) {
      const s = shape(), skew = (rnd() - 0.5) * 0.5;
      for (let j = Math.floor((az - s.hw) / step); j <= Math.ceil((az + s.hw) / step); j++) {
        let u = (j * step - az) / s.hw; if (u < -1 || u > 1) continue;
        u = u < skew ? (u - skew) / (1 + skew) : (u - skew) / (1 - skew); // asymmetric peaks
        const k = ((j % segs) + segs) % segs, y = base(k * step) + s.h * (s.kind === 'peak' ? Math.pow(1 - Math.abs(u), 1.25) : s.kind === 'pine' ? 1 - Math.abs(u) : Math.sqrt(Math.max(0, 1 - u * u)) * 0.85);
        if (y > crown[k]) { crown[k] = y; val[k] = s.v; }
      }
      az += s.gap;
    }
    for (let k = 0; k < segs; k++) if (crown[k] < -98) crown[k] = base(k * step);
    crown[segs] = crown[0]; val[segs] = val[0];
    return { crown, val, step };
  };
  /** a silhouette strip from −8° (pure fog) up to the crown; each segment is one flat facet, lighter when it faces the sun (+x, right) */
  const strip = (c: ReturnType<typeof crownOf>, hex: number, haze: number, shade: number) => {
    const { crown, val, step } = c, bot = srgb(hex, 0.9);
    for (let j = 0; j + 1 < crown.length; j++) {
      const a0 = j * step, a1 = a0 + step, t0 = crown[j], t1 = crown[j + 1], lit = Math.max(-1, Math.min(1, -(t1 - t0) / step * 1.5));
      if (!inSpan(a0) && !inSpan(a1)) continue;
      const top = srgb(hex, val[j] * (1 + shade * lit));
      tri(dir(a0, -8), dir(a1, -8), dir(a1, t1), bot, bot, top, 1, 1, haze, 1);
      tri(dir(a0, -8), dir(a1, t1), dir(a0, t0), bot, top, top, 1, haze, haze, 1);
    }
  };
  const M = V2.mountains;
  const peaks = (hw0: number, hw1: number, h0: number, h1: number) => () => { const hw = hw0 + rnd() * (hw1 - hw0); return { hw, h: h0 + rnd() * (h1 - h0), kind: 'peak' as const, v: 0.95 + rnd() * 0.1, gap: hw * (0.7 + rnd() * 0.6) }; };
  begin('mountains-far'); strip(crownOf(720, wave(-0.1, 0.3), peaks(2.2, 5, 0.5, 1.4)), M[0][0], M[0][1], 0.1); end();
  begin('mountains-mid'); strip(crownOf(720, wave(-1.05, 0.25), peaks(1.5, 3.6, 0.4, 1.1)), M[1][0], M[1][1], 0.12); end();
  begin('mountains-near'); strip(crownOf(720, wave(-1.95, 0.2), peaks(1.0, 2.6, 0.3, 0.85)), M[2][0], M[2][1], 0.14); end();
  // far forest band: a crown line of pines (pointed) and round trees, each with its own value
  begin('forest');
  strip(crownOf(1200, wave(-2.95, 0.2), () => { const hw = 0.22 + rnd() * 0.3, pine = rnd() < 0.45; return { hw, h: (pine ? 0.45 : 0.3) + rnd() * 0.45, kind: pine ? 'pine' : 'round', v: 0.88 + rnd() * 0.22, gap: hw * (1.1 + rnd() * 0.6) }; }), V2.forest[0], V2.forest[1], 0.06);
  end();
  return { position: new Float32Array(P), col: new Float32Array(C), haze: new Float32Array(H), kind: new Float32Array(K), tris: P.length / 9, layers };
}

export interface Backdrop { mesh: Mesh; mat: ShaderMaterial; setFog(fog: Color, mix: number): void; dispose(): void }
/** The backdrop mesh: opaque, drawn after every other opaque object (renderOrder 1) at the far plane with depth test on, so it only
 *  shades the pixels nothing else covered; no depth write; no fog / tone mapping (colours are written as display sRGB, like the fog
 *  colour a fully fogged surface ends at). Warnings are transparent (renderOrder 10, no depth test) and always paint over it. */
export function makeBackdrop(o: { seed?: number } = {}): Backdrop {
  const d = buildBackdrop(o);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(d.position, 3));
  geo.setAttribute('aCol', new BufferAttribute(d.col, 3));
  geo.setAttribute('aHaze', new BufferAttribute(d.haze, 1));
  geo.setAttribute('aKind', new BufferAttribute(d.kind, 1));
  const raw = (hex: number) => { const c = srgb(hex); return new Color(c[0], c[1], c[2]); }; // raw display-sRGB numbers (written as is)
  const mat = new ShaderMaterial({
    depthWrite: false, depthTest: true, fog: false, toneMapped: false,
    uniforms: { uFog: { value: new Color(1, 1, 1) }, uMix: { value: 1 }, uHorizon: { value: raw(V2.sky.horizon) }, uMid: { value: raw(V2.sky.mid) }, uZenith: { value: raw(V2.sky.zenith) } },
    vertexShader: `
      attribute vec3 aCol; attribute float aHaze; attribute float aKind;
      varying vec3 vDir; varying vec3 vCol; varying float vHaze; varying float vKind;
      void main() {
        vDir = position; vCol = aCol; vHaze = aHaze; vKind = aKind;
        vec4 p = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
        gl_Position = p.xyww; // at the far plane: never clipped by camera.far, behind everything
      }`,
    fragmentShader: `
      uniform vec3 uFog; uniform float uMix; uniform vec3 uHorizon; uniform vec3 uMid; uniform vec3 uZenith;
      varying vec3 vDir; varying vec3 vCol; varying float vHaze; varying float vKind;
      void main() {
        vec3 c;
        if ( vKind < 0.5 ) {
          float a = degrees( asin( clamp( normalize( vDir ).y, -1.0, 1.0 ) ) );
          c = mix( uFog, uHorizon, smoothstep( -0.5, 0.8, a ) );
          c = mix( c, uMid, smoothstep( 0.2, 3.0, a ) );
          c = mix( c, uZenith, smoothstep( 3.0, 35.0, a ) );
        } else c = mix( vCol, uFog, vHaze );
        gl_FragColor = vec4( mix( uFog, c, uMix ), 1.0 );
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false; // unit directions around the camera, placed in the shader
  mesh.renderOrder = 1; mesh.name = 'v2_backdrop';
  return {
    mesh, mat,
    /** fog colour (linear working space, as Fog.color) -> display sRGB, the value a fully fogged surface ends at; mix 0 = pure fog */
    setFog(fog: Color, mix: number) { fog.getRGB(mat.uniforms.uFog.value, SRGBColorSpace); mat.uniforms.uMix.value = mix; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------ 5. field light shafts + the DES-004 shrine shafts in ONE draw
/** [x, z, width, height] on open meadow ground off the trail (stage 1). ค่าทดลอง รอทีม A (DES-022 §2: "ลำแสงใช้ระบบที่มีอยู่" in the field; spots not given). */
export const V2_SHAFT_SPOTS: readonly (readonly [number, number, number, number])[] = [
  [7.5, -9, 3.4, 15], [-8.5, -18, 3.8, 16], [9, -25, 3.0, 14], [-7.5, -39, 3.6, 16], [10.5, -44, 3.2, 15], [-12, -8, 3.0, 13], [15.5, -26, 3.4, 15],
];
export interface Shafts { mesh: Mesh; mat: ShaderMaterial; hasShrine: boolean; dispose(): void }
/** DES-023 R6: the field shafts are a REPLACEMENT for the arena's makeLightShafts mesh, never an extra draw on top of it. One additive mesh
 *  holds both groups (aMode 0 = field spot, camera-facing quad faded near the camera and toward the fog end; aMode 1 = the shrine shafts
 *  of atmosphere.ts, copied from `shrine` with the same fixed quads and the same falloff), so exactly one call is spent whatever the weight
 *  between field and arena: View sets uIField = (1 - w) * i and uIShrine = 0.16 * w, as the two meshes did separately before.
 *  renderOrder 2: before every warning. `shrine` (the mesh makeLightShafts built) is consumed and disposed. */
export function makeFieldShafts(shrine: { mesh: Mesh; mat: ShaderMaterial } | null = null, spots = V2_SHAFT_SPOTS, sun: [number, number, number] = [11, 17, 2]): Shafts {
  const L = Math.hypot(...sun), ax = sun[0] / L, ay = sun[1] / L, az = sun[2] / L;
  const pos: number[] = [], axis: number[] = [], corner: number[] = [], half: number[] = [], uv: number[] = [], mode: number[] = [], index: number[] = [];
  spots.forEach(([x, z, w, h], i) => {
    for (const [s, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, 0, z); axis.push(ax * h / ay, h, az * h / ay); corner.push(s, v); half.push(w / 2); uv.push(0, 0); mode.push(0); }
    const o = i * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  let shrineColor = new Color(0, 0, 0);
  if (shrine) {
    const g = shrine.mesh.geometry, p = g.getAttribute('position'), u = g.getAttribute('uv'), idx = g.getIndex()!, base = pos.length / 3;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); uv.push(u.getX(i), u.getY(i)); axis.push(0, 0, 0); corner.push(0, 0); half.push(0); mode.push(1); }
    for (let i = 0; i < idx.count; i++) index.push(base + idx.getX(i));
    shrineColor = (shrine.mat.uniforms.uColor.value as Color).clone();
    g.dispose(); shrine.mat.dispose();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute('aAxis', new BufferAttribute(new Float32Array(axis), 3));
  geo.setAttribute('aCorner', new BufferAttribute(new Float32Array(corner), 2));
  geo.setAttribute('aHalfW', new BufferAttribute(new Float32Array(half), 1));
  geo.setAttribute('aMode', new BufferAttribute(new Float32Array(mode), 1));
  geo.setIndex(index);
  const c = srgb(V2.shaft.color);
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false, toneMapped: false, side: DoubleSide,
    uniforms: { uIField: { value: 0 }, uIShrine: { value: 0 }, uColor: { value: new Color(c[0], c[1], c[2]) }, uColorShrine: { value: shrineColor }, uNear: { value: [9, 16] }, uFar: { value: [32, 52] } },
    vertexShader: `
      attribute vec3 aAxis; attribute vec2 aCorner; attribute float aHalfW; attribute float aMode;
      varying vec2 vUv; varying float vDist; varying float vMode;
      void main() {
        vMode = aMode;
        if ( aMode < 0.5 ) {
          vec3 P = position + aAxis * aCorner.y;
          vec3 side = normalize( cross( normalize( aAxis ), normalize( cameraPosition - P ) ) );
          P += side * aCorner.x * aHalfW * mix( 0.8, 1.35, aCorner.y ); // the light spreads toward the top
          vUv = vec2( aCorner.x * 0.5 + 0.5, aCorner.y );
          vec4 mv = viewMatrix * vec4( P, 1.0 ); vDist = -mv.z;
          gl_Position = projectionMatrix * mv;
        } else {
          vUv = uv; vDist = 0.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
        }
      }`,
    fragmentShader: `
      uniform float uIField; uniform float uIShrine; uniform vec3 uColor; uniform vec3 uColorShrine; uniform vec2 uNear; uniform vec2 uFar;
      varying vec2 vUv; varying float vDist; varying float vMode;
      void main() {
        float across = 1.0 - abs( vUv.x * 2.0 - 1.0 );
        if ( vMode < 0.5 ) {
          across = across * across * ( 3.0 - 2.0 * across );
          float along = smoothstep( 0.0, 0.3, vUv.y ) * ( 1.0 - smoothstep( 0.55, 1.0, vUv.y ) );
          float k = smoothstep( uNear.x, uNear.y, vDist ) * ( 1.0 - smoothstep( uFar.x, uFar.y, vDist ) );
          gl_FragColor = vec4( uColor * across * along * k * uIField, 1.0 );
        } else { // atmosphere.ts makeLightShafts, unchanged
          across = across * across;
          float along = smoothstep( 0.0, 0.35, vUv.y ) * ( 1.0 - smoothstep( 0.6, 1.0, vUv.y ) );
          gl_FragColor = vec4( uColorShrine * across * along * uIShrine, 1.0 );
        }
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.name = 'v2_shafts';
  return { mesh, mat, hasShrine: !!shrine, dispose() { geo.dispose(); mat.dispose(); } };
}

// ------------------------------------------------------------------ shader patches (chained onto the material's own patch and key)
type Patchable = Material & { onBeforeCompile: (sh: any, r: any) => void; customProgramCacheKey: () => string };
function chain(m: Material, key: string, patch: (sh: any) => void) {
  const p = m as Patchable, prev = p.onBeforeCompile.bind(p), prevKey = p.customProgramCacheKey.bind(p);
  p.onBeforeCompile = (sh, r) => { prev(sh, r); patch(sh); };
  p.customProgramCacheKey = () => prevKey() + '|' + key;
  p.needsUpdate = true;
}
const vec3u = (v: readonly number[]) => ({ value: [v[0], v[1], v[2]] });

/** 3. trees/bushes: colour times a vertical gradient over the prop's own height (prop space y: 0 = ground), cool dark base -> warm top.
 *  The two end colours are one shared set that View fades to white (= unchanged) with the arena weight. */
export const foliageUniforms = () => ({ uV2Lo: vec3u(V2.foliage.lo), uV2Hi: vec3u(V2.foliage.hi) });
export function foliageFade(u: ReturnType<typeof foliageUniforms>, w: number) {
  for (let i = 0; i < 3; i++) { u.uV2Lo.value[i] = V2.foliage.lo[i] + (1 - V2.foliage.lo[i]) * w; u.uV2Hi.value[i] = V2.foliage.hi[i] + (1 - V2.foliage.hi[i]) * w; }
}
export function patchFoliage(m: Material, y0: number, y1: number, shared: ReturnType<typeof foliageUniforms>) {
  const u = { ...shared, uV2Y: { value: [y0, y1] } };
  chain(m, 'v2foliage', (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying float vV2Y;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvV2Y = position.y;');
    sh.fragmentShader = 'uniform vec3 uV2Lo; uniform vec3 uV2Hi; uniform vec2 uV2Y; varying float vV2Y;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n\tdiffuseColor.rgb *= mix( uV2Lo, uV2Hi, smoothstep( uV2Y.x, uV2Y.y, vV2Y ) );');
  });
}

/** 3. crystals (emissive parts only): glow x V2.crystal.glow and a rim in the crystal's own glow colour. One shared uniform set:
 *  View fades both back to 1 / 0 with the arena weight. */
export const crystalUniforms = () => ({ uV2Glow: { value: V2.crystal.glow as number }, uV2CrRim: { value: V2.crystal.rim as number }, uV2CrPow: { value: V2.crystal.rimPow as number } });
export function crystalFade(u: ReturnType<typeof crystalUniforms>, w: number) { u.uV2Glow.value = 1 + (V2.crystal.glow - 1) * (1 - w); u.uV2CrRim.value = V2.crystal.rim * (1 - w); }
export function patchCrystal(m: Material, u: ReturnType<typeof crystalUniforms>) {
  chain(m, 'v2crystal', (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform float uV2Glow; uniform float uV2CrRim; uniform float uV2CrPow;\n' + sh.fragmentShader
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance *= uV2Glow;')
      .replace('#include <opaque_fragment>', `{
          float cEdge = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
          outgoingLight += totalEmissiveRadiance * uV2CrRim * pow( cEdge, uV2CrPow );
        }
        #include <opaque_fragment>`);
  });
}

/** 4. character rim: shared uniforms (k is set every frame: 0 in the arena) */
export const rimUniforms = () => ({ uV2RimCol: { value: new Color(V2.rim.color) }, uV2RimK: { value: 0 }, uV2RimPow: { value: V2.rim.pow } }); // linear (added to outgoingLight)
export function patchRim(m: Material, u: ReturnType<typeof rimUniforms>) {
  chain(m, 'v2rim', (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform vec3 uV2RimCol; uniform float uV2RimK; uniform float uV2RimPow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `{
        vec3 rWn = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
        float rEdge = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
        outgoingLight += uV2RimCol * uV2RimK * pow( rEdge, uV2RimPow ) * mix( 0.35, 1.0, smoothstep( -0.3, 0.7, rWn.y ) );
      }
      #include <opaque_fragment>`);
  });
}
/** lit materials that may take the rim (unlit / shader / points / lines never do) */
export const rimmable = (m: Material) => !!((m as any).isMeshStandardMaterial || (m as any).isMeshLambertMaterial || (m as any).isMeshPhongMaterial || (m as any).isMeshToonMaterial);

/** 7. the pond (MeshPhongMaterial over the painted bed): small moving ripples in the normal (specular sparkle), deep -> shallow tint and
 *  opacity from the centre out (CircleGeometry uv), a soft light edge. `time` is View.time. */
export function patchWater(m: Material) {
  const u = { uV2Time: { value: 0 }, uV2Deep: vec3u(srgb(V2.water.deep).map((x) => Math.pow(x, 2.2))), uV2Shallow: vec3u(srgb(V2.water.shallow).map((x) => Math.pow(x, 2.2))),
    uV2Foam: vec3u(srgb(V2.water.foam).map((x) => Math.pow(x, 2.2))), uV2Op: { value: [...V2.water.opacity] } };
  chain(m, 'v2water', (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec2 vV2Uv; varying vec2 vV2W;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvV2Uv = uv; vV2W = ( modelMatrix * vec4( transformed, 1.0 ) ).xz;');
    sh.fragmentShader = 'uniform float uV2Time; uniform vec3 uV2Deep; uniform vec3 uV2Shallow; uniform vec3 uV2Foam; uniform vec2 uV2Op; varying vec2 vV2Uv; varying vec2 vV2W;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wR = clamp( length( vV2Uv - 0.5 ) * 2.0, 0.0, 1.0 );
        diffuseColor.rgb = mix( uV2Deep, uV2Shallow, smoothstep( 0.25, 1.0, wR ) );
        diffuseColor.a = mix( uV2Op.x, uV2Op.y, smoothstep( 0.3, 1.0, wR ) );`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 q = vV2W * 1.9; float t = uV2Time;
          vec2 rip = vec2( sin( q.x * 1.3 + t * 1.6 + sin( q.y * 0.9 + t ) ) + 0.6 * sin( q.y * 2.7 - t * 2.1 ), cos( q.y * 1.5 - t * 1.3 + sin( q.x * 0.8 ) ) + 0.6 * cos( q.x * 2.3 + t * 1.8 ) );
          normal = normalize( normal + ( viewMatrix * vec4( rip.x, 0.0, rip.y, 0.0 ) ).xyz * 0.09 );
        }`)
      .replace('#include <opaque_fragment>', `outgoingLight = mix( outgoingLight, uV2Foam, smoothstep( 0.86, 0.98, wR ) * 0.45 );
        #include <opaque_fragment>`);
  });
  return { update(time: number) { u.uV2Time.value = time; } };
}

// ------------------------------------------------------------------ 6. ground colour variation (painted once into the ground canvas)
interface GroundPaint {
  g: CanvasRenderingContext2D; W: number; H: number; sx: number; sz: number; U: (x: number) => number; V: (z: number) => number;
  bounds: { x0: number; x1: number; z0: number; z1: number }; walkable: import('../../shared/data/level.ts').Shape[]; seed: number;
}
/** Large soft patches (sunny yellow-green / deep blue-green / fresh green) blended with soft-light; the dirt paths (+0.8 m) are cut
 *  out of the layer first, so the trail where the warnings show keeps its exact paint. Own PRNG; runs only when the canvas is painted. */
export function paintGroundV2(c: GroundPaint) {
  const { g, W, H, U, V, sx, sz, bounds: B } = c, rnd = prng(c.seed * 4271 + 29);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const o = cv.getContext('2d')!;
  for (let i = 0; i < 90; i++) {
    const x = B.x0 + rnd() * (B.x1 - B.x0), z = B.z0 + rnd() * (B.z1 - B.z0), r = (3 + rnd() * 7) * (sx + sz) * 0.5, col = V2.ground.cols[Math.floor(rnd() * 3)];
    const gr = o.createRadialGradient(U(x), V(z), 0, U(x), V(z), r), rgb = `${(col >> 16) & 255},${(col >> 8) & 255},${col & 255}`;
    gr.addColorStop(0, `rgba(${rgb},0.9)`); gr.addColorStop(0.6, `rgba(${rgb},0.45)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    o.fillStyle = gr; o.fillRect(U(x) - r, V(z) - r, r * 2, r * 2);
  }
  o.globalCompositeOperation = 'destination-out'; o.fillStyle = o.strokeStyle = '#000'; o.lineCap = 'round';
  for (const s of c.walkable) {
    o.beginPath();
    if (s.type === 'circle') { o.arc(U(s.x), V(s.z), (s.r + 0.8) * sx, 0, Math.PI * 2); o.fill(); }
    else { o.lineWidth = (s.r + 0.8) * 2 * sx; o.moveTo(U(s.ax), V(s.az)); o.lineTo(U(s.bx), V(s.bz)); o.stroke(); }
  }
  g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = V2.ground.alpha; g.drawImage(cv, 0, 0); g.restore();
}
