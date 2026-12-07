// DES-048 §4: the six class weapon pictures of the result card, rendered OFFLINE with three.js (no Blender) from the CC0 pack
// KayKit Fantasy Weapons Bits 1.0 (Kay Lousberg; licence in docs/ASSETS.md). One picture per class for every tier and +level.
//   node tools/art/render-weapon-icons.mjs <extractDir> <outDir> [--sheet]
// <extractDir> = a folder holding ONLY the pack's glTF / bin / texture files this needs (unzipped there as data; nothing in it is run).
// The same view for all: orthographic camera from the front-upper-left (three-quarter), the weapon turned 45° (handle bottom-left, tip
// top-right), upper-left key light + soft fill, transparent background, each fitted to its 128 px cell with ~10 % padding. A thin
// ink outline (#15110E, the brush look of the card) is added around the silhouette, nothing else (no glow, no frame: the UI draws the
// rarity frame). Rendered at 512 px and scaled down to 128. Writes <outDir>/<class>.png, the 3 x 2 atlas ui_loot_weapons_v01.png
// (CLASS_IDS order: knight, barbarian, mage / ranger, rogue, rogue_hooded) and, with --sheet, every model of the folder on one sheet.
// Headless Edge + SwiftShader (software WebGL); run it under heavylock.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from '../qa/pw.mjs';
import { LAUNCH_ARGS } from '../qa/profiles.mjs';

const [src, out] = process.argv.slice(2).filter((a) => !a.startsWith('--')).map((p) => path.resolve(p));
const SHEET = process.argv.includes('--sheet');
if (!src || !out) throw new Error('usage: render-weapon-icons.mjs <extractDir> <outDir> [--sheet]');
fs.mkdirSync(out, { recursive: true });
const three = path.resolve('node_modules/three');
/** class -> the pack's model(s); `pair` = two of it crossed (the rogue's paired daggers) */
const PICK = {
  knight: { file: 'sword_B' },
  barbarian: { file: 'axe_A' },
  mage: { file: 'staff_B' },
  ranger: { file: 'bow_A_withString' },
  rogue: { file: 'dagger_A', pair: true },
  rogue_hooded: { file: 'sword_C' },
};
const ORDER = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'];

const PAGE = `<!doctype html><html><head><script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script></head>
<body style="margin:0;background:#888"><script type="module">
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const R = 512, OUT = 128, INK = '#15110E';
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
renderer.setSize(R, R); renderer.setPixelRatio(1); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setClearColor(0x000000, 0);
const loader = new GLTFLoader();
const load = (f) => new Promise((ok, no) => loader.load('/src/' + f + '.gltf', (g) => ok(g.scene), undefined, no));
async function render(file, pair) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x4a4036, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-1.2, 1.6, 1.4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.6); rim.position.set(1.4, -0.4, 0.8); scene.add(rim);
  const root = new THREE.Group(); scene.add(root);
  const one = await load(file);
  const fit = (o) => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.sub(c); return b.getSize(new THREE.Vector3()); };
  // the long axis upright first (whatever axis the pack modelled it on), then turned 45° (tip to the upper right)
  // and its broad side to the camera (a bow is modelled edge-on)
  const holder = (rz) => {
    const g = new THREE.Group(), u = new THREE.Group(), m = one.clone(true); const s = fit(m);
    if (s.x >= s.y && s.x >= s.z) m.rotation.z = Math.PI / 2; else if (s.z >= s.y) m.rotation.x = Math.PI / 2;
    u.add(m); u.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(u).getSize(new THREE.Vector3());
    if (b.z > b.x) u.rotation.y = Math.PI / 2;
    g.add(u); g.rotation.z = rz; return g;
  };
  if (pair) root.add(holder(-Math.PI / 4), holder(Math.PI / 4)); // two of it crossed
  else root.add(holder(-Math.PI / 4));
  root.rotation.y = -0.35; root.rotation.x = 0.18; // the same three-quarter turn for every weapon
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const half = Math.max(size.x, size.y) / 2 / 0.8; // ~10 % padding each side
  const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.01, 100);
  cam.position.set(ctr.x, ctr.y, ctr.z + 10); cam.lookAt(ctr);
  renderer.render(scene, cam);
  // ink outline: the silhouette's alpha spread by 9 px (at 512) in ink under the colour, then scaled down to 128
  const c = document.createElement('canvas'); c.width = c.height = R; const g = c.getContext('2d');
  const sil = document.createElement('canvas'); sil.width = sil.height = R; const sg = sil.getContext('2d');
  sg.drawImage(renderer.domElement, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = INK; sg.fillRect(0, 0, R, R);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; g.drawImage(sil, Math.cos(a) * 9, Math.sin(a) * 9); }
  g.drawImage(renderer.domElement, 0, 0);
  const o = document.createElement('canvas'); o.width = o.height = OUT; const og = o.getContext('2d');
  og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
  const mid = document.createElement('canvas'); mid.width = mid.height = 256; const mg = mid.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(c, 0, 0, 256, 256);
  og.drawImage(mid, 0, 0, OUT, OUT);
  return o;
}
window.__render = async (file, pair) => (await render(file, pair)).toDataURL('image/png');
window.__atlas = async (list) => {
  const a = document.createElement('canvas'); a.width = 3 * 128; a.height = 2 * 128; const g = a.getContext('2d');
  for (let i = 0; i < list.length; i++) { const c = await render(list[i].file, list[i].pair); g.drawImage(c, (i % 3) * 128, Math.floor(i / 3) * 128); }
  return a.toDataURL('image/png');
};
window.__sheet = async (files) => {
  const cols = 5, rows = Math.ceil(files.length / cols), a = document.createElement('canvas'); a.width = cols * 160; a.height = rows * 160; const g = a.getContext('2d');
  g.fillStyle = '#F6EFE0'; g.fillRect(0, 0, a.width, a.height); g.font = '12px sans-serif'; g.fillStyle = '#15110E';
  for (let i = 0; i < files.length; i++) { const c = await render(files[i], false), x = (i % cols) * 160, y = Math.floor(i / cols) * 160; g.drawImage(c, x + 16, y + 4); g.fillText(files[i], x + 8, y + 150); }
  return a.toDataURL('image/png');
};
window.__ready = true;
</script></body></html>`;

const types = { '.js': 'text/javascript', '.gltf': 'model/gltf+json', '.bin': 'application/octet-stream', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  let file = null;
  if (u === '/' || u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); res.end(PAGE); return; }
  if (u.startsWith('/three/')) file = path.join(three, u.slice(7));
  else if (u.startsWith('/src/')) file = path.join(src, path.basename(u)); // the extract folder is flat: basename only
  if (!file || !file.startsWith(u.startsWith('/three/') ? three : src) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }); fs.createReadStream(file).pipe(res);
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const png = (dataUrl, f) => fs.writeFileSync(f, Buffer.from(dataUrl.split(',')[1], 'base64'));
try {
  const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  await page.waitForFunction(() => window.__ready, null, { timeout: 60000 });
  if (SHEET) {
    const files = fs.readdirSync(src).filter((f) => f.endsWith('.gltf')).map((f) => f.slice(0, -5)).sort();
    png(await page.evaluate((f) => window.__sheet(f), files), path.join(out, 'candidates-sheet.png'));
    console.log('sheet', files.length);
  }
  for (const id of ORDER) png(await page.evaluate(([f, p]) => window.__render(f, p), [PICK[id].file, !!PICK[id].pair]), path.join(out, `${id}.png`));
  png(await page.evaluate((l) => window.__atlas(l), ORDER.map((id) => ({ file: PICK[id].file, pair: !!PICK[id].pair }))), path.join(out, 'ui_loot_weapons_v01.png'));
  fs.writeFileSync(path.join(out, 'render-report.json'), JSON.stringify({ pick: PICK, order: ORDER, errors, cell: 128, outline: '#15110E 9px@512', renderer: 'three.js r' + (await page.evaluate(() => import('three').then((m) => m.REVISION))) }, null, 2));
  console.log(errors.length ? 'errors: ' + errors.join(' | ') : 'ok', out);
} finally { await browser.close(); srv.close(); }
