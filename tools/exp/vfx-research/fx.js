// VFX research page for REQ-016 (owner request 2026-11-29). A test page OUTSIDE the game: nothing here is imported by src/.
// Three layered effects x three ways of building the layers, all a pure function of time t (seconds), so any frame can be
// rendered again for a still or a clip.
//   ?fx=slash | bless | bloom      which effect (read from the owner's reference sheets of 2026-11-29; team B's reading, not a design)
//   ?style=1 | 2 | 3               1 = meshes + shaders only, no texture file   2 = Kenney Particle Pack textures on quads (CC0)
//                                  3 = both together
//   ?layer=<name>                  draw one layer alone   ?t=<s> hold one moment   ?clean=1 hide the menu
// Colours: lumen / violet / blossom / gold / teal of the project palette only. #FF7A1A and #FF3355 are never used (warnings only).
import * as THREE from 'three';

const Q = new URLSearchParams(location.search);
const FXN = ['slash', 'bless', 'bloom'].includes(Q.get('fx')) ? Q.get('fx') : 'slash';
const STYLE = [1, 2, 3].includes(+Q.get('style')) ? +Q.get('style') : 3;
const useMesh = STYLE !== 2, useTex = STYLE !== 1;
if (Q.get('clean')) document.body.classList.add('clean');

const PAL = { lumen: 0x5cf2e6, violet: 0xa78bfa, blossom: 0xff9ec7, gold: 0xffc857, teal: 0x2bb3a3, hi: 0xc6faf6, white: 0xffffff };
const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, new THREE.Color(v)]));
const PRISM = [C.lumen, C.violet, C.blossom, C.hi, C.violet, C.lumen];
const prism = (k, out) => { const x = (((k % 1) + 1) % 1) * (PRISM.length - 1); const i = Math.floor(x); return out.copy(PRISM[i]).lerp(PRISM[i + 1], x - i); };

const H = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const sat = (x) => Math.min(1, Math.max(0, x));
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const win = (t, a, b, fi, fo) => ss(a, a + fi, t) * (1 - ss(b - fo, b, t));
const eo = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const TAU = Math.PI * 2;

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070a14);
const cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ color: 0x0d1428 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
function standIn(x, z, h, col) { // grey stand-in bodies, only to give the effects a scale
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, h - 0.54, 4, 10), new THREE.MeshBasicMaterial({ color: col }));
  m.position.set(x, h / 2, z); scene.add(m); return m;
}

// ---------- textures (style 2 and 3 only) ----------
const K = {};
const NEED = ['circle_02', 'circle_03', 'circle_05', 'flame_05', 'flare_01', 'magic_02', 'magic_03', 'magic_05', 'muzzle_04', 'smoke_07', 'star_07', 'star_09', 'trace_06', 'twirl_02'];
if (useTex) {
  const loader = new THREE.TextureLoader();
  await Promise.all(NEED.map((n) => new Promise((res, rej) => loader.load(`/tex/${n}.png`, (t) => { t.colorSpace = THREE.SRGBColorSpace; K[n] = t; res(); }, undefined, () => rej(new Error(`texture ${n} missing: start serve.mjs with the Kenney folder`))))));
  K.trace_06.wrapS = K.trace_06.wrapT = THREE.RepeatWrapping; K.smoke_07.wrapS = K.smoke_07.wrapT = THREE.RepeatWrapping;
}
function canvasTex(draw) { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const softDot = canvasTex((g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const beamTex = canvasTex((g) => { const d = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const u = 1 - Math.abs(x / 63.5 - 1), v = 1 - y / 127; const a = u * u * Math.min(1, v * 8) * Math.pow(1 - v, 1.3); d.data.set([255, 255, 255, a * 255], (y * 128 + x) * 4); } g.putImageData(d, 0, 0); });

// ---------- geometry ----------
function colored(pos, col) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; }
/** a bent leaf / crystal petal, two facets, base at y = base and tip at y = base + 1 */
function leafGeo(base) {
  const T = [0, base + 1, 0], B = [0, base, 0], Lf = [-0.3, base + 0.42, 0.12], R = [0.3, base + 0.42, 0.12];
  const g = (v) => [v, v, v];
  return colored([...T, ...Lf, ...B, ...T, ...B, ...R], [...g(1), ...g(0.75), ...g(0.3), ...g(0.8), ...g(0.2), ...g(0.5)]);
}
const LEAF = leafGeo(-0.5), PETAL = leafGeo(0);
const SHARD = (() => { const o = new THREE.OctahedronGeometry(1, 0).toNonIndexed(); o.scale(0.3, 1, 0.3); const n = o.attributes.position.count, col = []; for (let i = 0; i < n; i += 3) { const v = [1, 0.45, 0.75, 0.3, 0.9, 0.55, 0.35, 0.65][(i / 3) % 8]; col.push(v, v, v, v * 0.8, v * 0.8, v * 0.8, v * 0.55, v * 0.55, v * 0.55); } o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o; })();
const STAR = (() => { const p = [], c = []; for (let i = 0; i < 8; i++) { const a0 = (i / 8) * TAU, a1 = ((i + 1) / 8) * TAU, r0 = i % 2 ? 0.16 : 1, r1 = i % 2 ? 1 : 0.16; p.push(0, 0, 0, Math.cos(a0) * r0, Math.sin(a0) * r0, 0, Math.cos(a1) * r1, Math.sin(a1) * r1, 0); c.push(1, 1, 1, ...(i % 2 ? [0.7, 0.7, 0.7, 0.15, 0.15, 0.15] : [0.15, 0.15, 0.15, 0.7, 0.7, 0.7])); } return colored(p, c); })();
const QUAD = new THREE.PlaneGeometry(1, 1);
const QUAD_UP = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
/** crescent ribbon in the local XZ plane: outer edge on radius r, inner edge r - w * profile; uv = (along, across) */
function arcGeo(r, a0, a1, w, segs = 48) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs, a = a0 + (a1 - a0) * u, ri = r - w * (0.15 + 0.85 * Math.pow(Math.sin(Math.PI * u), 0.7));
    pos.push(Math.cos(a) * ri, 0, Math.sin(a) * ri, Math.cos(a) * r, 0, Math.sin(a) * r); uv.push(u, 0, u, 1);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

// ---------- materials ----------
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
const meshMat = new THREE.MeshBasicMaterial({ vertexColors: true, ...ADD });
const sprCache = new Map();
const spr = (tex) => { if (!sprCache.has(tex)) sprCache.set(tex, new THREE.MeshBasicMaterial({ map: tex, ...ADD })); return sprCache.get(tex); };
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
function arcMat(a, b, c, facet, map) {
  return new THREE.ShaderMaterial({ ...ADD, vertexShader: VS, uniforms: { uProg: { value: 0 }, uTail: { value: 0.7 }, uAlpha: { value: 1 }, uFacet: { value: facet }, uTime: { value: 0 }, uUseMap: { value: map ? 1 : 0 }, uMap: { value: map || null }, uA: { value: a }, uB: { value: b }, uC: { value: c } },
    fragmentShader: `varying vec2 vUv; uniform float uProg, uTail, uAlpha, uFacet, uTime, uUseMap; uniform vec3 uA, uB, uC; uniform sampler2D uMap;
      void main(){ float u = vUv.x, v = vUv.y;
        float rev = smoothstep(uProg, uProg - 0.05, u), fd = clamp(1.0 - (uProg - u) / uTail, 0.0, 1.0);
        float taper = pow(sin(3.14159 * clamp(u, 0.0, 1.0)), 0.5), edge = pow(v, 5.0);
        vec3 col = mix(mix(uA, uB, smoothstep(0.0, 0.8, v)), uC, edge);
        float a = rev * fd * taper * ((0.2 + 0.6 * v * v) + edge) * smoothstep(0.0, 0.3, v);
        if (uFacet > 0.0) { float f = fract(u * uFacet + v * 1.3), g = fract(u * uFacet * 0.5 - v * 2.1); a *= 0.5 + 0.5 * step(0.5, f) + 0.3 * step(0.7, g); }
        if (uUseMap > 0.5) a *= 0.4 + 1.6 * texture2D(uMap, vec2(v, u * 2.0 - uTime)).a;
        gl_FragColor = vec4(col * a * uAlpha, 1.0);
        #include <colorspace_fragment>
      }` });
}
/** flat pattern on the ground: kind 0 = sigil with uN petals, kind 1 = shock ring, or a texture's alpha */
function groundMat(a, b, kind, n, map) {
  return new THREE.ShaderMaterial({ ...ADD, vertexShader: VS, uniforms: { uAlpha: { value: 1 }, uRot: { value: 0 }, uN: { value: n }, uKind: { value: kind }, uUseMap: { value: map ? 1 : 0 }, uMap: { value: map || null }, uA: { value: a }, uB: { value: b } },
    fragmentShader: `varying vec2 vUv; uniform float uAlpha, uRot, uN, uKind, uUseMap; uniform vec3 uA, uB; uniform sampler2D uMap;
      float ln(float x, float c, float w){ return smoothstep(w, 0.0, abs(x - c)); }
      void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p), th = atan(p.y, p.x) + uRot, a = 0.0;
        if (uUseMap > 0.5) { float c = cos(uRot), s = sin(uRot); a = texture2D(uMap, mat2(c, -s, s, c) * p * 0.5 + 0.5).a * step(r, 1.0); }
        else if (uKind < 0.5) {
          a += ln(r, 0.94, 0.022) + ln(r, 0.86, 0.01) + 0.8 * ln(r, 0.40, 0.012);
          a += ln(r, 0.62 + 0.2 * cos(uN * th), 0.016) + 0.7 * ln(r, 0.62 + 0.2 * cos(uN * th + 3.14159), 0.012);
          float seg = 6.28318 / uN, d = cos(seg * 0.5) / cos(mod(th, seg) - seg * 0.5);
          a += 0.8 * ln(r, 0.86 * d, 0.01) + 0.6 * ln(r, 0.40 * d, 0.01);
          a += 0.5 * step(0.5, fract(th * uN * 3.0 / 6.28318)) * step(0.875, r) * step(r, 0.925);
          a += 0.35 * exp(-pow((r - 0.94) * 14.0, 2.0)) + 0.07 * (1.0 - smoothstep(0.0, 1.0, r));
          a *= step(r, 1.0);
        } else { a = 0.6 * ln(r, 0.88, 0.1) + ln(r, 0.92, 0.03) + 0.2 * smoothstep(0.3, 0.9, r) * step(r, 0.9); }
        gl_FragColor = vec4(mix(uA, uB, smoothstep(0.2, 1.0, r)) * a * uAlpha, 1.0);
        #include <colorspace_fragment>
      }` });
}
function ground(mat) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1; return m; }

// ---------- instanced pieces: one draw call per layer ----------
const _M = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qz = new THREE.Quaternion(), _Z = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler(), _col = new THREE.Color();
class Insts {
  /** bill: false = free 3D rotation (o.e or o.q), true = faces the camera (o.spin), 'y' = upright, turns to the camera */
  constructor(geo, mat, n, bill = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; this.n = n; this.bill = bill;
    this.o = { p: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), q: new THREE.Quaternion(), useQ: false, c: new THREE.Color(), a: 0, spin: 0 };
  }
  update(fn) {
    const o = this.o;
    for (let i = 0; i < this.n; i++) {
      o.a = 0; o.spin = 0; o.useQ = false; o.s.set(1, 1, 1); o.e.set(0, 0, 0); o.c.copy(C.white); fn(i, o);
      if (o.a <= 0.002) _M.makeScale(0, 0, 0);
      else {
        if (this.bill === true) _q.copy(cam.quaternion).multiply(_qz.setFromAxisAngle(_Z, o.spin));
        else if (this.bill === 'y') _q.setFromEuler(_e.set(0, Math.atan2(cam.position.x - o.p.x, cam.position.z - o.p.z), 0));
        else if (o.useQ) _q.copy(o.q); else _q.setFromEuler(o.e);
        _M.compose(o.p, _q, o.s);
      }
      this.mesh.setMatrixAt(i, _M); this.mesh.setColorAt(i, _col.copy(o.c).multiplyScalar(o.a));
    }
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
}
const mkLeaves = (n) => (useMesh ? new Insts(LEAF, meshMat, n) : new Insts(QUAD, spr(K.flame_05), n, true));
const mkShards = (n) => (useMesh ? new Insts(SHARD, meshMat, n) : new Insts(QUAD, spr(K.trace_06), n, true));
const mkStars = (n) => (useTex ? new Insts(QUAD, spr(K.star_07), n, true) : new Insts(STAR, meshMat, n, true));
const mkFlash = (n) => (useTex ? new Insts(QUAD, spr(K.star_09), n, true) : new Insts(STAR, meshMat, n, true));
const mkGlow = (n) => new Insts(QUAD, spr(useTex ? K.circle_05 : softDot), n, true);
const mkBeams = (n) => new Insts(QUAD_UP, spr(useTex ? K.trace_06 : beamTex), n, 'y');
const mkPetals = (n) => (useMesh ? new Insts(PETAL, meshMat, n) : new Insts(QUAD_UP, spr(K.muzzle_04), n));

// ---------- effects: each returns { L: loop seconds, cam, layers: [{ name, objs, update(t) }] } ----------
const layers = [];
const layer = (name, objs, update) => { for (const o of objs) { const m = o.mesh || o; if (!m.parent) scene.add(m); } layers.push({ name, objs: objs.map((o) => o.mesh || o), update }); };
const leafSize = useMesh ? 1 : 1.7;

function slash() {
  const Hx = -1.8, Tx = 2.3, TILT = 1.1, R = 1.75, CY = 2.05;
  standIn(Hx, 0, 1.5, 0x1b2238); standIn(Tx + 0.35, 0, 1.7, 0x242c46);
  const travel = (t) => 1.9 * ss(0.38, 0.62, t);
  const arcPoint = (th, t, r, out) => out.set(Hx + travel(t) + Math.cos(th) * r, CY - Math.sin(th) * r * Math.sin(TILT), Math.sin(th) * r * Math.cos(TILT));
  const g = new THREE.Group(); g.rotation.x = TILT;
  const core = new THREE.Mesh(arcGeo(R, -1.25, 1.25, 0.6), arcMat(C.lumen, C.hi, C.white, useMesh ? 9 : 0, STYLE === 2 ? K.trace_06 : null));
  const wind = new THREE.Mesh(arcGeo(R + 0.34, -1.4, 1.4, 1.1), arcMat(C.violet, C.blossom, C.lumen, 0, useTex ? K.smoke_07 : null));
  const wind2 = new THREE.Mesh(arcGeo(R - 0.5, -1.1, 1.15, 0.65), arcMat(C.teal, C.violet, C.blossom, useMesh ? 5 : 0, null));
  wind.position.y = -0.15; wind2.position.y = 0.15; core.renderOrder = 3; g.add(wind, wind2, core); scene.add(g);
  layer('core-arc', [core], (t) => { const u = core.material.uniforms; u.uProg.value = ss(0.32, 0.5, t) * 1.3; u.uAlpha.value = 1.25 * (1 - ss(0.62, 0.88, t)); u.uTime.value = t * 2; });
  layer('wind-trail', [wind, wind2], (t) => {
    let u = wind.material.uniforms; u.uProg.value = ss(0.34, 0.58, t) * 1.35; u.uTail.value = 1.05; u.uAlpha.value = 0.75 * (1 - ss(0.7, 1.2, t)); u.uTime.value = t * 1.2;
    u = wind2.material.uniforms; u.uProg.value = ss(0.36, 0.6, t) * 1.35; u.uTail.value = 0.9; u.uAlpha.value = 0.55 * (1 - ss(0.66, 1.05, t));
  });
  const groupTick = (t) => { g.position.set(Hx + travel(t), CY, 0); g.scale.setScalar(1 + 0.22 * ss(0.38, 0.62, t)); };

  const leaves = mkLeaves(52), P = new THREE.Vector3();
  layer('crystal-leaves', [leaves], (t) => leaves.update((i, o) => {
    prism(H(i, 5) + t * 0.2, o.c);
    if (i < 14) { // anticipation: leaves gather around the body
      const a = (i / 14) * TAU + t * 7, rad = 1.75 - 1.25 * ss(0, 0.34, t);
      o.p.set(Hx + Math.cos(a) * rad, 0.25 + H(i) * 1.3, Math.sin(a) * rad); o.a = win(t, 0, 0.42, 0.1, 0.1) * 0.9;
      o.e.set(a, t * 9 + i, 1); o.s.setScalar(0.2 * leafSize); o.spin = a; return;
    }
    const u = H(i, 1), th = -1.25 + 2.5 * u, t0 = 0.36 + 0.16 * u, age = t - t0, life = 0.55 + 0.5 * H(i, 2);
    if (age < 0 || age > life) return;
    arcPoint(th, t0, R - 0.25 * H(i, 6), P); const v = 1.2 + 2.2 * H(i, 3), d = age * (1 - 0.35 * age / life);
    o.p.set(P.x + (Math.cos(th) * v + 2.4) * d, P.y + (0.5 * H(i, 7) - 0.1) * d, P.z + Math.sin(th) * v * d);
    o.a = Math.min(1, age * 22) * (1 - age / life); o.e.set(H(i, 8) * 6 + age * 9, H(i, 9) * 6 + age * 6, age * 4); o.spin = H(i, 8) * 6 + age * 5;
    o.s.setScalar((0.16 + 0.24 * H(i, 4)) * leafSize);
  }));

  const stars = mkStars(64), Tp = new THREE.Vector3(Tx, 1.2, 0);
  layer('particles', [stars], (t) => stars.update((i, o) => {
    if (i < 26) { // motes left along the cut
      const u = H(i, 11), th = -1.2 + 2.4 * u, t0 = 0.4 + 0.2 * u, age = t - t0, life = 0.9 + H(i, 12);
      if (age < 0 || age > life) return;
      arcPoint(th, 0.62, R * (0.7 + 0.5 * H(i, 13)), o.p); o.p.y += 0.35 * age; o.p.x -= 0.5 * H(i, 14);
      o.a = Math.sin(Math.PI * age / life) * (0.45 + 0.55 * Math.sin(t * 26 + i * 3)); o.s.setScalar(0.14 + 0.2 * H(i, 15)); prism(H(i, 16), o.c); return;
    }
    const age = t - 0.62, life = 0.45 + 0.6 * H(i, 17); if (age < 0 || age > life) return; // burst at the target
    const az = H(i, 18) * TAU, el = (H(i, 19) - 0.35) * 2.2, k = (1 - Math.exp(-age * 5)) * (1.1 + 1.9 * H(i, 20));
    o.p.set(Tp.x + (Math.abs(Math.cos(az)) * 0.9 + 0.2) * Math.cos(el) * k, Tp.y + Math.sin(el) * k, Tp.z + Math.sin(az) * Math.cos(el) * k);
    o.a = 1 - age / life; o.s.setScalar(0.16 + 0.26 * H(i, 21)); o.spin = i; prism(H(i, 22), o.c);
  }));

  const ringH = ground(groundMat(C.lumen, C.violet, 1, 0, STYLE === 2 ? K.circle_02 : null)), ringT = ground(groundMat(C.hi, C.blossom, 1, 0, STYLE === 2 ? K.circle_03 : null));
  const streak = ground(groundMat(C.violet, C.lumen, 1, 0, useTex ? K.twirl_02 : null));
  layer('ground', [ringH, ringT, streak], (t) => {
    const r1 = 1.75 - 0.75 * ss(0, 0.34, t) + 1.8 * ss(0.36, 0.75, t); ringH.position.x = Hx; ringH.scale.setScalar(r1); ringH.material.uniforms.uAlpha.value = 0.55 * win(t, 0, 0.8, 0.12, 0.35);
    const r2 = 0.4 + 2.3 * eo(ss(0.62, 1.05, t)); ringT.position.x = Tx; ringT.scale.setScalar(r2); ringT.material.uniforms.uAlpha.value = win(t, 0.62, 1.1, 0.03, 0.38);
    streak.position.x = Hx + travel(t); streak.scale.setScalar(2.5); streak.material.uniforms.uRot.value = -0.6; streak.material.uniforms.uAlpha.value = 0.45 * win(t, 0.36, 0.95, 0.08, 0.4);
  });

  const flash = mkFlash(2), glow = mkGlow(2), shards = mkShards(16);
  layer('impact', [flash, glow, shards], (t) => {
    const f = win(t, 0.6, 0.84, 0.03, 0.17);
    flash.update((i, o) => { o.p.copy(Tp); o.a = f * (i ? 0.6 : 1); o.s.setScalar((i ? 4.4 : 2.9) * (0.5 + 0.5 * f)); o.spin = i ? 0.785 : 0; o.c.copy(i ? C.blossom : C.hi); });
    glow.update((i, o) => { if (i) { o.p.set(Hx, 0.9, 0); o.a = 0.5 * win(t, 0.1, 0.45, 0.2, 0.1); o.s.setScalar(2.2); o.c.copy(C.lumen); } else { o.p.copy(Tp); o.a = 0.9 * f; o.s.setScalar(3.6); o.c.copy(C.violet); } });
    shards.update((i, o) => {
      const age = t - 0.62, life = 0.5 + 0.35 * H(i, 30); if (age < 0 || age > life) return;
      const az = (i / 16) * TAU + H(i, 31), k = (1 - Math.exp(-age * 4)) * (1.3 + 1.2 * H(i, 32));
      o.p.set(Tp.x + (Math.abs(Math.cos(az)) + 0.25) * k, Tp.y + (H(i, 33) - 0.3) * 1.6 * k, Tp.z + Math.sin(az) * k);
      o.a = 1 - age / life; o.e.set(az, age * 6 + i, az + age * 3); o.spin = az; o.s.setScalar(useMesh ? 0.3 + 0.25 * H(i, 34) : 0.7); prism(H(i, 35), o.c);
    });
  });
  return { L: 2.2, eye: [0.3, 4.6, 9.4], at: [0.5, 1.45, 0], tick: groupTick };
}

function bless() {
  standIn(0, 0, 1.5, 0x1b2238);
  const E = (t) => win(t, 0.25, 2.5, 0.5, 0.7);
  const ribbons = [0, 1, 2].map((k) => { const m = new THREE.Mesh(arcGeo(2.75 - 0.35 * k, -2.5, 2.5, 0.5 - 0.1 * k, 64), arcMat([C.teal, C.violet, C.lumen][k], [C.lumen, C.blossom, C.violet][k], C.hi, useMesh && k === 0 ? 12 : 0, useTex && k < 2 ? K.smoke_07 : null)); m.renderOrder = 3; return m; });
  layer('aura-ring', ribbons, (t) => ribbons.forEach((m, k) => {
    m.rotation.set([0.16, -0.2, 0.08][k], t * [2.3, -1.7, 3.1][k] + k * 2.1, 0); m.position.y = [0.55, 1.05, 1.7][k]; m.scale.setScalar(0.3 + 0.7 * eo(ss(0.25, 0.85, t)));
    const u = m.material.uniforms; u.uProg.value = 1.2; u.uTail.value = 1.25; u.uAlpha.value = E(t) * [1, 0.8, 0.6][k]; u.uTime.value = t * 0.8;
  }));

  const leaves = mkLeaves(46), motes = mkGlow(30);
  layer('particles', [leaves, motes], (t) => {
    leaves.update((i, o) => {
      const ph = (t * 0.42 * (0.7 + 0.6 * H(i, 2)) + H(i, 3)) % 1, a = H(i) * TAU + t * (0.8 + H(i, 4)), rad = 0.7 + 2.3 * H(i, 1);
      o.p.set(Math.cos(a) * rad, ph * 3.3, Math.sin(a) * rad); o.a = E(t) * Math.sin(Math.PI * ph); o.e.set(a + t * 2, t * 3 + i, 0.6); o.spin = a + t * 2;
      o.s.setScalar((0.15 + 0.2 * H(i, 5)) * leafSize); prism(H(i, 6) * 0.5, o.c);
    });
    motes.update((i, o) => { const ph = (t * 0.5 + H(i, 40)) % 1, a = H(i, 41) * TAU; o.p.set(Math.cos(a) * 2.6 * H(i, 42), ph * 2.8, Math.sin(a) * 2.6 * H(i, 42)); o.a = 0.7 * E(t) * Math.sin(Math.PI * ph); o.s.setScalar(0.22 + 0.2 * H(i, 43)); o.c.copy(i % 3 ? C.lumen : C.blossom); });
  });

  const sig = ground(groundMat(C.lumen, C.violet, 0, 8, STYLE === 2 ? K.magic_02 : null));
  const extra = useTex ? [ground(groundMat(C.hi, C.lumen, 0, 8, K.circle_03)), ground(groundMat(C.blossom, C.violet, 0, 8, K.magic_03))] : [ground(groundMat(C.violet, C.blossom, 0, 4, null))];
  layer('rune-circle', [sig, ...extra], (t) => {
    const r = 3.1 * eo(ss(0.3, 0.85, t)), a = E(t);
    sig.scale.setScalar(r); sig.material.uniforms.uRot.value = t * 0.4; sig.material.uniforms.uAlpha.value = a * 0.7;
    extra.forEach((m, k) => { m.position.y = 0.04 + 0.01 * k; m.scale.setScalar(r * (useTex ? [1.08, 0.5][k] : 0.5)); m.material.uniforms.uRot.value = -t * 0.7; m.material.uniforms.uAlpha.value = a * 0.8; });
  });

  const stars = mkStars(44);
  layer('sparkle', [stars], (t) => stars.update((i, o) => {
    const a = H(i, 50) * TAU, rad = 3 * Math.sqrt(H(i, 51)), tw = Math.max(0, Math.sin(t * (4 + 4 * H(i, 52)) + H(i, 53) * TAU));
    o.p.set(Math.cos(a) * rad, 0.2 + 2.9 * H(i, 54) + 0.2 * t, Math.sin(a) * rad); o.a = E(t) * tw * tw * tw; o.s.setScalar(0.18 + 0.3 * H(i, 55)); o.c.copy(i % 4 === 0 ? C.gold : C.hi);
  }));

  const beams = mkBeams(19);
  layer('healing-wave', [beams], (t) => beams.update((i, o) => {
    const w = win(t, 0.8, 2.0, 0.3, 0.6);
    if (i === 18) { o.p.set(0, 0, 0); o.s.set(3.2, 5.5 * ss(0.8, 1.2, t), 1); o.a = 0.5 * w; o.c.copy(C.lumen); return; }
    const a = (i / 18) * TAU + 0.3 * H(i, 60); o.p.set(Math.cos(a) * 2.55, 0, Math.sin(a) * 2.55);
    o.s.set(0.55 + 0.4 * H(i, 61), (1.3 + 2.4 * H(i, 62)) * eo(ss(0.8 + 0.25 * H(i, 63), 1.35, t)), 1); o.a = w * (0.55 + 0.45 * Math.sin(t * 5 + i * 1.7)); o.c.copy(i % 3 ? C.lumen : C.violet);
  }));
  return { L: 2.9, eye: [0, 4.4, 9.4], at: [0, 1.25, 0] };
}

function bloom() {
  const B = new THREE.Vector3(0.9, 0, -0.6), R = 3.7;
  standIn(-3.7, 2.0, 1.5, 0x1b2238);
  const sig = ground(groundMat(C.gold, C.violet, 0, 6, STYLE === 2 ? K.magic_02 : null));
  const inner = ground(groundMat(C.violet, C.lumen, 0, 12, STYLE === 2 ? K.magic_03 : null));
  const halo = useTex ? ground(groundMat(C.blossom, C.violet, 0, 6, K.circle_03)) : null;
  const sigs = [sig, inner, ...(halo ? [halo] : [])];
  layer('magic-sigil', sigs, (t) => {
    const a = (0.6 + 0.5 * win(t, 1.9, 2.6, 0.1, 0.45)) * win(t, 0, 4.5, 0.3, 0.9), r = R * eo(ss(0, 1.0, t));
    sigs.forEach((m, k) => { m.position.set(B.x, 0.03 + 0.01 * k, B.z); m.scale.setScalar(r * [1, 0.52, 1.1][k]); m.material.uniforms.uRot.value = t * [0.5, -0.9, 0][k]; m.material.uniforms.uAlpha.value = a * [1, 0.8, 0.6][k]; });
  });

  const RING = [{ n: 6, open: 0.32, len: 3.4 }, { n: 8, open: 0.78, len: 2.9 }, { n: 10, open: 1.2, len: 2.3 }];
  const petals = mkPetals(24), qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);
  layer('crystal-bloom', [petals], (t) => petals.update((i, o) => {
    let k = 0, j = i; while (j >= RING[k].n) { j -= RING[k].n; k++; }
    const g = RING[k], f = eo(ss(1.15 + 0.14 * k, 2.0, t)), det = ss(2.0, 2.55, t), az = (j / g.n) * TAU + k * 0.4 + t * 0.25;
    const pitch = 0.04 + (g.open + 0.35 * det) * f, out = det * 4.6 * (1 + 0.3 * k);
    o.useQ = true; o.q.copy(qy.setFromAxisAngle(Y, az)).multiply(qx.setFromAxisAngle(X, pitch));
    o.p.set(B.x + Math.sin(az) * Math.sin(pitch) * out, 0.1 + Math.cos(pitch) * out * 0.6, B.z + Math.cos(az) * Math.sin(pitch) * out);
    o.s.set(g.len * f * (useMesh ? 1 : 0.8), g.len * f, g.len * f); o.a = 0.3 * (0.3 + 0.7 * f) * (1 - ss(2.08, 2.65, t)) * (0.85 + 0.15 * Math.sin(t * 9 + i));
    prism(0.25 + 0.12 * k + 0.05 * Math.sin(i * 2.4), o.c);
  }));

  const beams = mkBeams(12), core = mkGlow(1);
  layer('light-beam', [beams, core], (t) => {
    beams.update((i, o) => {
      if (i === 11) { o.p.copy(B); o.s.set(2.6, 11, 1); o.a = 0.55 * win(t, 1.93, 3.0, 0.07, 0.7); o.c.copy(C.hi); return; }
      const a = H(i, 70) * TAU, rad = 0.6 + 2.8 * H(i, 71), t0 = 1.3 + 1.0 * H(i, 72);
      o.p.set(B.x + Math.cos(a) * rad, 8 * (1 - ss(t0, t0 + 0.2, t)), B.z + Math.sin(a) * rad); o.s.set(0.5 + 0.7 * H(i, 73), 10, 1); o.a = 0.75 * win(t, t0, t0 + 1.2, 0.12, 0.6); o.c.copy([C.violet, C.lumen, C.blossom][i % 3]);
    });
    core.update((i, o) => { o.p.set(B.x, 1.1, B.z); o.a = 0.4 * win(t, 0.3, 2.9, 0.9, 0.6) + 0.25 * win(t, 1.95, 2.5, 0.05, 0.4); o.s.setScalar(2.2 + 4 * win(t, 1.95, 2.6, 0.06, 0.5)); o.c.copy(C.violet); });
  });

  const shock = ground(groundMat(C.hi, C.blossom, 1, 0, STYLE === 2 ? K.circle_02 : null)), shock2 = ground(groundMat(C.lumen, C.violet, 1, 0, null)), flash = mkFlash(2);
  layer('shockwave', [shock, shock2, flash], (t) => {
    [shock, shock2].forEach((m, k) => { const d = 0.12 * k; m.position.set(B.x, 0.06 + 0.01 * k, B.z); m.scale.setScalar(0.5 + 6.2 * eo(ss(2.0 + d, 2.85 + d, t))); m.material.uniforms.uAlpha.value = win(t, 2.0 + d, 3.0 + d, 0.03, 0.55) * (k ? 0.6 : 1.2); });
    flash.update((i, o) => { const f = win(t, 1.96, 2.4, 0.04, 0.32); o.p.set(B.x, 1.2, B.z); o.a = f * (i ? 0.45 : 0.7); o.s.setScalar((i ? 8 : 5) * (0.4 + 0.6 * f)); o.spin = i ? 0.785 : 0; o.c.copy(i ? C.blossom : C.white); });
  });

  const debris = mkLeaves(70), shards = mkShards(20), stars = mkStars(50);
  layer('debris-particles', [debris, shards, stars], (t) => {
    debris.update((i, o) => {
      prism(H(i, 80) + t * 0.1, o.c); o.s.setScalar((0.16 + 0.26 * H(i, 81)) * leafSize);
      if (i < 24) { // charge-up: leaves spiral into the centre
        const a = H(i, 82) * TAU + t * 3.2, rad = 0.25 + 4.6 * Math.pow(1 - ss(0, 1.25, t), 1.5) * (0.5 + 0.5 * H(i, 83));
        o.p.set(B.x + Math.cos(a) * rad, 0.3 + 2.2 * H(i, 84) * rad / 4.6 + 0.8 * ss(0.6, 1.25, t), B.z + Math.sin(a) * rad); o.a = win(t, 0.05, 1.3, 0.25, 0.12); o.e.set(a, t * 8 + i, 1); o.spin = a; return;
      }
      const age = t - 2.0; if (age < 0) return;
      const az = H(i, 85) * TAU, el = 0.15 + 1.2 * H(i, 86), sp = 2.5 + 5 * H(i, 87), k = (1 - Math.exp(-age * 2.4)) / 2.4;
      const y = 1 + Math.sin(el) * sp * k - 0.55 * Math.max(0, age - 0.4) * (0.6 + 0.8 * H(i, 88));
      o.p.set(B.x + Math.cos(az) * Math.cos(el) * sp * k + 0.3 * Math.sin(age * 2 + i), Math.max(0.06, y), B.z + Math.sin(az) * Math.cos(el) * sp * k);
      o.a = Math.min(1, age * 12) * (1 - ss(1.3, 2.5, age)); o.e.set(H(i, 89) * 6 + age * 4, age * 3 + i, age * 2); o.spin = i + age * 2;
    });
    shards.update((i, o) => {
      const age = t - 2.0, life = 0.7 + 0.5 * H(i, 90); if (age < 0 || age > life) return;
      const az = (i / 20) * TAU, k = (1 - Math.exp(-age * 3.5)) * (3 + 3 * H(i, 91));
      o.p.set(B.x + Math.cos(az) * k, 0.5 + 1.6 * H(i, 92) * k * 0.4, B.z + Math.sin(az) * k); o.a = 1 - age / life; o.e.set(az, age * 5, 1.2 + az); o.spin = az; o.s.setScalar(useMesh ? 0.45 + 0.4 * H(i, 93) : 1.1); prism(H(i, 94), o.c);
    });
    stars.update((i, o) => {
      const a = H(i, 95) * TAU, rad = 4.8 * Math.sqrt(H(i, 96)), tw = Math.max(0, Math.sin(t * (4 + 5 * H(i, 97)) + H(i, 98) * TAU));
      o.p.set(B.x + Math.cos(a) * rad, 0.2 + 4.5 * H(i, 99), B.z + Math.sin(a) * rad); o.a = tw * tw * win(t, 0.6 + 1.6 * H(i, 100), 4.5, 0.4, 0.8); o.s.setScalar(0.2 + 0.4 * H(i, 101)); o.c.copy(i % 5 === 0 ? C.gold : C.hi);
    });
  });
  return { L: 4.7, eye: [0.2, 6.2, 12.2], at: [0.6, 1.5, -0.6] };
}

const def = { slash, bless, bloom }[FXN]();
cam.position.set(...def.eye); cam.lookAt(...def.at); cam.updateMatrixWorld();
const solo = Q.get('layer');
if (solo) for (const l of layers) for (const o of l.objs) o.visible = l.name === solo;

function renderAt(t) { if (def.tick) def.tick(t); for (const l of layers) l.update(t); renderer.render(scene, cam); }

// ---------- menu ----------
const bar = document.getElementById('bar');
const link = (label, p, on) => { const q = new URLSearchParams(location.search); for (const [k, v] of Object.entries(p)) v === null ? q.delete(k) : q.set(k, v); const a = document.createElement('a'); a.href = `?${q}`; a.textContent = label; if (on) a.className = 'on'; bar.append(a); };
for (const f of ['slash', 'bless', 'bloom']) link(f, { fx: f, layer: null }, f === FXN);
for (const s of [1, 2, 3]) link(`style ${s}`, { style: s }, s === STYLE);
link('all layers', { layer: null }, !solo); for (const l of layers) link(l.name, { layer: l.name }, l.name === solo);

const hold = Q.get('t'); let t0 = performance.now();
function frame() { if (paused) return; const t = hold !== null ? +hold : ((performance.now() - t0) / 1000) % (def.L + 0.5); renderAt(Math.min(t, def.L)); requestAnimationFrame(frame); }
const info = () => ({ fx: FXN, style: STYLE, L: def.L, layers: layers.map((l) => l.name), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, textures: useTex ? NEED : [] });
let paused = false;
const soloLayer = (name) => { for (const l of layers) for (const o of l.objs) o.visible = !name || l.name === name; };
window.vfx = { L: def.L, layers: layers.map((l) => l.name), renderAt, info, solo: soloLayer, canvas: renderer.domElement, pause() { paused = true; } };
renderAt(0);
frame();
document.getElementById('info').textContent = `${FXN} · style ${STYLE} · ${layers.length} layers · draw calls ${renderer.info.render.calls} · tris ${renderer.info.render.triangles}`;
window.vfxReady = true;
