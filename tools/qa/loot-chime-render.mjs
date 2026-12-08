// DES-048 §6 + team A review 2026-12-08 item 9: the loot chime against the warning sounds, measured (src/sound/lootChimeRender.ts) in
// headless Edge on the Vite dev server, which must be started with SYNES_SFX_DIR (the sound files live outside the repo).
// usage: node tools/qa/loot-chime-render.mjs [devServerUrl] [outJson]
import { chromium } from './pw.mjs';
import fs from 'node:fs';
import path from 'node:path';
const base = process.argv[2] || 'http://127.0.0.1:8139', out = process.argv[3] || 'qa-output/loot-chime.json';
const b = await chromium.launch({ channel: 'msedge', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + '/?nokit=1&amb=0&rocksfx=0'); await p.waitForTimeout(1500);
const res = await p.evaluate(async () => { const m = await import('/src/sound/lootChimeRender.ts'); return m.renderLootChime(); });
res.pageErrors = errs; res.when = new Date().toISOString();
fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(res, null, 1));
console.log(`warn rms100 light ${res.warnRms100DbFS.light} heavy ${res.warnRms100DbFS.heavy} dBFS`);
for (const t of res.tiers) console.log(`tier ${t.tier}: peak ${t.peakDbFS} rms100 ${t.rms100DbFS} (${t.underQuietestWarnDb} dB under the quieter warn) ducked ${t.duckedRms100DbFS} (-${t.duckDb} dB)`);
console.log('pass', JSON.stringify(res.pass), 'errors', errs.length);
await b.close();
process.exitCode = Object.values(res.pass).every(Boolean) && !errs.length ? 0 : 1;
