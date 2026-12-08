// DES-048 §8 proof shots (lane/loot-rarity): the result card's item grid with a mixed haul and the closed "?" pouch in the field,
// Low + Medium x landscape 844x390 + portrait 390x844, plus the picked-slot detail, the >12 overflow list (long names), the waiting /
// unknown states and the long-stats panel. Run on a static Seyrin build (SYNES_SEYRIN_PUBLIC=1) served by server/index.ts:
//   node tools/qa/loot-rarity-shots.mjs <baseUrl> <outDir>
// The result card shows FIXTURES of an authoritative result (the shape the offline trial vault / server answers), passed through the
// game's own path (__synesQA.lootFixture -> showResultOf); nothing is rolled here. The pouch shots play the offline trial vault with
// the test bot (?bot=1&qafreeze, stepped tick by tick) until a monster falls. Layout numbers (slot / button sizes, overlaps) go to
// report.json. LIMITS: Edge + SwiftShader on a PC, not a phone.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const [base = 'http://127.0.0.1:8137', out = 'qa-output/loot-rarity'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CARD_ONLY = process.argv.includes('--card-only'); // re-shoot the result card only (the field pouch shots stay as they are)
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { base, shots: [], layout: {}, drops: {}, errors: [] };
const W = (rarity, plus, classId = 'knight') => ({ k: 'wpn', classId, rarity, ...(plus ? { plus } : {}) });
// §8 mixed haul: 2 materials, 3 junk, weapons of every tier (one at +6 to prove the label; a run's drops are +0 today), part in the mailbox
const MIXED = {
  verified: true, loot: true, offline: true, runId: 'qa-des048-mixed', reward: { rank: 'S', gold: 180, exp: 64 }, level: { from: 2, to: 3 }, cut: { falls: 0, weapons: 1 },
  loadout: { weapon: { classId: 'knight', rarity: 'rare', plus: 2 } },
  items: [{ k: 'mat', id: 'dewlight_shard', n: 140 }, { k: 'mat', id: 'prism_horn_fragment', n: 6 }, { k: 'junk', id: 'faint_spore', n: 7 }, { k: 'junk', id: 'dull_thorn', n: 3 }, { k: 'junk', id: 'chipped_bell', n: 1 },
    W('common'), W('uncommon'), W('rare'), W('epic'), W('legendary', 6), W('relic')],
  bag: [{ k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'prism_horn_fragment', n: 6 }, { k: 'junk', id: 'faint_spore', n: 7 }, { k: 'junk', id: 'dull_thorn', n: 3 }, { k: 'junk', id: 'chipped_bell', n: 1 },
    { ...W('common'), uid: 'q1' }, { ...W('uncommon'), uid: 'q2' }, { ...W('rare'), uid: 'q3' }, { ...W('epic'), uid: 'q4' }],
  mailed: [{ k: 'mat', id: 'dewlight_shard', n: 41 }, { ...W('legendary', 6), uid: 'q5' }, { ...W('relic'), uid: 'q6' }],
};
// > 12 slots and the longest weapon name (ดาบสั้นเงาทอ)
const R = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'relic'];
const MANY = { ...MIXED, runId: 'qa-des048-many', items: [...Array.from({ length: 12 }, (_, i) => W(R[i % 6], 0, 'rogue_hooded')), { k: 'mat', id: 'dewlight_shard', n: 12 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'junk', id: 'chipped_bell', n: 2 }],
  bag: [], mailed: [] };

async function open(vw, vh, q, extra = '') {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(`${vw}x${vh} ${q}: ${e.message}`));
  await page.goto(`${base}/?offline&qafreeze&autostart&q=${q}&seed=4${extra.includes('player=') ? '' : '&player=knight'}${extra}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
  await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 20000 }).catch(() => {});
  return { ctx, page };
}
const shot = async (page, name, note) => { await page.screenshot({ path: path.join(out, name) }); report.shots.push({ name, note }); console.log('shot', name); };
/** sizes and overlaps of the card's interactive parts (CSS px) */
const layout = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const vis = (el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  const q = (s) => [...document.querySelectorAll(s)].filter(vis);
  const taps = q('#victory .lslot, #victory .vstatbtn, #victory .lretry, #victory .lclose, #victory .vbtns button');
  const small = taps.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).map((e) => e.className + ' ' + JSON.stringify(r(e)));
  const btns = q('#victory .vbtns button').map((e) => e.getBoundingClientRect()), items = q('#victory .vloot, #victory .vlootd').map((e) => e.getBoundingClientRect());
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const overlapBtns = items.some((a) => btns.some((b) => hit(a, b)));
  const fig = document.querySelector('#victory .vfig'), grid = document.querySelector('#victory .lgrid');
  return { card: r(document.querySelector('#victory .card')), grid: grid ? r(grid) : null, loot: q('#victory .vloot').map(r)[0] ?? null, detail: q('#victory .vlootd').map(r)[0] ?? null,
    mode: q('#victory .vmode').map((e) => ({ ...r(e), text: e.textContent })), statBtn: q('#victory .vstatbtn').map(r)[0] ?? null, buttons: q('#victory .vbtns button').map(r),
    slots: q('#victory .lslot').length, slot0: q('#victory .lslot').map(r)[0] ?? null, smallTaps: small, itemsOverButtons: overlapBtns,
    figOverGrid: !!(fig && grid && hit(fig.getBoundingClientRect(), grid.getBoundingClientRect()) && getComputedStyle(fig).visibility !== 'hidden'),
    minFont: Math.min(...q('#victory .vlootd p, #victory .ldt b').map((e) => parseFloat(getComputedStyle(e).fontSize))) };
});

for (const q of ['low', 'medium']) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) {
  const tag = `${q}-${orient}`;
  // ---- result card: mixed haul (+ details on Low)
  {
    const { ctx, page } = await open(vw, vh, q);
    await page.evaluate(() => window.__synesQA.stepTicks(30));
    await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: true }), MIXED);
    await page.waitForTimeout(900);
    report.layout[`mixed-${tag}`] = await layout(page);
    report.layout[`mixed-${tag}`].slotsModel = await page.evaluate(() => window.__synesQA.lootCardSlots().map((s) => `${s.k}:${s.rarity ?? s.id}${s.plus ? '+' + s.plus : ''} x${s.n} bag${s.where?.bag} mail${s.where?.mail}`));
    await shot(page, `card-mixed-${tag}.png`, 'mixed haul: 2 materials, 3 junk, weapons tiers 1-6 (+6 on one), part in the mailbox, offline label above the grid');
    if (q === 'low') {
      await page.click('#victory .lslot >> nth=1'); await page.waitForTimeout(200);
      report.layout[`picked-${tag}`] = await layout(page);
      await shot(page, `card-picked-${tag}.png`, 'tap on the +6 weapon: full name, tier name / number / shape, count, mailbox, "ใหม่ = ได้ในรันนี้"');
      await page.click('#victory .lslot >> nth=1'); // unpick
      await page.click('#victory .vstatbtn'); await page.waitForTimeout(150);
      await shot(page, `card-stats-${tag}.png`, 'the long damage stats from the 44 px button (the grid waits under it)');
      await page.click('#victory .vstatbtn');
      // overflow + long names
      await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: true }), MANY); await page.waitForTimeout(300);
      report.layout[`many-${tag}`] = await layout(page);
      await shot(page, `card-overflow-${tag}.png`, '15 items: 11 slots + "ดูอีก 4 รายการ"');
      await page.click('#victory .lmore'); await page.waitForTimeout(200);
      report.layout[`all-${tag}`] = await layout(page);
      await shot(page, `card-overflow-list-${tag}.png`, 'the full list (scrolls inside, 44 px close)');
      // waiting / unknown
      await page.evaluate(() => window.__synesQA.lootFixture(null, { offline: false, pending: true })); await page.waitForTimeout(200);
      await shot(page, `card-waiting-${tag}.png`, 'waiting for the result: "กำลังตรวจของ…", no guessed picture');
      await page.evaluate(() => window.__synesQA.lootFixture({ error: 'network' }, { offline: false })); await page.waitForTimeout(200);
      report.layout[`unknown-${tag}`] = await layout(page);
      await shot(page, `card-unknown-${tag}.png`, 'lost answer: "ยังไม่ทราบผล" + "ตรวจอีกครั้ง" (same run id), never "received"');
    }
    await ctx.close();
  }
  // ---- field: the "?" pouch at a fall (offline trial vault run, bot)
  if (!CARD_ONLY) {
    // the mage fights from range, so a fall is often away from the hero; step until a pouch is really drawn (several falls if needed)
    const { ctx, page } = await open(vw, vh, q, '&bot=1&player=mage');
    for (let i = 0; i < 900; i++) { const st = await page.evaluate(() => { window.__synesQA.stepTicks(3); return window.__synesQA.lootDrops(); }); if (st.shown.length || st.falls >= 12) break; }
    await page.waitForTimeout(120);
    const final = await page.evaluate(() => window.__synesQA.lootDrops());
    report.drops[tag] = { tick: await page.evaluate(() => window.__synes.world.tick), ...final, vault: await page.evaluate(() => document.querySelector('#net-chip')?.title ?? '') };
    await shot(page, `field-pouch-${tag}.png`, `closed "?" pouch at a fall (24 px, 0.25 m, 1.2 s): ${JSON.stringify(final.shown)}`);
    if (final.shown[0]) {
      const [l, t] = final.shown[0], cx = Math.max(0, Math.min(vw - 160, l - 68)), cy = Math.max(0, Math.min(vh - 160, t - 68));
      await page.screenshot({ path: path.join(out, `field-pouch-${tag}-zoom.png`), clip: { x: cx, y: cy, width: 160, height: 160 } });
    }
    await ctx.close();
  }
}
fs.writeFileSync(path.join(out, CARD_ONLY ? 'report-card.json' : 'report.json'), JSON.stringify(report, null, 2));
await browser.close();
const bad = Object.entries(report.layout).filter(([, v]) => v.smallTaps.length || v.itemsOverButtons || v.figOverGrid);
console.log(report.errors.length ? 'page errors: ' + report.errors.length : 'no page errors', bad.length ? 'LAYOUT ISSUES: ' + bad.map(([k]) => k).join(', ') : 'layout ok');
process.exitCode = report.errors.length || bad.length ? 1 : 0;
