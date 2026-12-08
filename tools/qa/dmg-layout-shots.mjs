// dmg-layout-shots.mjs (DES-047 §8 + r2 §3): the same replay on one build, both orientations and both number styles, at Low.
//   node tools/qa/dmg-layout-shots.mjs <url> <outDir> <tag> [seconds=40] [styles=brush,classic] [clip=land-brush,port-brush]
// Replay = stage 1 field, ?bot=1&botskills=1 (the bot fights the first pack and fires skills 2-3 / the ult when it has them), seed 4,
// sim frozen and stepped ONE tick per drawn frame (?qafreeze + __synesQA.stepTicks(1)): 30 painted frames a second, the mobile frame
// cap (ADR-026), and every one of them is counted. The same ticks are drawn in every run of every build.
// Per frame it reads the number layer and counts number labels drawn (opacity > 0), attack numbers at once, all numbers at once, and any
// drawn number rect that shares area with a warning rect of that frame (must be 0). The book's own r2 counters (N, accepted, drops with
// one final reason, unseen, readable, lift at the first drawn pixel) are read at the end. The hit log (target / action id / kind / tick of
// every column hit) shows which hits fell in one [T, T+3) window. Screens: every 30th tick that shows ≥ 1 number, at most 8 per run.
// clip=<keys>: every frame of those runs is also saved and played back at 30 fps into a real-size WebM (MediaRecorder in the browser:
// this PC has no ffmpeg), <tag>-<key>.webm.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'dmg-layout', tag = 'after', secs = '40', styleArg = 'brush,classic', clipArg = ''] = process.argv.slice(2);
const clipKeys = new Set(clipArg.replace(/^clip=/, '').split(',').filter(Boolean));
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const base = url.replace(/\/?$/, '/');
const NUM = new Set(['damage', 'bonus', 'part', 'hurt', 'total']);
const TICK = 1000 / 30;
const result = {};

/** frames (jpeg files) → a WebM played at 30 fps, recorded from a canvas in the browser */
async function encode(frames, w, h, file) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  await page.setContent(`<body style="margin:0"><canvas id=c width=${w} height=${h}></canvas></body>`);
  await page.evaluate(() => {
    const c = document.getElementById('c'), stream = c.captureStream(0), track = stream.getVideoTracks()[0];
    const type = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 6e6 }), chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    window.__clip = { g: c.getContext('2d'), track, rec, chunks, type };
    rec.start();
  });
  const t0 = Date.now();
  for (let i = 0; i < frames.length; i++) {
    const data = 'data:image/jpeg;base64,' + fs.readFileSync(frames[i]).toString('base64');
    await page.evaluate(async (d) => { const k = window.__clip, im = new Image(); im.src = d; await im.decode(); k.g.drawImage(im, 0, 0); k.track.requestFrame(); }, data);
    const wait = t0 + (i + 1) * TICK - Date.now(); // a real 30 fps cadence: the recorder stamps frames with wall time
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }
  const took = Date.now() - t0;
  const b64 = await page.evaluate(() => new Promise((res) => { const k = window.__clip; k.rec.onstop = async () => { const buf = new Uint8Array(await new Blob(k.chunks, { type: k.type }).arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); res(btoa(s)); }; k.rec.stop(); }));
  fs.writeFileSync(file, Buffer.from(b64, 'base64'));
  await page.close();
  return { frames: frames.length, seconds: +(frames.length / 30).toFixed(2), wallSeconds: +(took / 1000).toFixed(2), file: path.basename(file) };
}

/** hits of one (target, action, normal/crit) key: which fell inside the [T, T+3 ticks) window of the group's first hit */
function mergeReport(hits) {
  const key = (h) => `${h.actor}|${h.src ?? 'x'}|${h.kind === 'bonus' ? 'c' : h.kind === 'hurt' ? 'h' : 'n'}`;
  const by = new Map();
  for (const h of hits) { const k = key(h); if (!by.has(k)) by.set(k, []); by.get(k).push(h); }
  let pairs = 0, merged = 0; const gaps = {}, sample = [];
  for (const [k, list] of by) {
    for (let i = 1; i < list.length; i++) { const g = Math.round((list[i].t - list[i - 1].t) / TICK); gaps[g] = (gaps[g] ?? 0) + 1; if (g < 3) pairs++; }
    for (const h of list) if (h.merged) merged++;
    if (list.length > 1 && sample.length < 12) sample.push({ key: k, ticks: list.map((h) => Math.round(h.t / TICK)) });
  }
  return { hits: hits.length, keys: by.size, withSrc: hits.filter((h) => h.src !== null).length, sameKeyGapsInTicks: gaps, pairsInside3Ticks: pairs, mergedHits: merged, sample };
}

try {
  for (const [orient, vw, vh] of [['land', 844, 390], ['port', 390, 844]]) for (const style of styleArg.split(',')) {
    const key = `${orient}-${style}`, clip = clipKeys.has(key);
    const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`${base}?offline&offlinevault=0&autostart&bot=1&botskills=1&qa&qafreeze&q=low&seed=4&dmgnum=${style}&nc=${Date.now()}`);
    await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA?.stepTicks, null, { timeout: 240000 });
    await page.evaluate(() => document.fonts?.ready);
    await page.evaluate(() => window.__synesQA.floatHits?.(true));
    const clipDir = path.join(out, `clip-${tag}-${key}`); if (clip) fs.mkdirSync(clipDir, { recursive: true });
    const seen = new Set(), perSec = [], shots = [], clipFrames = [];
    let warnOverlapFrames = 0, frames = 0, visSum = 0, visMax = 0, atkMax = 0, maskedLabelFrames = 0;
    for (let t = 0; t < +secs * 30; t++) {
      const s = await page.evaluate(() => {
        window.__synesQA.stepTicks(1);
        const ps = window.__synesQA.floatPaintState(), rep = window.__synesQA.floaters();
        return { tick: window.__synes.world.tick, state: window.__synes.state, labels: ps.labels, warn: rep.protected.filter((p) => p.k === 'warn') };
      });
      if (s.state !== 'playing') break;
      const vis = s.labels.filter((l) => NUM.has(l.kind) && l.op > 0);
      frames++; visSum += vis.length; visMax = Math.max(visMax, vis.length);
      atkMax = Math.max(atkMax, vis.filter((l) => l.kind !== 'hurt' && l.kind !== 'total').length);
      maskedLabelFrames += vis.filter((l) => l.masked).length;
      const sec = Math.floor(t / 30);
      const row = (perSec[sec] ??= { sec, made: 0, visMax: 0, visSum: 0, n: 0 });
      for (const l of vis) if (!seen.has(l.uid)) { seen.add(l.uid); row.made++; }
      row.visMax = Math.max(row.visMax, vis.length); row.visSum += vis.length; row.n++;
      if (vis.some((l) => s.warn.some((w) => Math.min(l.R.r, w.r) > Math.max(l.R.l, w.l) && Math.min(l.R.b, w.b) > Math.max(l.R.t, w.t)))) warnOverlapFrames++;
      if (clip) { const f = path.join(clipDir, `f${String(t).padStart(5, '0')}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); clipFrames.push(f); }
      if (t % 30 === 0 && vis.length && shots.length < 8) {
        const f = path.join(out, `${tag}-${key}-t${String(s.tick).padStart(4, '0')}.png`);
        await page.screenshot({ path: f }); shots.push(path.basename(f));
      }
    }
    const { hits, ...stats } = await page.evaluate(() => { const rep = window.__synesQA.floaters(); return { r2: rep.r2, lift: rep.lift, created: rep.created, dropCap: rep.dropCap, dropPlace: rep.dropPlace, merged: rep.merged, ringCut: rep.ringCut, maskedFrames: rep.maskedFrames, heldFrames: rep.heldFrames, why: rep.why, hits: window.__synesQA.floatHits?.() ?? [] }; });
    const acc = {};
    for (const side of ['attack', 'hurt']) {
      const r = stats.r2?.[side]; if (!r) continue;
      const drops = Object.values(r.drop).reduce((a, b) => a + b, 0);
      const noRoom = Object.entries(r.drop).filter(([k]) => !['cap', 'rows', 'unseen'].includes(k)).reduce((a, [, v]) => a + v, 0);
      const judged = r.done - r.ringCut;
      acc[side] = { N: r.N, accepted: r.accepted, drops, dropPct: r.N ? +(100 * drops / r.N).toFixed(1) : 0, noRoom, noRoomPct: r.N ? +(100 * noRoom / r.N).toFixed(1) : 0,
        allowedDrops: Math.floor(0.2 * r.N), allowedNoRoom: Math.floor(0.15 * r.N), reasons: r.drop, unseen: r.unseen, done: r.done, ringCut: r.ringCut,
        readable: r.readable, readablePct: judged ? +(100 * r.readable / judged).toFixed(1) : null };
    }
    const first = Object.values(stats.lift ?? {}).reduce((a, b) => a + b, 0);
    acc.atA = { first, at0: stats.lift?.['0'] ?? 0, at24: stats.lift?.['24'] ?? 0, at48: stats.lift?.['48'] ?? 0, pct: first ? +(100 * (stats.lift?.['0'] ?? 0) / first).toFixed(1) : null };
    const sides = ['attack', 'hurt'].filter((k) => acc[k]);
    acc.pass = {
      atA80: (acc.atA.pct ?? 0) >= 80,
      readable95: sides.every((k) => acc[k].readablePct === null || acc[k].readablePct >= 95),
      drops20: sides.every((k) => acc[k].drops <= acc[k].allowedDrops),
      noRoom15: sides.every((k) => acc[k].noRoom <= acc[k].allowedNoRoom),
      attack3: atkMax <= 3, all5: visMax <= 5, ring0: warnOverlapFrames === 0,
    };
    let clipInfo = null;
    if (clip && clipFrames.length) { clipInfo = await encode(clipFrames, vw, vh, path.join(out, `${tag}-${key}.webm`)); fs.rmSync(clipDir, { recursive: true, force: true }); }
    result[key] = { stats, acceptance: acc, merge: mergeReport(hits), frames, visAvg: +(visSum / Math.max(1, frames)).toFixed(2), visMax, attackMax: atkMax, warnOverlapFrames, maskedLabelFrames, labelsSeen: seen.size,
      perSec: perSec.filter(Boolean).map((r) => ({ sec: r.sec, made: r.made, visMax: r.visMax, visAvg: +(r.visSum / r.n).toFixed(2) })), shots, clip: clipInfo, errors };
    await ctx.close();
    fs.writeFileSync(path.join(out, `${tag}-metrics.json`), JSON.stringify(result, null, 1)); // after each set, so a stopped run keeps what it has
  }
} finally { await browser.close(); }
for (const [k, v] of Object.entries(result)) console.log(tag, k, JSON.stringify({ frames: v.frames, visAvg: v.visAvg, visMax: v.visMax, attackMax: v.attackMax, warnOverlapFrames: v.warnOverlapFrames, atA: v.acceptance.atA, attack: v.acceptance.attack, hurt: v.acceptance.hurt, pass: v.acceptance.pass, merge: { hits: v.merge.hits, withSrc: v.merge.withSrc, pairs: v.merge.pairsInside3Ticks, merged: v.merge.mergedHits }, clip: v.clip, errors: v.errors.length }));
