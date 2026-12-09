// owner-fixes-shots.mjs: the checks + shots for lane/owner-fixes-1207 (owner 2026-12-07; team A review 2026-12-08), landscape 844x390
// and portrait 390x844.   node tools/qa/owner-fixes-shots.mjs <url> <outDir> [tag=after] [warp=1]
// Per orientation (every tag):
//   result = the result card after a stage 1 win (the hunt = the /seyrin/ default, from the pre-boss checkpoint; Auto fights the boss a
//            while, then the boss is set to 1 HP and hit): the buttons' boxes (>= 44 px) and every card line on screen;
//   spring = the stage 1 spring checkpoint ("บ่อเติมยา"): the hero 3.5 m in front of it.
// With warp=1 (the lane's build) also:
//   gate     = "ไปที่วาป" tapped: the card closes, the gate stands where the boss stood, its name label is there at once (box, font size,
//              8 px above the frame, under the HUD), the walk prompt is bottom centre (<= 60 % wide, 16 px above the safe area);
//   walk / warpcard = the hero walked into the gate: the route card ("ไปต่อ" gold, the stage under it, ✕, the boxes), the prompt gone;
//   flash / arrive  = "ไปต่อ" tapped: the flash, then stage 2's page (address, ruleset, class);
//   defeat   = the player falls: the defeat card ("ลองด่านนี้อีกครั้ง" / "กลับแคมป์", the boxes);
//   (landscape) ultwait = the sim frozen mid-combo, a full meter, the ult key: the ring + "รอ"; 20 ticks later one ult, "ULT" back;
//   (landscape) frost / windleaf ends: the gate's label + sign there ("วาป · ป่าใบลมผลึก" leaf; "วาป · กลับแคมป์" camp, "ไปต่อ" off).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
import { createRequire } from 'node:module';
const sharp = (() => { try { return createRequire(import.meta.url)('sharp'); } catch { return null; } })(); // (NODE_PATH: the Codex runtime's)
const [url, out = 'owner-fixes-shots', tag = 'after', warpOn = '1'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const base = url.replace(/\/?$/, '/');
const player = process.env.SHOT_PLAYER || 'knight';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = {};

async function open(vw, vh, q) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&offlinevault=0&q=low&skin=A&player=${player}&seed=3${q}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 });
  return { ctx, page, errors };
}
const until = async (page, js, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(js)) return true; await sleep(150); } return false; };
const boxes = (page, sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].filter((b) => !b.hidden && b.offsetParent).map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent.trim(), w: Math.round(r.width), h: Math.round(r.height), onScreen: r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.top >= -0.5, disabled: !!b.disabled, font: getComputedStyle(b).fontSize }; }), sel);
const HP = 'const w = window.__synes.world; w.player.hp = w.player.maxHp = 99999;';
/** from the pre-boss checkpoint: into the arena, Auto a while (damage rows), then the boss at 1 HP is hit until it falls */
async function win(page, fightMs) {
  const r = {};
  r.bossStart = await until(page, `(() => { ${HP} if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; } return w.bossStarted; })()`, 40000);
  if (fightMs) { await page.evaluate(() => document.querySelector('#btn-auto')?.click()); await sleep(fightMs); await page.evaluate(() => document.querySelector('#btn-auto')?.click()); }
  r.win = await until(page, `(() => { ${HP} if (w.victory) return true; w.boss.hp = Math.min(w.boss.hp, 1); const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; if (!window.__j || performance.now() - window.__j > 260) { window.__j = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); } return false; })()`, 40000);
  await page.waitForFunction(() => document.querySelector('#victory')?.classList.contains('show'), null, { timeout: 20000 }).catch(() => {});
  await sleep(2000);
  return r;
}
/** the label / prompt / HUD geometry while walking to the gate */
const walkUi = (page) => page.evaluate(() => {
  const L = document.querySelector('#warp-label'), H = document.querySelector('#warp-hint'), lr = L?.getBoundingClientRect(), hr = H?.getBoundingClientRect(), cs = L && getComputedStyle(L);
  let hud = 0; for (const s of ['#top-left', '#top-right']) { const b = document.querySelector(s)?.getBoundingClientRect(); if (b && b.height) hud = Math.max(hud, b.bottom); }
  const g = window.__synes.view.scene.getObjectByName('warp-gate'), at = { x: 0, y: 0, vis: false };
  if (g) window.__synes.view.project(g.position.x, 2.2 * g.scale.y, g.position.z, at);
  // the gate's screen box (its foot, the arch and the sign, +/- 0.8 m), in CSS px: where the reserved-colour count looks
  let box = null;
  if (g) { const pts = []; for (const dx of [-0.8, 0.8]) for (const y of [0, 2.9]) { const q = { x: 0, y: 0, vis: false }; window.__synes.view.project(g.position.x + dx, y * g.scale.y, g.position.z, q); pts.push(q); }
    box = { l: Math.max(0, Math.min(...pts.map((q) => q.x))), t: Math.max(0, Math.min(...pts.map((q) => q.y))), r: Math.min(innerWidth, Math.max(...pts.map((q) => q.x))), b: Math.min(innerHeight, Math.max(...pts.map((q) => q.y))) }; }
  return {
    label: L && L.classList.contains('on') ? { text: L.textContent, mark: !!L.querySelector('svg, .warp-sign'), w: Math.round(lr.width), h: Math.round(lr.height), top: Math.round(lr.top), bottom: Math.round(lr.bottom), font: cs.fontSize, color: cs.color, bg: cs.backgroundColor, belowHud: Math.round(lr.top - hud), aboveFrame: g ? Math.round(at.y - lr.bottom) : null } : null,
    hint: H && H.classList.contains('on') ? { text: H.textContent, w: Math.round(hr.width), widthPct: Math.round((100 * hr.width) / innerWidth), fromBottom: Math.round(innerHeight - hr.bottom), font: getComputedStyle(H).fontSize } : null,
    runResult: (() => { const b = document.querySelector('#btn-runresult'); if (!b || b.hidden) return null; const q = b.getBoundingClientRect(); return { w: Math.round(q.width), h: Math.round(q.height) }; })(),
    gate: g ? { x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2) } : null, box, alpha: window.__synesWarpAlpha ?? null, state: window.__synes.state,
  };
});
/** pixels near the reserved warning colours (#FF7A1A / #FF3355, RGB distance < 70) inside the gate's box of a shot (team A: 0 new) */
async function reservedIn(file, box, dpr = 2) {
  if (!sharp || !box || box.r - box.l < 2 || box.b - box.t < 2) return null;
  const { data, info } = await sharp(file).extract({ left: Math.round(box.l * dpr), top: Math.round(box.t * dpr), width: Math.round((box.r - box.l) * dpr), height: Math.round((box.b - box.t) * dpr) }).raw().toBuffer({ resolveWithObject: true });
  let n = 0; for (let i = 0; i < data.length; i += info.channels) { const r = data[i], g = data[i + 1], b = data[i + 2];
    if (Math.hypot(r - 255, g - 122, b - 26) < 70 || Math.hypot(r - 255, g - 51, b - 85) < 70) n++; }
  return n;
}
/** the gate's NEW reserved-colour pixels: the same frozen frame with and without the gate + its tag (the hero / scene may hold some) */
async function reservedNew(page, file, box) {
  const withGate = await reservedIn(file, box);
  // draw calls / triangles of the same frame with and without the gate (2 frames apart, the hero standing): what the gate adds
  const frameInfo = () => page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(() => { const i = window.__synes.view.renderer.info.render; res({ calls: i.calls, tris: i.triangles }); }))));
  const on = await frameInfo();
  await page.evaluate(() => { const g = window.__synes.view.scene.getObjectByName('warp-gate'); if (g) g.visible = false; const l = document.querySelector('#warp-label'); if (l) l.style.display = 'none'; });
  const off = await frameInfo();
  await sleep(150); const f2 = file.replace(/\.png$/, '-nogate.png'); await page.screenshot({ path: f2 });
  await page.evaluate(() => { const g = window.__synes.view.scene.getObjectByName('warp-gate'); if (g) g.visible = true; const l = document.querySelector('#warp-label'); if (l) l.style.display = ''; });
  const without = await reservedIn(f2, box);
  return { withGate, without, added: withGate === null || without === null ? null : withGate - without, callsAdded: on.calls - off.calls, trisAdded: on.tris - off.tris };
}
/** walk the hero into the gate with the keyboard ("forward" = away from the camera) from 4.2 m in front of it */
async function walkIn(page) {
  await page.evaluate(() => { const w = window.__synes.world, b = w.level.boss; w.player.x = b.x; w.player.z = b.z + 4.2; });
  await page.keyboard.down('KeyW');
  const t0 = Date.now(); let opened = false;
  while (Date.now() - t0 < 12000) { if (await page.evaluate(() => document.querySelector('#warpcard')?.classList.contains('show')).catch(() => false)) { opened = true; break; } await sleep(100); }
  await page.keyboard.up('KeyW').catch(() => {});
  return opened;
}

for (const [orient, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
  const r = res[orient] = {};
  { // result -> gate -> walk -> route card -> flash -> stage 2
    const { ctx, page, errors } = await open(vw, vh, '&autostart&start=boss');
    Object.assign(r, await win(page, +(process.env.SHOT_FIGHT_MS || 15000)));
    r.buttons = await boxes(page, '#victory .vbtns button');
    r.offScreen = await page.evaluate(() => [...document.querySelectorAll('#victory .card *')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.offsetParent).filter((e) => { const q = e.getBoundingClientRect(); return q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5 || q.left < -0.5 || q.top < -0.5; }).map((e) => e.className || e.tagName));
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-result.png`) });
    if (warpOn === '1') {
      await (await page.$('#victory .vbtns .replay')).tap();
      await sleep(400); r.gateEarly = await walkUi(page); // the label must be there from the start
      await sleep(1200); r.gate = await walkUi(page);
      await page.screenshot({ path: path.join(out, `${tag}-${orient}-gate.png`) });
      r.gateReservedPx = await reservedNew(page, path.join(out, `${tag}-${orient}-gate.png`), r.gate.box);
      await sleep(1500); r.hintAfter3s = (await walkUi(page)).hint; // gone after 2.5 s
      r.cardOpened = await walkIn(page);
      await sleep(500);
      r.warpCard = { title: await page.evaluate(() => document.querySelector('#warpcard h2')?.textContent), buttons: await boxes(page, '#warpcard button'), ui: await walkUi(page) };
      await page.screenshot({ path: path.join(out, `${tag}-${orient}-warpcard.png`) });
      const next = await page.$('#warpcard .next');
      if (next) { await next.tap(); await sleep(250); r.flash = await page.evaluate(() => document.querySelector('#warp-flash')?.classList.contains('on')).catch(() => null); await page.screenshot({ path: path.join(out, `${tag}-${orient}-flash.png`) }).catch(() => {}); }
      await page.waitForURL(/[?&]stage=2/, { timeout: 15000 }).catch(() => {});
      const arrived = await until(page, '(() => window.__synes?.state === "playing")()', 240000);
      r.arrive = arrived ? await page.evaluate(() => { const w = window.__synes.world; return { url: location.search.replace(/&nc=\d+/, ''), stage: w.level.nameTh, ruleset: w.ruleset, cls: w.variant?.combatClass ?? null }; }) : null;
      await sleep(1500);
      await page.screenshot({ path: path.join(out, `${tag}-${orient}-arrive.png`) });
    }
    r.errors = errors; await ctx.close();
  }
  if (warpOn === '1') { // the defeat card
    const { ctx, page, errors } = await open(vw, vh, '&autostart&start=boss');
    await until(page, `(() => { const w = window.__synes.world; if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; } return w.bossStarted; })()`, 40000);
    r.defeatShown = await until(page, `(() => { const w = window.__synes.world; if (w.player.hp > 1) w.player.hp = 1; const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.5; return document.querySelector('#defeat')?.classList.contains('show'); })()`, 90000);
    await sleep(800);
    r.defeat = await boxes(page, '#defeat .vbtns button');
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-defeat.png`) });
    r.errorsDefeat = errors; await ctx.close();
  }
  if (orient === 'landscape' && warpOn === '1') { // the ult waits for the combo step
    const { ctx, page, errors } = await open(vw, vh, '&autostart&qafreeze&start=boss');
    await sleep(1500);
    await page.evaluate(() => { const w = window.__synes.world; w.ns.meter = 100; });
    await page.keyboard.press('KeyJ'); await page.evaluate(() => window.__synesQA.stepTicks(3));
    await page.keyboard.press('Digit4'); await page.evaluate(() => window.__synesQA.stepTicks(1)); await sleep(300);
    r.ultWait = await page.evaluate(() => { const b = document.querySelector('#btn-ult'), cs = getComputedStyle(b); return { cls: b.className, labels: [...b.querySelectorAll('.ulab, .mnum')].map((e) => `${e.textContent}@${getComputedStyle(e).fontSize}`), anim: cs.animationName + ' ' + cs.animationDuration, action: window.__synes.world.ns.action?.kind }; });
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-ultwait.png`) });
    await page.evaluate(() => window.__synesQA.stepTicks(24)); await sleep(300);
    r.ultAfter = await page.evaluate(() => ({ cls: document.querySelector('#btn-ult').className, labels: [...document.querySelectorAll('#btn-ult .ulab, #btn-ult .mnum')].map((e) => e.textContent), ults: window.__synes.world.run.ults, action: window.__synes.world.ns.action?.kind ?? null }));
    r.errors5 = errors; await ctx.close();
    for (const [name, q] of [['frost', '&stage=2'], ['windleaf', '&stage=windleaf']]) { // the other ends of the route: the sign + name, the card
      const o = await open(vw, vh, `&autostart&start=boss${q}`);
      const e = r[`end-${name}`] = await win(o.page, 0);
      await (await o.page.$('#victory .vbtns .replay'))?.tap(); await sleep(1600);
      e.ui = await walkUi(o.page);
      await o.page.screenshot({ path: path.join(out, `${tag}-${orient}-end-${name}-gate.png`) });
      e.gateReservedPx = await reservedNew(o.page, path.join(out, `${tag}-${orient}-end-${name}-gate.png`), e.ui.box);
      e.cardOpened = await walkIn(o.page); await sleep(500);
      e.card = await boxes(o.page, '#warpcard button');
      await o.page.screenshot({ path: path.join(out, `${tag}-${orient}-end-${name}-card.png`) });
      e.errors = o.errors; await o.ctx.close();
    }
  }
}
for (const [orient, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) { // the spring checkpoint
  const { ctx, page, errors } = await open(vw, vh, '&autostart');
  await sleep(1200);
  for (let i = 0; i < 12; i++) { await page.evaluate(() => { const w = window.__synes.world, s = w.level.spring; w.player.hp = w.player.maxHp = 99999; w.player.x = s.x + 0.6; w.player.z = s.z + 3.5; w.player.fx = 0; w.player.fz = -1; }); await sleep(150); }
  await sleep(800);
  res[orient].spring = await page.evaluate(() => ({ pool: !!window.__synes.view.scene.getObjectByName('healing-pool'), at: window.__synes.world.level.spring }));
  await page.screenshot({ path: path.join(out, `${tag}-${orient}-spring.png`) });
  res[orient].errorsSpring = errors; await ctx.close();
}
fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
