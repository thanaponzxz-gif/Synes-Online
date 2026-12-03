// DES-037 slice 1 proof shots at 844x390 (Bold Toon vault, bag button, kill note, result card items, enhancement, mailbox).
//   node tools/qa/loot-shots.mjs <buildDir> [outDir]
// Runs the REAL server (server/index.ts) in this process with a MEMORY loot service (nothing persistent, 127.0.0.1 only) over the built
// client, and the browser plays stage 1 with the test bot (?bot=1&qafreeze, stepped tick by tick). Stepping is faster than real time, so
// only the server's clock is moved forward by the ticks stepped (the replay's real-time check then sees a normal-speed run); the sim,
// the rolls and the items are the real ones. Scene B starts the second player with a bag already full (24 weapons written into the
// journal) to show the mailbox. LIMITS: Chromium/Edge + SwiftShader (software GPU), not a real phone.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';

const build = path.resolve(process.argv[2] || 'dist');
const out = path.resolve(process.argv[3] || 'docs/qa/des037');
fs.mkdirSync(out, { recursive: true });
process.env.SYNES_STATIC = build;
const { makeServer } = await import('../../server/index.ts');
const { LootService, MemoryJournal } = await import('../../server/loot/service.ts');
const { tuningHash, NINJA_RULESET } = await import('../../shared/sim/ruleset.ts');

const SECRET = crypto.randomBytes(32).toString('hex');
class Journal extends MemoryJournal { secret() { return SECRET; } }
const TOKEN_A = 'qa_loot_player_a_0001', TOKEN_B = 'qa_loot_player_b_0002';
const pidOf = (t) => 'p' + crypto.createHmac('sha256', SECRET).update('pid|' + t).digest('hex').slice(0, 32);
const j = new Journal();
{ // scene B: a bag already full of 24 common knight weapons (as a closed run in the journal), so the run's items go to the mailbox
  const pid = pidOf(TOKEN_B);
  j.recs.push({ t: 'open', pid, runId: 'qa-fill', seed: 1, variant: { dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' }, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET), classId: 'knight', loadout: { weapon: null }, starter: true, at: 0 });
  j.recs.push({ t: 'close', pid, runId: 'qa-fill', at: 0, verified: true, reward: { rank: 'C', gold: 0, exp: 0 }, items: Array.from({ length: 24 }, () => ({ k: 'wpn', classId: 'knight', rarity: 'common' })) });
}
let offset = 0; const now = () => Date.now() + offset;
const svc = new LootService(j, { now, minFreeBytes: 0 });
const srv = makeServer({ loot: svc, now, rateMax: 100000 });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: LAUNCH_ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { build, base: 'in-process server, memory loot', shots: [], notes: [] };

async function newPage(token) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
  await ctx.addInitScript((t) => { try { localStorage.setItem('synes.token', t); localStorage.setItem('synes.player', 'knight'); } catch {} }, token);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.notes.push('pageerror: ' + e.message));
  return page;
}
const shot = async (page, name, note) => { const f = path.join(out, name); await page.screenshot({ path: f }); report.shots.push({ name, note }); console.log('shot', name); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** step the frozen sim n ticks (bot inputs) and move the server's clock by the same game time */
async function step(page, n) { const done = await page.evaluate((k) => window.__synesQA.stepTicks(k), n); offset += Math.ceil((done * 1000) / 30) + 50; return done; }
async function stepUntil(page, pred, max = 30 * 60 * 8, chunk = 30) {
  for (let t = 0; t < max; t += chunk) { if (await page.evaluate(pred)) return true; await step(page, chunk); }
  return page.evaluate(pred);
}
const rect = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] : null; }, sel);

// ---------------------------------------------------------------- scene A: the first loop from an empty vault
const a = await newPage(TOKEN_A);
await a.goto(base + '/?q=low');
await a.waitForFunction(() => !document.querySelector('#btn-start').disabled, null, { timeout: 120000 });
await a.waitForFunction(() => !document.querySelector('#btn-bag').classList.contains('hidden'), null, { timeout: 20000 });
await shot(a, 'loot-01-title-bag.png', 'title card with the bag button at (788,62,44,44): ' + JSON.stringify(await rect(a, '#btn-bag')));
await a.click('#btn-bag'); await wait(600);
await shot(a, 'loot-02-vault-empty.png', 'vault page before any run (memory store note in the purse)');
await a.click('#vault .v-back');
await a.goto(base + '/?q=low&bot=1&qafreeze');
await a.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
report.notes.push('run A loot: ' + JSON.stringify(await a.evaluate(() => ({ chip: document.querySelector('#net-chip').textContent, pct: window.__synes.world.weaponPct }))));
await stepUntil(a, () => window.__synes.world.actors.filter((x) => x.kind !== 'player' && !x.alive).length >= 1);
await a.evaluate(() => window.__synesQA.stepTicks(1)); await wait(250);
await shot(a, 'loot-03-run-kill-note.png', 'kill note (300,140,308,44) right after the first kill: ' + JSON.stringify(await rect(a, '#loot-toast')) + ' shown=' + await a.evaluate(() => document.querySelector('#loot-toast').classList.contains('show')));
await a.click('#btn-bag', { force: true }); await wait(200);
await shot(a, 'loot-04-run-bag-blocked.png', 'bag button during the run: only the banner "ดูคลังหลังจบรัน"');
const won = await stepUntil(a, () => window.__synes.world.victory, 30 * 60 * 8, 60);
report.notes.push('run A victory: ' + won + ' ticks ' + await a.evaluate(() => window.__synes.world.tick));
await a.waitForFunction(() => /บันทึกผลแล้ว|ตรวจผลไม่ผ่าน|ไม่สำเร็จ/.test(document.querySelector('#victory .reward')?.textContent ?? ''), null, { timeout: 30000 });
await a.evaluate(() => document.querySelector('#victory .reward').scrollIntoView({ block: 'center' }));
await shot(a, 'loot-05-result-items.png', 'result card: items, bag count, weapon of the run, trial note: ' + await a.evaluate(() => document.querySelector('#victory .reward').textContent));
await a.click('#btn-bag'); await wait(700);
await shot(a, 'loot-06-bag.png', 'bag after the run (6 shards + 3 fragments + weapons)');
const wslot = await a.evaluate(() => { const b = [...document.querySelectorAll('#vault .v-slot')].findIndex((x) => /ดาบ/.test(x.textContent)); return b; });
if (wslot >= 0) { await a.click(`#vault .v-slot >> nth=${wslot}`); await wait(200); await shot(a, 'loot-07-bag-weapon.png', 'a dropped weapon selected: tier shape + name + number, wear / go to enhance'); }
await a.click('#vault .v-tabs button[data-tab="up"]'); await wait(200);
await a.click('#vault .v-list .v-row >> nth=0'); await wait(200);
await shot(a, 'loot-08-upgrade.png', 'enhance: worn starter common +0 -> +1, 3 shards + 20 gold, 100 %');
await a.click('#vault .v-a2'); await wait(150);
await shot(a, 'loot-09-upgrade-confirm.png', 'confirm once (the button asks again)');
await a.click('#vault .v-a2'); await a.waitForFunction(() => /สำเร็จ|พลาด/.test(document.querySelector('#vault .v-note').textContent), null, { timeout: 10000 });
await shot(a, 'loot-10-upgrade-done.png', 'enhanced: ' + await a.evaluate(() => document.querySelector('#vault .v-note').textContent));
await a.click('#vault .v-back');
await a.click('#victory .replay');
await a.waitForFunction(() => window.__synes?.state === 'playing' && /อาวุธ/.test(document.querySelector('#net-chip').textContent), null, { timeout: 60000 });
await step(a, 30);
await shot(a, 'loot-11-next-run-weapon.png', 'next run: ' + await a.evaluate(() => document.querySelector('#net-chip').textContent + ' · sim weaponPct ' + window.__synes.world.weaponPct));

// ---------------------------------------------------------------- scene B: full bag -> mailbox
const b = await newPage(TOKEN_B);
await b.goto(base + '/?q=low&bot=1&qafreeze');
await b.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
await stepUntil(b, () => window.__synes.world.victory, 30 * 60 * 8, 60);
await b.waitForFunction(() => /บันทึกผลแล้ว|ตรวจผลไม่ผ่าน/.test(document.querySelector('#victory .reward')?.textContent ?? ''), null, { timeout: 30000 });
await b.evaluate(() => document.querySelector('#victory .reward').scrollIntoView({ block: 'center' }));
await shot(b, 'loot-12-result-mailed.png', 'full bag: ' + await b.evaluate(() => document.querySelector('#victory .reward').textContent));
await b.click('#btn-bag'); await wait(700);
await b.click('#vault .v-tabs button[data-tab="mail"]'); await wait(200);
await b.click('#vault .v-list .v-row >> nth=0'); await wait(200);
await shot(b, 'loot-13-mail.png', 'mailbox: entries, total + page, claim / claim what fits');
await b.click('#vault .v-a2'); await b.waitForFunction(() => /รับแล้ว|ทำไม่ได้/.test(document.querySelector('#vault .v-note').textContent), null, { timeout: 10000 });
await shot(b, 'loot-14-mail-claim-fitting.png', 'claim what fits with a full bag: ' + await b.evaluate(() => document.querySelector('#vault .v-note').textContent));

// ---------------------------------------------------------------- scene C: "จบการสำรวจ" from the pause menu after 2 kills
const c = await newPage('qa_loot_player_c_0003');
await c.goto(base + '/?q=low&bot=1&qafreeze');
await c.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 120000 });
await stepUntil(c, () => window.__synes.world.actors.filter((x) => x.kind !== 'player' && !x.alive).length >= 2);
await c.click('#btn-pause'); await wait(300);
await c.evaluate(() => document.querySelector('#btn-endrun').scrollIntoView({ block: 'center' }));
await shot(c, 'loot-15-pause-endrun.png', 'pause menu: "จบการสำรวจ · รับของจากมอนที่กำจัดแล้ว" (farming runs only)');
await c.click('#btn-endrun');
await c.waitForFunction(() => /บันทึกผลแล้ว|ตรวจผลไม่ผ่าน/.test(document.querySelector('#victory .reward')?.textContent ?? ''), null, { timeout: 30000 });
await c.evaluate(() => document.querySelector('#victory .reward').scrollIntoView({ block: 'center' }));
await shot(c, 'loot-16-endrun-result.png', 'end of exploration: ' + await c.evaluate(() => document.querySelector('#victory h2').textContent + ' · ' + document.querySelector('#victory .reward').textContent));

fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.notes, null, 2));
await browser.close(); srv.close(); svc.close();
