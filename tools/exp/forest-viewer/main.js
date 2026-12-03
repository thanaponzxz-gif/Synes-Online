// forest_v1 viewer (served by the Vite dev server): contact sheet + dense mock grove.
// Loads every glb listed in public/assets/models/forest_v1/manifest.json with its textures as exported.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const BASE = '/assets/models/forest_v1/';
const params = new URLSearchParams(location.search);
const mode = params.get('mode') || 'sheet';
const W = Number(params.get('w') || (mode === 'sheet' ? 2240 : 1920));
const H = Number(params.get('h') || (mode === 'sheet' ? 1600 : 1080));

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe3e8);
scene.add(new THREE.HemisphereLight(0xdff4ff, 0x5a7a3a, 1.1));
const sun = new THREE.DirectionalLight(0xffe2b8, 2.6); // warm late-morning sun
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);

const groundMat = new THREE.MeshStandardMaterial({ color: 0x6f9e4a, roughness: 1 });

const loader = new GLTFLoader();
const manifest = await (await fetch(BASE + 'manifest.json')).json();
const models = {};
await Promise.all(manifest.items.map(async (it) => {
  const g = await loader.loadAsync(BASE + it.file);
  g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  models[it.file] = g.scene;
}));

function setSun(center, radius) {
  sun.position.copy(center).add(new THREE.Vector3(-0.55, 0.9, 0.45).normalize().multiplyScalar(radius * 3));
  sun.target.position.copy(center);
  const c = sun.shadow.camera;
  c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 0.1; c.far = radius * 7;
  c.updateProjectionMatrix();
}

const labels = document.getElementById('labels');
const label = (x, y, html) => { const d = document.createElement('div'); d.className = 'lab'; d.style.left = x + 'px'; d.style.top = y + 'px'; d.innerHTML = html; labels.appendChild(d); };
document.getElementById('title').textContent = mode === 'sheet'
  ? `forest_v1 · ${manifest.count} models · ${manifest.totalKB} KB · Quaternius USN + Kenney Nature Kit (CC0)`
  : 'forest_v1 · mock grove (all pieces mixed, warm sun, high 3/4 camera)';

if (mode === 'sheet') {
  // one tile per model, same 3/4 camera direction, framed to the model's bounding sphere
  const cols = 7, rows = Math.ceil(manifest.items.length / cols);
  const tw = Math.floor(W / cols), th = Math.floor((H - 30) / rows);
  renderer.setScissorTest(true);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), groundMat);
  ground.receiveShadow = true; scene.add(ground);
  const cam = new THREE.PerspectiveCamera(30, tw / th, 0.05, 200);
  const dir = new THREE.Vector3(0.75, 0.62, 1).normalize();
  renderer.setClearColor(0x2a3a3c);
  renderer.clear();
  manifest.items.forEach((it, i) => {
    const m = models[it.file]; scene.add(m);
    const box = new THREE.Box3().setFromObject(m); const sph = box.getBoundingSphere(new THREE.Sphere());
    ground.scale.setScalar(Math.max(sph.radius * 1.3, 0.6));
    setSun(sph.center, sph.radius * 1.4);
    const dist = sph.radius / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 0.95;
    cam.position.copy(sph.center).addScaledVector(dir, dist); cam.lookAt(sph.center); cam.updateProjectionMatrix();
    const cx = (i % cols) * tw, cy = 30 + Math.floor(i / cols) * th;
    renderer.setViewport(cx, H - cy - th, tw, th); renderer.setScissor(cx, H - cy - th, tw, th);
    renderer.render(scene, cam);
    scene.remove(m);
    label(cx + 4, cy + th - 24, `<b>${it.file.replace('_v01.glb', '')}</b> · ${it.tris} tris · ${it.height_m} m · ${it.kb} KB${it.alpha ? ' · α' : ''}`);
  });
} else {
  // dense mock grove: 36 x 36 m patch, dirt path through the middle, seeded placement
  let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const by = (k) => manifest.items.filter((i) => i.kind === k).map((i) => i.file);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), groundMat);
  ground.receiveShadow = true; scene.add(ground);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb59a6a, roughness: 1 }));
  path.position.set(0, 0.01, 0); path.rotation.y = 0.35; path.receiveShadow = true; scene.add(path);
  const onPath = (x, z) => Math.abs(x * Math.cos(0.35) - z * Math.sin(0.35)) < 2.4;
  const place = (file, x, z, s = 1) => {
    const o = models[file].clone(); o.position.set(x, 0, z); o.rotation.y = rnd() * Math.PI * 2; o.scale.setScalar(s); scene.add(o);
  };
  const scatter = (files, n, minR, keepPath, sMin = 0.85, sMax = 1.15) => {
    for (let k = 0; k < n; k++) {
      const x = (rnd() - 0.5) * 36, z = (rnd() - 0.5) * 36;
      if (keepPath && onPath(x, z)) continue;
      if (Math.hypot(x, z) < minR) continue;
      place(pick(files), x, z, sMin + rnd() * (sMax - sMin));
    }
  };
  scatter([...by('pine'), ...by('tree')], 150, 0, true);
  scatter(by('bush'), 120, 0, true);
  scatter(by('rock'), 26, 0, true, 0.7, 1.4);
  scatter([...by('grass')], 260, 0, true);
  scatter(by('flower'), 200, 0, true);
  scatter([...by('log'), ...by('mushroom')], 18, 0, true);
  // path stones along the path, bridge where it meets a (missing) stream
  for (let t = -14; t <= 14; t += 2.2) place(by('path')[0], t * Math.sin(0.35), t * Math.cos(0.35), 1);
  place(by('bridge')[0], 5 * Math.sin(0.35), 5 * Math.cos(0.35), 1);
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 300);
  cam.position.set(14, 17, 20); cam.lookAt(0, 0, 0); // high 3/4 like mobile MMORPGs (~40 deg down)
  scene.fog = new THREE.Fog(0xbfe3e8, 30, 70);
  setSun(new THREE.Vector3(0, 0, 0), 26);
  renderer.render(scene, cam);
  const info = renderer.info.render;
  label(10, H - 34, `${info.calls} draw calls · ${info.triangles.toLocaleString()} tris (no instancing; viewer only)`);
}
window.__ready = true;
