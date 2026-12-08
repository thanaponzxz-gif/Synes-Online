// DES-040 (owner 2026-12-04): the red fire ult vs the old ult picture vs skill 3, as frames at 844x390 (landscape), and the numbers
// that say "bigger and longer": how much of the screen the effect changes at each moment (against the same moment with nothing
// pressed), draw calls + triangles, and the warning-colour pixels (near #FF7A1A / #FF3355) with and without the effect.
//   node tools/qa/ult-fire-shots.mjs <static build dir (SYNES_SEYRIN_PUBLIC=1)> [outDir=docs/qa/ult-fire] [tiers=low,medium] [--classes] [--tag before|after]
// --tag names the files (before = a build of main without DES-040, after = this lane). "red" = the share of the screen that turned
// red-dominant (R > 80, R > 1.8 G, R > 1.4 B) against the no-press control: the colour study's guide is <= ~15 %.
// Same seed and ticks every run: ?offline&seed=3&q=<tier>&autostart&qafreeze&party=0&ult=1&player=<class>; the sim only advances through
// __synesQA.stepTicks. Three forest monsters are put 2-3.4 m in front of the player, resting (they never attack), so the ult has
// something to hit and the locked target is straight ahead. Keys: 3 = skill 3, 4 = ult (the game's own keys).
// LIMITS: Edge + SwiftShader (software GPU) on this PC, not a phone: calls / triangles transfer, FPS does not.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2), pos = args.filter((a) => !a.startsWith('--'));
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const tag = opt('tag', 'after'), ZOOM = +opt('zoom', '1'), EXTRA = opt('extra', ''), LONG = args.includes('--long'), pos2 = pos.filter((a) => a !== tag && a !== opt('zoom', '') && a !== EXTRA);
// --long: the timeline of the long ult rain (DES-045, 10 beats over 3.5 s: a frame just after every landing, then the fade);
// --extra "&ultrain=0": more query for the page (here: the same build with the old three blows, as the "before")
// --zoom Z: the player's pinch zoom (View.camZoom, 0.7 = closest .. 1.45 = farthest; 1 = the designed framing), for team A's 'red <= 5 % at
// every zoom' (review 2026-12-07); the control run uses the same zoom
const [build, out = 'docs/qa/ult-fire', tiersArg = 'low,medium'] = pos2, withClasses = args.includes('--classes');
if (!build || !fs.existsSync(build)) { console.error('usage: ult-fire-shots.mjs <build dir> [outDir] [tiers] [--classes]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.webmanifest': 'application/manifest+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
const PORT = +(process.env.ULTFIRE_PORT || 8122); // this lane's QA port (8122-8123)
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
const base = `http://127.0.0.1:${PORT}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
let W = 844, H = 390, ORI = 'land';
const ORIENTS = opt('orient', 'land').split(',');
/** frame times after the press, in ticks (30 Hz): the three blows on 6 / 12 / 18 (the big meteor falls from 9); since the rain (owner
 *  2026-12-07, team A 2 / 2 / 1) two meteors land on 6 and on 12, so the frames 2 ticks before and 1 after each blow are taken too */
const AT = LONG ? [0, 4, 7, 18, 29, 40, 51, 62, 73, 84, 95, 102, 106, 112, 120, 136, 150] : [0, 3, 4, 6, 7, 8, 10, 12, 13, 14, 16, 18, 19, 20, 22, 30, 60, 90, 120];
const KEY_FRAMES = LONG ? [51, 102, 106] : [16, 22, 90];
/** the owner's concept, panel by panel (DES-041): each wave just before (the meteor coming in) and just after it lands */
const PANELS = [[6, '01 in'], [8, '01 hit'], [12, '02 in'], [14, '02 hit'], [18, '03 in'], [20, '03 hit']];
/** the rain (owner 2026-12-07, team A 2 / 2 / 1): each blow's meteors coming in, then just after they land, each on its own spot in the
 *  circle (before = the same moments) */
const RAIN = LONG ? [[7, 'beat 1'], [18, 'beat 2'], [29, 'beat 3 (flames)'], [40, 'beat 4'], [51, 'beat 5'], [62, 'beat 6 (flames)'], [73, 'beat 7'], [84, 'beat 8'], [95, 'beat 9 (flames)'], [102, 'big falling'], [106, 'beat 10: big'], [136, '+1 s: gone']] : [[4, '01: 2 falling'], [7, '01: 2 landed'], [10, '02: 2 falling'], [13, '02: 2 landed'], [16, '03: big falling'], [19, '03: landed']];
const report = { build: path.basename(build), zoom: ZOOM, sizes: ORIENTS.map((o) => (o === 'port' ? '390x844' : '844x390')), seed: 3, generatedAt: new Date().toISOString(), note: 'Edge + SwiftShader on a PC, not a phone: calls / triangles transfer, FPS does not', at: AT, runs: [], errors: [] };

async function open(tier, q) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  // the screen shake (unchanged by DES-040, the player still has it) moves the whole picture: off here so "changed" and the
  // warning pixels measure the effect itself, not the camera moving
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.shake', 'off'); } catch { /* */ } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${tier} ${q}: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) report.errors.push(`console ${tier} ${q}: ${m.text()}`); });
  await page.goto(`${base}?offline&seed=3&q=${tier}&autostart&qafreeze&party=0&ult=1${q}${EXTRA}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synes.world, null, { timeout: 180000 });
  await page.evaluate(() => window.__synesQA.stepTicks(0));
  // three resting forest monsters ahead (north, up the screen); everything else far away and asleep
  await page.evaluate(() => {
    const w = window.__synes.world, p = w.player; p.fx = 0; p.fz = -1;
    const spots = [[0, -2.2], [1.9, -3.2], [-2.1, -3.0]];
    const mobs = w.actors.filter((a) => a.kind === 'puffcap' || a.kind === 'thornling');
    mobs.forEach((a, i) => {
      if (i < spots.length) Object.assign(a, { alive: true, hp: 99999, maxHp: 99999, x: p.x + spots[i][0], z: p.z + spots[i][1], state: 'recover', st: 1e9, active: true, flinch: 0, atk: '' });
      else Object.assign(a, { active: false, state: 'idle' });
    });
    w.tele = [];
  });
  if (ZOOM !== 1) await page.evaluate((z) => { window.__synes.view.camZoom = z; }, ZOOM);
  await step(page, 30); // the camera settles
  return { ctx, page };
}
/** n sim ticks with the QA player kept alive and the three monsters frozen in their rest */
const step = (page, n, draw = true) => page.evaluate(([n, draw]) => {
  const w = window.__synes.world;
  for (let i = 0; i < n; i++) { w.player.hp = w.player.maxHp; for (const a of w.actors) if (a.kind !== 'player' && a.alive && a.st > 1e8) { a.state = 'recover'; a.hp = Math.max(a.hp, 50000); } window.__synesQA.stepTicks(1, false); }
  if (draw) window.__synesQA.stepTicks(0);
}, [n, draw]);
async function frame(page) {
  const info = await page.evaluate(async () => {
    const v = window.__synes.view, w = window.__synes.world;
    v.renderer.info.reset(); v.renderer.info.autoReset = false; v.render(w, 1, 0);
    const i = v.renderer.info.render, calls = i.calls, tris = i.triangles; v.renderer.info.autoReset = true;
    const url = v.renderer.domElement.toDataURL('image/png'), img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data; let warn = 0;
    for (let p = 0; p < d.length; p += 4) { const r = d[p], g = d[p + 1], b = d[p + 2]; if (Math.hypot(r - 255, g - 122, b - 26) < 60 || Math.hypot(r - 255, g - 51, b - 85) < 60) warn++; }
    const fu = window.__fireUlt;
    return { tick: w.tick, calls, tris, warn, fire: fu ? fu.count() : null, meter: w.ns?.meter, act: w.ns?.action?.kind ?? null, canvas: url.split(',')[1] };
  });
  const png = await page.screenshot();
  return { ...info, png };
}
/** [changed, red]: the share of canvas pixels (0..1) whose colour moved by more than 48 (RGB distance) between two canvas captures, and
 *  the share that is red-dominant now and was not in the control */
async function changed(a, b) {
  const pg = await browser.newPage({ viewport: { width: 200, height: 100 } });
  const k = await pg.evaluate(async ([a, b]) => {
    const load = async (s) => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const A = await load(a), B = await load(b); let n = 0, red = 0;
    const isRed = (r, g, bl) => r > 80 && r > 1.8 * g && r > 1.4 * bl;
    for (let p = 0; p < A.length; p += 4) { if (Math.hypot(A[p] - B[p], A[p + 1] - B[p + 1], A[p + 2] - B[p + 2]) > 48) { n++; if (isRed(A[p], A[p + 1], A[p + 2]) && !isRed(B[p], B[p + 1], B[p + 2])) red++; } }
    return [n / (A.length / 4), red / (A.length / 4)];
  }, [a, b]);
  await pg.close();
  return k;
}
async function strip(name, frames) {
  const pg = await browser.newPage({ viewport: { width: 400, height: 200 } });
  const url = await pg.evaluate(async (fr) => {
    const w = fr[0].w, h = fr[0].h, pad = 22, c = document.createElement('canvas'); c.width = w * fr.length; c.height = h + pad; const x = c.getContext('2d');
    x.fillStyle = '#111'; x.fillRect(0, 0, c.width, c.height); x.font = '14px sans-serif'; x.fillStyle = '#fff';
    for (let i = 0; i < fr.length; i++) { const img = new Image(); img.src = 'data:image/png;base64,' + fr[i].b64; await img.decode(); x.drawImage(img, i * w, pad, w, h); x.fillText(fr[i].label, i * w + 6, 16); }
    return c.toDataURL('image/jpeg', 0.86);
  }, frames.map((f) => ({ label: f.label, b64: f.png.toString('base64'), w: Math.round(W / 2), h: Math.round(H / 2) })));
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}
async function jpg(name, png) {
  const pg = await browser.newPage({ viewport: { width: W, height: H } });
  const url = await pg.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); return c.toDataURL('image/jpeg', 0.9); }, png.toString('base64'));
  await pg.close();
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
}

/** one run: press `key` (or nothing) and capture the AT frames */
async function run(tier, q, key) {
  const { ctx, page } = await open(tier, q);
  const frames = [];
  if (key) await page.keyboard.press(key);
  let done = 0;
  for (const t of AT) { if (t > done) { await step(page, t - done); done = t; } else await step(page, 0); frames.push(await frame(page)); }
  await ctx.close();
  return frames;
}
const label = (t) => (t === 0 ? "press" : `+${(t / 30).toFixed(2)} s`);

for (const ori of ORIENTS) for (const tier of tiersArg.split(',')) {
  ORI = ori; [W, H] = ori === 'port' ? [390, 844] : [844, 390];
  const control = await run(tier, '&player=knight', null);
  const cases = [
    { name: `${tag}-knight-ult`, q: '&player=knight', key: '4', what: tag === 'before' ? 'ult before the rain (main ce222ba: three meteors on one spot, the locked enemy)' : 'ult rain (owner 2026-12-07): six meteors scattered in the skill circle, the big one on the locked enemy' },
    ...(tag === 'after' && tier === 'medium' ? [{ name: 'after-knight-ult-still', q: '&player=knight&ultfeel=0', key: '4', what: 'the same ult with the camera fixed (?ultfeel=0): the screen share of the picture alone' }] : []),
  ];
  for (const c of cases) {
    const fr = await run(tier, c.q, c.key);
    const cov = [], red = []; for (let i = 0; i < fr.length; i++) { const [k, r] = await changed(fr[i].canvas, control[i].canvas); cov.push(+k.toFixed(4)); red.push(+r.toFixed(4)); }
    const half = Math.ceil(fr.length / 2), lab = (i) => `${label(AT[i])} · ${(cov[i] * 100).toFixed(1)}% · red ${(red[i] * 100).toFixed(1)}%`;
    // portrait strips are tall: two strips (the fall, then the burn) so each stays a readable width
    if (ori === 'port') { await strip(`${c.name}-${ori}-${tier}-a`, fr.slice(0, half).map((f, i) => ({ label: lab(i), png: f.png }))); await strip(`${c.name}-${ori}-${tier}-b`, fr.slice(half).map((f, i) => ({ label: lab(i + half), png: f.png }))); }
    else await strip(`${c.name}-${ori}-${tier}`, fr.map((f, i) => ({ label: lab(i), png: f.png })));
    if (!LONG && tag === 'after' && c.name === 'after-knight-ult') await strip(`${c.name}-${ori}-${tier}-panels`, PANELS.map(([t, l]) => ({ label: l, png: fr[AT.indexOf(t)].png })));
    if (c.name === `${tag}-knight-ult`) await strip(`${c.name}-${ori}-${tier}-rain`, RAIN.map(([t, l]) => ({ label: l, png: fr[AT.indexOf(t)].png })));
    for (const t of KEY_FRAMES) { const i = AT.indexOf(t); await jpg(`${c.name}-${ori}-${tier}-${label(t).replace(/[+ ]/g, '').replace('.', '_')}`, fr[i].png); }
    const r = { name: c.name, orient: ori, tier, what: c.what, ticks: fr.map((f) => f.tick), action: fr.map((f) => f.act), changed: cov, red, calls: fr.map((f) => f.calls), callsControl: control.map((f) => f.calls),
      tris: fr.map((f) => f.tris), trisControl: control.map((f) => f.tris), warnPx: fr.map((f) => f.warn), warnPxControl: control.map((f) => f.warn), fireQuads: fr.map((f) => f.fire) };
    report.runs.push(r);
    console.log(tier, c.name, 'changed', cov.map((x) => (x * 100).toFixed(1)).join(' '), '| red', red.map((x) => (x * 100).toFixed(1)).join(' '), '| calls', r.calls.join(' '), '| ctrl', r.callsControl.join(' '), '| tris', r.tris.join(' '), '| warn', r.warnPx.join(' '), '| ctrlwarn', r.warnPxControl.join(' '));
  }
}
if (withClasses) {
  for (const cls of ['mage', 'barbarian', 'ranger', 'rogue', 'rogue_hooded']) {
    ORI = 'land'; [W, H] = [844, 390];
    const fr = await run('medium', `&player=${cls}`, '4'), pick = (t) => fr[AT.indexOf(t)].png;
    await strip(`${tag}-class-${cls}-ult-medium`, [
      { label: `${cls} +0.33 s`, png: pick(10) }, { label: `+0.53 s`, png: pick(16) }, { label: `+0.73 s`, png: pick(22) }, { label: `+1.0 s`, png: pick(30) }, { label: `+3.0 s`, png: pick(90) },
    ]);
    report.runs.push({ name: `${tag}-class-${cls}-ult`, tier: 'medium', calls: fr.map((f) => f.calls), tris: fr.map((f) => f.tris), warnPx: fr.map((f) => f.warn), fireQuads: fr.map((f) => f.fire) });
    console.log('class', cls, 'calls', fr.map((f) => f.calls).join(' '));
  }
}
fs.writeFileSync(path.join(out, `report-${tag}.json`), JSON.stringify(report, null, 1) + '\n');
console.log('errors', report.errors.length, report.errors.slice(0, 5));
await browser.close(); srv.close();
