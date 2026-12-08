// Before / after renders of the real combat sounds and the optional music (src/sound/realRender.ts) in headless Edge on the Vite dev
// server, which must be started with SYNES_SFX_DIR (the files live outside the repo). wav -> evidenceDir (outside the repo), numbers -> docsDir.
// usage: node tools/qa/sfxRealRender.mjs [devServerUrl] [docsDir] [evidenceDir]
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8114', docs = process.argv[3] || 'docs/qa/sfx-real', ev = process.argv[4] || 'C:/SYNES_ASSETS/review/sfx-real-2026-12-05';
for (const d of [docs, ev + '/solo', ev + '/fight', ev + '/music']) fs.mkdirSync(d, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?nokit=1&amb=0&rocksfx=0&sfx=synth'); await p.waitForTimeout(1500);
const run = (fn) => p.evaluate(async (f) => { const m = await import('/src/sound/realRender.ts'); return m[f](); }, fn);
const save = (dir, id, b64) => fs.writeFileSync(`${ev}/${dir}/${id}.wav`, Buffer.from(b64, 'base64'));
const solo = (await run('renderRealSolo')).map(({ wav, ...m }) => { save('solo', m.id, wav); return m; });
const fight = await run('renderSfxReal');
for (const k of Object.keys(fight)) { save('fight', `fight_${k}`, fight[k].wavAll); delete fight[k].wavAll; }
const music = (await run('renderMusic')).map(({ wav, ...m }) => { save('music', `music_${m.id}_with_bed`, wav); return m; });
fs.writeFileSync(`${docs}/metrics.json`, JSON.stringify({ when: new Date().toISOString(), note: 'headless PC render (OfflineAudioContext 44.1 kHz), game master 0.5 + limiter; not a phone; nobody has listened yet', solo, fight, music, pageErrors: errs }, null, 1));
console.log(solo.map((s) => `${s.id.padEnd(10)} x${s.variants} peak ${String(s.peakDbFS).padStart(7)} rms ${String(s.rmsDbFS).padStart(7)}`).join('\n'));
for (const k of Object.keys(fight)) {
  console.log(`== ${k}: all ${JSON.stringify(fight[k].all)} warn-during-ult ${JSON.stringify(fight[k].warnDuringUlt ?? null)} warn-during-combo ${JSON.stringify(fight[k].warnDuringCombo ?? null)}`);
  console.log(fight[k].segments.map((s) => `  ${s.name.padEnd(14)} peak ${String(s.peakDbFS).padStart(7)} rms ${String(s.rmsDbFS).padStart(7)}`).join('\n'));
}
console.log(music.map((m) => `music ${m.id.padEnd(9)} with bed ${JSON.stringify(m.withBed)} bed ${JSON.stringify(m.bedOnly)} music ${JSON.stringify(m.musicOnly)}`).join('\n'));
console.log('errors', errs);
await b.close();
