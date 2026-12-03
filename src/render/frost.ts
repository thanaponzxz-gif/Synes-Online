// DES-023 stage 2 "ทะเลสาบผลึกเยือกแข็ง" (Frostglass Lake), ruleset `ninja-stage2-2`. Render only: reads the level data the sim uses,
// never writes sim state. Every colour comes from DES-023 §1.1 (snow #E8F1F8 / shade #9FB6CC, ice #8FD3F4 / deep #3E7FB0, lumen
// #5CF2E6, violet #A78BFA, aurora teal #2BB3A3 -> violet); #FF7A1A and #FF3355 are never used here (they belong to the warnings).
// No texture files: the ground is the painted canvas, snow / steam / aurora / glow are shader-only meshes.
// Every size, count and strength below is a team B placeholder (DES-023 gives colours, not numbers) for team A to review.
//   - paintFrostGround: ice lake (3), frozen pools, crystal cave floor glow (3ข), frozen river under the ice bridge (4), the hot
//     spring pool (save point) and the frozen lake around the boss platform (5): 0 draw calls (painted into the ground canvas)
//   - snowCover: upward faces of every scattered prop, pillar and gate turn to snow (shader patch): 0 draw calls
//   - makeIceSheet: one shiny see-through ice surface over the lake, the pools and the lake ring round the boss platform: +1 draw call
//   - makeAurora: the sky (horizon = fog colour, aurora curtains above): +1 draw call
//   - makeSnowfall: light snow around the camera, one instanced mesh, off on Low: +1 draw call (Medium / High)
//   - makeSteam: steam over the hot spring: +1 draw call while the spring is in view
//   - makeHalos: lumen glow on the crystal cave's ice (additive, no bloom): +1 draw call while the cave is in view
import {
  AdditiveBlending, BackSide, BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute,
  InstancedBufferGeometry, Mesh, MeshPhongMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, Sphere, SphereGeometry, Vector3,
  type Material,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LevelDef, Shape } from '../../shared/data/level.ts';
import type { GroundCtx } from './envArt.ts';
import { prng } from './envArt.ts';
import type { QualitySettings } from './quality.ts';

export const FROST = { snow: 0xe8f1f8, shade: 0x9fb6cc, ice: 0x8fd3f4, deep: 0x3e7fb0, lumen: 0x5cf2e6, violet: 0xa78bfa, teal: 0x2bb3a3 } as const;

/** the boss platform's atmosphere (replaces DES-004's lavender ARENA_ATMOS on this stage only): a colder violet-blue haze, team B placeholder */
export const FROST_ARENA_ATMOS = {
  fog: 0xb3c2e0, fogNear: 16, fogFar: 56,
  hemiSky: 0xdce6ff, hemiGround: 0x7f90b2, hemiI: 1.45,
  sun: 0xeef3ff, sunI: 1.75,
  sunOffset: new Vector3(-9, 16, -12),
};

/** which walkable shapes are the frozen lake (3) and the crystal cave (3ข) of the stage 2 graybox (shape ids of ninjaStage2.ts) */
const LAKE = ['clearing', 'groveW', 'groveE', 'groveN'];
const CAVE = 'hollow';
/** the frozen river the ice bridge crosses (4): z band (m) */
export const RIVER = { z0: -60.4, z1: -54.6 } as const;
const circleOf = (L: LevelDef, id: string) => { const s = L.walkable.find((w) => w.id === id); return s && s.type === 'circle' ? s : null; };
export const frostLake = (L: LevelDef) => LAKE.map((id) => circleOf(L, id)).filter((s): s is Extract<Shape, { type: 'circle' }> => !!s);
export const frostCave = (L: LevelDef) => circleOf(L, CAVE);
export const frostArena = (L: LevelDef) => circleOf(L, 'arena');

const rgba = (c: number, a: number) => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;
const mix = (a: number, b: number, k: number) => new Color(a).lerp(new Color(b), k).getHex();

// ------------------------------------------------------------------ the ground canvas
/** Painted after envArt.paintGround (which already painted snow + packed-snow trails with the frost tone). */
export function paintFrostGround(c: GroundCtx, L: LevelDef) {
  const { g, U, V, sx, sz } = c, rnd = prng(c.seed * 4241 + 23), R = (sx + sz) * 0.5;
  const disc = (x: number, z: number, r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.ellipse(U(x), V(z), r * sx, r * sz, 0, 0, 6.2832); g.fill(); };
  const radial = (x: number, z: number, r0: number, r1: number, stops: [number, string][]) => {
    const gr = g.createRadialGradient(U(x), V(z), r0 * R, U(x), V(z), r1 * R); for (const [k, col] of stops) gr.addColorStop(k, col); return gr;
  };
  const crack = (x: number, z: number, len: number, col: string, w: number) => {
    let a = rnd() * 6.283, px = x, pz = z; g.strokeStyle = col; g.lineWidth = Math.max(1, w * sx); g.beginPath(); g.moveTo(U(px), V(pz));
    for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 1.2; const l = len / 5; px += Math.cos(a) * l; pz += Math.sin(a) * l; g.lineTo(U(px), V(pz)); }
    g.stroke();
  };
  const iceFill = (cx: number, cz: number, r: number) => radial(cx, cz, 0, r + 0.4, [[0, rgba(mix(FROST.ice, FROST.deep, 0.45), 0.95)], [0.55, rgba(FROST.ice, 0.95)], [0.92, rgba(mix(FROST.ice, FROST.snow, 0.5), 0.95)], [1, rgba(FROST.snow, 0)]]);
  // (5) the frozen lake round the boss platform: ice from just outside the platform's rim out to ~6.5 m
  const ar = frostArena(L);
  if (ar) {
    disc(ar.x, ar.z, ar.r + 7, radial(ar.x, ar.z, ar.r - 1, ar.r + 7, [[0, rgba(FROST.deep, 0.9)], [0.35, rgba(mix(FROST.ice, FROST.deep, 0.35), 0.9)], [0.8, rgba(FROST.ice, 0.75)], [1, rgba(FROST.ice, 0)]]));
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = ar.r + 1 + rnd() * 5; crack(ar.x + Math.cos(a) * d, ar.z + Math.sin(a) * d, 1.5 + rnd() * 2.5, rgba(0xf4fbff, 0.45), 0.06); }
  }
  // (3) the ice lake: the clearing and the three groves become clear ice with lumen crystals frozen under the surface
  const lake = frostLake(L);
  for (const s of lake) disc(s.x, s.z, s.r + 0.6, iceFill(s.x, s.z, s.r + 0.2));
  for (const s of lake) {
    for (let i = 0; i < Math.round(s.r * 2.2); i++) { // frozen lumen crystals: soft glow + bright core, under the ice
      const a = rnd() * 6.283, d = rnd() * (s.r - 0.8), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, col = rnd() < 0.7 ? FROST.lumen : FROST.violet;
      disc(x, z, 0.55 + rnd() * 0.5, radial(x, z, 0, 0.9, [[0, rgba(col, 0.55)], [1, rgba(col, 0)]]));
      g.fillStyle = rgba(mix(col, 0xffffff, 0.35), 0.8); g.fillRect(U(x) - 1, V(z) - 1, Math.max(2, 0.12 * sx), Math.max(2, 0.12 * sz));
    }
    for (let i = 0; i < Math.round(s.r * 1.6); i++) { const a = rnd() * 6.283, d = rnd() * s.r; crack(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, 1.2 + rnd() * 2.6, rgba(0xf7fcff, 0.5), 0.05); }
    for (let i = 0; i < Math.round(s.r * 3); i++) { const a = rnd() * 6.283, d = rnd() * s.r; const x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; disc(x, z, 0.5 + rnd() * 1.2, rgba(0xffffff, 0.07 + rnd() * 0.06)); } // wind-polished patches
  }
  // the pools by the creek (water obstacles): frozen, with a snow rim (the ice sheet adds the shine)
  for (const o of L.obstacles) {
    if (o.kind !== 'water') continue;
    disc(o.x, o.z, o.r + 0.55, rgba(mix(FROST.shade, 0x6f86a3, 0.4), 0.45));
    disc(o.x, o.z, o.r + 0.1, iceFill(o.x, o.z, o.r));
    for (let i = 0; i < 3; i++) crack(o.x + (rnd() - 0.5) * o.r, o.z + (rnd() - 0.5) * o.r, o.r * 0.9, rgba(0xf4fbff, 0.5), 0.05);
  }
  // (3ข) the crystal cave: the floor glows lumen from the ice inside
  const cave = frostCave(L);
  if (cave) {
    disc(cave.x, cave.z, cave.r + 1.2, radial(cave.x, cave.z, 0, cave.r + 1.2, [[0, rgba(mix(FROST.lumen, 0xffffff, 0.25), 0.85)], [0.45, rgba(FROST.lumen, 0.55)], [0.8, rgba(mix(FROST.lumen, FROST.deep, 0.5), 0.35)], [1, rgba(FROST.deep, 0)]]));
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.283, d = rnd() * cave.r; crack(cave.x + Math.cos(a) * d, cave.z + Math.sin(a) * d, 1 + rnd() * 2, rgba(0xffffff, 0.45), 0.05); }
  }
  // (4) the frozen river under the ice bridge: deep ice across the map; the bridge deck (the walkable approach) is pale ice with
  //     packed-snow edges, so it reads as a bridge over it
  const B = c.bounds, deck = L.walkable.find((w) => w.id === 'approach');
  const river = g.createLinearGradient(0, V(RIVER.z1 + 0.8), 0, V(RIVER.z0 - 0.8));
  river.addColorStop(0, rgba(FROST.ice, 0)); river.addColorStop(0.18, rgba(mix(FROST.ice, FROST.deep, 0.55), 0.92)); river.addColorStop(0.5, rgba(FROST.deep, 0.95));
  river.addColorStop(0.82, rgba(mix(FROST.ice, FROST.deep, 0.55), 0.92)); river.addColorStop(1, rgba(FROST.ice, 0));
  g.fillStyle = river; g.fillRect(U(B.x0), V(RIVER.z1 + 0.8), U(B.x1) - U(B.x0), V(RIVER.z0 - 0.8) - V(RIVER.z1 + 0.8));
  for (let i = 0; i < 40; i++) crack(B.x0 + rnd() * (B.x1 - B.x0), RIVER.z0 + 0.6 + rnd() * (RIVER.z1 - RIVER.z0 - 1.2), 1.5 + rnd() * 3, rgba(0xeaf7ff, 0.35), 0.05);
  if (deck && deck.type === 'capsule') {
    const hw = deck.r - 0.25;
    g.fillStyle = rgba(mix(FROST.snow, FROST.shade, 0.35), 1); g.fillRect(U(deck.ax - hw - 0.35), V(RIVER.z1 + 0.6), (2 * hw + 0.7) * sx, (RIVER.z1 - RIVER.z0 + 1.2) * sz);
    g.fillStyle = rgba(mix(FROST.ice, 0xffffff, 0.45), 1); g.fillRect(U(deck.ax - hw + 0.25), V(RIVER.z1 + 0.6), (2 * hw - 0.5) * sx, (RIVER.z1 - RIVER.z0 + 1.2) * sz);
    for (let z = RIVER.z0 - 0.4; z < RIVER.z1 + 0.6; z += 0.9) { g.fillStyle = rgba(0xffffff, 0.35); g.fillRect(U(deck.ax - hw + 0.25), V(z), (2 * hw - 0.5) * sx, Math.max(1, 0.06 * sz)); } // ice plank seams
  }
  // the hot spring (save point): warm teal water, a dark wet rim where the snow has melted
  const sp = L.spring;
  disc(sp.x, sp.z, sp.r + 1.3, radial(sp.x, sp.z, sp.r * 0.6, sp.r + 1.3, [[0, rgba(0x6f7f8f, 0.75)], [0.7, rgba(0x8293a6, 0.45)], [1, rgba(0x8293a6, 0)]]));
  disc(sp.x, sp.z, sp.r + 0.15, radial(sp.x, sp.z, 0, sp.r + 0.15, [[0, rgba(0x9ff2e4, 0.95)], [0.6, rgba(0x4fc2b8, 0.95)], [1, rgba(0x2b8f99, 0.95)]]));
}

// ------------------------------------------------------------------ snow on props (shader patch)
/** Upward-facing faces turn to snow (flat-shaded Lambert: the face normal is in view space, compared with the world up). `amount`
 *  0..1 = how white the flattest tops get. Keeps the material's own patches (near fade, baked colours) and adds to its cache key. */
export function snowCover<M extends Material>(m: M, amount = 0.82): M {
  const prev = m.onBeforeCompile.bind(m), prevKey = m.customProgramCacheKey.bind(m);
  m.onBeforeCompile = (sh, rd) => {
    prev(sh, rd);
    if (!sh.fragmentShader.includes('#include <normal_fragment_maps>')) return;
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 snUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
        float snK = smoothstep( 0.22, 0.66, dot( normal, snUp ) ) * ${amount.toFixed(3)};
        diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.80, 0.86, 0.93 ), snK ); }`);
  };
  m.customProgramCacheKey = () => prevKey() + `|snow${amount.toFixed(2)}`;
  m.needsUpdate = true;
  return m;
}

/** frost per-instance tint (multiplies the env-art tint): pines a cooler blue-green, rocks blue-grey, crystals pale ice */
export function frostTint(name: string, c: Color): Color {
  if (name.startsWith('tree')) return c.multiply(TMP.setRGB(0.74, 0.9, 1.0));
  if (name === 'rock_a' || name === 'rock_b') return c.multiply(TMP.setRGB(0.88, 0.96, 1.1));
  if (name === 'bush') return c.multiply(TMP.setRGB(0.8, 0.95, 1.05));
  if (name === 'crystal_cluster' || name === 'crystal_spire') return c.multiply(TMP.setRGB(1.05, 1.35, 1.45));
  return c;
}
const TMP = new Color();

// ------------------------------------------------------------------ meshes
/** One shiny see-through ice surface over the lake, the frozen pools, the river and the lake ring round the boss platform. */
export function makeIceSheet(L: LevelDef) {
  const geos: BufferGeometry[] = [];
  const flat = (g: BufferGeometry, x: number, z: number, y: number) => { g.rotateX(-Math.PI / 2); g.translate(x, y, z); geos.push(g); };
  frostLake(L).forEach((s, i) => flat(new CircleGeometry(s.r + 0.1, 48), s.x, s.z, 0.03 + i * 0.002));
  for (const o of L.obstacles) if (o.kind === 'water') flat(new CircleGeometry(o.r + 0.05, 32), o.x, o.z, 0.04);
  const ar = frostArena(L);
  if (ar) flat(new RingGeometry(ar.r + 0.7, ar.r + 6.5, 64, 1), ar.x, ar.z, 0.025);
  const B = L.bounds, river = new PlaneGeometry(B.x1 - B.x0, RIVER.z1 - RIVER.z0); flat(river, (B.x0 + B.x1) / 2, (RIVER.z0 + RIVER.z1) / 2, 0.02);
  const geo = mergeGeometries(geos, false)!; // all indexed, all with position / normal / uv
  for (const g of geos) g.dispose();
  const mat = new MeshPhongMaterial({ color: 0xbfe6ff, specular: 0xffffff, shininess: 110, transparent: true, opacity: 0.24, depthWrite: false });
  // the aurora shimmering on the ice: slow teal / violet bands drifting across it (world space; no texture, no bloom)
  const u = { uTime: { value: 0 }, uI: { value: 1 }, uTeal: { value: new Color(FROST.teal) }, uViolet: { value: new Color(FROST.violet) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vIceW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vIceW = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime; uniform float uI; uniform vec3 uTeal; uniform vec3 uViolet; varying vec3 vIceW;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float b1 = sin(vIceW.x * 0.21 + vIceW.z * 0.07 + uTime * 0.11 + sin(vIceW.z * 0.13 - uTime * 0.07) * 1.6);
        float b2 = sin(vIceW.x * 0.11 - vIceW.z * 0.17 - uTime * 0.09 + 1.3);
        float k = smoothstep(0.35, 1.0, b1) * 0.55 + smoothstep(0.55, 1.0, b2) * 0.35;
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uTeal, uViolet, 0.5 + 0.5 * b2), k * 0.22 * uI);
        gl_FragColor.a = max(gl_FragColor.a, k * 0.16 * uI); }`);
  };
  mat.customProgramCacheKey = () => 'frostIceAurora';
  const mesh = new Mesh(geo, mat); mesh.renderOrder = 1; mesh.name = 'frost_ice'; mesh.receiveShadow = true;
  return { mesh, update(time: number, i: number) { u.uTime.value = time; u.uI.value = i; }, dispose() { geo.dispose(); mat.dispose(); } };
}

/** The sky: fog colour at the horizon, a deeper blue above, aurora curtains (teal -> violet) in the band the low camera sees.
 *  The low field camera looks ~25 degrees down: past the forest only a band from ~5 degrees below the horizon (where the ground is
 *  farther than the dome) to ~1 degree above it is open. So the dome sits just inside the far plane, depth-tested (nearer ground,
 *  trees and actors hide it), drawn after the opaque scene (renderOrder 1, no depth write), and the curtains hang in that band.
 *  Warnings (renderOrder 10, no depth test) still paint over it. `uI` = aurora strength. */
export function makeAurora() {
  const geo = new SphereGeometry(1, 48, 24);
  const mat = new ShaderMaterial({
    side: BackSide, depthTest: true, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uI: { value: 1 }, uDark: { value: 0 }, uHorizon: { value: new Color(0xd6e6f2) }, uTop: { value: new Color(0x6d8cc4) },
      uTeal: { value: new Color(FROST.teal) }, uViolet: { value: new Color(FROST.violet) }, uLumen: { value: new Color(FROST.lumen) } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform float uI; uniform float uDark; uniform vec3 uHorizon; uniform vec3 uTop; uniform vec3 uTeal; uniform vec3 uViolet; uniform vec3 uLumen;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float e = d.y;
        // the low field camera sees the sky only from ~4 degrees below to ~2 degrees above the horizon (below it, where the ground is
        // past the camera's far plane; the boss-fight pull-back a little more): the curtains hang right there, far away over the trees
        vec3 top = mix(uTop, uTop * 0.55, uDark);
        vec3 col = mix(uHorizon, top, smoothstep(-0.01, 0.12, e));
        float az = atan(d.x, d.z);
        // curtains: two slow folded bands, vertical rays, fading in above the horizon haze and out toward the zenith
        float fold = sin(az * 2.0 + uTime * 0.05 + sin(az * 5.0 - uTime * 0.11) * 0.9);
        float fold2 = sin(az * 3.0 - uTime * 0.04 + 1.7 + sin(az * 7.0 + uTime * 0.09) * 0.6);
        float band = 0.3 + 0.7 * max(smoothstep(-0.3, 0.9, fold), 0.8 * smoothstep(0.0, 1.0, fold2)); // a glow everywhere, brighter folds
        float h = e - 0.01 * fold2;
        float vert = smoothstep(-0.095, -0.07, h) * (1.0 - smoothstep(0.0, 0.1, h));
        float rays = 0.6 + 0.4 * sin(az * 70.0 + sin(az * 11.0 + uTime * 0.3) * 3.0);
        vec3 ac = mix(uTeal, uViolet, smoothstep(-0.06, 0.02, h));
        ac = mix(ac, uLumen, 0.3 * (1.0 - smoothstep(-0.085, -0.05, h)));
        col = mix(col, ac, clamp(band * vert * rays * uI * 0.95, 0.0, 0.9));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geo, mat); mesh.name = 'frost_sky'; mesh.renderOrder = 1; mesh.frustumCulled = false; mesh.scale.setScalar(40);
  return {
    mesh, mat,
    /** horizon = the current fog colour; `i` aurora strength (1 normal, ~1.8 in the boss's phase 2); `dark` 0..1 darker sky;
     *  `far` = the camera's far plane (the dome stays 5 m inside it) */
    update(time: number, camPos: Vector3, horizon: Color, i: number, dark: number, far: number) {
      mesh.position.copy(camPos); mesh.scale.setScalar(Math.max(20, far - 5));
      const u = mat.uniforms; u.uTime.value = time; u.uI.value = i; u.uDark.value = dark; u.uHorizon.value.copy(horizon);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

/** Light snowfall: one instanced billboard mesh in a box that follows the camera target (world-anchored flakes, wrapped). The
 *  vertex shader moves every flake; the CPU only sets uniforms. Off on the Low tier. `storm` 0..1 = the boss's phase 2. */
export function makeSnowfall(q: QualitySettings) {
  if (q.tier === 'low') return null;
  const N = q.tier === 'high' ? 900 : 600, rnd = prng(9137);
  const base = new PlaneGeometry(1, 1), geo = new InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const seeds = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) seeds[i] = rnd();
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4)); geo.instanceCount = N;
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uTime: { value: 0 }, uCenter: { value: new Vector3() }, uStorm: { value: 0 }, uColor: { value: new Color(0xf4f9ff) } },
    vertexShader: `
      uniform float uTime; uniform vec3 uCenter; uniform float uStorm; attribute vec4 aSeed; varying vec2 vUv; varying float vA;
      void main(){
        vUv = uv;
        float box = 26.0, hgt = 10.0;
        float fall = (0.55 + aSeed.w * 0.6) * (1.0 + uStorm * 2.2);
        float wind = uTime * (0.25 + uStorm * 3.0);
        vec3 p;
        p.y = mod(aSeed.y * hgt - uTime * fall, hgt);
        p.x = uCenter.x + mod(aSeed.x * box + wind + sin(uTime * 0.8 + aSeed.z * 6.283) * 0.35 - uCenter.x, box) - box * 0.5;
        p.z = uCenter.z + mod(aSeed.z * box + cos(uTime * 0.6 + aSeed.x * 6.283) * 0.35 - uCenter.z, box) - box * 0.5;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float size = (0.075 + aSeed.w * 0.075) * (1.0 + uStorm * 0.6);
        mv.xy += position.xy * size;
        float dist = -mv.z;
        vA = smoothstep(1.2, 3.0, dist) * (1.0 - smoothstep(16.0, 24.0, dist)) * smoothstep(0.0, 0.6, p.y) * (0.75 + 0.25 * uStorm);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec2 vUv; varying float vA;
      void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uColor, (1.0 - smoothstep(0.35, 1.0, d)) * vA);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geo, mat); mesh.name = 'frost_snow'; mesh.frustumCulled = false; mesh.renderOrder = 3; // under every warning (10)
  return {
    mesh, count: N,
    update(time: number, center: Vector3, storm: number) { const u = mat.uniforms; u.uTime.value = time; u.uCenter.value.copy(center); u.uStorm.value = storm; },
    dispose() { base.dispose(); geo.dispose(); mat.dispose(); },
  };
}

/** Steam over the hot spring: soft puffs that rise, grow and fade on a loop (shader-only, one draw call, culled when off screen). */
export function makeSteam(x: number, z: number, r: number, q: QualitySettings) {
  const N = q.tier === 'low' ? 10 : 22, rnd = prng(5501);
  const base = new PlaneGeometry(1, 1), geo = new InstancedBufferGeometry();
  geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'));
  const seeds = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * 0.8; seeds.set([x + Math.cos(a) * d, z + Math.sin(a) * d, rnd(), rnd()], i * 4); }
  geo.setAttribute('aSeed', new InstancedBufferAttribute(seeds, 4)); geo.instanceCount = N;
  geo.boundingSphere = new Sphere(new Vector3(x, 1.6, z), r + 3);
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { uTime: { value: 0 }, uColor: { value: new Color(0xf7fbff) }, fogColor: { value: new Color() }, fogNear: { value: 1 }, fogFar: { value: 100 } },
    vertexShader: `
      uniform float uTime; attribute vec4 aSeed; varying vec2 vUv; varying float vA;
      #include <fog_pars_vertex>
      void main(){
        vUv = uv;
        float life = 3.2 + aSeed.w * 1.6, k = fract(uTime / life + aSeed.z);
        vec3 p = vec3(aSeed.x + sin(uTime * 0.7 + aSeed.z * 9.0) * 0.25 * k, 0.25 + k * 2.6, aSeed.y);
        vec4 mvPosition = viewMatrix * vec4(p, 1.0);
        mvPosition.xy += position.xy * (0.5 + k * 1.3);
        vA = smoothstep(0.0, 0.18, k) * (1.0 - smoothstep(0.55, 1.0, k)) * 0.45;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform vec3 uColor; varying vec2 vUv; varying float vA;
      #include <fog_pars_fragment>
      void main(){ float d = length(vUv - 0.5) * 2.0; if (d > 1.0) discard; gl_FragColor = vec4(uColor, (1.0 - d * d) * vA);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const mesh = new Mesh(geo, mat); mesh.name = 'frost_steam'; mesh.renderOrder = 3;
  return { mesh, update(time: number) { mat.uniforms.uTime.value = time; }, dispose() { base.dispose(); geo.dispose(); mat.dispose(); } };
}

/** Camera-facing soft glows (additive, falloff in the shader, no texture, no bloom) on given anchors. */
export function makeHalos(anchors: { x: number; y: number; z: number; w: number; h: number; color: number }[]) {
  const pos: number[] = [], uv: number[] = [], center: number[] = [], size: number[] = [], color: number[] = [], index: number[] = [];
  const c = new Color();
  anchors.forEach((a, i) => {
    c.set(a.color);
    for (const [qx, qy] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { pos.push(qx, qy, 0); uv.push(qx + 0.5, qy + 0.5); center.push(a.x, a.y, a.z); size.push(a.w, a.h); color.push(c.r, c.g, c.b); }
    const o = i * 4; index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setAttribute('aCenter', new Float32BufferAttribute(center, 3)); geo.setAttribute('aSize', new Float32BufferAttribute(size, 2));
  geo.setAttribute('aColor', new Float32BufferAttribute(color, 3)); geo.setIndex(index);
  let cx = 0, cz = 0; for (const a of anchors) { cx += a.x / anchors.length; cz += a.z / anchors.length; }
  let rr = 0; for (const a of anchors) rr = Math.max(rr, Math.hypot(a.x - cx, a.z - cz) + Math.max(a.w, a.h));
  geo.boundingSphere = new Sphere(new Vector3(cx, 1.5, cz), rr + 1);
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
    uniforms: { uI: { value: 0.5 }, uTime: { value: 0 } },
    vertexShader: `
      attribute vec3 aCenter; attribute vec2 aSize; attribute vec3 aColor; varying vec2 vUv; varying vec3 vColor; varying float vSeed;
      void main(){ vUv = uv; vColor = aColor; vSeed = aCenter.x * 0.37 + aCenter.z * 0.21;
        vec4 mv = modelViewMatrix * vec4(aCenter, 1.0); mv.xy += position.xy * aSize; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `
      uniform float uI; uniform float uTime; varying vec2 vUv; varying vec3 vColor; varying float vSeed;
      void main(){ float d = length(vUv * 2.0 - 1.0); if (d > 1.0) discard; float f = (1.0 - d); f = f * f * (0.55 + 0.45 * f);
        gl_FragColor = vec4(vColor * f * uI * (0.85 + 0.15 * sin(uTime * 1.1 + vSeed)), 1.0); }`,
  });
  const mesh = new Mesh(geo, mat); mesh.renderOrder = 2; mesh.name = 'frost_halo';
  return { mesh, update(time: number) { mat.uniforms.uTime.value = time; }, dispose() { geo.dispose(); mat.dispose(); } };
}

/** The boss platform turns to ice: an icy wash with cracks over its painted floor (the canvas the floor already owns). */
export function iceArenaFloor(map: { image: unknown; needsUpdate: boolean }, arenaR: number, seed: number) {
  const cv = map.image as HTMLCanvasElement, g = cv.getContext('2d'); if (!g) return;
  const size = cv.width, px = size / 28, mid = size / 2, rnd = prng(seed * 97 + 3);
  g.save();
  g.globalCompositeOperation = 'source-atop'; // only where the floor is (its alpha cut-out stays)
  const gr = g.createRadialGradient(mid, mid, 0, mid, mid, (arenaR + 0.7) * px);
  gr.addColorStop(0, rgba(mix(FROST.ice, 0xffffff, 0.55), 0.62)); gr.addColorStop(0.75, rgba(mix(FROST.ice, FROST.snow, 0.35), 0.6)); gr.addColorStop(1, rgba(FROST.shade, 0.66));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    let a = rnd() * 6.283, x = mid + Math.cos(a) * rnd() * arenaR * px, y = mid + Math.sin(a) * rnd() * arenaR * px;
    g.strokeStyle = rgba(rnd() < 0.7 ? 0xffffff : FROST.lumen, 0.35 + rnd() * 0.3); g.lineWidth = px * (0.03 + rnd() * 0.04); g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { a += (rnd() - 0.5) * 1.4; x += Math.cos(a) * px * (0.4 + rnd() * 0.9); y += Math.sin(a) * px * (0.4 + rnd() * 0.9); g.lineTo(x, y); }
    g.stroke();
  }
  g.restore();
  map.needsUpdate = true;
}
