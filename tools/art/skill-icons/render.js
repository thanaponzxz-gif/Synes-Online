// Skill-icon compositor (runs in the browser page that build.mjs opens). Owner 2026-12-03: painted skill pictures per class, in the
// style of his reference (glowing energy on a dark glossy disc), not plain geometry. Everything comes from CC0 packs:
//   - Kenney Particle Pack 1.1 (CC0) sprites, tinted and added with light blending (slashes, swirls, rings, rays, sparks, smoke)
//   - KayKit Adventurers 2.0 / Fantasy Weapons Bits (CC0) weapon models, rendered here with toon shading + an ink outline + a rim light
// No reserved warning colour (#FF7A1A / #FF3355) is used. Deterministic: sparkle positions come from a seeded generator.
import * as THREE from 'three';
import { GLTFLoader } from '/three/examples/jsm/loaders/GLTFLoader.js';

const S = 256, MS = 512;
const imgCache = new Map(), tintCache = new Map(), modelCache = new Map();
let uid = 0; // cache keys of one-off tinted copies of a rendered model
const loadImg = (url) => { if (!imgCache.has(url)) imgCache.set(url, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('img ' + url)); i.src = url; })); return imgCache.get(url); };
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function tinted(img, color, key) {
  const k = key + '|' + color;
  if (tintCache.has(k)) return tintCache.get(k);
  const c = cv(img.width, img.height), g = c.getContext('2d');
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  tintCache.set(k, c); return c;
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ------------------------------------------------------------------ 3D weapons
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(MS, MS); renderer.setClearColor(0x000000, 0);
const grad = (() => { const d = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
async function model(url) {
  if (!modelCache.has(url)) modelCache.set(url, new GLTFLoader().loadAsync(url).then((g) => g.scene));
  return (await modelCache.get(url)).clone(true);
}
/** the model on a transparent 512 canvas: toon shading, key light, coloured rim light; `rot` = degrees (x, y, z) */
async function renderModel(L) {
  const obj = await model(L.m), scene = new THREE.Scene(), pivot = new THREE.Group();
  // mono: one flat colour instead of the pack texture (e.g. a shield whose brown wood reads as the reserved warning orange under gold light)
  obj.traverse((o) => { if (o.isMesh) { const m = o.material; o.material = L.mono ? new THREE.MeshToonMaterial({ color: new THREE.Color(L.mono), gradientMap: grad }) : new THREE.MeshToonMaterial({ map: m.map ?? null, color: m.color ?? new THREE.Color(1, 1, 1), gradientMap: grad }); } });
  pivot.add(obj); scene.add(pivot);
  const [rx, ry, rz] = (L.rot ?? [0, 0, 0]).map((d) => (d * Math.PI) / 180);
  pivot.rotation.set(rx, ry, rz, 'YXZ');
  const box = new THREE.Box3().setFromObject(pivot), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
  const half = Math.max(sz.x, sz.y) * 0.54;
  const cam = new THREE.OrthographicCamera(c.x - half, c.x + half, c.y + half, c.y - half, -100, 100);
  cam.position.set(0, 0, 10); cam.lookAt(0, 0, 0);
  scene.add(new THREE.HemisphereLight(0xffffff, new THREE.Color(L.rim ?? '#5CF2E6'), 1.35));
  const key = new THREE.DirectionalLight(0xfff6e0, 2.4); key.position.set(-2, 3, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(new THREE.Color(L.rim ?? '#5CF2E6'), 3.2); rim.position.set(3, 1, -2); scene.add(rim);
  renderer.render(scene, cam);
  const out = cv(MS); out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return out;
}

// ------------------------------------------------------------------ layers
const BLEND = { add: 'lighter', over: 'source-over', screen: 'screen' };
async function sprite(L) {
  if (L.t === 'tex') return tinted(await loadImg(`/kenney/${L.n}.png`), L.c ?? '#ffffff', L.n);
  if (L.t === 'img') return loadImg(L.src);
  return null;
}
function place(g, L, img, scale = 1, alpha = 1) {
  const s = (L.s ?? 1) * S * scale, x = (L.x ?? 0.5) * S, y = (L.y ?? 0.5) * S;
  g.save(); g.globalAlpha = (L.a ?? 1) * alpha; g.translate(x, y); g.rotate(((L.r ?? 0) * Math.PI) / 180); g.scale((L.sx ?? 1) * (L.fx ? -1 : 1), L.sy ?? 1);
  g.drawImage(img, -s / 2, -s / 2, s, s); g.restore();
}
async function draw(g, L, R) {
  if (L.t === 'glow') { // a soft radial light
    const x = (L.x ?? 0.5) * S, y = (L.y ?? 0.5) * S, r = (L.s ?? 0.5) * S;
    const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, L.c); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.save(); g.globalCompositeOperation = BLEND[L.b ?? 'add']; g.globalAlpha = L.a ?? 1; g.translate(x, y); g.scale(L.sx ?? 1, L.sy ?? 1); g.translate(-x, -y); g.fillStyle = gr; g.fillRect(0, 0, S, S); g.restore();
    return;
  }
  if (L.t === 'stars') { // seeded sparkles
    const rnd = rng(L.seed ?? 1), img = tinted(await loadImg(`/kenney/${L.n ?? 'star_06'}.png`), L.c ?? '#ffffff', L.n ?? 'star_06');
    const [x0, y0, x1, y1] = L.area ?? [0.15, 0.15, 0.85, 0.85], [a, b] = L.size ?? [0.06, 0.14];
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (L.k ?? 6); i++) { const s = (a + rnd() * (b - a)) * S, x = (x0 + rnd() * (x1 - x0)) * S, y = (y0 + rnd() * (y1 - y0)) * S; g.globalAlpha = 0.55 + rnd() * 0.45; g.drawImage(img, x - s / 2, y - s / 2, s, s); }
    g.restore(); return;
  }
  if (L.t === 'model') {
    const m = await renderModel(L), copies = L.copies ?? [{}];
    for (const c of copies) {
      const P = { ...L, ...c };
      if (P.glow) { // a blurred coloured silhouette behind the weapon
        const sil = tinted(m, P.glow, 'm' + ++uid);
        g.save(); g.filter = `blur(${P.glowBlur ?? 7}px)`; g.globalCompositeOperation = 'lighter'; place(g, P, sil, 1.04, P.glowA ?? 0.9); g.restore();
      }
      const ink = tinted(m, '#0b1220', 'k' + ++uid); // painted ink outline: the silhouette nudged around
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7]]) {
        const o = 2.2 / S; g.save(); g.globalCompositeOperation = 'source-over'; place(g, { ...P, x: (P.x ?? 0.5) + dx * o, y: (P.y ?? 0.5) + dy * o }, ink, 1, 0.95); g.restore();
      }
      g.save(); g.globalCompositeOperation = 'source-over'; place(g, P, m); g.restore();
    }
    return;
  }
  const img = await sprite(L);
  g.save(); g.globalCompositeOperation = BLEND[L.b ?? (L.t === 'img' ? 'over' : 'add')]; place(g, L, img); g.restore();
  if (L.hot) { const w = L.t === 'tex' ? tinted(await loadImg(`/kenney/${L.n}.png`), '#ffffff', L.n) : img; g.save(); g.globalCompositeOperation = 'lighter'; place(g, L, w, L.hotS ?? 0.82, L.hot); g.restore(); }
}

/** one icon: dark glossy disc, the layers, a sheen, a soft dark edge, cut to a circle */
window.renderIcon = async (R) => {
  const c = cv(S), g = c.getContext('2d');
  const bg = g.createRadialGradient(S * 0.5, S * 0.42, 0, S * 0.5, S * 0.5, S * 0.56);
  bg.addColorStop(0, R.bg[0]); bg.addColorStop(0.62, R.bg[1]); bg.addColorStop(1, R.bg[2] ?? '#060a14');
  g.fillStyle = bg; g.fillRect(0, 0, S, S);
  if (R.smoke !== false) await draw(g, { t: 'tex', n: R.smokeN ?? 'smoke_07', c: R.bg[0], s: 1.3, r: R.smokeR ?? 30, a: 0.35, b: 'screen' }, R);
  for (const L of R.layers) await draw(g, L, R);
  const sh = g.createRadialGradient(S * 0.4, S * 0.16, 0, S * 0.4, S * 0.16, S * 0.46); // glass sheen at the top
  sh.addColorStop(0, 'rgba(255,255,255,0.20)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
  g.save(); g.globalCompositeOperation = 'screen'; g.translate(S * 0.4, S * 0.16); g.scale(1, 0.55); g.translate(-S * 0.4, -S * 0.16); g.fillStyle = sh; g.fillRect(0, 0, S, S); g.restore();
  const edge = g.createRadialGradient(S / 2, S / 2, S * 0.34, S / 2, S / 2, S * 0.5);
  edge.addColorStop(0, 'rgba(4,8,18,0)'); edge.addColorStop(1, 'rgba(4,8,18,0.62)');
  g.fillStyle = edge; g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = '#000'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 0.5, 0, Math.PI * 2); g.fill();
  return c.toDataURL('image/webp', 0.9);
};
window.ready = true;
/** debug: the raw 3D render of a model layer and its fitted box */
window.rawModel = async (L) => (await renderModel(L)).toDataURL('image/png');
