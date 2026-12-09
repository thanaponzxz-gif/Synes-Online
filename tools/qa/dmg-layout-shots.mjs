// dmg-layout-shots.mjs (DES-047 §8 + r2 §3 + r3 §4): the same replay on one build, both orientations and both number styles, at Low.
//   node tools/qa/dmg-layout-shots.mjs <url> <outDir> <tag> [seconds=40] [styles=brush,classic] [clip=land-brush,port-brush]
// Replay = stage 1 field, ?bot=1&botskills=1 (the bot fights the first pack and fires skills 2-3 / the ult when it has them), seed 4,
// sim frozen and stepped ONE tick per drawn frame (?qafreeze + __synesQA.stepTicks(1)): 30 painted frames a second, the mobile frame
// cap (ADR-026), and every one of them is counted. The same ticks are drawn in every run of every build.
// Per frame it reads the number layer and counts number labels drawn (opacity > 0), attack numbers at once, all numbers at once, and any
// drawn number rect that shares area with a warning rect of that frame (must be 0). The book's own r2 counters (N, accepted, drops with
// one final reason, unseen, readable, lift at the first drawn pixel) are read at the end. The hit log (target / action id / kind / tick of
// every column hit) shows which hits fell in one [T, T+3) window. Screens: every 30th tick that shows ≥ 1 number, at most 8 per run.
// r3: per frame also the offset / lift / rise of every drawn small number (bounds |dx| ≤ 80, lift ≤ 24, rise ≤ 8), number over number
// (must be 0) and the smallest gap between two drawn numbers, the mask source of each masked label frame; case stills (≤ 2 per case per
// run): a pack moved sideways, a lift-24 number, a crit, a long number, a HUD / bar mask, an owner off screen and back, a warning cut, a
// replaced number, a total that waited or came back. The r3 acceptance per set: readable ≥ 95 % (attack, hurt apart), drops ≤ 20 % /
// no room ≤ 15 % of N, shown ≥ 95 % of the groups that had room and quota, uncrowded A ≥ 80 % (crowded reported), bounds, 0 over warnings,
// no number over a number, caps 3 / 5, the totals' counters and waits.
// r4 (team A 2026-12-09): A rises over the reserved HP-bar box (its rise reported apart), drawn numbers keep ≥ 8 px every frame
// (a lower-priority label is hidden for that frame): per set also the gap hides (pairs, time, back, under-read), the longest unbroken
// read runs, own vs other HP bar on A, caps counted with hidden labels, the 8 px gap on every frame, and stills at the same ticks in
// every run (t58, t75, t91, t121, t151 and 181, 301, 391).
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
const SHOT_TICKS = new Set([58, 75, 91, 121, 151, 181, 301, 391]); // r4: the same ticks in every run and build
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

/** r5 §2: what the per-label trace says: results, the never-seen labels, labels hidden longer than their life, labels that ended late, gap
 *  hides with their partners, what refused A (by kind), the dropped groups and their blockers */
function traceReport(trace, style) {
  const recs = trace.map((t) => ({ font: style, ...t }));
  const results = {};
  for (const t of recs) results[t.result] = (results[t.result] ?? 0) + 1;
  const labels = recs.filter((t) => t.uid !== null), ended = labels.filter((t) => t.end !== undefined && !t.end.startsWith('clear'));
  const ticksOf = (t, st) => t.iv.filter((v) => v.s === st).reduce((n, v) => n + v.ticks, 0);
  const paintsOf = (t, st) => t.iv.filter((v) => v.s === st).reduce((n, v) => n + v.paints, 0);
  const lifeTicks = (t) => Math.ceil((t.life ?? 300) / TICK);
  const compact = (t) => ({ id: t.id, uid: t.uid, font: t.font, kind: t.kind, actor: t.actor, hit: Math.round(t.hit), spawn: t.spawn !== undefined ? Math.round(t.spawn) : null, expire: t.expire !== undefined ? Math.round(t.expire) : null,
    life: t.life ?? null, over: t.over !== undefined ? Math.round(t.over) : null, inN: t.inN, crowd: t.crowd, crowdWhy: t.crowdWhy, dx: t.dx ?? null, lift: t.lift ?? null, offA: t.offA ?? null, offWho: t.offWho ?? null,
    first: t.first !== undefined ? Math.round(t.first) : null, readable: t.readable ?? null, run: t.run !== undefined ? Math.round(t.run) : null, offFrames: t.offFrames, goneFrames: t.goneFrames, end: t.end ?? null,
    iv: t.iv.map((v) => ({ s: v.s, why: v.why, with: v.with ?? null, from: Math.round(v.from), to: Math.round(v.to), ticks: v.ticks, paints: v.paints })) });
  const unseen = ended.filter((t) => t.kind !== 'total' && t.first === undefined).map(compact);
  const longHidden = ended.filter((t) => ticksOf(t, 'hide') > lifeTicks(t) + 2).map(compact);
  const outlived = ended.filter((t) => t.over !== undefined && t.over > 2 * TICK + 1).map(compact);
  const gapHid = labels.filter((t) => t.iv.some((v) => v.why === 'gap')).map((t) => ({ ...compact(t), partners: [...new Set(t.iv.filter((v) => v.why === 'gap').map((v) => { const p = labels.find((o) => o.uid === v.with); return p ? p.uid + '(' + p.kind + ')' : String(v.with); }))], hideTicks: ticksOf(t, 'hide'), hidePaints: paintsOf(t, 'hide') }));
  const offWho = {};
  for (const t of labels) if (t.offWho) { const k = (t.crowd ? 'crowd:' : 'clear:') + t.offWho.replace(/#\d+/g, '').replace(/\*$/, ''); offWho[k] = (offWho[k] ?? 0) + 1; }
  const dropped = recs.filter((t) => t.uid === null && t.result.startsWith('drop:') && t.inN).map((t) => ({ id: t.id, kind: t.kind, actor: t.actor, hit: Math.round(t.hit), result: t.result, crowd: t.crowd, crowdWhy: t.crowdWhy, blockers: t.blockers ?? [] }));
  let repaintMax = 0; for (const t of labels) for (const v of t.iv) repaintMax = Math.max(repaintMax, v.paints / Math.max(1, v.ticks));
  const pairIdx = {};
  return { records: recs.length, labels: labels.length, results, unseen, longHidden, outlived, gapHid, offWho, dropped, repaintMax: +repaintMax.toFixed(2), maxHideTicks: Math.max(0, ...ended.map((t) => ticksOf(t, 'hide'))), lifeTicks: lifeTicks({ life: 300 }), _: pairIdx };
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
    await page.evaluate(() => { window.__synesQA.floatHits?.(true); window.__synesQA.floatLabelTrace?.(true); });
    const clipDir = path.join(out, `clip-${tag}-${key}`); if (clip) fs.mkdirSync(clipDir, { recursive: true });
    const seen = new Set(), firstX = new Map(), overSamples = [], perSec = [], shots = [], clipFrames = [], cases = {}, maskSrc = {}, wasHidden = new Set();
    let warnOverlapFrames = 0, frames = 0, visSum = 0, visMax = 0, atkMax = 0, maskedLabelFrames = 0, numOverlapFrames = 0, minGap = Infinity;
    let maxDx = 0, maxLift = 0, maxRise = 0, prev = null;
    const capMax = { attack: 0, hurt: 0, total: 0, all: 0 }, wasGapHid = new Set(); // r4: caps counted with hidden labels
    const caseShot = async (name, tick) => { const list = (cases[name] ??= []); if (list.length >= 2) return; const f = path.join(out, `${tag}-${key}-case-${name}-t${String(tick).padStart(4, '0')}.png`); await page.screenshot({ path: f }); list.push(path.basename(f)); };
    for (let t = 0; t < +secs * 30; t++) {
      const s = await page.evaluate(() => {
        window.__synesQA.stepTicks(1);
        const ps = window.__synesQA.floatPaintState(), rep = window.__synesQA.floaters();
        return { tick: window.__synes.world.tick, state: window.__synes.state, labels: ps?.labels ?? [], counts: ps?.counts, warn: (rep?.protected ?? []).filter((p) => p.k === 'warn') }; // (an older build may lack some fields)
      });
      if (s.state !== 'playing') break;
      const vis = s.labels.filter((l) => NUM.has(l.kind) && l.op > 0);
      frames++; visSum += vis.length; visMax = Math.max(visMax, vis.length);
      atkMax = Math.max(atkMax, vis.filter((l) => l.kind !== 'hurt' && l.kind !== 'total').length);
      maskedLabelFrames += vis.filter((l) => l.masked).length;
      const live = s.labels.filter((l) => NUM.has(l.kind) && l.alive !== false); // drawn or not (hidden for the gap / owner off screen)
      const nA = live.filter((l) => l.kind !== 'hurt' && l.kind !== 'total').length, nH = live.filter((l) => l.kind === 'hurt').length, nT = live.filter((l) => l.kind === 'total').length;
      capMax.attack = Math.max(capMax.attack, nA); capMax.hurt = Math.max(capMax.hurt, nH); capMax.total = Math.max(capMax.total, nT); capMax.all = Math.max(capMax.all, live.length);
      const sec = Math.floor(t / 30);
      const row = (perSec[sec] ??= { sec, made: 0, visMax: 0, visSum: 0, n: 0 });
      for (const l of vis) if (!seen.has(l.uid)) { seen.add(l.uid); row.made++; }
      row.visMax = Math.max(row.visMax, vis.length); row.visSum += vis.length; row.n++;
      if (vis.some((l) => s.warn.some((w) => Math.min(l.R.r, w.r) > Math.max(l.R.l, w.l) && Math.min(l.R.b, w.b) > Math.max(l.R.t, w.t)))) warnOverlapFrames++;
      // r3: bounds of the small numbers, number over number, gaps, mask sources
      const small = vis.filter((l) => l.kind !== 'total' && l.col >= 0);
      for (const l of small) { maxDx = Math.max(maxDx, Math.abs(l.dx)); maxLift = Math.max(maxLift, l.lift); maxRise = Math.max(maxRise, l.rise ?? 0); }
      let over = false;
      for (const l of vis) if (!firstX.has(l.uid)) firstX.set(l.uid, { x: l.x, y: (l.R.t + l.R.b) / 2 + (l.rise ?? 0) });
      for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) {
        const a = vis[i].R, b = vis[j].R, gx = Math.max(a.l - b.r, b.l - a.r), gy = Math.max(a.t - b.b, b.t - a.b);
        const lap = gx < 0 && gy < 0;
        if (lap) over = true; else minGap = Math.min(minGap, Math.max(gx, gy));
        if ((lap || Math.max(gx, gy) < 8) && overSamples.length < 40) { // r3: why two numbers came closer than 8 px (or met) after they were placed
          const one = (l) => { const f0 = firstX.get(l.uid); return { uid: l.uid, kind: l.kind, col: l.col, dx: l.dx, lift: l.lift, R: l.R, moved: f0 ? +Math.hypot(l.x - f0.x, (l.R.t + l.R.b) / 2 + (l.rise ?? 0) - f0.y).toFixed(1) : null }; };
          overSamples.push({ tick: s.tick, overlap: lap, gap: lap ? null : +Math.max(gx, gy).toFixed(2), a: one(vis[i]), b: one(vis[j]) });
        }
      }
      if (over) numOverlapFrames++;
      for (const l of vis) for (const k of l.maskK ?? []) maskSrc[k] = (maskSrc[k] ?? 0) + 1;
      // r3 case stills
      if (small.filter((l) => l.dx !== 0).length >= 1 && small.length >= 2) await caseShot('pack-sideways', s.tick);
      if (small.some((l) => l.lift === 24)) await caseShot('lift24', s.tick);
      if (small.some((l) => l.kind === 'bonus')) await caseShot('crit', s.tick);
      if (small.some((l) => l.text.replace(/\D/g, '').length >= 4)) await caseShot('long', s.tick);
      if (vis.some((l) => (l.maskK ?? []).length)) await caseShot('masked', s.tick);
      const gapHid = s.labels.filter((l) => NUM.has(l.kind) && l.gapHid);
      if (gapHid.length) await caseShot('gap-hidden', s.tick);
      for (const l of gapHid) wasGapHid.add(l.uid);
      if (vis.some((l) => wasGapHid.has(l.uid))) await caseShot('gap-back', s.tick);
      if (small.some((l) => (l.aUp ?? 0) > 0)) await caseShot('a-over-bar', s.tick);
      const hidden = s.labels.filter((l) => NUM.has(l.kind) && l.hide && !l.gapHid && l.kind !== 'total');
      if (hidden.length) await caseShot('owner-offscreen', s.tick);
      for (const l of hidden) wasHidden.add(l.uid);
      if (vis.some((l) => wasHidden.has(l.uid))) await caseShot('owner-back', s.tick);
      if (prev && s.counts) {
        if (s.counts.ringCut > prev.ringCut) await caseShot('ring-cut', s.tick);
        if (s.counts.replaced > prev.replaced) await caseShot('replaced', s.tick);
        if (s.counts.totWaitSum > prev.totWaitSum) await caseShot('total-after-wait', s.tick);
        if (s.counts.totReshown > prev.totReshown) await caseShot('total-back', s.tick);
      }
      prev = s.counts;
      if (clip) { const f = path.join(clipDir, `f${String(t).padStart(5, '0')}.jpg`); await page.screenshot({ path: f, type: 'jpeg', quality: 88 }); clipFrames.push(f); }
      if (SHOT_TICKS.has(s.tick)) {
        const f = path.join(out, `${tag}-${key}-t${String(s.tick).padStart(4, '0')}.png`);
        await page.screenshot({ path: f }); shots.push(path.basename(f));
      }
    }
    const { hits, ...stats } = await page.evaluate(() => { const rep = window.__synesQA.floaters(); return { r2: rep.r2, tot: rep.tot, maskBy: rep.maskBy, replaced: rep.replaced, lift: rep.lift, created: rep.created, dropCap: rep.dropCap, dropPlace: rep.dropPlace, merged: rep.merged, ringCut: rep.ringCut, maskedFrames: rep.maskedFrames, heldFrames: rep.heldFrames, why: rep.why, aUp: rep.aUp, gap: rep.gap, runs: rep.runs, crowdCause: rep.crowdCause, hits: window.__synesQA.floatHits?.() ?? [] }; });
    const acc = {};
    // r3 §4: quota reasons (cap / own: its target's number not read yet / unseen) are drops but not "no room"; every other final reason is
    const QUOTA = ['cap', 'own', 'rows', 'unseen'];
    const sum = (o) => Object.values(o ?? {}).reduce((a, b) => a + b, 0);
    const placeOf = (c) => { const p = c?.place ?? {}, at = p['0,0'] ?? 0, side = Object.entries(p).filter(([k]) => k.endsWith(',0') && k !== '0,0').reduce((a, [, v]) => a + v, 0), lifted = Object.entries(p).filter(([k]) => k.endsWith(',24')).reduce((a, [, v]) => a + v, 0);
      return { N: c?.N ?? 0, accepted: c?.accepted ?? 0, drops: sum(c?.drop), reasons: c?.drop ?? {}, shown: c?.shown ?? 0, atA: at, sideways: side, lift24: lifted, place: p, offA: c?.offA ?? {}, atAPct: c?.shown ? +(100 * at / c.shown).toFixed(1) : null }; };
    for (const side of ['attack', 'hurt']) {
      const r = stats.r2?.[side]; if (!r) continue;
      const drops = sum(r.drop);
      const noRoom = Object.entries(r.drop).filter(([k]) => !QUOTA.includes(k)).reduce((a, [, v]) => a + v, 0);
      const judged = r.done - r.ringCut;
      acc[side] = { N: r.N, accepted: r.accepted, drops, dropPct: r.N ? +(100 * drops / r.N).toFixed(1) : 0, noRoom, noRoomPct: r.N ? +(100 * noRoom / r.N).toFixed(1) : 0,
        allowedDrops: Math.floor(0.2 * r.N), allowedNoRoom: Math.floor(0.15 * r.N), reasons: r.drop, unseen: r.unseen, done: r.done, ringCut: r.ringCut, offscreen: r.offscreen,
        readable: r.readable, readablePct: judged ? +(100 * r.readable / judged).toFixed(1) : null,
        shownOfRoomy: r.accepted ? +(100 * (r.accepted - r.unseen) / r.accepted).toFixed(1) : null,
        clear: placeOf(r.byCrowd?.clear), crowd: placeOf(r.byCrowd?.crowd) };
    }
    const sides = ['attack', 'hurt'].filter((k) => acc[k]);
    const clearShown = sides.reduce((a, k) => a + acc[k].clear.shown, 0), clearAtA = sides.reduce((a, k) => a + acc[k].clear.atA, 0);
    const crowdShown = sides.reduce((a, k) => a + acc[k].crowd.shown, 0), crowdAtA = sides.reduce((a, k) => a + acc[k].crowd.atA, 0);
    acc.atA = { uncrowdedShown: clearShown, uncrowdedAtA: clearAtA, uncrowdedPct: clearShown ? +(100 * clearAtA / clearShown).toFixed(1) : null,
      crowdedShown: crowdShown, crowdedAtA: crowdAtA, crowdedPct: crowdShown ? +(100 * crowdAtA / crowdShown).toFixed(1) : null, lift: stats.lift };
    acc.bounds = { maxAbsDx: maxDx, maxLift, maxRise };
    acc.tot = stats.tot ? { ...stats.tot, waitAvgMs: stats.tot.waitN ? +(stats.tot.waitSum / stats.tot.waitN).toFixed(1) : 0 } : null;
    acc.maskBy = { book: stats.maskBy ?? {}, painted: maskSrc };
    // r4: A over the HP bar (its rise apart from the 0/24 lift), own vs other bar on A, gap hides, unbroken read runs, caps with hidden labels
    const u = stats.aUp ?? { n: 0, raised: 0, sum: 0, max: 0 };
    acc.aUp = { n: u.n, raised: u.raised, avgPx: u.raised ? +(u.sum / u.raised).toFixed(2) : 0, maxPx: +u.max.toFixed(2) };
    const offA = {}; for (const k of sides) for (const c of ['clear', 'crowd']) for (const [r, v] of Object.entries(acc[k][c].offA ?? {})) offA[`${c}:${r}`] = (offA[`${c}:${r}`] ?? 0) + v;
    acc.offA = offA;
    acc.gap = stats.gap ?? null;
    acc.runs = Object.fromEntries(Object.entries(stats.runs ?? {}).map(([k, v]) => [k, { ...v, min: v.n ? v.min : null, avgMs: v.n ? +(v.sum / v.n).toFixed(1) : null }]));
    acc.caps = capMax;
    acc.finalDropReasons = Object.fromEntries(sides.map((k) => [k, acc[k].reasons]));
    acc.crowdCause = stats.crowdCause ?? {};
    const traceRaw = await page.evaluate(() => window.__synesQA.floatLabelTrace?.() ?? []);
    const trace = traceReport(traceRaw, style);
    fs.writeFileSync(path.join(out, `${tag}-${key}-trace.json`), JSON.stringify(traceRaw.map((t) => ({ font: style, ...t })), null, 0));
    acc.pass = {
      readable95: sides.every((k) => acc[k].readablePct === null || acc[k].readablePct >= 95),
      drops20: sides.every((k) => acc[k].drops <= acc[k].allowedDrops),
      noRoom15: sides.every((k) => acc[k].noRoom <= acc[k].allowedNoRoom),
      shownRoomy95: sides.every((k) => acc[k].shownOfRoomy === null || acc[k].shownOfRoomy >= 95),
      uncrowdedA80: (acc.atA.uncrowdedPct ?? 0) >= 80,
      bounds: maxDx <= 80 && maxLift <= 24 && maxRise <= 8 + 1e-6,
      ring0: warnOverlapFrames === 0, noNumOverNum: numOverlapFrames === 0, gap8: !Number.isFinite(minGap) || minGap >= 8 - 0.02, // R is rounded to 0.01 px
      caps: capMax.attack <= 3 && capMax.hurt <= 1 && capMax.total <= 1 && capMax.all <= 5, // counted with hidden labels (r4)
    };
    acc.passAll = Object.values(acc.pass).every(Boolean);
    let clipInfo = null;
    if (clip && clipFrames.length) { clipInfo = await encode(clipFrames, vw, vh, path.join(out, `${tag}-${key}.webm`)); fs.rmSync(clipDir, { recursive: true, force: true }); }
    result[key] = { stats, acceptance: acc, merge: mergeReport(hits), trace, frames, visAvg: +(visSum / Math.max(1, frames)).toFixed(2), visMax, attackMax: atkMax, warnOverlapFrames, numOverlapFrames, minGapPx: Number.isFinite(minGap) ? +minGap.toFixed(2) : null, overSamples, maskedLabelFrames, labelsSeen: seen.size, cases,
      perSec: perSec.filter(Boolean).map((r) => ({ sec: r.sec, made: r.made, visMax: r.visMax, visAvg: +(r.visSum / r.n).toFixed(2) })), shots, clip: clipInfo, errors };
    await ctx.close();
    fs.writeFileSync(path.join(out, `${tag}-metrics.json`), JSON.stringify(result, null, 1)); // after each set, so a stopped run keeps what it has
  }
} finally { await browser.close(); }
for (const [k, v] of Object.entries(result)) console.log(tag, k, JSON.stringify({ frames: v.frames, visAvg: v.visAvg, visMax: v.visMax, attackMax: v.attackMax, warnOverlapFrames: v.warnOverlapFrames, numOverlapFrames: v.numOverlapFrames, minGapPx: v.minGapPx, atA: v.acceptance.atA, bounds: v.acceptance.bounds, attack: v.acceptance.attack, hurt: v.acceptance.hurt, tot: v.acceptance.tot, aUp: v.acceptance.aUp, offA: v.acceptance.offA, gap: v.acceptance.gap, runs: v.acceptance.runs, caps: v.acceptance.caps, pass: v.acceptance.pass, passAll: v.acceptance.passAll, cases: Object.keys(v.cases), merge: { hits: v.merge.hits, withSrc: v.merge.withSrc, pairs: v.merge.pairsInside3Ticks, merged: v.merge.mergedHits }, clip: v.clip, errors: v.errors.length }));
// r5 §2: the per-label trace in one line per set (the full records are in <tag>-<set>-trace.json, the detail in the metrics file)
for (const [k, v] of Object.entries(result)) console.log(tag, k, 'TRACE', JSON.stringify({ results: v.trace.results, unseen: v.trace.unseen.length, longHidden: v.trace.longHidden.length, outlived: v.trace.outlived.length, maxHideTicks: v.trace.maxHideTicks, repaintMax: v.trace.repaintMax, gapHid: v.trace.gapHid.length, crowdCause: v.acceptance.crowdCause, offWho: v.trace.offWho, dropped: v.trace.dropped.length }));
