// DES-048 §8 proof shots (lane/loot-rarity) + the evidence of team A's review 2026-12-08: the result card's item grid with a mixed
// haul and the closed "?" pouch in the field, Low + Medium x landscape 844x390 + portrait 390x844; the picked slot's detail panel (in
// place of the grid, 44 px close) and the selected mark it leaves; the pinned totals; the >12 overflow list; waiting / unknown / server
// reject / final no-payout; grayscale + protanopia / deuteranopia / tritanopia simulations of the card; the icons composited on cream /
// black / sand / snow with a reserved-colour pixel count; and whether the bag button covers "กลับแคมป์". Run on a static Seyrin build
// (SYNES_SEYRIN_PUBLIC=1) served by server/index.ts:
//   node tools/qa/loot-rarity-shots.mjs <baseUrl> <outDir> [--card-only]
//   node tools/qa/loot-rarity-shots.mjs <baseUrl> <outDir> --hud02
// --hud02 (team A pre-merge 2026-12-10 §3.2): the result card with ?hud=02, Low + Medium x both orientations x every state (mixed,
// picked, selected, long stats, overflow, full list, waiting, unknown, reject, final) with simulated phone safe areas, the bag button
// against every button of the card, and the card's scrolling (a synthesized touch swipe), closing and focus return.
// The result card shows FIXTURES of an authoritative result (the shape the offline trial vault / server answers), passed through the
// game's own path (__synesQA.lootFixture -> showResultOf); nothing is rolled here. The pouch shots play the offline trial vault with
// the test bot (?bot=1&qafreeze, stepped tick by tick) until a monster falls. Layout numbers go to report.json.
// LIMITS: Edge + SwiftShader on a PC, not a phone; the colour-vision filters are simulations, not people.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import { JOB_ARG, watchdog, withTimeout } from './guard.mjs';

const [base = 'http://127.0.0.1:8137', out = 'qa-output/loot-rarity'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const CARD_ONLY = process.argv.includes('--card-only'); // re-shoot the result card only (the field pouch shots stay as they are)
const HUD02 = process.argv.includes('--hud02');
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const stopWatchdog = watchdog((HUD02 ? 14 : 11) * 60_000, 'loot-rarity-shots', () => fs.writeFileSync(path.join(out, 'report.partial.json'), JSON.stringify(report, null, 2))); // a hung page may not hold the heavylock
const browser = await chromium.launch({ args: [...LAUNCH_ARGS, JOB_ARG], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { base, shots: [], layout: {}, drops: {}, composite: {}, interactions: {}, errors: [] };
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
// the closed result the loot service answers when the replay fails or the run expired (team A review item 10: final, no payout)
const FINAL = { t: 'close', verified: false, loot: true, runId: 'qa-des048-final', reason: 'expired', error: 'expired', reward: { rank: 'C', gold: 0, exp: 0 }, items: [], bag: [], mailed: [] };
// an HTTP error of the server, not a closed result: a reject, the re-check stays, nothing says "ไม่ได้รับของ"
const REJECT = { error: 'storage-broken' };
// colour-vision simulations (Machado et al. 2009, severity 1, linear RGB = the SVG filter default) + grayscale, on the whole page
const CVD = {
  gray: null,
  protan: '0.152286 1.052583 -0.204868 0 0 0.114503 0.786281 0.099216 0 0 -0.003882 -0.048116 1.051998 0 0 0 0 0 1 0',
  deutan: '0.367322 0.860646 -0.227968 0 0 0.280085 0.672501 0.047413 0 0 -0.011820 0.042940 0.968881 0 0 0 0 0 1 0',
  tritan: '1.255528 -0.076749 -0.178779 0 0 -0.078411 0.930809 0.147602 0 0 0.004733 0.691367 0.303900 0 0 0 0 0 1 0',
};
const setCvd = (page, kind) => page.evaluate(({ kind, m }) => {
  document.getElementById('qa-cvd')?.remove();
  if (!kind) { document.documentElement.style.filter = ''; return; }
  if (kind === 'gray') { document.documentElement.style.filter = 'grayscale(1)'; return; }
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.id = 'qa-cvd'; s.setAttribute('width', '0'); s.setAttribute('height', '0'); s.style.position = 'absolute';
  s.innerHTML = `<filter id="qa-cvd-f" color-interpolation-filters="linearRGB"><feColorMatrix type="matrix" values="${m}"/></filter>`;
  document.body.appendChild(s); document.documentElement.style.filter = 'url(#qa-cvd-f)';
}, { kind, m: kind ? CVD[kind] : null });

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
/** sizes and overlaps of the card's parts (CSS px) */
const layout = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
  const vis = (el) => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 0 && b.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const q = (s) => [...document.querySelectorAll(s)].filter(vis);
  const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const inside = (a, b) => a.left >= b.left - 0.5 && a.right <= b.right + 0.5 && a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5;
  const taps = q('#victory .lgrid .lslot, #victory .vstatbtn, #victory .lretry, #victory .lclose, #victory .lwhy, #victory .lpclose, #victory .vbtns button');
  const small = taps.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 44 || b.height < 44; }).map((e) => e.className + ' ' + JSON.stringify(r(e)));
  const btns = q('#victory .vbtns button').map((e) => e.getBoundingClientRect()), items = q('#victory .vloot, #victory .vlootd').map((e) => e.getBoundingClientRect());
  const fig = document.querySelector('#victory .vfig'), grid = document.querySelector('#victory .lgrid');
  // team A review item 11: the two pinned lines (>= 14 px, 18 px line), whole and visible inside their box, never under a button
  const det = document.querySelector('#victory .vlootd'), dr = det && vis(det) ? det.getBoundingClientRect() : null;
  const pin = q('#victory .lpin p').map((p) => { const b = p.getBoundingClientRect(), cs = getComputedStyle(p); return { text: p.textContent, font: parseFloat(cs.fontSize), line: parseFloat(cs.lineHeight), h: Math.round(b.height), inside: !!dr && inside(b, dr) && inside(b, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }), underButton: btns.some((x) => hit(b, x)) }; });
  // the selected mark: 4 px outside the slot; must not run under the long-stats button or off the card's item area
  const on = q('#victory .lgrid .lslot.on')[0], sb = q('#victory .vstatbtn')[0];
  let selected = null;
  if (on) { const b = on.getBoundingClientRect(), g = { left: b.left - 4, right: b.right + 4, top: b.top - 4, bottom: b.bottom + 4 }, after = getComputedStyle(on, '::after');
    selected = { slot: r(on), mark: { border: after.borderTopWidth, color: after.borderTopColor, inset: after.top }, underStatButton: !!sb && hit(g, sb.getBoundingClientRect()), overOtherSlot: q('#victory .lgrid .lslot').some((e) => e !== on && hit(g, e.getBoundingClientRect())) }; }
  const pan = q('#victory .lpanel')[0];
  const panel = pan ? { box: r(pan), close: r(pan.querySelector('.lpclose')), bodyScroll: [pan.querySelector('.lpb').scrollHeight, pan.querySelector('.lpb').clientHeight], nameCut: pan.querySelector('.lpn').scrollWidth > pan.querySelector('.lpn').clientWidth + 1, lines: [...pan.querySelectorAll('.lpb p')].map((p) => p.textContent) } : null;
  // the bag button (DES-037) and "กลับแคมป์" (team A review §4.1: the bag must not cover it)
  const bag = document.getElementById('btn-bag'), camp = document.querySelector('#victory .vbtns .camp');
  const bagShown = !!bag && vis(bag) && !bag.classList.contains('hidden') && !bag.classList.contains('under');
  return { card: r(document.querySelector('#victory .card')), grid: grid ? r(grid) : null, loot: q('#victory .vloot').map(r)[0] ?? null, detail: dr ? r(det) : null,
    mode: q('#victory .vmode').map((e) => ({ ...r(e), text: e.textContent })), state: q('#victory .lstate').map((e) => e.textContent)[0] ?? null, statBtn: sb ? r(sb) : null, buttons: q('#victory .vbtns button').map((e) => ({ ...r(e), text: e.textContent })),
    slots: q('#victory .lgrid .lslot').length, slot0: q('#victory .lgrid .lslot').map(r)[0] ?? null, smallTaps: small, itemsOverButtons: items.some((a) => btns.some((b) => hit(a, b))),
    figOverGrid: !!(fig && grid && hit(fig.getBoundingClientRect(), grid.getBoundingClientRect()) && getComputedStyle(fig).visibility !== 'hidden'),
    pin, pinOk: pin.length === 2 && pin.every((p) => p.font >= 14 && p.line >= 18 && p.inside && !p.underButton), selected, panel,
    bag: bagShown ? r(bag) : null, camp: camp && vis(camp) ? r(camp) : null, bagOverCamp: !!(bagShown && camp && vis(camp) && hit(bag.getBoundingClientRect(), camp.getBoundingClientRect())),
    bagOverAnyCardButton: !!(bagShown && [...q('#victory .vbtns button'), ...q('#victory .vstatbtn')].some((e) => hit(bag.getBoundingClientRect(), e.getBoundingClientRect()))),
    bagOverTaps: bagShown ? taps.filter((e) => hit(bag.getBoundingClientRect(), e.getBoundingClientRect())).map((e) => e.className || e.textContent) : [] };
});
/** buttons of the card (and the bag) that reach outside the safe area given by --sl / --st / --sr / --sb */
const outsideSafe = (page) => page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement), px = (n) => parseFloat(cs.getPropertyValue(n)) || 0;
  const safe = { l: px('--sl'), t: px('--st'), r: innerWidth - px('--sr'), b: innerHeight - px('--sb') };
  const taps = [...document.querySelectorAll('#victory .lgrid .lslot, #victory .vstatbtn, #victory .lretry, #victory .lclose, #victory .lwhy, #victory .lpclose, #victory .vbtns button, #btn-bag')];
  const out = taps.filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (b.left < safe.l - 0.5 || b.top < safe.t - 0.5 || b.right > safe.r + 0.5 || b.bottom > safe.b + 0.5); });
  return { insets: { l: safe.l, t: safe.t, r: innerWidth - safe.r, b: innerHeight - safe.b }, outside: out.map((e) => e.id || e.className) };
});
async function hud02Case(q, orient, vw, vh) {
  const tag = `${q}-${orient}`, ia = {};
  const { ctx, page } = await open(vw, vh, q, '&hud=02');
  const cdp = await ctx.newCDPSession(page);
  const fix = (res, o = { offline: true }) => page.evaluate(({ res, o }) => window.__synesQA.lootFixture(res, o), { res, o });
  const lay = async (name, note) => {
    await page.waitForTimeout(250);
    const v = await layout(page); v.safe = await outsideSafe(page); report.layout[`${name}-${tag}`] = v;
    await shot(page, `hud02-${name}-${tag}.png`, note);
  };
  const focused = (sel) => page.evaluate((sel) => !!document.activeElement?.matches(sel), sel);
  /** a finger swipe up inside the element; { needed: false } when its content already fits */
  const swipe = async (sel) => {
    const box = await page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; e.scrollTop = 0; const b = e.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height * 0.7, h: b.height, more: e.scrollHeight - e.clientHeight }; }, sel);
    if (!box) return { found: false };
    if (box.more <= 1) return { found: true, needed: false };
    await withTimeout(cdp.send('Input.synthesizeScrollGesture', { x: box.x, y: box.y, yDistance: -Math.max(40, box.h * 0.5), gestureSourceType: 'touch', speed: 600 }), 30_000, 'swipe');
    await page.waitForTimeout(300);
    const moved = await page.evaluate((sel) => document.querySelector(sel).scrollTop, sel);
    const end = await page.evaluate((sel) => { const e = document.querySelector(sel); e.scrollTop = e.scrollHeight; const last = e.lastElementChild; if (!last) return false; const a = e.getBoundingClientRect(), b = last.getBoundingClientRect(); return b.bottom <= a.bottom + 1.5; }, sel);
    return { found: true, needed: true, hiddenPx: box.more, swipedPx: Math.round(moved), lastLineReachable: end };
  };
  await page.evaluate(() => window.__synesQA.stepTicks(30));
  ia.hud02Active = await page.evaluate(() => document.body.classList.contains('hud02'));
  await fix(MIXED); await page.waitForTimeout(700);
  await lay('noinset', 'mixed haul, ?hud=02, no safe-area insets');
  await page.addStyleTag({ content: orient === 'port' ? 'html:root{--st:47px;--sb:34px}' : 'html:root{--sl:47px;--sr:47px;--sb:21px}' });
  await page.evaluate(() => dispatchEvent(new Event('resize')));
  await fix(MIXED); await page.waitForTimeout(500);
  await lay('mixed', 'mixed haul with safe-area insets');
  await page.click('#victory .lgrid .lslot >> nth=1', { timeout: 15000 }); await page.waitForTimeout(150);
  ia.panelFocusOnClose = await focused('.lpclose');
  await lay('picked', 'detail panel of the +6 weapon');
  ia.panelScroll = await swipe('#victory .lpanel .lpb');
  await page.click('#victory .lpclose', { timeout: 15000 }); await page.waitForTimeout(150);
  ia.focusBackToSlot = await focused('#victory .lgrid [data-i="1"]');
  await lay('selected', 'closed: the selected mark');
  ia.lowerLinesScroll = await swipe('#victory .lext');
  await page.click('#victory .vstatbtn', { timeout: 15000 }); await page.waitForTimeout(150);
  ia.statsOpen = await page.evaluate(() => document.querySelector('#victory .card').classList.contains('statsopen'));
  await lay('stats', 'long damage stats');
  await page.click('#victory .vstatbtn', { timeout: 15000 }); await page.waitForTimeout(150);
  ia.statsClosed = await page.evaluate(() => !document.querySelector('#victory .card').classList.contains('statsopen'));
  await fix(MANY);
  await lay('many', '15 items: 11 slots + more');
  await page.click('#victory .lmore', { timeout: 15000 }); await page.waitForTimeout(200);
  ia.listFocusOnClose = await focused('.lclose');
  ia.listRows = await page.evaluate(() => document.querySelectorAll('#victory .lrow').length);
  await lay('all', 'the full list');
  ia.listScroll = await swipe('#victory .lrows');
  await page.click('#victory .lclose', { timeout: 15000 }); await page.waitForTimeout(200);
  ia.listClosed = await page.evaluate(() => !document.querySelector('#victory .lall'));
  ia.focusBackToMore = await focused('.lmore');
  await fix(null, { offline: false, pending: true });
  await lay('waiting', 'waiting for the result');
  await fix({ error: 'network' }, { offline: false });
  await lay('unknown', 'no answer');
  await fix(REJECT, { offline: false });
  await page.click('#victory .lwhy', { timeout: 15000 });
  ia.whyKeepsFocus = await focused('.lwhy');
  await lay('reject', 'server error, reason opened');
  await fix(FINAL, { offline: false });
  await page.click('#victory .lwhy', { timeout: 15000 });
  await lay('final', 'closed with nothing, reason opened');
  report.interactions[tag] = ia;
  await ctx.close();
}
/** DES-048 §8: the slots, tier marks and the pouch on cream / black / sand / snow, then the count of pixels near the reserved warning
 *  colours (RGB distance < 60 from #FF7A1A / #FF3355) in that picture */
async function composite(page, tag) {
  await page.evaluate(() => {
    const v = document.getElementById('victory'), src = [...document.querySelectorAll('#victory .lgrid .lslot')].slice(0, 6), pouch = document.querySelector('#loot-drops .ldrop')?.innerHTML ?? '';
    document.getElementById('btn-bag')?.style.setProperty('visibility', 'hidden'); // the fixed bag button would sit on the black cell
    const box = document.createElement('div'); box.id = 'qa-comp';
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;';
    box.style.setProperty('--loot-wpn', document.querySelector('#victory .card')?.style.getPropertyValue('--loot-wpn') ?? ''); // the weapon atlas (set on the card)
    for (const [name, bg] of [['cream', '#F6EFE0'], ['black', '#000000'], ['sand', '#D9C49A'], ['snow', '#EEF4F8']]) {
      const cell = document.createElement('div'); cell.dataset.bg = name;
      cell.style.cssText = `background:${bg};display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:8px;padding:6px;`;
      for (const s of src) { const c = s.cloneNode(true); c.classList.remove('on'); c.style.width = '64px'; c.style.height = '64px'; c.style.flex = 'none'; cell.appendChild(c); }
      for (let i = 0; i < 2; i++) { const p = document.createElement('span'); p.innerHTML = pouch; p.style.cssText = 'display:block;width:24px;height:24px;flex:none;align-self:center;'; const svg = p.firstElementChild; if (svg) { svg.setAttribute('width', '24'); svg.setAttribute('height', '24'); } cell.appendChild(p); }
      box.appendChild(cell);
    }
    v.appendChild(box);
  });
  await page.waitForTimeout(150);
  const file = `composite-${tag}.png`, buf = await page.screenshot({ path: path.join(out, file) });
  report.shots.push({ name: file, note: 'slots (tier marks, junk) + the "?" pouch on cream / black / sand / snow' });
  const counts = await page.evaluate(async (b64) => {
    const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, R = [[255, 122, 26], [255, 51, 85]], out = { total: 0, byCell: { cream: 0, black: 0, sand: 0, snow: 0 } };
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
      const i = (y * c.width + x) * 4;
      if (R.some(([r, gg, bb]) => Math.hypot(d[i] - r, d[i + 1] - gg, d[i + 2] - bb) < 60)) { out.total++; out.byCell[(y < c.height / 2 ? (x < c.width / 2 ? 'cream' : 'black') : (x < c.width / 2 ? 'sand' : 'snow'))]++; }
    }
    return out;
  }, buf.toString('base64'));
  await page.evaluate(() => { document.getElementById('qa-comp')?.remove(); document.getElementById('btn-bag')?.style.removeProperty('visibility'); });
  report.composite[tag] = counts;
}

for (const q of ['low', 'medium']) for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) {
  const tag = `${q}-${orient}`;
  if (HUD02) {
    try { await hud02Case(q, orient, vw, vh); } catch (e) { report.errors.push(`hud02 ${tag}: ${e.message.split('\n')[0]}`); console.log('hud02 case failed', tag, e.message.split('\n')[0]); }
    continue;
  }
  // ---- result card
  {
    const { ctx, page } = await open(vw, vh, q);
    await page.evaluate(() => window.__synesQA.stepTicks(30));
    await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: true }), MIXED);
    await page.waitForTimeout(900);
    report.layout[`mixed-${tag}`] = await layout(page);
    report.layout[`mixed-${tag}`].slotsModel = await page.evaluate(() => window.__synesQA.lootCardSlots().map((s) => `${s.k}:${s.rarity ?? s.id}${s.plus ? '+' + s.plus : ''} x${s.n} bag${s.where?.bag} mail${s.where?.mail}`));
    await shot(page, `card-mixed-${tag}.png`, 'mixed haul: 2 materials, 3 junk, weapons tiers 1-6 (+6 on one), part in the mailbox, offline label above the grid, the 2 pinned totals');
    // the +6 weapon: its detail panel in place of the grid, then closed: the slot keeps the selected mark
    await page.click('#victory .lgrid .lslot >> nth=1'); await page.waitForTimeout(200);
    report.layout[`picked-${tag}`] = await layout(page);
    await shot(page, `card-picked-${tag}.png`, 'tap on the +6 weapon: its detail panel in place of the grid (full name, tier name / number / shape, +6, count, mailbox, "ใหม่ = ได้ในรันนี้"), 44 px close; the totals stay pinned');
    await page.click('#victory .lpclose'); await page.waitForTimeout(150);
    report.layout[`selected-${tag}`] = await layout(page);
    await shot(page, `card-selected-${tag}.png`, 'closed again: the slot keeps the selected mark (2 px ink, 2 px clear gap, outside the frame)');
    // colour-vision simulations of the same card (selected mark on)
    for (const kind of Object.keys(CVD)) { await setCvd(page, kind); await page.waitForTimeout(120); await shot(page, `cvd-${kind}-${tag}.png`, `${kind} simulation: tier numbers + shapes, junk, the selected mark`); }
    await setCvd(page, null);
    if (q === 'low') {
      await composite(page, orient);
      await page.click('#victory .vstatbtn'); await page.waitForTimeout(150);
      await shot(page, `card-stats-${tag}.png`, 'the long damage stats from the 44 px button (the grid waits under it)');
      await page.click('#victory .vstatbtn');
      // overflow + long names
      await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: true }), MANY); await page.waitForTimeout(300);
      report.layout[`many-${tag}`] = await layout(page);
      await shot(page, `card-overflow-${tag}.png`, '15 items: 11 slots + "ดูอีก 4 รายการ"');
      await page.click('#victory .lmore'); await page.waitForTimeout(200);
      report.layout[`all-${tag}`] = await layout(page);
      await shot(page, `card-overflow-list-${tag}.png`, 'the full list (scrolls inside, 44 px close); the totals stay pinned');
      // waiting / unknown / reject / final
      await page.evaluate(() => window.__synesQA.lootFixture(null, { offline: false, pending: true })); await page.waitForTimeout(200);
      report.layout[`waiting-${tag}`] = await layout(page);
      await shot(page, `card-waiting-${tag}.png`, 'waiting for the result: "กำลังตรวจของ…", no guessed picture');
      await page.evaluate(() => window.__synesQA.lootFixture({ error: 'network' }, { offline: false })); await page.waitForTimeout(200);
      report.layout[`unknown-${tag}`] = await layout(page);
      await shot(page, `card-unknown-${tag}.png`, 'no answer: "ยังไม่ทราบผล · ตรวจอีกครั้ง" (same run id), never "received" / "not received"');
      await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: false }), REJECT); await page.click('#victory .lwhy'); await page.waitForTimeout(200);
      report.layout[`reject-${tag}`] = await layout(page);
      await shot(page, `card-reject-${tag}.png`, 'server error (HTTP, no closed result): "ตรวจผลไม่ผ่าน · ดูเหตุผล" (opened) + "ยังไม่ทราบผล · ตรวจอีกครั้ง"; no "ไม่ได้รับของ"');
      await page.evaluate((res) => window.__synesQA.lootFixture(res, { offline: false }), FINAL); await page.click('#victory .lwhy'); await page.waitForTimeout(200);
      report.layout[`final-${tag}`] = await layout(page);
      await shot(page, `card-final-${tag}.png`, 'the server closed the run with nothing (expired): "ตรวจผลไม่ผ่าน · ดูเหตุผล" (opened) + "ไม่ได้รับของ", no re-check');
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
const verified = ['mixed', 'picked', 'selected', 'many', 'all'];
const bad = Object.entries(report.layout).filter(([k, v]) => v.smallTaps.length || v.itemsOverButtons || v.figOverGrid || v.bagOverCamp || v.bagOverAnyCardButton || v.bagOverTaps.length || v.safe?.outside.length || !v.pinOk
  || (k.startsWith('selected') && (!v.selected || v.selected.underStatButton || v.selected.overOtherSlot)) || (k.startsWith('picked') && (!v.panel || v.panel.nameCut))
  || (verified.some((p) => k.startsWith(p)) && !/เข้ากระเป๋า|ปลายทาง/.test(v.pin.map((p) => p.text).join(' '))));
console.log(report.errors.length ? 'page errors: ' + report.errors.length : 'no page errors', bad.length ? 'LAYOUT ISSUES: ' + bad.map(([k]) => k).join(', ') : 'layout ok', 'composite', JSON.stringify(report.composite));
// --hud02: every interaction of every case must have worked (a scroll that was not needed counts as fine)
const broken = Object.entries(report.interactions).flatMap(([tag, ia]) => Object.entries(ia).filter(([, v]) => v === false || (v && typeof v === 'object' && (v.found === false || (v.needed && (!v.swipedPx || !v.lastLineReachable))))).map(([k]) => `${tag}:${k}`));
if (HUD02) console.log(Object.keys(report.interactions).length === 4 && !broken.length ? 'interactions ok (4 cases)' : `INTERACTIONS: ${Object.keys(report.interactions).length} cases, failed: ${broken.join(', ') || '-'}`);
stopWatchdog();
process.exitCode = report.errors.length || bad.length || broken.length || (HUD02 && Object.keys(report.interactions).length !== 4) ? 1 : 0;
