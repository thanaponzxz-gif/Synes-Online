// class-portraits.mjs: one still picture per playable class, rendered from the game's own KayKit CC0 models (same model, same
// weapons in the same hand slots as src/exp/kaykit.ts GEAR, the Idle_A pose) on a transparent background. For start-screen mockups
// (layout stand-ins): no new art is made.
// BRUSH HERO (2026-12-05): with PORTRAIT_WEBP=<width> it also writes ui_result_<class>_v01.webp at that width (the result card's hero
// picture, public/assets/ui/result): the same render scaled down on a 2D canvas, WebP quality 0.86.
//   node tools/qa/class-portraits.mjs <buildFolder> <outDir> [threeDir]
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [build, out, threeDir = path.resolve(process.env.NODE_PATH || '', 'three')] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const models = path.resolve(build, 'assets/models');
const CLASSES = { knight: ['Knight', ['sword_1handed', 'shield_badge_color']], barbarian: ['Barbarian', ['axe_1handed', 'shield_round_barbarian']], mage: ['Mage', ['staff']],
  ranger: ['Ranger', ['dagger', 'bow_withString']], rogue: ['Rogue', ['dagger', 'dagger']], rogue_hooded: ['Rogue_Hooded', ['dagger', 'crossbow_1handed']] };
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await (await browser.newContext({ viewport: { width: 640, height: 800 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
const MIME = { '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.html': 'text/html' };
await page.route('http://portrait.local/**', (r) => {
  const p = new URL(r.request().url()).pathname;
  const file = p.startsWith('/three/') ? path.join(threeDir, p.slice(7)) : p.startsWith('/m/') ? path.join(models, p.slice(3)) : null;
  if (p === '/') return r.fulfill({ contentType: 'text/html', body: `<!doctype html><html><head><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script></head><body style="margin:0;background:transparent"></body></html>` });
  if (!file || !fs.existsSync(file)) return r.fulfill({ status: 404, body: 'nf' });
  return r.fulfill({ contentType: MIME[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
});
await page.goto('http://portrait.local/');
for (const [id, [name, gear]] of Object.entries(CLASSES)) {
  const png = await page.evaluate(async ({ name, gear, webW }) => {
    const THREE = await import('three'); const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
    const loader = new GLTFLoader();
    const W = 600, H = 750;
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.setClearColor(0, 0); r.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x3a3550, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(2.5, 4, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0x9fe9ff, 1.2); rim.position.set(-3, 3, -3); scene.add(rim);
    const g = await loader.loadAsync(`/m/kaykit/adv/${name}.glb`); const ch = g.scene; scene.add(ch);
    const slots = ['r', 'l'].map((s) => { let b; ch.traverse((o) => { if (!b && /^handslot\.?/i.test(o.name) && o.name.toLowerCase().endsWith(s)) b = o; }); return b; });
    for (let i = 0; i < gear.length; i++) { const w = (await loader.loadAsync(`/m/kaykit/gear/${gear[i]}.glb`)).scene; if (slots[i]) slots[i].add(w); }
    const clips = (await loader.loadAsync('/m/kaykit/anim/Rig_Medium_General.glb')).animations;
    const clip = clips.find((c) => c.name === 'Idle_A') ?? clips[0];
    const mixer = new THREE.AnimationMixer(ch); mixer.clipAction(clip).play(); mixer.setTime(0.7); ch.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ch), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const cam = new THREE.PerspectiveCamera(28, W / H, 0.05, 100);
    const dist = (size.y * 0.62) / Math.tan((28 * Math.PI) / 360);
    cam.position.set(c.x + dist * 0.42, c.y + size.y * 0.12, c.z + dist * 0.9); cam.lookAt(c.x, c.y + size.y * 0.04, c.z);
    r.render(scene, cam);
    const url = r.domElement.toDataURL('image/png');
    let webp = null;
    if (webW) { const cv = document.createElement('canvas'); cv.width = webW; cv.height = Math.round((webW * H) / W); const g2 = cv.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(r.domElement, 0, 0, cv.width, cv.height); webp = cv.toDataURL('image/webp', 0.86); }
    r.dispose(); return { url, webp };
  }, { name, gear, webW: +(process.env.PORTRAIT_WEBP || 0) });
  fs.writeFileSync(path.join(out, `${id}.png`), Buffer.from(png.url.split(',')[1], 'base64'));
  if (png.webp) fs.writeFileSync(path.join(out, `ui_result_${id}_v01.webp`), Buffer.from(png.webp.split(',')[1], 'base64'));
  console.log('portrait', id);
}
await browser.close();
