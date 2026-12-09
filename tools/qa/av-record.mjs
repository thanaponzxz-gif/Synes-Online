// Audio + video recorder for the game (REQ-020 r2, work package D): records the game canvas AND everything the game plays through WebAudio into one webm.
//   node tools/qa/av-record.mjs <url> <out.webm> <seconds> [--script botActions|<module.mjs>] [--viewport 844x390] [--fps 30] [--shot <still.png>]
// How: real GPU launch (no SwiftShader flags; --autoplay-policy=no-user-gesture-required) + an init script that patches AudioNode.prototype.connect so that
// every node wired to any AudioContext destination is ALSO wired to a MediaStreamDestination of that context; those streams are mixed in one extra recorder
// context. The canvas gives canvas.captureStream(fps). MediaRecorder writes vp9/vp8 + opus webm in the page and the bytes are copied to <out.webm>.
// The game's own audio path is not changed (the tap is an extra connection). OfflineAudioContexts are not tapped.
// --script botActions : built-in, no extra input (the URL's own ?bot=1 plays; the recorder only waits). --script <file.mjs> : default export async (page, { seconds }) => {} drives the page instead of waiting.
// Heavy job: run it through C:/SYNES_ASSETS/_locks/heavylock.mjs. Needs Playwright (NODE_PATH, see pw.mjs). Output JSON summary is printed and written next to the webm as <out>.json.
import { chromium } from './pw.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2), pos = [];
const opt = { script: 'botActions', viewport: '844x390', fps: 30, shot: '', reduced: '', ls: '' }; // --reduced 1: prefers-reduced-motion; --ls k=v,k=v: localStorage before the game loads
for (let i = 0; i < args.length; i++) { if (args[i].startsWith('--')) { opt[args[i].slice(2)] = args[++i]; } else pos.push(args[i]); }
const [url, out, secStr] = pos, seconds = +secStr;
if (!url || !out || !(seconds > 0)) { console.error('usage: node tools/qa/av-record.mjs <url> <out.webm> <seconds> [--script botActions|file.mjs] [--viewport 844x390] [--fps 30] [--shot still.png]'); process.exit(2); }
const [vw, vh] = String(opt.viewport).split('x').map(Number);

/** runs inside the page before any game script */
function initTap() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const st = (window.__avTap = { mixCtx: null, mixDest: null, contexts: 0, taps: 0, errors: [] });
  const mixOf = () => { if (!st.mixCtx) { st.mixCtx = new AC(); st.mixDest = st.mixCtx.createMediaStreamDestination(); st.mixCtx.resume().catch(() => {}); } return st; };
  const perCtx = new WeakMap(), origConnect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const r = origConnect.call(this, dest, ...rest);
    try {
      if (typeof AudioDestinationNode !== 'undefined' && dest instanceof AudioDestinationNode && !(dest.context instanceof OfflineAudioContext) && dest.context !== st.mixCtx) {
        const m = mixOf(); let tap = perCtx.get(dest.context);
        if (!tap) { tap = dest.context.createMediaStreamDestination(); perCtx.set(dest.context, tap); m.mixCtx.createMediaStreamSource(tap.stream).connect(m.mixDest); st.contexts++; }
        origConnect.call(this, tap); st.taps++;
      }
    } catch (e) { st.errors.push(String(e)); }
    return r;
  };
  // recorder API used by the node side
  let mr = null, chunks = [], blob = null;
  window.__avStart = (fps) => {
    const cvs = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height), cv = cvs[0]; if (!cv) throw new Error('no canvas');
    const vt = cv.captureStream(fps).getVideoTracks(), m = mixOf(), at = m.mixDest.stream.getAudioTracks();
    const stream = new MediaStream([...vt, ...at]);
    const mime = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    chunks = []; blob = null; mr = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4000000, audioBitsPerSecond: 128000 });
    mr.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    mr.start(1000);
    return { mime, videoTracks: vt.length, audioTracks: at.length, canvas: [cv.width, cv.height], mixCtxState: m.mixCtx.state };
  };
  window.__avStop = () => new Promise((res) => { mr.onstop = () => { blob = new Blob(chunks, { type: 'video/webm' }); res(blob.size); }; mr.stop(); });
  window.__avSlice = async (i, n) => { const b = new Uint8Array(await blob.slice(i, i + n).arrayBuffer()); let s = ''; for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode(...b.subarray(k, k + 0x8000)); return btoa(s); };
  // proof that the file really contains sound: decode its audio track and measure it
  window.__avAudioCheck = async () => {
    const bytes = await blob.arrayBuffer(), oc = new OfflineAudioContext(1, 48000, 48000);
    try {
      const buf = await oc.decodeAudioData(bytes), d = buf.getChannelData(0); let pk = 0, sum = 0, nz = 0;
      for (let i = 0; i < d.length; i++) { const a = Math.abs(d[i]); if (a > pk) pk = a; sum += d[i] * d[i]; if (a > 1e-4) nz++; }
      return { decoded: true, seconds: +buf.duration.toFixed(2), sampleRate: buf.sampleRate, channels: buf.numberOfChannels, peak: +pk.toFixed(4), rmsDb: +(20 * Math.log10(Math.sqrt(sum / d.length) + 1e-12)).toFixed(1), nonSilentFraction: +(nz / d.length).toFixed(3) };
    } catch (e) { return { decoded: false, error: String(e) }; }
  };
  // proof that the picture is not blank: play the recording muted in a <video>, draw one frame and measure it
  window.__avVideoCheck = () => new Promise((res) => {
    const v = document.createElement('video'); v.muted = true; v.src = URL.createObjectURL(blob);
    const fin = (o) => { try { v.pause(); URL.revokeObjectURL(v.src); } catch {} res(o); }, to = setTimeout(() => fin({ ok: false, error: 'timeout' }), 15000);
    v.onerror = () => { clearTimeout(to); fin({ ok: false, error: 'video error' }); };
    v.onplaying = () => setTimeout(() => {
      try {
        const c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 64, 32); const d = g.getImageData(0, 0, 64, 32).data; let sum = 0, sq = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const y = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; sum += y; sq += y * y; n++; }
        const m = sum / n; clearTimeout(to); fin({ ok: true, width: v.videoWidth, height: v.videoHeight, meanLuma: +m.toFixed(1), lumaStd: +Math.sqrt(Math.max(0, sq / n - m * m)).toFixed(1), looksBlank: Math.sqrt(Math.max(0, sq / n - m * m)) < 2 });
      } catch (e) { clearTimeout(to); fin({ ok: false, error: String(e) }); }
    }, 1500);
    v.play().catch((e) => { clearTimeout(to); fin({ ok: false, error: String(e) }); });
  });
}

/** EBML scan of the file: codec ids and cluster count (no ffprobe needed) */
function scanWebm(buf) {
  const s = buf.toString('latin1'), has = (t) => s.includes(t);
  let clusters = 0; for (let i = 0; i < buf.length - 4; i++) if (buf[i] === 0x1f && buf[i + 1] === 0x43 && buf[i + 2] === 0xb6 && buf[i + 3] === 0x75) clusters++;
  return { video: has('V_VP9') ? 'VP9' : has('V_VP8') ? 'VP8' : has('V_MPEG4') ? 'H264' : null, audio: has('A_OPUS') ? 'Opus' : has('A_VORBIS') ? 'Vorbis' : null, clusters };
}

const t0 = Date.now();
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-precise-memory-info', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, ...(opt.reduced ? { reducedMotion: 'reduce' } : {}) });
if (opt.ls) await ctx.addInitScript((kv) => { for (const p of kv.split(',')) { const i = p.indexOf('='); try { localStorage.setItem(p.slice(0, i), p.slice(i + 1)); } catch { /* */ } } }, opt.ls);
await ctx.addInitScript(initTap);
const page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('canvas', { timeout: 30000 });
const renderer = await page.evaluate(() => { const c = document.createElement('canvas').getContext('webgl'); const e = c && c.getExtension('WEBGL_debug_renderer_info'); return e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; });
const started = await page.evaluate((fps) => window.__avStart(fps), +opt.fps);
const recT0 = Date.now();
if (opt.script === 'botActions') await page.waitForTimeout(seconds * 1000);
else { const mod = await import(pathToFileURL(path.resolve(opt.script)).href); await mod.default(page, { seconds }); const rest = seconds * 1000 - (Date.now() - recT0); if (rest > 0) await page.waitForTimeout(rest); }
if (opt.shot) await page.screenshot({ path: opt.shot });
const tapState = await page.evaluate(() => ({ contexts: window.__avTap?.contexts ?? -1, taps: window.__avTap?.taps ?? -1, errors: window.__avTap?.errors ?? [], game: window.__sfxV2 ? window.__sfxV2.stats : null }));
const size = await page.evaluate(() => window.__avStop());
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const chunks = []; for (let i = 0; i < size; i += 3 * 1024 * 1024) chunks.push(Buffer.from(await page.evaluate(([a, n]) => window.__avSlice(a, n), [i, 3 * 1024 * 1024]), 'base64'));
const file = Buffer.concat(chunks); fs.writeFileSync(out, file);
const audio = await page.evaluate(() => window.__avAudioCheck()), video = await page.evaluate(() => window.__avVideoCheck());
const summary = { url, out, requestedSeconds: seconds, recordedWallSeconds: +((Date.now() - recT0) / 1000).toFixed(1), bytes: file.length, bitrateKbps: Math.round((file.length * 8) / seconds / 1000), webm: scanWebm(file), recorder: started, audio, video, tap: tapState, renderer, viewport: [vw, vh],
  gpuNote: /nvidia/i.test(renderer) ? 'PC real GPU (NVIDIA)' : 'NOT the real GPU (renderer string does not name NVIDIA): do not label this a GPU result', pageErrors: errs.filter((e) => !e.includes('404')), totalWallSeconds: +((Date.now() - t0) / 1000).toFixed(1) };
fs.writeFileSync(out.replace(/\.webm$/, '') + '.json', JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
await browser.close();
const ok = summary.webm.audio && summary.webm.video && audio.decoded && video.ok && !video.looksBlank;
process.exit(ok ? 0 : 1);
