// Boss-warning audibility (team A REVIEW-teamA-2026-12-08-boss-warn-audio §4): src/sound/warnRender.ts in headless Edge on the Vite dev
// server started with SYNES_SFX_DIR = the set to test. usage: node tools/qa/warnRender.mjs [devServerUrl] [out.json] [placeId,... or ''] [wavDir]
import { chromium } from './pw.mjs';
import fs from 'node:fs'; import path from 'node:path';
const base = process.argv[2] || 'http://127.0.0.1:8152', outFile = process.argv[3] || 'docs/qa/boss-warn-audio/run.json', only = process.argv[4] ? process.argv[4].split(',') : undefined, wavDir = process.argv[5];
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?nokit=1&amb=0&rocksfx=0&sfx=synth'); await p.waitForTimeout(1500);
const t0 = Date.now();
const { res, wavs } = await p.evaluate(async ([o, w]) => { const m = await import('/src/sound/warnRender.ts'); return m.renderWarnAudibility(o, w); }, [only, !!wavDir && /^(after-|before-evening-amb)/.test(path.basename(outFile))]); // wav evidence for the after runs and the evening report's baseline only
if (wavDir && wavs && Object.keys(wavs).length) { fs.mkdirSync(wavDir, { recursive: true }); for (const [k, v] of Object.entries(wavs)) fs.writeFileSync(path.join(wavDir, k + '.wav'), Buffer.from(v, 'base64')); }
const set = await p.evaluate(async () => (await (await fetch('/sfx/manifest.json')).json()).version).catch(() => '?');
fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), set, note: 'headless PC render (OfflineAudioContext 44.1 kHz), game master 0.5 + limiter; not a phone; nobody has listened yet', res, pageErrors: errs }, null, 1));
const f = (x) => String(x).padStart(6);
for (const [pl, row] of Object.entries(res)) {
  for (const [k, v] of Object.entries(row)) {
    if (k === 'order') { console.log(`${pl.padEnd(15)} order rel. to the quieter warn: ${JSON.stringify(v.rel)} skills ${JSON.stringify(v.skills)}`); continue; }
    const m = v.min;
    console.log(`${pl.padEnd(15)} ${k.padEnd(14)} min 2-5k ${f(m.band2to5k.band2to5k)} (${m.band2to5k.cue}) 200-700 ${f(m.band200to700.band200to700)} (${m.band200to700.cue}) fft ${f(m.fft2to5k)}/${f(m.fft200to700)} stress ${f(v.stress?.band2to5k)}/${f(v.stress?.band200to700)} dBTP ${f(v.mixTruePeakDbTP)} voices ${v.voices.oneShotMax}/${v.voices.bedMax} drop ${v.voices.dropped} late ${v.warnLateMsMax}ms`);
  }
}
console.log('set', set, 'seconds', Math.round((Date.now() - t0) / 1000), 'errors', errs);
await b.close();
