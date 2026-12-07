// DES-046 §7.3: the warning cue against the music map + the added loops (src/sound/eveningRender.ts) in headless Edge on the Vite dev
// server, which must be started with SYNES_SFX_DIR = a set carrying the loops (C:/SYNES_ASSETS/sfx/real-v03-cc0-amb). Numbers -> docsDir.
// usage: node tools/qa/eveningRender.mjs [devServerUrl] [out.json]
import { chromium } from './pw.mjs';
import fs from 'node:fs'; import path from 'node:path';
const base = process.argv[2] || 'http://127.0.0.1:8137', outFile = process.argv[3] || 'docs/qa/evening-2026-12-07/audio.json';
fs.mkdirSync(path.dirname(outFile), { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?nokit=1&amb=0&rocksfx=0&sfx=synth'); await p.waitForTimeout(1500);
const res = await p.evaluate(async () => { const m = await import('/src/sound/eveningRender.ts'); return m.renderEvening(); });
fs.writeFileSync(outFile, JSON.stringify({ when: new Date().toISOString(), note: 'headless PC render (OfflineAudioContext 44.1 kHz), game master 0.5 + limiter; not a phone; nobody has listened yet', res, pageErrors: errs }, null, 1));
for (const [k, v] of Object.entries(res)) console.log(k.padEnd(16), 'min warn over rest 2-5 kHz', String(v.minWarnOverRestDb).padStart(7), 'dB', v.rms100 ? 'rms100 ' + JSON.stringify(v.rms100) : '');
console.log('errors', errs);
await b.close();
