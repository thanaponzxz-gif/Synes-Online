// Live check: boots the game with ?sfx=v2 (bot, boss start, bot uses skills), counts v2 calls and console errors; also the flag-off path.
import { chromium } from './pw.mjs';
const base = process.argv[2] || 'http://127.0.0.1:5304';
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
for (const flag of ['', '&sfx=v2']) {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } }); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.type() + ': ' + m.text()); });
  await p.goto(`${base}/?bot=1&botskills=1&autostart=1&start=boss${flag}`); await p.waitForTimeout(20000);
  const r = await p.evaluate(() => ({ v2: !!window.__sfxV2, stats: window.__sfxV2?.stats ?? null }));
  console.log(flag || '(flag off)', JSON.stringify(r), 'errors:', JSON.stringify(errs.filter((e) => !e.includes('404'))));
  await p.close();
}
// lab: synthetic presentation hooks (S4), warn+player overlap buttons (S2), live reverb switch (S5), all three warn mixes load without errors
for (const q of ['', '&warnmix=1', '&warnmix=2', '&warnmix=r1', '&reverb=short', '&reverb=dry']) {
  const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(`${base}/?sfxlab=1&nokit=1${q}`); await p.waitForFunction(() => window.__sfxLab); await p.getByRole('button', { name: 'ปิดแล็บ' }).waitFor();
  await p.getByRole('button', { name: 'warn เบา' }).first().click(); // unlocks audio
  for (const n of ['ult anticipation', 'ult peak', 'meteor anticipation', 'boss intro start', 'boss intro peak', 'boss phase shift', 'victory start', 'victory peak']) await p.getByRole('button', { name: n, exact: true }).click();
  for (const n of ['atk3 + warn เบา', 'ultimate + warn หนัก', 'meteorA + warn เบา']) await p.getByRole('button', { name: n, exact: true }).click();
  await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ stats: window.__sfxLab.v2.stats }));
  console.log('lab', q || '(default)', JSON.stringify(r.stats), 'errors:', JSON.stringify(errs));
  await p.close();
}
await b.close();
