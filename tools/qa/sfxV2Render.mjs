// Offline render of every SFX v2 sound (Playwright + Edge, OfflineAudioContext inside ?sfxlab=1) -> wav + png + metrics json.
// usage: node tools/qa/sfxV2Render.mjs [baseUrl] ; needs NODE_PATH to a Playwright install (see tools/qa/pw.mjs)
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:5304', out = 'docs/qa/w2-f-audio';
fs.mkdirSync(out + '/wav', { recursive: true }); fs.mkdirSync(out + '/png', { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?sfxlab=1&nokit=1'); await p.waitForFunction(() => window.__sfxLab, null, { timeout: 30000 });
const r = await p.evaluate(() => window.__sfxLab.renderAll());
const sounds = r.sounds.map((s) => {
  fs.writeFileSync(`${out}/wav/${s.id}.wav`, Buffer.from(s.wav, 'base64')); fs.writeFileSync(`${out}/png/${s.id}.png`, Buffer.from(s.png.split(',')[1], 'base64'));
  const { wav, png, ...m } = s; return m;
});
fs.writeFileSync(`${out}/metrics.json`, JSON.stringify({ ...r, sounds, pageErrors: errs, note: 'headless PC render (OfflineAudioContext, mono 22.05 kHz, master 0.5); not a mobile result' }, null, 1));
console.log(sounds.map((s) => `${s.id.padEnd(11)} ${String(s.durationS).padStart(5)}s peak ${s.peakDbFS} rms ${s.rmsDbFS} voices ${s.oscillators} conc ${s.peakConcurrent} ${s.wavBytes}B`).join('\n'));
console.log(r.legacy.map((l) => `${l.id} peak ${l.peakDbFS} rms ${l.rmsDbFS}`).join('\n'), '\nerrors', errs);
await b.close();
