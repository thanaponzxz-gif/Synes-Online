// Hero walk sandbox page. Canvas 2D on purpose: a test page for the art, NOT an engine choice.
// Logic (ticks, directions, frame timing, frame-step) lives in logic.js; this file is input + drawing only.
import { TICK_HZ, createHero, fixedSteps, keysVector, stepHero, stickVector, toScreen, frameInfo } from './logic.js';

const $ = (id) => document.getElementById(id);
const cv = $('view'), ctx = cv.getContext('2d');
const q = new URLSearchParams(location.search);
const DATA = 'data/';
const SIZES = [64, 128, 256];
// ground colours from the prototype renders (day / night checker)
const GROUND = { day: ['#8bac6a', '#80a061'], night: ['#3a324e', '#332c46'] };
const TILE = 0.125; // ground tile in hero heights

const ui = {
  setIds: [], setId: (q.get('set') || 'A').toUpperCase(),
  night: q.get('night') === '1',
  size: SIZES.includes(+q.get('size')) ? +q.get('size') : 128,
  frameStep: q.get('step') !== '0',
};
const sets = new Map(); // id -> { manifest, images: Map(sheet -> HTMLImageElement) }
let set = null, hero = createHero(), info = null;
let acc = 0, last = 0, fps = 0, fpsN = 0, fpsT = 0, casting = false;
const keys = new Set();
const stick = { id: null, sx: 0, sy: 0, x: 0, y: 0 };

function msg(text) { const m = $('msg'); m.textContent = text || ''; m.hidden = !text; }

async function loadSet(id) {
  if (sets.has(id)) return sets.get(id);
  const r = await fetch(`${DATA}${id}/set.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`โหลดชุด ${id} ไม่ได้ (${r.status})`);
  const manifest = await r.json();
  const names = new Set();
  for (const c of Object.values(manifest.clips)) for (const v of Object.values(c.dirs)) names.add(v.sheet);
  const images = new Map();
  await Promise.all([...names].map((n) => new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok();
    im.onerror = () => fail(new Error(`โหลดรูป ${n} ไม่ได้`));
    im.src = `${DATA}${id}/${n}`;
    images.set(n, im);
  })));
  const s = { manifest, images };
  sets.set(id, s);
  return s;
}

async function useSet(id) {
  msg(`กำลังโหลดชุด ${id}…`);
  try {
    set = await loadSet(id);
    ui.setId = id;
    info = frameInfo(hero, set.manifest, { frameStep: ui.frameStep });
    msg('');
  } catch (e) { msg(String(e.message || e)); }
  syncButtons();
}

function syncButtons() {
  $('bSet').textContent = `ชุด ${ui.setId}`;
  $('bGround').textContent = ui.night ? 'กลางคืน' : 'กลางวัน';
  $('bSize').textContent = `ขนาด ${ui.size}`;
  $('bStep').textContent = `ก้าวตามเฟรม: ${ui.frameStep ? 'เปิด' : 'ปิด'}`;
  $('bStep').setAttribute('aria-pressed', String(ui.frameStep));
}

// ---------- input ----------
const tap = (el, fn) => el.addEventListener('click', (e) => { e.preventDefault(); fn(); });
tap($('bSet'), () => { const ids = ui.setIds.length ? ui.setIds : ['A', 'B']; useSet(ids[(ids.indexOf(ui.setId) + 1) % ids.length]); });
tap($('bGround'), () => { ui.night = !ui.night; syncButtons(); });
tap($('bSize'), () => { ui.size = SIZES[(SIZES.indexOf(ui.size) + 1) % SIZES.length]; syncButtons(); });
tap($('bStep'), () => { ui.frameStep = !ui.frameStep; syncButtons(); });

const castBtn = $('cast');
castBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); casting = true; castBtn.classList.add('down'); });
for (const t of ['pointerup', 'pointercancel', 'pointerleave']) castBtn.addEventListener(t, () => castBtn.classList.remove('down'));

const stickEl = $('stick'), knob = $('knob'), RADIUS = 56;
cv.addEventListener('pointerdown', (e) => {
  if (stick.id !== null || e.clientX > innerWidth * 0.6) return;
  e.preventDefault();
  stick.id = e.pointerId; stick.sx = e.clientX; stick.sy = e.clientY; stick.x = stick.y = 0;
  cv.setPointerCapture(e.pointerId);
  stickEl.style.left = `${e.clientX}px`; stickEl.style.top = `${e.clientY}px`; stickEl.hidden = false;
  knob.style.transform = '';
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stick.id) return;
  const v = stickVector(stick.sx, stick.sy, e.clientX, e.clientY, RADIUS);
  stick.x = v.x; stick.y = v.y;
  knob.style.transform = `translate(${v.x * RADIUS}px, ${v.y * RADIUS}px)`;
});
const endStick = (e) => { if (e.pointerId !== stick.id) return; stick.id = null; stick.x = stick.y = 0; stickEl.hidden = true; };
cv.addEventListener('pointerup', endStick);
cv.addEventListener('pointercancel', endStick);

const GAME_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
addEventListener('keydown', (e) => {
  if (!GAME_KEYS.has(e.code)) return;
  e.preventDefault();
  if (e.code === 'Space') { if (!e.repeat) casting = true; } else keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
// no pinch / double-tap zoom, no scroll while playing
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

function inputNow() {
  const k = keysVector(keys);
  const useStick = stick.id !== null;
  const r = { x: useStick ? stick.x : k.x, y: useStick ? stick.y : k.y, cast: casting };
  casting = false;
  return r;
}

// ---------- drawing ----------
let DPR = 1; // device pixel ratio of the last resize()
function resize() {
  const dpr = Math.min(3, devicePixelRatio || 1); DPR = dpr;
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return dpr;
}

function draw() {
  const dpr = resize(), W = cv.width / dpr, H = cv.height / dpr, m = set && set.manifest;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const px = ui.size / DPR, depth = (m && m.groundDepth) || 0.65;
  // screen anchor of the camera: low enough that the hat clears the top buttons on a short landscape screen
  const ax = W / 2, ay = Math.min(H - 24, Math.max(H * 0.62, px * 1.3 + 56));
  const cam = toScreen(hero.pos, px, depth); // camera follows the logical position
  // checker ground in world space
  const pal = ui.night ? GROUND.night : GROUND.day, tw = TILE * px, th = TILE * px * depth;
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pal[1];
  const ox = ax - cam[0], oy = ay - cam[1];
  const i0 = Math.floor(-ox / tw) - 1, i1 = Math.ceil((W - ox) / tw) + 1, j0 = Math.floor(-oy / th) - 1, j1 = Math.ceil((H - oy) / th) + 1;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (((i + j) % 2 + 2) % 2) ctx.fillRect(ox + i * tw, oy + j * th, tw + 0.5, th + 0.5);
  if (!m || !info) return;
  // hero at the drawn position (frame-step), feet at the pivot
  const d = toScreen(hero.drawPos, px, depth), hx = ox + d[0], hy = oy + d[1];
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(hx, hy, px * 0.2, px * 0.075, 0, 0, Math.PI * 2); ctx.fill();
  const f = info.frame, im = set.images.get(info.view.sheet), s = px / m.heightPx;
  if (im && im.complete) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, f.x, f.y, f.w, f.h, hx - f.px * s, hy - f.py * s, f.w * s, f.h * s);
  }
}

function hud() {
  const f = info && info.frame;
  $('info').textContent = `FPS ${fps}  ติ๊ก ${hero.tick} (${TICK_HZ} Hz)\n${hero.state} ${info ? info.clip + '/' + info.dir : '-'}\nเฟรม ${f ? f.id : '-'}`;
}

function loop(now) {
  const dt = last ? now - last : 0;
  last = now;
  fpsN++; fpsT += dt;
  if (fpsT >= 500) { fps = Math.round((fpsN * 1000) / fpsT); fpsN = 0; fpsT = 0; }
  if (set) {
    const r = fixedSteps(acc, dt);
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) info = stepHero(hero, inputNow(), set.manifest, { frameStep: ui.frameStep }) || info;
  }
  draw();
  hud();
  requestAnimationFrame(loop);
}

// test hook for the headless check (read-only use)
window.__sandbox = { get hero() { return hero; }, get info() { return info; }, get ui() { return ui; }, get fps() { return fps; }, keys };

(async () => {
  syncButtons();
  try {
    const r = await fetch(`${DATA}sets.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error('ยังไม่มีชุดรูป: รัน export.mjs ก่อน');
    ui.setIds = (await r.json()).sets.map((s) => s.id);
    if (!ui.setIds.includes(ui.setId)) ui.setId = ui.setIds[0];
  } catch (e) { msg(String(e.message || e)); return; }
  await useSet(ui.setId);
  requestAnimationFrame(loop);
})();
