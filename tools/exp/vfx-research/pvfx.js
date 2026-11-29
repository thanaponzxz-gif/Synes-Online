// Style 4 for REQ-016: PVFX Foundry ("PixelFX", CC0 pixel-art sprite sheets) shown as camera-facing cards in the same 3D scene,
// camera and stand-ins as fx.js, so team A can compare it with styles 1-3. A test page OUTSIDE the game.
//   ?fx=slash | bless | bloom   which group of sheets (team B picked sheets close to each reference; not a design)
// The sheets are NOT in the repo: serve.mjs is started with the extracted PVFX Foundry folder as its /tex root.
// Sheets are used as shipped (lit tier, grid layout): own colours, own frame timing, nearest filtering, no recolour.
import * as THREE from 'three';

const Q = new URLSearchParams(location.search);
const FXN = ['slash', 'bless', 'bloom'].includes(Q.get('fx')) ? Q.get('fx') : 'slash';
// [effect id, world x, z, height in metres of the source canvas, start time s, repeat]
const SETS = {
  slash: { L: 2.2, eye: [0.3, 4.6, 9.4], at: [0.5, 1.45, 0], hero: [-1.8, 0], target: [2.65, 0],
    fx: [['arcane/arcane-cast', -1.8, 0.1, 1.6, 0.0, 1], ['melee/quickdraw-slash', -0.6, 0.1, 2.4, 0.3, 1], ['wind/wind-blade', -0.4, 0.15, 1.4, 0.42, 1], ['melee/spin-slash', 2.3, 0.2, 2.2, 0.6, 1]] },
  bless: { L: 2.9, eye: [0, 4.4, 9.4], at: [0, 1.25, 0], hero: [0, 0],
    fx: [['arcane/magic-circle', 0, 0.2, 3.2, 0.1, 1], ['nature/bloom-heal', 0, 0.3, 3.4, 0.5, 1], ['holy/regen-aura', 0, 0.35, 2.6, 0.9, 2], ['wind/whirlwind', -1.9, 0.1, 2.4, 0.7, 2]] },
  // holy/sanctuary, holy/holy-nova and nature/leaf-storm were dropped: their pixels come close to the warning orange #FF7A1A
  bloom: { L: 4.7, eye: [0.2, 6.2, 12.2], at: [0.6, 1.5, -0.6], hero: [-3.7, 2.0],
    fx: [['arcane/magic-circle', 0.9, -0.5, 4.0, 0.0, 1], ['arcane/gravity-well', 0.9, -0.55, 4.2, 1.0, 1], ['arcane/time-stop', 0.9, -0.6, 6.0, 1.9, 1], ['arcane/dispel', 0.9, -0.4, 4.4, 2.3, 1]] },
}[FXN];

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x070a14);
const cam = new THREE.PerspectiveCamera(38, 16 / 9, 0.1, 100);
function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 48), new THREE.MeshBasicMaterial({ color: 0x0d1428 }));
floor.rotation.x = -Math.PI / 2; scene.add(floor);
const standIn = (x, z, h, col) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, h - 0.54, 4, 10), new THREE.MeshBasicMaterial({ color: col })); m.position.set(x, h / 2, z); scene.add(m); };
standIn(SETS.hero[0], SETS.hero[1], 1.5, 0x1b2238);
if (SETS.target) standIn(SETS.target[0], SETS.target[1], 1.7, 0x242c46);
cam.position.set(...SETS.eye); cam.lookAt(...SETS.at); cam.updateMatrixWorld();

const loader = new THREE.TextureLoader();
const cards = await Promise.all(SETS.fx.map(async ([id, x, z, h, t0, rep]) => {
  const base = `/tex/effects/${id}/lit/grid/`;
  const m = await (await fetch(base + 'manifest.json')).json();
  const tex = await loader.loadAsync(base + 'sprite-sheet.png');
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false;
  const [W, H] = m.source_size, [px, py] = m.pivot, iw = tex.image.width, ih = tex.image.height;
  const ends = []; let acc = 0; for (const f of m.frames) { acc += f.duration.numerator_ms / f.duration.denominator / 1000; ends.push(acc); }
  const k = h / H; // metres per source pixel
  const geo = new THREE.PlaneGeometry(W * k, H * k).translate((W / 2 - px) * k, (py - H / 2) * k, 0);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // pivot low in the canvas = a ground effect, pivot put on the floor; pivot mid-canvas = a swing, pivot put at chest height
  const mesh = new THREE.Mesh(geo, mat); mesh.position.set(x, py / H > 0.7 ? 0.02 : 1.1, z); mesh.renderOrder = 2; scene.add(mesh);
  mesh.userData = { m, tex, iw, ih, ends, t0, rep, total: acc, id };
  return mesh;
}));

function renderAt(t) {
  for (const c of cards) {
    const { m, tex, iw, ih, ends, t0, rep, total } = c.userData; let u = t - t0;
    const on = !c.userData.hidden && u >= 0 && u < total * rep; c.visible = on; if (!on) continue;
    u %= total; let i = ends.findIndex((e) => u < e); if (i < 0) i = ends.length - 1;
    const s = m.frames[i].sheet; tex.repeat.set(s.width / iw, s.height / ih); tex.offset.set(s.x / iw, 1 - (s.y + s.height) / ih);
    c.quaternion.copy(cam.quaternion);
  }
  renderer.render(scene, cam);
}
let paused = false; const t0 = performance.now();
(function frame() { if (paused) return; renderAt(((performance.now() - t0) / 1000) % (SETS.L + 0.5)); requestAnimationFrame(frame); })();
window.vfx = { L: SETS.L, layers: cards.map((c) => c.userData.id), renderAt, canvas: renderer.domElement, pause() { paused = true; },
  solo(name) { for (const c of cards) c.userData.hidden = name && c.userData.id !== name; },
  info: () => ({ fx: FXN, style: 4, L: SETS.L, layers: cards.map((c) => c.userData.id), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, sheets: cards.map((c) => `${c.userData.id} ${c.userData.iw}x${c.userData.ih}`) }) };
window.vfxReady = true;
