// S2 + S5 evidence: overlap scenarios (warn + player sound) with warn-clarity metrics + paired WAV listening kit, and reverb variants (WAV + offline CPU cost).
// usage: node tools/qa/sfxV2Scenarios.mjs [baseUrl] [docsDir] [evidenceDir]   (dev server on 5304; Playwright via NODE_PATH, see pw.mjs)
import { chromium } from './pw.mjs';
import fs from 'node:fs';
const base = process.argv[2] || 'http://127.0.0.1:5304', docs = process.argv[3] || 'docs/qa/w2-f-audio-r2', ev = process.argv[4] || 'C:/SYNES_ASSETS/review/req020-r2/D-audio';
fs.mkdirSync(docs, { recursive: true });
const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.goto(base + '/?sfxlab=1&nokit=1'); await p.waitForFunction(() => window.__sfxLab, null, { timeout: 30000 });
const wr = (f, b64) => { fs.mkdirSync(f.replace(/\/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(f, Buffer.from(b64, 'base64')); };
const FILE = { none: '2_round1_no_duck', r1: '3_round1_with_duck', 0: '4_new_default_warnmix0', 1: '5_warnmix1_deeper_duck', 2: '6_warnmix2_carve' };
const focused = process.argv.includes('--des024');
const ids = focused ? ['meteorA', 'stun'] : ['atk3', 'crit3', 'skill1', 'skill2', 'skill3', 'ultimate', 'meteorA'], scen = [];
for (const id of ids) for (const heavy of [false, true]) {
  const r = await p.evaluate(([i, h]) => window.__sfxLab.renderScenario(i, h), [id, heavy]), dir = `${ev}/kit/${id}_warn_${heavy ? 'heavy' : 'light'}`;
  wr(`${dir}/1_warn_alone.wav`, r.warnWav); wr(`${dir}/0_player_alone_round1.wav`, r.soloWav);
  const cfgs = r.configs.map((c) => { wr(`${dir}/${FILE[c.id]}.wav`, c.mixWav); wr(`${dir}/player_only/${FILE[c.id]}_player_only.wav`, c.playerWav); const { mixWav, playerWav, ...m } = c; return m; });
  const { warnWav, soloWav, configs, ...meta } = r; scen.push({ ...meta, configs: cfgs });
}
fs.writeFileSync(`${docs}/scenarios.json`, JSON.stringify({ note: 'offline PC render 44.1 kHz mono, master 0.5; warn = legacy sfx.warn (not on the v2 bus); player loudest moment aligned to warn start + 0.1 s; telegraph 900 ms; band ratio = warn minus player energy in the warn band (dB, higher = warn clearer). Sound-level metrics only: NOT human listening.', scenarios: scen, pageErrors: errs }, null, 1));
if (focused) {
  for (const s of scen) console.log(s.id, s.heavy ? 'heavy' : 'light', JSON.stringify(s.configs.find(c => c.id === '0').des024Bands));
  console.log('page errors', errs.length); await b.close(); process.exit(errs.length ? 1 : 0);
}
const rv = await p.evaluate(() => window.__sfxLab.renderReverbVariants());
for (const r of rv) for (const m of ['long', 'short', 'dry']) wr(`${ev}/reverb/${m}/${r.id}.wav`, r[m].wav);
fs.writeFileSync(`${docs}/reverb-levels.json`, JSON.stringify(rv.map((r) => ({ id: r.id, ...Object.fromEntries(['long', 'short', 'dry'].map((m) => [m, { peakDbFS: r[m].peakDbFS, rmsDbFS: r[m].rmsDbFS }])) })), null, 1));
const bench = await p.evaluate(() => window.__sfxLab.reverbBench(7));
const gl = await p.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); const e = c?.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
fs.writeFileSync(`${docs}/reverb-bench.json`, JSON.stringify({ ...bench, headlessRenderer: gl, note: 'OfflineAudioContext render wall time on a desktop PC (headless Edge); a CPU proxy, NOT a phone result' }, null, 1));
console.log(JSON.stringify(bench, null, 1));
for (const s of scen) console.log(s.id.padEnd(8), s.heavy ? 'heavy' : 'light', s.configs.map((c) => `${c.id}:${c.warnToPlayerBandDb}/${c.warnToPlayerWorstFrameBandDb}`).join('  '));
console.log('errors', errs); await b.close();
