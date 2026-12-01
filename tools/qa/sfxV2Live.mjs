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
await b.close();
