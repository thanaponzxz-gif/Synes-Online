// brush-shots.mjs: the BRUSH HERO checks (owner mockups 2026-12-05) on one build, landscape 844x390 and portrait 390x844.
//   node tools/qa/brush-shots.mjs <url> <outDir> [tag] [extraQuery]
// Per orientation: (1) "hud"   = look A at the stage start with the stage title + sample damage numbers on the player
//                                (damage 120, the gold total, damage taken, a heal) placed by the game's own DES-008 rules
//                  (2) "dmg"   = the same samples with ?dmgnum=classic|brush flipped through the pause-menu select (proves the setting)
//                  (3) "result"= the result card after a real win (the bot fights for a while, then the boss is set to 1 HP and hit)
// Reports page errors, the fonts' load state, the select's value and localStorage, the stage title box and whether the result card
// is still drawn every frame (StillFrame: the canvas must stop changing while the card is up).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'brush-shots', tag = 'after', extra = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const res = {};
const base = url.replace(/\/?$/, '/');
const player = process.env.BRUSH_PLAYER || 'mage';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(vw, vh, q) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&offlinevault=0&q=low&skin=A&player=${player}&seed=3${q}${extra}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 });
  return { ctx, page, errors };
}
const fontState = (page) => page.evaluate(() => ({ fonts: [...document.fonts].filter((f) => /Synes/.test(f.family)).map((f) => `${f.family}:${f.status}`), htmlBrushThai: document.documentElement.classList.contains('brush-thai'), layerBrush: document.querySelector('#floaters')?.classList.contains('brush') ?? null, sel: document.querySelector('#sel-dmgnum')?.value ?? null, saved: localStorage.getItem('synes.dmgnum') }));
/** the samples go where the game would put them: 120 on the nearest enemy, the gold total over the next one, −18 on the hero
 *  (Low allows one number per body at a time, so each sits on its own body), then 3 ticks (~100 ms, just after the pop) */
const samples = (page) => page.evaluate(() => {
  const w = window.__synes.world, qa = window.__synesQA, p = w.player;
  const foes = w.actors.filter((a) => a.kind !== 'player' && a.alive).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  qa.floatClear();
  qa.floatSample([{ kind: 'damage', amount: 120, actor: foes[0]?.id ?? p.id }, { kind: 'total', amount: 839, actor: foes[1]?.id ?? foes[0]?.id ?? p.id }, { kind: 'hurt', amount: 18 }]);
  qa.stepTicks(3);
});

for (const [orient, vw, vh] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
  const r = res[orient] = {};
  // (1) + (2): stage start, frozen sim, samples on the player
  {
    const { ctx, page, errors } = await open(vw, vh, '&qafreeze&autostart');
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__synesQA.stepTicks(45)); // 0:01.5 like the mockup's 0:02
    await page.waitForFunction(() => [...document.fonts].filter((f) => /Synes/.test(f.family)).every((f) => f.status !== 'loading'), null, { timeout: 20000 }).catch(() => {});
    await samples(page); await page.waitForTimeout(250);
    r.font = await fontState(page);
    r.title = await page.evaluate(() => { const t = document.querySelector('.ptitle'); if (!t) return null; const b = t.getBoundingClientRect(), cs = getComputedStyle(t); return { text: t.textContent, display: cs.display, font: cs.fontFamily.split(',')[0], box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)] }; });
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-hud.png`) });
    r.titleCovered = await page.evaluate(() => document.querySelector('.ptitle')?.classList.contains('covered') ?? null);
    if (r.titleCovered) { // the plaque fades while enemies stand under it (as at this start): one reference shot with it held clear
      await page.evaluate(() => { const t = document.querySelector('.ptitle'); t.style.transition = 'none'; t.style.setProperty('opacity', '1', 'important'); }); await page.waitForTimeout(100);
      await page.screenshot({ path: path.join(out, `${tag}-${orient}-hud-titleclear.png`) });
    }
    // flip the setting through the pause menu, as a player would
    const sel = await page.$('#sel-dmgnum');
    if (sel) {
      for (const v of ['classic', 'brush']) {
        await page.evaluate((v) => { const s = document.querySelector('#sel-dmgnum'); s.value = v; s.dispatchEvent(new Event('change')); }, v);
        await samples(page); await page.waitForTimeout(200);
        r[`after-${v}`] = await fontState(page);
        await page.screenshot({ path: path.join(out, `${tag}-${orient}-dmg-${v}.png`) });
      }
    }
    r.errors1 = errors; await ctx.close();
  }
  // (3) result card after a real win
  {
    const { ctx, page, errors } = await open(vw, vh, '&bot=1&botskills=1&hunt=0');
    await sleep(+(process.env.BRUSH_FIGHT_MS || 25000)); // the bot fights the field with its skills (per-skill damage rows)
    const hp = 'w.player.hp = w.player.maxHp = 99999;';
    const step = async (js, until, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const done = await page.evaluate(new Function(`const w = window.__synes.world; ${js}; return (${until})(w);`)); if (done) return true; await sleep(120); } return false; };
    r.bossStart = await step(`${hp} if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; }`, '(w) => w.bossStarted', 40000);
    r.win = await step(`${hp} w.boss.hp = Math.min(w.boss.hp, 1); const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; if (!window.__j || performance.now() - window.__j > 260) { window.__j = performance.now(); dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' })); }`, '(w) => w.finished', 60000);
    await page.waitForFunction(() => document.querySelector('#victory')?.classList.contains('show'), null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(2500); // the portrait image + fonts settle; the still frame takes over
    r.card = await page.evaluate(() => { const v = document.querySelector('#victory .card'); const b = v?.getBoundingClientRect(); const img = document.querySelector('#victory .vfig img');
      const over = []; const els = [...document.querySelectorAll('#victory .card *')].filter((e) => e.children.length === 0 && e.textContent.trim());
      for (const e of els) { const q = e.getBoundingClientRect(); if (q.width && (q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5 || q.left < -0.5 || q.top < -0.5)) over.push(e.className || e.tagName); }
      return { box: b && [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], title: document.querySelector('#victory .vhead h2')?.textContent, rank: document.querySelector('#victory .rank')?.textContent,
        img: img ? { src: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0 } : null, offScreen: over, scroll: document.querySelector('#victory .vbody') ? document.querySelector('#victory .vbody').scrollHeight - document.querySelector('#victory .vbody').clientHeight : null }; });
    // StillFrame: two canvas reads 600 ms apart must match (no redraw while the card is up)
    r.still = await page.evaluate(async () => { const c = document.querySelector('#game'), g = document.createElement('canvas'); g.width = 64; g.height = 64; const x = g.getContext('2d');
      const grab = () => { x.drawImage(c, 0, 0, 64, 64); return x.getImageData(0, 0, 64, 64).data.join(','); };
      const calls0 = window.__synes.view.renderer.info.render.frame; const a = grab(); await new Promise((r) => setTimeout(r, 600)); const b = grab(); const calls1 = window.__synes.view.renderer.info.render.frame;
      return { same: a === b, framesDrawn: calls1 - calls0 }; });
    await page.screenshot({ path: path.join(out, `${tag}-${orient}-result.png`) });
    r.font2 = await fontState(page); r.errors2 = errors; await ctx.close();
  }
}
fs.writeFileSync(path.join(out, `${tag}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
