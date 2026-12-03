// Offline renders of the sound lane (src/sound/laneRender.ts) in a headless Edge page served by the Vite dev server:
// every shatter sound alone, 20 s of each stage's ambience (the real SoundLane stepped tick by tick), the boss scene in stems
// (all / warns / the rest) and the worst pile-up moment with and without the duck. wav files -> evidenceDir, numbers -> docsDir.
// usage: node tools/qa/soundLaneRender.mjs [devServerUrl] [docsDir] [evidenceDir]   (Vite dev server, e.g. npx vite --port 8111)
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:8111', docs = process.argv[3] || 'docs/qa/sound-lane', ev = process.argv[4] || 'C:/SYNES_ASSETS/review/sound-lane-2026-12-04';
for (const d of [docs, ev + '/rocks', ev + '/ambience', ev + '/mix']) fs.mkdirSync(d, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(base + '/?nokit=1&amb=0&rocksfx=0'); await p.waitForTimeout(1500);
const run = (fn) => p.evaluate(async (f) => { const m = await import('/src/sound/laneRender.ts'); return m[f](); }, fn);
const save = (dir, id, b64) => fs.writeFileSync(`${ev}/${dir}/${id}.wav`, Buffer.from(b64, 'base64'));
const t0 = Date.now();
const rocks = (await run('renderRocks')).map(({ wav, ...m }) => { save('rocks', m.id, wav); return m; });
const scenes = (await run('renderScenes')).map(({ wav, ...m }) => { save('ambience', m.id, wav); return m; });
const { wavMix, wavWarn, wavRest, ...warnMix } = await run('renderWarnMix');
save('mix', 'boss_scene_all', wavMix); save('mix', 'boss_scene_warns_only', wavWarn); save('mix', 'boss_scene_without_warns', wavRest);
const pile = await run('renderPileUp');
for (const k of Object.keys(pile)) { save('mix', `pileup_${k}`, pile[k].wavMix); delete pile[k].wavMix; }
const out = { when: new Date().toISOString(), renderMs: Date.now() - t0, sampleRate: 44100, masterGain: 0.5, note: 'headless PC render (OfflineAudioContext), game master 0.5 + master limiter; not a phone result; no human listening yet',
  rocks, scenes, warnMix, pileUp: pile, pageErrors: errs };
fs.writeFileSync(`${docs}/metrics.json`, JSON.stringify(out, null, 1));
console.log(rocks.map((r) => `${r.id.padEnd(20)} size ${String(r.size).padEnd(5)} ${String(r.durationS).padStart(5)}s peak ${String(r.peakDbFS).padStart(7)} rms ${String(r.rmsDbFS).padStart(7)} voices ${r.voices} dropped ${r.dropped}`).join('\n'));
console.log(scenes.map((s) => `${s.id.padEnd(20)} peak ${s.peakDbFS} rms ${s.rmsDbFS} per-s ${s.rmsPerSecondDbFS.join(' ')} sprinkles ${JSON.stringify(s.sprinkles)} rocks ${s.rocks} dust ${s.dust} ducks ${s.ducks} live ${s.laneStats?.liveNodes}`).join('\n'));
console.log('warn windows', JSON.stringify(warnMix.windows), '\nmix', JSON.stringify(warnMix.mix), 'warns', JSON.stringify(warnMix.warnOnly), 'rest', JSON.stringify(warnMix.rest));
console.log('pile-up', JSON.stringify(pile), '\nerrors', errs);
await b.close();
