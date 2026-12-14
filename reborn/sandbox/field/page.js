// Field sandbox page. Canvas 2D on purpose: a test page for feel and VFX, NOT an engine choice and NOT the game.
// Rules live in logic.js (pure); effects come from the REBORN VFX core (Director) through vfxbridge.js; this file is input + drawing.
import { TICK_HZ, TICK_MS, fixedSteps, keysVector, stickVector } from '../hero/logic.js';
import { FIELD, LIFT } from './config.js';
import { createField, fallbackSet, facingVec, heroXZ, stepField } from './logic.js';
import { makeDirector, toEvents } from './vfxbridge.js';

const $ = (id) => document.getElementById(id);
const cv = $('view'), ctx = cv.getContext('2d');
const q = new URLSearchParams(location.search);
const SIZES = [64, 96, 128];
const GROUND = { day: ['#8bac6a', '#80a061'], night: ['#3a324e', '#332c46'] };
const TILE = 1; // metres

const ui = {
  setIds: [], setId: q.get('set') || '',
  night: q.get('night') === '1',
  size: SIZES.includes(+q.get('size')) ? +q.get('size') : 96,
  debug: q.get('debug') === '1',
};
let set = null; // { manifest, images, placeholder }
let field = createField();
let dir = null, defs = null;
let info = null, acc = 0, last = 0, fps = 0, fpsN = 0, fpsT = 0, casting = false, items = 0, vfxPeak = 0;
const keys = new Set();
const stick = { id: null, sx: 0, sy: 0, x: 0, y: 0 };

function msg(text) { const m = $('msg'); m.textContent = text || ''; m.hidden = !text; }

async function loadSet(id) {
  const r = await fetch(`data/${id}/set.json`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`set ${id}: ${r.status}`);
  const manifest = await r.json();
  const names = new Set();
  for (const c of Object.values(manifest.clips)) for (const v of Object.values(c.dirs)) names.add(v.sheet);
  if (manifest.runcastLayers) for (const d of Object.values(manifest.runcastLayers.dirs)) for (const k of ['lower', 'rear', 'front']) names.add(d[k]); // run and shoot: legs + upper body
  const images = new Map();
  await Promise.all([...names].map((n) => new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(); im.onerror = () => fail(new Error(`image ${n}`));
    im.src = `data/${id}/${n}`; images.set(n, im);
  })));
  return { manifest, images, placeholder: false };
}
const usePlaceholder = () => { set = { manifest: fallbackSet(), images: new Map(), placeholder: true }; ui.setId = 'placeholder'; };

async function useSet(id) {
  if (id === 'placeholder') { usePlaceholder(); syncButtons(); return; }
  try { set = await loadSet(id); ui.setId = id; } catch { usePlaceholder(); }
  syncButtons();
}

function syncButtons() {
  $('bSet').textContent = set && set.placeholder ? 'ฮีโร่: ตัวแทน' : `ชุด ${ui.setId}`;
  $('bGround').textContent = ui.night ? 'กลางคืน' : 'กลางวัน';
  $('bSize').textContent = `ขนาด ${ui.size}`;
  $('bDebug').textContent = `วงชน: ${ui.debug ? 'เปิด' : 'ปิด'}`;
  $('bDebug').setAttribute('aria-pressed', String(ui.debug));
}

// ---------- input ----------
const tap = (el, fn) => el.addEventListener('click', (e) => { e.preventDefault(); fn(); });
tap($('bSet'), () => { const ids = [...ui.setIds, 'placeholder']; useSet(ids[(ids.indexOf(ui.setId) + 1) % ids.length]); });
tap($('bGround'), () => { ui.night = !ui.night; syncButtons(); });
tap($('bSize'), () => { ui.size = SIZES[(SIZES.indexOf(ui.size) + 1) % SIZES.length]; syncButtons(); });
tap($('bDebug'), () => { ui.debug = !ui.debug; syncButtons(); });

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
for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('contextmenu', (e) => e.preventDefault());

function inputNow() {
  const k = keysVector(keys);
  const useStick = stick.id !== null;
  const r = { x: useStick ? stick.x : k.x, y: useStick ? stick.y : k.y, cast: casting };
  if (field.hitStop === 0) casting = false; // a press during a hit stop waits until the world moves again
  return r;
}

// ---------- drawing ----------
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const lighten = (n) => { // flat: a fixed mix towards the fire core colour #FFF6D8 (no gradient)
  const mix = (a, b) => Math.round(a + (b - a) * 0.6);
  return `rgb(${mix((n >> 16) & 255, 255)},${mix((n >> 8) & 255, 246)},${mix(n & 255, 216)})`;
};
let DPR = 1; // device pixel ratio of the last resize()
function resize() {
  const dpr = Math.min(3, devicePixelRatio || 1); DPR = dpr;
  const w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return dpr;
}
const disc = (x, y, r, fill) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2); ctx.fill(); };

function drawItem(it, P) {
  const lift = LIFT[it.assetId] || 0;
  let [sx, sy] = P(it.x, it.z, it.y + lift);
  if (it.assetId === 'fb_charge' || it.assetId === 'fb_muzzle') {
    // the flame gathers and leaves at the staff tip, not in the middle of the body
    const t = it.assetId === 'fb_muzzle' ? rel.tip || staffTip() : staffTip(), at = it.assetId === 'fb_muzzle' && rel.tip ? rel.at : [field.hero.drawPos[0] * FIELD.HERO_M, field.hero.drawPos[1] * FIELD.HERO_M];
    if (t) { [sx, sy] = P(at[0], at[1], 0); sx += t[0] * P.ppm; sy -= t[1] * P.ppm; }
  } else if ((it.assetId === 'fb_head' || it.assetId === 'fb_tail') && rel.tip) {
    // the bolt starts at the tip and joins its true ground line within 2 m; the hit test is untouched
    const d = Math.hypot(it.x - rel.at[0], it.z - rel.at[1]), k = Math.max(0, 1 - Math.max(0, d - FIELD.MUZZLE) / 2);
    if (k > 0) { const [ax, ay] = P(rel.at[0], rel.at[1], 0), [bx, by] = P(rel.at[0] + rel.dir[0] * FIELD.MUZZLE, rel.at[1] + rel.dir[1] * FIELD.MUZZLE, lift); sx += (ax + rel.tip[0] * P.ppm - bx) * k; sy += (ay - rel.tip[1] * P.ppm - by) * k; }
  }
  const r = (it.size * it.scale * P.ppm) / 2;
  ctx.globalAlpha = Math.max(0, Math.min(1, it.opacity));
  switch (it.assetId) {
    case 'fb_muzzle': {
      ctx.fillStyle = hex(it.tint); ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? r * 0.45 : r; ctx[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); }
      ctx.fill(); break;
    }
    case 'fb_ring':
      ctx.strokeStyle = hex(it.tint); ctx.lineWidth = Math.max(1.5, r * 0.28); ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = lighten(it.tint); ctx.lineWidth = Math.max(1, r * 0.1); ctx.beginPath(); ctx.arc(sx, sy, r * 0.93, 0, Math.PI * 2); ctx.stroke(); break;
    case 'fb_scorch': {
      ctx.fillStyle = hex(it.tint); ctx.beginPath(); ctx.ellipse(sx, sy, r, r * FIELD.PX_DEPTH, 0, 0, Math.PI * 2); ctx.fill(); break;
    }
    case 'fb_tail': disc(sx, sy, r, hex(it.tint)); break;
    case 'fb_spark': disc(sx, sy, r, lighten(it.tint)); break;
    default: // charge, head, flash: a flat disc with a lighter core
      disc(sx, sy, r, hex(it.tint)); disc(sx, sy, r * 0.5, lighten(it.tint));
  }
  ctx.globalAlpha = 1;
}

// ---- view-only helpers: start / brake pictures and the staff tip (sets that carry them)
const gait = { clip: '', age: 0, prev: '' };
function gaitTick() {
  const c = info ? info.clip : '';
  if (c !== gait.prev) {
    gait.clip = c === 'walk' && gait.prev === 'idle' ? 'start' : c === 'idle' && gait.prev === 'walk' ? 'stop' : '';
    gait.age = 0; gait.prev = c;
  } else gait.age++;
  const f = field.cast;
  if (f && f.released && rel.run !== f.run) { const t = staffTip(); rel.run = f.run; rel.at = [field.hero.drawPos[0] * FIELD.HERO_M, field.hero.drawPos[1] * FIELD.HERO_M]; rel.tip = t; rel.dir = field.bolts.length ? [field.bolts.at(-1).dx, field.bolts.at(-1).dz] : facingVec(field); }
}
const rel = { run: '', at: [0, 0], tip: null, dir: [0, 0] };
function heroPicture() {
  const m = set.manifest, v = gait.clip && m.clips[gait.clip] && info && m.clips[gait.clip].dirs[info.dir];
  if (v && !(field.cast && field.cast.onMove)) {
    let t = gait.age, i = 0;
    while (i < v.frames.length && t >= v.frames[i].hold) { t -= v.frames[i].hold; i++; }
    if (i < v.frames.length) return { clip: gait.clip, dir: info.dir, index: i, frame: v.frames[i], view: v };
  }
  return info;
}
/** where the staff flame is now, in metres from the feet: [screen right, up] or null */
function staffTip() {
  const m = set && set.manifest; if (!m || set.placeholder || !info) return null;
  const L = m.runcastLayers;
  if (L && info.clip === 'walk' && field.cast && field.cast.onMove && field.cast.t < L.durationTicks) {
    const d = L.dirs[info.dir], ks = L.upperKeyTicks; let k = 0; while (k < ks.length - 1 && field.cast.t >= ks[k + 1]) k++;
    const sk = d.sockets[k], [ox, oy] = d.offsets[info.index];
    return [((sk[0] + ox - L.pivot[0]) / L.scalePxPerT) * FIELD.HERO_M, ((L.pivot[1] - sk[1] - oy) / L.scalePxPerT) * FIELD.HERO_M];
  }
  const p = heroPicture(), s = m.sockets && m.sockets[p.clip] && m.sockets[p.clip][p.dir] && m.sockets[p.clip][p.dir][p.index];
  return s ? [s[0] * FIELD.HERO_M, s[1] * FIELD.HERO_M] : null;
}

function drawHero(P, hx, hy, h) {
  const px = ui.size / DPR, m = set.manifest; // size buttons are DEVICE pixels (hero height in the sheet px), not CSS px
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(hx, hy, px * 0.2, px * 0.075, 0, 0, Math.PI * 2); ctx.fill();
  if (set.placeholder || !info) {
    const w = px * 0.34, hh = px * 0.8;
    ctx.fillStyle = '#2a3a52'; ctx.beginPath(); ctx.roundRect(hx - w / 2, hy - hh, w, hh, w * 0.4); ctx.fill();
    ctx.fillStyle = '#e8c9a0'; disc(hx, hy - hh * 0.82, w * 0.34, '#e8c9a0');
    ctx.fillStyle = '#c0452c'; ctx.beginPath(); ctx.moveTo(hx - w * 0.5, hy - hh * 0.86); ctx.lineTo(hx, hy - hh * 1.12); ctx.lineTo(hx + w * 0.5, hy - hh * 0.86); ctx.fill();
    const f = facingVec(field);
    ctx.fillStyle = '#ffbd45'; ctx.beginPath(); ctx.arc(hx + f[0] * w * 0.6, hy - hh * 0.5 + f[1] * w * 0.3, w * 0.12, 0, Math.PI * 2); ctx.fill();
    return;
  }
  const L = m.runcastLayers;
  if (L && info.clip === 'walk' && field.cast && field.cast.onMove && field.cast.t < L.durationTicks) {
    // legs keep their own clock (info.index), the upper body plays the throw by the age of the cast
    const d = L.dirs[info.dir], ks = L.upperKeyTicks; let k = 0;
    while (k < ks.length - 1 && field.cast.t >= ks[k + 1]) k++;
    const s = px / L.scalePxPerT, [cw, ch] = L.canvas, [ox, oy] = d.offsets[info.index];
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    for (const part of L.drawOrder) {
      const legs = part === 'lower', im = set.images.get(d[part]);
      if (im && im.complete) ctx.drawImage(im, (legs ? info.index : k) * cw, 0, cw, ch, hx + (-L.pivot[0] + (legs ? 0 : ox)) * s, hy + (-L.pivot[1] + (legs ? 0 : oy)) * s, cw * s, ch * s);
    }
    return;
  }
  const pic = heroPicture();
  const f = pic.frame, im = set.images.get(pic.view.sheet), s = px / m.heightPx;
  if (im && im.complete) {
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, f.x, f.y, f.w, f.h, hx - f.px * s, hy - f.py * s, f.w * s, f.h * s);
  }
}

function drawDummy(d, P) {
  const [sx, sy] = P(d.x, d.z, 0), ppm = P.ppm, r = FIELD.DUMMY_RADIUS * ppm;
  if (!d.alive) {
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.ellipse(sx, sy, r, r * FIELD.PX_DEPTH, 0, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    const left = Math.max(0, d.respawnAt - field.tick) / FIELD.RESPAWN_TICKS;
    ctx.strokeStyle = '#5cf2e6'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(sx, sy - ppm * 0.9, 9, -Math.PI / 2, -Math.PI / 2 + (1 - left) * Math.PI * 2); ctx.stroke();
    return;
  }
  const flash = d.flash > 0;
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(sx, sy, r, r * FIELD.PX_DEPTH, 0, 0, Math.PI * 2); ctx.fill();
  const body = flash ? '#fff6d8' : '#a8794a', band = flash ? '#fff6d8' : '#7d5530', head = flash ? '#fff6d8' : '#c9a06a';
  ctx.fillStyle = body; ctx.beginPath(); ctx.roundRect(sx - r * 0.8, sy - ppm * 1.2, r * 1.6, ppm * 1.2, r * 0.5); ctx.fill();
  ctx.fillStyle = band; ctx.fillRect(sx - r * 0.8, sy - ppm * 0.75, r * 1.6, ppm * 0.12);
  disc(sx, sy - ppm * 1.35, r * 0.55, head);
  const bw = ppm * 0.95, by = sy - ppm * 1.85, frac = d.hp / FIELD.DUMMY_HP;
  ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 7);
  ctx.fillStyle = frac > 0.4 ? '#45c976' : '#ffc857'; ctx.fillRect(sx - bw / 2, by, bw * frac, 5);
}

function drawObstacle(o, P) {
  const [sx, sy] = P(o.x, o.z, 0), ppm = P.ppm, r = o.r * ppm;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(sx, sy, r, r * FIELD.PX_DEPTH, 0, 0, Math.PI * 2); ctx.fill();
  if (o.kind === 'tree') {
    ctx.fillStyle = '#6b4a2e'; ctx.fillRect(sx - r * 0.2, sy - ppm * 1.4, r * 0.4, ppm * 1.4);
    disc(sx, sy - ppm * 1.8, r * 1.5, '#2f7d4b'); disc(sx - r * 0.5, sy - ppm * 1.5, r * 0.9, '#3b9a5c');
  } else if (o.kind === 'bush') {
    disc(sx, sy - r * 0.5, r * 1.1, '#3b9a5c'); disc(sx + r * 0.6, sy - r * 0.3, r * 0.8, '#2f7d4b');
  } else {
    ctx.fillStyle = '#8c93a3'; ctx.beginPath(); ctx.ellipse(sx, sy - r * 0.55, r, r * 0.85, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a9b0bf'; ctx.beginPath(); ctx.ellipse(sx - r * 0.2, sy - r * 0.8, r * 0.55, r * 0.4, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function draw(alpha) {
  const dpr = resize(), W = cv.width / dpr, H = cv.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const px = ui.size / DPR, ppm = px / FIELD.HERO_M;
  const ax = W / 2, ay = Math.min(H - 24, Math.max(H * 0.6, px * 1.3 + 56));
  const [cxm, czm] = heroXZ(field);
  const P = (x, z, y = 0) => [ax + (x - cxm) * ppm, ay + (z - czm) * ppm * FIELD.PX_DEPTH - y * ppm];
  P.ppm = ppm;
  const pal = ui.night ? GROUND.night : GROUND.day;
  ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pal[1];
  const tw = TILE * ppm, th = TILE * ppm * FIELD.PX_DEPTH, ox = ax - cxm * ppm, oy = ay - czm * ppm * FIELD.PX_DEPTH;
  const i0 = Math.floor(-ox / tw) - 1, i1 = Math.ceil((W - ox) / tw) + 1, j0 = Math.floor(-oy / th) - 1, j1 = Math.ceil((H - oy) / th) + 1;
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (((i + j) % 2 + 2) % 2) ctx.fillRect(ox + i * tw, oy + j * th, tw + 0.5, th + 0.5);
  // field edge
  const [hx, hz] = FIELD.HALF, a = P(-hx, -hz), b = P(hx, hz);
  ctx.strokeStyle = ui.night ? '#6d5f94' : '#4f7a3a'; ctx.lineWidth = 4; ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);

  const list = dir ? dir.evaluate(field.tick, Math.min(1, acc / TICK_MS)) : [];
  items = list.length; if (items > vfxPeak) vfxPeak = items;
  // 1. ground marks (layer 1): under everything the player layer draws
  for (const it of list) if (it.layer === 1) drawItem(it, P);
  // 2. actors and layer-2 effects, back to front by ground depth
  const [dx, dz] = field.hero.drawPos;
  const heroZ = dz * FIELD.HERO_M;
  const queue = [];
  for (const o of field.obstacles) queue.push([o.z, () => drawObstacle(o, P)]);
  for (const d of field.dummies) queue.push([d.z, () => drawDummy(d, P)]);
  queue.push([heroZ, () => { const [sx, sy] = P(dx * FIELD.HERO_M, heroZ, 0); drawHero(P, sx, sy); }]);
  for (const it of list) if (it.layer === 2) queue.push([it.z + 0.01, () => drawItem(it, P)]);
  queue.sort((u, v) => u[0] - v[0]);
  for (const [, fn] of queue) fn();
  // 3. world effects (layer 4) on top of the actors; the player layer never goes under a ground mark
  for (const it of list) if (it.layer === 4) drawItem(it, P);
  // damage numbers
  ctx.textAlign = 'center'; ctx.font = `700 ${Math.round(ppm * 0.5)}px system-ui, sans-serif`; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  for (const n of field.numbers) {
    const t = n.age / FIELD.NUMBER_TICKS, [sx, sy] = P(n.x, n.z, 1.9 + t * 0.9);
    ctx.globalAlpha = 1 - t * t; ctx.strokeStyle = '#3a1a10'; ctx.strokeText(String(n.value), sx, sy);
    ctx.fillStyle = '#fff6d8'; ctx.fillText(String(n.value), sx, sy); ctx.globalAlpha = 1;
  }
  if (ui.debug) {
    ctx.strokeStyle = '#5cf2e6'; ctx.lineWidth = 1.5;
    const ring = (x, z, r) => { const [sx, sy] = P(x, z); ctx.beginPath(); ctx.ellipse(sx, sy, r * ppm, r * ppm * FIELD.PX_DEPTH, 0, 0, Math.PI * 2); ctx.stroke(); };
    ring(cxm, czm, FIELD.HERO_RADIUS); ring(cxm, czm, FIELD.AIM_RANGE);
    for (const o of field.obstacles) ring(o.x, o.z, o.r);
    for (const d of field.dummies) ring(d.x, d.z, FIELD.DUMMY_RADIUS);
    for (const bt of field.bolts) ring(bt.x, bt.z, FIELD.BOLT_RADIUS);
  }
}

function hud() {
  const s = field.stats, h = field.hero;
  $('info').textContent = `FPS ${fps}  ติ๊ก ${field.tick} (${TICK_HZ} Hz)  VFX ${items}\n${h.state}${field.cast ? ` · ร่าย ${field.cast.t}` : ''}${field.hitStop ? ' · หยุดตี' : ''}\nร่าย ${s.casts} ปล่อย ${s.releases} โดน ${s.hits} ล้ม ${s.kills} ยกเลิก ${s.cancels}`;
}

function loop(now) {
  const dt = last ? now - last : 0;
  last = now;
  fpsN++; fpsT += dt;
  if (fpsT >= 500) { fps = Math.round((fpsN * 1000) / fpsT); fpsN = 0; fpsT = 0; }
  if (set) {
    const r = fixedSteps(acc, dt);
    acc = r.acc;
    for (let i = 0; i < r.steps; i++) {
      const fx = stepField(field, inputNow(), set.manifest, { frameStep: true, runCast: q.get('runcast') !== '0', smoothTurn: q.get('smooth') !== '0' });
      if (fx.length) dir.ingest(toEvents(fx));
      info = field.heroInfo;
      gaitTick();
      if (field.tick % 300 === 0) dir.pruneBefore(field.tick - 300);
    }
  }
  draw();
  hud();
  requestAnimationFrame(loop);
}


window.__field = {
  get field() { return field; }, get ui() { return ui; }, get fps() { return fps; }, get items() { return items; }, get vfxPeak() { return vfxPeak; },
  get set() { return set && set.manifest.id; }, get stats() { return dir ? dir.stats() : null; }, keys,
};

(async () => {
  syncButtons();
  try {
    const r = await fetch('fireBolt.defs.json', { cache: 'no-cache' });
    defs = await r.json();
    dir = makeDirector(defs, FIELD.TIER);
  } catch (e) { msg(`VFX defs: ${e.message}`); return; }
  try {
    const r = await fetch('data/sets.json', { cache: 'no-cache' });
    if (r.ok) ui.setIds = (await r.json()).sets.map((s) => s.id);
  } catch { /* no data folder: placeholder */ }
  if (ui.setIds.length) await useSet(ui.setId && ui.setIds.includes(ui.setId) ? ui.setId : ui.setIds[0]);
  else usePlaceholder();
  syncButtons();
  msg('');
  requestAnimationFrame(loop);
})();
