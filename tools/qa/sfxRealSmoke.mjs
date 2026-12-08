// Live smoke of the real combat sounds in a private build (headless Edge, autoplay allowed).
//  1. load order (tap flow): no /sfx/ request before the start button is ready; the files come right after; decoded after the tap
//  2. bot fights (?bot=1&botskills=1): real sounds play, sfx.realCombat is on (the synth combat sounds stand down), the credit line changes
//  3. ?sfx=synth: nothing fetched, the old sounds
// usage: node tools/qa/sfxRealSmoke.mjs [baseUrl] [outJson]
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8113', outFile = process.argv[3] || 'docs/qa/sfx-real/smoke.json';
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: [...LAUNCH_ARGS, '--autoplay-policy=no-user-gesture-required'] });
const out = { when: new Date().toISOString(), base, note: 'headless Edge on the PC, autoplay allowed by flag; a bot plays (not a person); not a phone; nothing listened to', loadOrder: null, fights: [] };
const page = async (pick) => {
  const ctx = await b.newContext({ viewport: { width: 960, height: 540 } }), p = await ctx.newPage(), errs = [], t0 = Date.now(), sfxReq = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error' && !/api\/health|Failed to load resource/.test(m.text())) errs.push(m.text()); });
  p.on('request', (r) => { if (r.url().includes('/sfx/')) sfxReq.push(Date.now() - t0); });
  await ctx.addInitScript((id) => { try { localStorage.setItem('synes.player', id); } catch { /* */ } }, pick);
  // the exact moment the start button becomes ready (page clock), to set against the browser's own timing of each /sfx/ request
  await ctx.addInitScript(() => { const mo = new MutationObserver(() => { const x = document.querySelector('#btn-start'); if (x && !x.disabled && /เริ่ม/.test(x.textContent ?? '') && !window.__readyAt) window.__readyAt = performance.now(); }); addEventListener('DOMContentLoaded', () => mo.observe(document.body, { subtree: true, attributes: true, childList: true, characterData: true })); });
  return { ctx, p, errs, t0, sfxReq };
};
const report = (p) => p.evaluate(() => ({ real: window.__soundLane?.report().real, credit: document.querySelector('#credit-sound')?.textContent, tick: window.__synes?.world?.tick }));

{ // 1. load order
  const { ctx, p, errs, t0, sfxReq } = await page('knight');
  await p.goto(`${base}/?offline&q=low&seed=5&hub=0`); // (DES-050: the old start, not the town)
  await p.waitForFunction(() => { const x = document.querySelector('#btn-start'); return !!x && !x.disabled && /เริ่ม/.test(x.textContent ?? ''); }, null, { timeout: 90000 });
  const readyAt = Date.now() - t0; await p.waitForTimeout(2000);
  const beforeTap = await report(p);
  const timing = await p.evaluate(() => ({ readyAt: window.__readyAt ?? null, sfxStarts: performance.getEntriesByType('resource').filter((r) => r.name.includes('/sfx/')).map((r) => +r.startTime.toFixed(1)) }));
  await p.click('#btn-start'); await p.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 90000 }); await p.waitForTimeout(2500);
  out.loadOrder = { pageClock: { buttonReadyAt: timing.readyAt, firstSfxRequestAt: Math.min(...timing.sfxStarts), gapMs: +(Math.min(...timing.sfxStarts) - (timing.readyAt ?? 0)).toFixed(1), requestsMoreThan5msBeforeReady: timing.sfxStarts.filter((t) => timing.readyAt === null || t < timing.readyAt - 5).length, note: 'the button is enabled and the prefetch starts in the same task (main.ts); the observer fires just after it, so a gap of a few ms either way is the same moment' }, startButtonSeenByPollMs: readyAt, sfxRequestsMs: sfxReq, stateBeforeTap: beforeTap.real?.state, bytes: beforeTap.real?.bytes, afterTap: await report(p), pageErrors: errs };
  console.log('load order', JSON.stringify(out.loadOrder)); await ctx.close();
}
for (const [name, q, pick] of [['knight-stage1-boss', 'start=boss', 'knight'], ['mage-stage1', '', 'mage'], ['barbarian-frost', 'stage=2', 'barbarian'], ['synth-switch', 'sfx=synth&start=boss', 'knight']]) {
  const { ctx, p, errs, sfxReq } = await page(pick);
  await p.goto(`${base}/?offline&autostart&bot=1&botskills=1&q=low&seed=5&${q}`);
  await p.waitForFunction(() => window.__synes?.state === 'playing' && window.__soundLane, null, { timeout: 90000 });
  await p.waitForTimeout(20000);
  out.fights.push({ name, query: q, pick, sfxRequests: sfxReq.length, ...(await report(p)), pageErrors: errs });
  console.log(name, JSON.stringify(out.fights.at(-1))); await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await b.close();
