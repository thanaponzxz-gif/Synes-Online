// owner-fixes-shots.mjs: the checks + shots for lane/owner-fixes-1207 (owner 2026-12-07), landscape 844x390 and portrait 390x844.
//   node tools/qa/owner-fixes-shots.mjs <url> <outDir> [tag=after] [warp=1]
// (1) result = the result card after a stage 1 win (stage 1 hunt = the /seyrin/ default, from the pre-boss checkpoint; Auto fights the
//              boss a while, then the boss is set to 1 HP and hit), with the buttons' boxes (>= 44 px tall) and every card line on screen.
// With warp=1 (the lane's build) also:
// (2) gate   = "ไปที่วาป" (DES-050: in place of "เริ่มใหม่") tapped: the card closes; the gate already stands where the boss stood;
// (3) walk   = the hero is walked toward the gate by the keyboard (the stick's twin) until it steps in: the warp card opens (shot,
//              its buttons' boxes), "ไปต่อ · <stage>" is tapped: the flash, then the page (no hub on this branch);
// (4) arrive = the stage 2 page the warp opened: its address (stage=2, the class, no warp left), the ruleset's stage name, the class.
// (5) ultwait (landscape only) = the sim frozen mid-combo, a full meter, the ult key: the button shows "waiting" until the step ends.
// (6) spring = the stage 1 spring checkpoint (owner: "Keep, new look"): the hero stands 3.5 m in front of it (every tag: before/after).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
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
const buttons = (page) => page.evaluate(() => [...document.querySelectorAll('#victory .vbtns button')].filter((b) => !b.hidden).map((b) => { const r = b.getBoundingClientRect(); return { text: b.textContent, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top), onScreen: r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.left >= -0.5 && r.top >= -0.5 }; }));

for (const [orient, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
  const r = res[orient] = {};
  { // (1) - (4)
    const { ctx, page, errors } = await open(vw, vh, '&autostart&start=boss');
    const hp = 'const w = window.__synes.world; w.player.hp = w.player.maxHp = 99999;';
    r.bossStart = await until(page, `(() => { ${hp} if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; } return w.bossStarted; })()`, 40000);
    await page.evaluate(() => document.querySelector('#btn-auto')?.click()); // Auto fights the boss (DES-042) for the damage rows
    await sleep(+(process.env.SHOT_FIGHT_MS || 15000));
    await page.evaluate(() => document.querySelector('#btn-auto')?.click());
    r.win = await until(page, `(() => { ${hp} if (w.victory) return true; w.boss.hp = Math.min(w.boss.hp, 1); const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; if (!window.__j || performance.now() - window.__j > 260) { window.__j = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); } return false; })()`, 40000);
    await page.waitForFunction(() => document.querySelector('#victory')?.classList.contains('show'), null, { timeout: 20000 }).catch(() => {});
    await sleep(2500);
    r.buttons = await buttons(page);
    r.offScreen = await page.evaluate(() => [...document.querySelectorAll('#victory .card *')].filter((e) => e.children.length === 0 && e.textContent.trim() && e.offsetParent).filter((e) => { const q = e.getBoundingClientRect(); return q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5 || q.left < -0.5 || q.top < -0.5; }).map((e) => e.className || e.tagName));
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-result.png`) });
    if (warpOn === '1') {
      const warpBtn = await page.$('#victory .vbtns .replay');
      r.warpButton = warpBtn ? await warpBtn.textContent() : null; // DES-050: "เริ่มใหม่" becomes "ไปที่วาป"
      r.gateBehindCard = await page.evaluate(() => !!window.__synes.view.scene.getObjectByName('warp-gate'));
      if (warpBtn) {
        await warpBtn.tap();
        await sleep(1600); // the gate rises in 0.8 s
        r.gate = await page.evaluate(() => { const g = window.__synes.view.scene.getObjectByName('warp-gate'); const w = window.__synes.world, rb = document.querySelector('#btn-runresult'), q = rb?.getBoundingClientRect(); return { state: window.__synes.state, gate: g ? { x: +g.position.x.toFixed(2), z: +g.position.z.toFixed(2), visible: g.visible } : null, boss: { x: w.level.boss.x, z: w.level.boss.z }, player: { x: +w.player.x.toFixed(2), z: +w.player.z.toFixed(2) }, warping: document.body.classList.contains('warping'), actHidden: getComputedStyle(document.querySelector('#btn-attack')).visibility, runResult: rb && !rb.hidden ? { w: Math.round(q.width), h: Math.round(q.height) } : null }; });
        await page.screenshot({ path: path.join(out, `${tag}-${orient}-gate.png`) });
        // walk: put the hero 4 m in front of the gate (toward the camera) and hold "forward" (W = away from the camera)
        await page.evaluate(() => { const w = window.__synes.world, b = w.level.boss; w.player.x = b.x; w.player.z = b.z + 4.2; });
        await page.keyboard.down('KeyW');
        let shot = false; const t0 = Date.now(); r.walkFrames = 0;
        while (Date.now() - t0 < 12000) {
          const s = await page.evaluate(() => ({ st: window.__synes?.state, z: window.__synes?.world.player.z, card: document.querySelector('#warpcard')?.classList.contains('show') })).catch(() => null);
          if (!s) break; r.walkFrames++;
          if (!shot && s.st === 'warp' && Math.abs(s.z - (-80)) < 2.6) { shot = true; await page.screenshot({ path: path.join(out, `${tag}-${orient}-walk.png`) }); }
          if (s.card) { r.cardOpened = true; break; }
          await sleep(100);
        }
        await page.keyboard.up('KeyW').catch(() => {});
        // the warp card: its buttons (>= 44 px), the shot, then "ไปด่านต่อไป ›"
        await sleep(600);
        r.warpCard = await page.evaluate(() => ({ title: document.querySelector('#warpcard h2')?.textContent, buttons: [...document.querySelectorAll('#warpcard button')].map((b) => { const q = b.getBoundingClientRect(); return { text: b.textContent, w: Math.round(q.width), h: Math.round(q.height), onScreen: q.right <= innerWidth + 0.5 && q.bottom <= innerHeight + 0.5 && q.left >= -0.5 && q.top >= -0.5 }; }) }));
        await page.screenshot({ path: path.join(out, `${tag}-${orient}-warpcard.png`) });
        const next = await page.$('#warpcard .next');
        if (next) { await next.tap(); await sleep(250); r.flash = await page.evaluate(() => document.querySelector('#warp-flash')?.classList.contains('on')).catch(() => null); await page.screenshot({ path: path.join(out, `${tag}-${orient}-flash.png`) }).catch(() => {}); }
        await page.waitForURL(/[?&]stage=2/, { timeout: 15000 }).catch(() => {});
        r.navigatedTo = page.url().replace(/^.*\?/, '?').replace(/&nc=\d+/, '');
        const arrived = await until(page, '(() => window.__synes?.state === "playing")()', 240000);
        r.arrive = arrived ? await page.evaluate(() => { const w = window.__synes.world; return { url: location.search, stage: w.level.nameTh, ruleset: w.ruleset, cls: w.variant?.combatClass ?? null, tick: w.tick }; }) : null;
        await sleep(1500);
        await page.screenshot({ path: path.join(out, `${tag}-${orient}-arrive.png`) });
      }
    }
    r.errors = errors; await ctx.close();
  }
  if (orient === 'landscape' && warpOn === '1') { // (5) the ult waits for the combo step
    const { ctx, page, errors } = await open(vw, vh, '&autostart&qafreeze&start=boss');
    await sleep(1500);
    await page.evaluate(() => { const w = window.__synes.world; w.ns.meter = 100; });
    await page.keyboard.press('KeyJ'); await page.evaluate(() => window.__synesQA.stepTicks(3));
    await page.keyboard.press('Digit4'); await page.evaluate(() => window.__synesQA.stepTicks(1)); await sleep(200);
    r.ultWait = await page.evaluate(() => ({ cls: document.querySelector('#btn-ult').className, action: window.__synes.world.ns.action?.kind, meter: window.__synes.world.ns.meter }));
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-ultwait.png`) });
    await page.evaluate(() => window.__synesQA.stepTicks(20)); await sleep(200);
    r.ultAfter = await page.evaluate(() => ({ cls: document.querySelector('#btn-ult').className, ults: window.__synes.world.run.ults, action: window.__synes.world.ns.action?.kind ?? null }));
    r.errors5 = errors; await ctx.close();
  }
}
for (const [orient, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) { // (6)
  const { ctx, page, errors } = await open(vw, vh, '&autostart');
  await sleep(1200);
  for (let i = 0; i < 12; i++) { await page.evaluate(() => { const w = window.__synes.world, s = w.level.spring; w.player.hp = w.player.maxHp = 99999; w.player.x = s.x + 0.6; w.player.z = s.z + 3.5; w.player.fx = 0; w.player.fz = -1; }); await sleep(150); }
  await sleep(800);
  res[orient].spring = await page.evaluate(() => ({ pool: !!window.__synes.view.scene.getObjectByName('healing-pool'), at: window.__synes.world.level.spring }));
  await page.screenshot({ path: path.join(out, `${tag}-${orient}-spring.png`) });
  res[orient].errors6 = errors; await ctx.close();
}
fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
