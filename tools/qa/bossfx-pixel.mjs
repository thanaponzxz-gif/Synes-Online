// W2-G round 2: which piece paints a given reserved-hue hit? (also: piece-by-piece variants: module draw routines patched out one at a time, frame re-run at dt 0) Follows the same scripted fight as bossfx-shots.mjs up to the phase shift,
// steps N ticks, then reads the pixel (x, y from the stats `strictNewAt`) with: everything, ground hidden, flare hidden, both hidden,
// and the module taken out (qaFlagOff). Usage: node tools/qa/bossfx-pixel.mjs <base> <tier> <ticksAfterPhase> <x> <y> [seed=11]
import fs from 'node:fs';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:5305', tier = 'low', ticks = '4', px = '373', py = '237', seed = '11'] = process.argv.slice(2);
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
const page = await ctx.newPage(); page.setDefaultTimeout(240000);
await page.goto(`${base}/?offline&seed=${seed}&start=boss&q=${tier}&autostart&qafreeze&bossfx=v2`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 120000 });
await page.addStyleTag({ content: '#victory, #defeat { display: none !important; }' });
const out = await page.evaluate(({ ticks, px, py }) => {
  const S = window.__synes, w = S.world, Q = window.__synesQA, v = S.view, r = v.renderer, gl = r.getContext();
  const until = (pred, max, each) => { for (let i = 0; i < max; i++) { if (pred(w)) return i; if (each) each(w); Q.stepTicks(1, false); if (w.finished) return -1; } return -1; };
  w.player.hp = w.player.maxHp = 99999;
  until((w) => w.bossStarted, 600, (w) => { w.player.x = -2; w.player.z = -70; });
  Q.stepTicks(3);
  const put = (w) => { w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8; };
  until((w) => w.tele.some((t) => 1 - t.t / t.total >= 0.5), 240, put);
  until((w) => w.boss.state === 'stunned', 180);
  w.boss.hp = 500;
  until((w) => w.phase === 2, 240);
  Q.stepTicks(ticks - 1);
  const fx = window.__synesBossFx, W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, y = H - 1 - py;
  const read = () => { const b = new Uint8Array(4); gl.readPixels(px, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return [...b.slice(0, 3)]; };
  const rd = () => { r.render(v.scene, v.camera); return read(); };
  const g = v.scene.getObjectByName('bossfx_ground'), f = v.scene.getObjectByName('bossfx_flare');
  const res = { phaseT: fx.state().phaseT, tris: fx.state().tris, all: rd() };
  const vg = g.visible, vf = f.visible;
  g.visible = false; res.noGround = rd(); g.visible = vg; f.visible = false; res.noFlare = rd(); g.visible = false; res.noBoth = rd(); g.visible = vg; f.visible = vf;
  res.flagOff = fx.qaFlagOff(rd);
  const redraw = () => { fx.frame(w, 1, 0); return rd(); };
  res.redraw = redraw();
  const keep = { p2: fx.drawP2Env, mote: fx.mote, ring: fx.ring, star: fx.star, disc: fx.disc, column: fx.column };
  fx.drawP2Env = () => {}; res.noP2Env = redraw(); fx.drawP2Env = keep.p2;
  fx.mote = () => {}; res.noMote = redraw(); fx.mote = keep.mote;
  fx.ring = () => {}; res.noRing = redraw(); fx.ring = keep.ring;
  fx.column = () => {}; res.noColumn = redraw(); fx.column = keep.column;
  fx.star = () => {}; fx.disc = () => {}; res.noStarDisc = redraw(); fx.star = keep.star; fx.disc = keep.disc;
  res.restored = redraw();
  // which objects are under the pixel? (names of the first hit by a screen ray)
  const ndc = { x: (px / W) * 2 - 1, y: -(py / H) * 2 + 1 };
  const rc = new (v.camera.position.constructor)(); rc.set(ndc.x, ndc.y, 0.5).unproject(v.camera); const dir = rc.sub(v.camera.position).normalize();
  res.dir = [dir.x, dir.y, dir.z].map((n) => +n.toFixed(3)); res.cam = v.camera.position.toArray().map((n) => +n.toFixed(2)); res.player = [w.player.x, w.player.z]; res.boss = [w.boss.x, w.boss.z];
  return res;
}, { ticks: +ticks, px: +px, py: +py });
console.log(JSON.stringify(out));
await browser.close();
