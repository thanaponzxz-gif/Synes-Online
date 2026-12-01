// Stills, key-frame strips, layer breakdowns and clips of the VFX research page (REQ-016).
//   node tools/exp/vfx-research/capture.mjs <outDir> [base] [--clips] [--only=slash,bless,bloom] [--styles=1,2,3|4]
//   style 4 = pvfx.html (PVFX Foundry sheets; serve.mjs must be started with the extracted pack as its texture folder)
// One browser, one page at a time (this machine has gone down under parallel load before).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '../../qa/pw.mjs';

const out = process.argv[2] || 'tools/qa/out/vfx-research';
const base = process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : 'http://127.0.0.1:8791';
const clips = process.argv.includes('--clips');
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const STYLES = ((process.argv.find((a) => a.startsWith('--styles=')) || '--styles=1,2,3').slice(9)).split(',').map(Number);
const W = 960, Hh = 540, FPS = 30;
const KEYS = { slash: [0.2, 0.46, 0.56, 0.7, 1.1], bless: [0.3, 0.75, 1.2, 1.7, 2.4], bloom: [0.8, 1.9, 2.3, 2.6, 3.6] };
const PEAK = { slash: 0.56, bless: 1.4, bloom: 1.92 };
fs.mkdirSync(out, { recursive: true });

const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const page = await browser.newPage({ viewport: { width: W, height: Hh }, deviceScaleFactor: 1 });
const errors = []; page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const save = (name, dataUrl) => fs.writeFileSync(path.join(out, name), Buffer.from(dataUrl.split(',')[1], 'base64'));
const stats = [];

for (const fx of ['slash', 'bless', 'bloom']) {
  if (only.length && !only.includes(fx)) continue;
  for (const style of STYLES) {
    await page.goto(style === 4 ? `${base}/pvfx.html?fx=${fx}` : `${base}/?fx=${fx}&style=${style}&clean=1`);
    await page.waitForFunction('window.vfxReady === true', null, { timeout: 30000 });
    await page.evaluate(() => window.vfx.pause());
    // key-frame strip: 5 moments side by side at half size
    save(`${fx}-style${style}-keys.png`, await page.evaluate(({ keys }) => {
      const c = document.createElement('canvas'), w = 384, h = 216; c.width = w * keys.length; c.height = h; const g = c.getContext('2d');
      keys.forEach((t, i) => { window.vfx.renderAt(t); g.drawImage(window.vfx.canvas, i * w, 0, w, h); g.fillStyle = '#cfeeea'; g.font = '13px system-ui'; g.fillText(`t = ${t.toFixed(2)} s`, i * w + 8, h - 8); });
      return c.toDataURL('image/png');
    }, { keys: KEYS[fx] }));
    // peak still, full size + draw-call count at the peak
    const st = await page.evaluate((t) => { window.vfx.renderAt(t); const i = window.vfx.info(); return { ...i, png: window.vfx.canvas.toDataURL('image/png') }; }, PEAK[fx]);
    save(`${fx}-style${style}-peak.png`, st.png); delete st.png; stats.push(st);
    // layer breakdown (one layer alone per cell, then all)
    save(`${fx}-style${style}-layers.png`, await page.evaluate((t) => {
      const names = [...window.vfx.layers, null], c = document.createElement('canvas'), w = 320, h = 180; c.width = w * names.length; c.height = h; const g = c.getContext('2d');
      names.forEach((n, i) => { window.vfx.solo(n); window.vfx.renderAt(t); g.drawImage(window.vfx.canvas, i * w, 0, w, h); g.fillStyle = '#cfeeea'; g.font = '13px system-ui'; g.fillText(n || 'all layers', i * w + 8, 16); });
      window.vfx.solo(null); return c.toDataURL('image/png');
    }, PEAK[fx]));
    if (clips) {
      // one loop, frame by frame; MediaRecorder stamps frames by wall clock, so each frame waits 1/FPS
      const webm = await page.evaluate(async ({ FPS }) => {
        const stream = window.vfx.canvas.captureStream(0), track = stream.getVideoTracks()[0];
        const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 1_600_000 }), parts = [];
        rec.ondataavailable = (e) => parts.push(e.data);
        const done = new Promise((r) => (rec.onstop = r)); rec.start();
        const n = Math.ceil((window.vfx.L + 0.3) * FPS), t0 = performance.now();
        for (let i = 0; i < n; i++) { window.vfx.renderAt(Math.min(window.vfx.L, i / FPS)); track.requestFrame(); const due = t0 + (i + 1) * 1000 / FPS; await new Promise((r) => setTimeout(r, Math.max(0, due - performance.now()))); }
        rec.stop(); await done;
        const buf = new Uint8Array(await new Blob(parts).arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
        return 'data:video/webm;base64,' + btoa(s);
      }, { FPS });
      save(`${fx}-style${style}.webm`, webm);
    }
    console.log(fx, 'style', style, 'calls', st.calls, 'tris', st.triangles);
  }
}
const gl = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl2'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; });
fs.writeFileSync(path.join(out, STYLES.includes(4) ? 'stats-style4.json' : 'stats.json'), JSON.stringify({ viewport: [W, Hh], renderer: gl, userAgent: await page.evaluate(() => navigator.userAgent), stats, errors }, null, 1));
await browser.close();
console.log('errors:', errors.length ? errors : 'none');
