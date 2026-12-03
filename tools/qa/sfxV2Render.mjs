// Offline render of every SFX v2 sound (Playwright + Edge, OfflineAudioContext inside ?sfxlab=1) -> wav + png (evidence dir) + metrics json (docs dir).
// usage: node tools/qa/sfxV2Render.mjs [baseUrl] [docsDir] [evidenceDir] ; needs Playwright (see tools/qa/pw.mjs)
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:5304', docs = process.argv[3] || 'docs/qa/w2-f-audio-r2', ev = process.argv[4] || 'C:/SYNES_ASSETS/review/req020-r2/D-audio';
fs.mkdirSync(docs, { recursive: true }); fs.mkdirSync(ev + '/wav_sounds', { recursive: true }); fs.mkdirSync(ev + '/png', { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?sfxlab=1&nokit=1'); await p.waitForFunction(() => window.__sfxLab, null, { timeout: 30000 });
const r = await p.evaluate(() => window.__sfxLab.renderAll());
const warnPeak = r.legacy.find((l) => l.id === 'legacy_warn_light').peakDbFS;
const sounds = r.sounds.map((s) => {
  fs.writeFileSync(`${ev}/wav_sounds/${s.id}.wav`, Buffer.from(s.wav, 'base64')); fs.writeFileSync(`${ev}/png/${s.id}.png`, Buffer.from(s.png.split(',')[1], 'base64'));
  const { wav, png, ...m } = s; return { ...m, vsLegacyWarnPeakDb: +(m.peakDbFS - warnPeak).toFixed(2), r1VsLegacyWarnPeakDb: +(m.r1PeakDbFS - warnPeak).toFixed(2) };
});
fs.writeFileSync(`${docs}/metrics.json`, JSON.stringify({ ...r, sounds, legacyWarnPeakDbFS: warnPeak, pageErrors: errs, note: 'headless PC render (OfflineAudioContext, mono 22.05 kHz, master 0.5); not a mobile result; no human listening' }, null, 1));
console.log(sounds.map((s) => `${s.id.padEnd(11)} g${String(s.gain).padEnd(4)} ${String(s.durationS).padStart(5)}s peak ${String(s.peakDbFS).padStart(6)} (r1 ${String(s.r1PeakDbFS).padStart(6)}) rms ${String(s.rmsDbFS).padStart(6)} (r1 ${String(s.r1RmsDbFS).padStart(6)}) vsWarn ${s.vsLegacyWarnPeakDb} conc ${s.peakConcurrent}`).join('\n'));
console.log(r.legacy.map((l) => `${l.id} peak ${l.peakDbFS} rms ${l.rmsDbFS}`).join('\n'), '\nerrors', errs);
await b.close();
