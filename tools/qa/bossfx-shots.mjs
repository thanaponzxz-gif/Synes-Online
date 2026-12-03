// W2-G `?bossfx=v2` evidence: the same scripted boss fight with the flag off and on (same seed, sim stepped only through
// __synesQA.stepTicks, so both runs see the same sim frames), per moment: screenshots, a 6-frame strip, renderer counters and a
// layer check (the player's pixels and the warnings' edges with vs without the boss effects, read back from the same frame).
// Usage: node tools/qa/bossfx-shots.mjs <base> <outDir> <on|off> [tiers=medium] [images=1] [seed=11]
// LIMITS: Edge/Chromium + SwiftShader (software GPU) on this PC. Counters (calls, tris, programs, textures) are renderer-side
// and device independent; nothing here says anything about speed on a phone.
// Round 2 (DES-023 section 5): BFX_GPU=1 launches WITHOUT the SwiftShader flags (the real GPU; the WebGL UNMASKED_RENDERER string is saved in
// the stats as `renderer`); BFX_DENSE=1 captures about 5x more frames per moment; reserved-colour hits are classified per COMMON_RULES:
// inherited (also flag off) / new by the module's meshes / new by its lighting (halo, haze, emissive) / boundary (every channel within 1/255).
// QA-only state edits (never in the game): player HP 99999, teleports to start the fight / lure a charge into a pillar, boss HP
// set to 500 during the stun (phase 2 follows) and to 1 before the last hit (victory). The result card is hidden during strips.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from './pw.mjs';
import { LAUNCH_ARGS } from './profiles.mjs';
const GPU = process.env.BFX_GPU === '1', DENSE = process.env.BFX_DENSE === '1', PHASEONLY = process.env.BFX_PHASEONLY === '1'; // PHASEONLY: dense phase frames, a minimal intro / stun / victory (fast tuning runs)
const ARGS = GPU ? ['--ignore-gpu-blocklist', '--enable-precise-memory-info'] : LAUNCH_ARGS;
const range = (a, b, st) => { const o = []; for (let x = a; x <= b + 1e-9; x += st) o.push(+x.toFixed(3)); return o; };

const [base = 'http://127.0.0.1:5306', out = 'tools/qa/out/bossfx', mode = 'on', tierArg = 'medium', imgArg = '1', seed = '11'] = process.argv.slice(2);
const ON = mode === 'on', IMAGES = imgArg !== '0', TIERS = tierArg.split(',');
// BFX_IDENT=1 (identity check): Math.random seeded the same way in every run (three.js ids, particle scatter), and each snap also
// saves the WebGL canvas itself (read back from the GPU, no DOM), so two builds can be compared pixel for pixel
const IDENT = process.env.BFX_IDENT === '1';
fs.mkdirSync(out, { recursive: true });
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ARGS, ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });

// ---- in-page helpers (installed once per page)
function install() {
  const S = () => window.__synes, Q = () => window.__synesQA;
  const FX = ['bossfx_ground', 'bossfx_sprites', 'bossfx_flare'];
  window.__bfx = {
    silent(n, each) { const w = S().world; let i = 0; for (; i < n; i++) { if (each) each(w); Q().stepTicks(1, false); if (w.finished) { i++; break; } } return i; },
    until(pred, max, each) { const w = S().world; for (let i = 0; i < max; i++) { if (pred(w)) return i; if (each) each(w); Q().stepTicks(1, false); if (w.finished) return pred(w) ? i : -1; } return -1; },
    /** counters + layer check on the current frame (the scene as the last View.render left it) */
    layers() {
      const v = S().view, r = v.renderer, sc = v.scene, cam = v.camera, gl = r.getContext(), w = S().world;
      const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
      const read = () => { const b = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
      r.render(sc, cam);
      const res = { calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs.length, textures: r.info.memory.textures, geometries: r.info.memory.geometries, tele: w.tele.length };
      const A = read();
      if (window.__bfxDump) { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), im = g.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(A.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(im, 0, 0); res.png = c.toDataURL('image/png').split(',')[1]; }
      // the same frame with the whole module taken out (meshes, lights, haze, halos, emissive): = flag off, pixel for pixel
      // (a build from before QA-G has no qaFlagOff: then only the whole-run counts, flag on vs a flag-off run, are comparable)
      const bfx = window.__synesBossFx, Z = bfx?.qaFlagOff ? bfx.qaFlagOff(() => { r.render(sc, cam); return read(); }) : null;
      res.perPixelFlagOff = !!Z || !bfx;
      const fx = FX.map((n) => sc.getObjectByName(n)).filter(Boolean), vis = fx.map((m) => m.visible);
      res.fxMeshesDrawn = vis.filter(Boolean).length;
      fx.forEach((m) => (m.visible = false));
      r.render(sc, cam); res.callsNoFx = r.info.render.calls; res.trisNoFx = r.info.render.triangles;
      const B = read();
      fx.forEach((m, i) => (m.visible = vis[i]));
      // silhouettes: only the player (+ its foot ring) / only the warnings, on black
      const pRoot = v.actorNode(w.player.id)?.parent;
      const teles = sc.children.filter((c) => c.isMesh && c.renderOrder === 10 && c.material?.uniforms?.uColor);
      const solo = (set, override) => {
        const saved = sc.children.map((c) => c.visible), bg = sc.background, fog = sc.fog, ov = sc.overrideMaterial;
        sc.children.forEach((c) => (c.visible = set.includes(c) && c.visible));
        sc.background = null; sc.fog = null; if (override) sc.overrideMaterial = override;
        r.setClearColor(0x000000, 1); r.render(sc, cam); const m = read();
        sc.children.forEach((c, i) => (c.visible = saved[i])); sc.background = bg; sc.fog = fog; sc.overrideMaterial = ov;
        return m;
      };
      // the player's own body only (renderOrder 13: drawn after every effect); not its ground shadow or the soft foot ring
      let P = null;
      if (pRoot) { const off = []; pRoot.traverse((o) => { if (o.isMesh && o.renderOrder !== 13 && o.visible) { off.push(o); o.visible = false; } }); P = solo([pRoot], window.__bfxWhite); off.forEach((o) => (o.visible = true)); }
      const T = teles.length ? solo(teles, null) : null;
      let pPx = 0, pCh = 0, tPx = 0, tCh = 0, tSum = 0, eSum = 0, ePx = 0, eCh = 0, eMax = 0, warmNew = 0, resNew = 0;
      let sOut = 0, sOff = 0, sNew = 0, sInh = 0, sGone = 0, sNewMesh = 0, sNewLight = 0, sNewTiny = 0; const sNewAt = [], sMeshAt = [], sLightAt = [];
      // the owner's reserved-colour rule (QA-G): hue within 15 deg of #FF7A1A (25.68) or #FF3355 (350), S >= 0.6, V >= 0.5 (HSV)
      const hsvRes = (d, i) => { const a = d[i] / 255, b = d[i + 1] / 255, c = d[i + 2] / 255, m = Math.max(a, b, c), n = Math.min(a, b, c), z = m - n; if (m < 0.5 || z / m < 0.6) return false; let h = m === a ? 60 * (((b - c) / z) % 6) : m === b ? 60 * ((c - a) / z + 2) : 60 * ((a - b) / z + 4); h = (h + 360) % 360; return Math.abs(((h - 25.6769 + 540) % 360) - 180) <= 15 || Math.abs(((h - 350 + 540) % 360) - 180) <= 15; };
      // a pixel that reads as a warning colour (#FF7A1A / #FF3355 within 40 per channel)
      const isRes = (d, i) => (Math.abs(d[i] - 255) <= 40 && ((Math.abs(d[i + 1] - 122) <= 40 && Math.abs(d[i + 2] - 26) <= 40) || (Math.abs(d[i + 1] - 51) <= 40 && Math.abs(d[i + 2] - 85) <= 40)));
      const warm = (d, i) => { const rr = d[i] / 255, gg = d[i + 1] / 255, bb = d[i + 2] / 255, mx = Math.max(rr, gg, bb), mn = Math.min(rr, gg, bb), dd = mx - mn; if (mx < 0.35 || dd / mx < 0.45) return false; let h = mx === rr ? ((gg - bb) / dd) % 6 : mx === gg ? (bb - rr) / dd + 2 : (rr - gg) / dd + 4; h *= 60; if (h < 0) h += 360; return h >= 320 || h <= 50; };
      for (let i = 0; i < A.length; i += 4) {
        const dl = Math.max(Math.abs(A[i] - B[i]), Math.abs(A[i + 1] - B[i + 1]), Math.abs(A[i + 2] - B[i + 2]));
        if (P && P[i] > 0) { pPx++; if (dl) pCh++; }
        if (T && (T[i] | T[i + 1] | T[i + 2])) {
          tPx++; if (dl > 2) tCh++; tSum += dl;
          if (Math.max(T[i], T[i + 1], T[i + 2]) > 200) { ePx++; eSum += dl; if (dl > 8) eCh++; eMax = Math.max(eMax, dl); } // the >= 90% opaque edge / progress front
        }
        if (warm(A, i) && !warm(B, i)) warmNew++;
        if (isRes(A, i) && !isRes(B, i)) resNew++;
        // owner's rule on the final pixels, outside the warning mask: new = only with the module, inherited = also flag off
        if (!(T && (T[i] | T[i + 1] | T[i + 2]))) {
          const sa = hsvRes(A, i), sz = Z ? hsvRes(Z, i) : sa;
          if (sa) sOut++; if (sz) sOff++;
          if (sa && !sz) {
            sNew++; const rec = [(i / 4) % W, H - 1 - Math.floor(i / 4 / W), A[i], A[i + 1], A[i + 2], Z[i], Z[i + 1], Z[i + 2]];
            if (sNewAt.length < 12) sNewAt.push(rec);
            if (Math.max(Math.abs(A[i] - Z[i]), Math.abs(A[i + 1] - Z[i + 1]), Math.abs(A[i + 2] - Z[i + 2])) <= 1) sNewTiny++;
            if (!hsvRes(B, i)) { sNewMesh++; if (sMeshAt.length < 12) sMeshAt.push(rec); } // not in the band with the meshes hidden: the module's mesh put it there
            else { sNewLight++; if (sLightAt.length < 12) sLightAt.push(rec); }        // in the band with only its lighting: halo / haze / emissive pushed a flag-off material in
          }
          else if (sa && sz) sInh++; else if (sz) sGone++;
        }
      }
      // which batch painted a mesh-caused hit: re-read the frame with only the ground batch hidden, then only the flare batch
      if (sMeshAt.length && fx.length) {
        const gm = sc.getObjectByName('bossfx_ground'), fm = sc.getObjectByName('bossfx_flare'), at = (D, e) => { const o = (e[1] * W + e[0]) * 4; const j = ((H - 1 - e[1]) * W + e[0]) * 4; return [D[j], D[j + 1], D[j + 2]]; };
        const vg = gm?.visible, vf = fm?.visible; let G = null, F2 = null;
        if (gm) { gm.visible = false; r.render(sc, cam); G = read(); gm.visible = vg; }
        if (fm) { fm.visible = false; r.render(sc, cam); F2 = read(); fm.visible = vf; }
        // piece-by-piece inside the ground batch: patch one draw routine out, re-run the frame at dt 0 (alpha 1, as the strips do), read again
        const BF = window.__synesBossFx, wld = window.__synes.world, vars = {};
        if (BF && gm) {
          const redo = () => { BF.frame(wld, 1, 0); r.render(sc, cam); return read(); };
          for (const [k, name] of [['noP2Env', 'drawP2Env'], ['noMote', 'mote'], ['noRing', 'ring'], ['noColumn', 'column'], ['noGem', 'gem'], ['noStar', 'star'], ['noDisc', 'disc']]) {
            const keep = BF[name]; BF[name] = () => {}; const D = redo(); BF[name] = keep; vars[k] = sMeshAt.map((e) => at(D, e));
          }
          redo();
        }
        res.strictMeshVariants = vars;
        res.strictMeshAttrib = sMeshAt.map((e) => ({ at: [e[0], e[1]], withAll: [e[2], e[3], e[4]], flagOff: [e[5], e[6], e[7]], groundHidden: G && at(G, e), flareHidden: F2 && at(F2, e) }));
      }
      Object.assign(res, { strictOutside: sOut, strictOutsideFlagOff: sOff, strictNew: sNew, strictInherited: sInh, strictGone: sGone, strictNewAt: sNewAt, strictNewMesh: sNewMesh, strictNewLight: sNewLight, strictNewTiny: sNewTiny, strictMeshAt: sMeshAt, strictLightAt: sLightAt });
      Object.assign(res, { playerPx: pPx, playerChanged: pCh, telePx: tPx, teleChanged: tCh, teleMeanDelta: tPx ? +(tSum / tPx).toFixed(2) : 0, teleEdgePx: ePx, teleEdgeChanged: eCh, teleEdgeMaxDelta: eMax, teleEdgeMeanDelta: ePx ? +(eSum / ePx).toFixed(2) : 0, warmNew, reservedNew: resNew });
      r.setClearColor(0x000000, 0);
      v.render(w, 1, 0); // put the normal frame back
      return res;
    },
  };
}

async function open(tier) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const page = await ctx.newPage(); page.setDefaultTimeout(240000);
  if (IDENT) await page.addInitScript(() => { let a = 0x9e3779b9; window.__bfxReseed = (k) => { a = 0x9e3779b9 ^ k; }; Math.random = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.__bfxDump = true; });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${base}/?offline&seed=${seed}&start=boss&q=${tier}&autostart&qafreeze${ON ? '&bossfx=v2' : ''}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__synes?.world && window.__synes.state === 'playing', null, { timeout: 90000 });
  await page.addStyleTag({ content: '#victory, #defeat { display: none !important; }' });
  await page.evaluate(install);
  // white override material for the player silhouette (three's MeshBasicMaterial from a mesh already in the scene)
  await page.evaluate(() => {
    let proto = null; window.__synes.view.scene.traverse((o) => { if (!proto && o.isMesh && o.material?.type === 'MeshBasicMaterial') proto = o.material; });
    window.__bfxWhite = new proto.constructor({ color: 0xffffff }); window.__bfxWhite.fog = false; window.__bfxWhite.toneMapped = false;
  });
  return { ctx, page };
}
const raf = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

for (const tier of TIERS) {
  const { ctx, page } = await open(tier);
  const rec = { tier, mode, seed, gpu: GPU, dense: DENSE, moments: {} };
  rec.renderer = await page.evaluate(() => { try { const gl = document.createElement('canvas').getContext('webgl2'); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'n/a'; } catch (e) { return 'err ' + e.message; } });
  const frames = {};
  const snap = async (name, keep = true) => {
    await raf(page);
    const L = await page.evaluate(() => window.__bfx.layers());
    if (L.png) { fs.writeFileSync(path.join(out, `${name}-${tier}-${mode}-canvas.png`), Buffer.from(L.png, 'base64')); delete L.png; }
    await raf(page);
    const file = path.join(out, `${name}-${tier}-${mode}.png`);
    if (IMAGES && keep) await page.screenshot({ path: file });
    return L;
  };
  const strip = async (moment, ticks, beforeEach) => {
    const list = []; let done = 0;
    for (const tk of ticks) {
      if (beforeEach) await beforeEach(tk);
      const n = await page.evaluate((k) => window.__synesQA.stepTicks(k), tk - done); done = tk;
      const L = await snap(`${moment}-f${list.length}`); L.tick = tk; L.stepped = n; list.push(L);
    }
    rec.moments[moment] = list;
    return list;
  };
  // 1) intro: walk into the arena (teleport onto the trigger), then 6 frames
  const reseed = (k) => page.evaluate((k) => window.__bfxReseed?.(k), k); // identity runs: wall-clock frames before this point no longer matter
  await reseed(1);
  await page.evaluate(() => { const w = window.__synes.world; w.player.hp = w.player.maxHp = 99999; return window.__bfx.until((w) => w.bossStarted, 600, (w) => { w.player.x = -2; w.player.z = -70; }); });
  await strip('intro', PHASEONLY ? [3] : DENSE ? range(2, 77, 3) : [3, 9, 17, 26, 39, 57]);
  // 2) lure a charge into the near-right pillar: stand behind it; the warning (charge line) at ~50 %
  await reseed(2);
  const lure = await page.evaluate(() => {
    const w = window.__synes.world, put = (w) => { w.player.x = 5.4; w.player.z = -68.7; w.player.fx = -0.6; w.player.fz = -0.8; };
    put(w);
    const a = window.__bfx.until((w) => w.tele.some((t) => 1 - t.t / t.total >= 0.5), 30 * 8, put);
    return { a, tele: w.tele.map((t) => t.atk.id + ':' + t.shape), boss: [w.boss.x, w.boss.z, w.boss.state] };
  });
  rec.lure = lure;
  rec.moments.tele = [await snap('tele')];
  // 3) stun (pillar or wall), 6 frames; boss HP to 500 so phase 2 starts right after the stun
  await reseed(3);
  rec.stunWait = await page.evaluate(() => window.__bfx.until((w) => w.boss.state === 'stunned', 30 * 6));
  rec.stunInfo = await page.evaluate(() => { const w = window.__synes.world; w.boss.hp = 500; return { st: +w.boss.st.toFixed(2), boss: [+w.boss.x.toFixed(2), +w.boss.z.toFixed(2)] }; });
  await strip('stun', (PHASEONLY ? [2, 6, 15, 27] : DENSE ? range(2, 69, 3) : [2, 6, 15, 27, 45, 69]).filter((t, i) => t < rec.stunInfo.st * 30 + 8 || i < 4));
  // 4) phase shift, 6 frames
  await reseed(4);
  rec.phaseWait = await page.evaluate(() => window.__bfx.until((w) => w.phase === 2, 30 * 8));
  await strip('phase', DENSE || PHASEONLY ? range(1, 70, 3) : [1, 5, 11, 18, 27, 42]);
  // 5) a phase-2 warning at ~50 % (the persistent phase-2 accent is on)
  await reseed(5);
  rec.p2Wait = await page.evaluate(() => window.__bfx.until((w) => w.tele.some((t) => 1 - t.t / t.total >= 0.5), 30 * 12));
  rec.moments.teleP2 = [await snap('teleP2')];
  // 5b) worst case, flag on only: the phase-shift and stun-pop pictures forced onto the same frame as that warning (effects only,
  //     injected into the boss-fx module, the sim and the View never see them), 0.15 s into them
  if (ON) {
    await page.evaluate(() => { const fx = window.__synesBossFx, w = window.__synes.world; fx.onEvents([{ t: 'boss-phase' }, { t: 'stun', id: w.boss.id, long: true }], w); fx.advance(0.15); });
    rec.moments.overlap = [await snap('overlap')];
  }
  await page.evaluate(() => window.__bfx.silent(40)); // both modes (same sim): the injected pictures are long over before the kill
  // 6) victory: boss HP 1, stand in front of it, attack until it falls; then the View is drawn forward in 1/30 s steps
  await reseed(6);
  rec.winWait = await page.evaluate(async () => {
    const w = window.__synes.world; w.boss.hp = 1;
    for (let i = 0; i < 120 && !w.finished; i++) {
      const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1;
      if (i % 8 === 0) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' })), window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyJ' }));
      window.__bfxReseed?.(1000 + i); // identity runs: audio and other wall-clock users of Math.random before this tick no longer matter
      window.__synesQA.stepTicks(1, false);
    }
    return { finished: w.finished, victory: w.victory, tick: w.tick };
  });
  {
    const list = []; let t = 0;
    for (const target of PHASEONLY ? [0.3] : DENSE ? [...range(0.05, 1.65, 0.1), 2.0, 2.5, 3.0, 3.5, 4.0] : [0.05, 0.3, 0.6, 0.9, 1.3, 2.5, 4.0]) {
      t = await page.evaluate(({ t, target }) => { const s = window.__synes; while (t < target - 1e-6) { const d = Math.min(1 / 30, target - t); s.view.render(s.world, 1, d); t += d; } return t; }, { t, target });
      const L = await snap(`victory-f${list.length}`); L.t = target; list.push(L);
    }
    rec.moments.victory = list;
    if (IMAGES) { await page.addStyleTag({ content: '#victory { display: flex !important; }' }); await page.evaluate(() => document.querySelector('#victory')?.classList.add('show')); await raf(page); await page.waitForTimeout(400); await page.screenshot({ path: path.join(out, `victory-card-${tier}-${mode}.png`) }); }
  }
  rec.fired = await page.evaluate(() => window.__synesBossFx?.fired ?? null);
  fs.writeFileSync(path.join(out, `stats-${tier}-${mode}.json`), JSON.stringify(rec, null, 1));
  const max = (k) => Math.max(...Object.values(rec.moments).flat().map((m) => m[k]));
  console.log(tier, mode, 'calls max', max('calls'), 'tris max', max('tris'), 'programs', max('programs'), 'textures', max('textures'), 'playerChanged max', max('playerChanged'), 'teleEdgeChanged max', max('teleEdgeChanged'), 'warmNew max', max('warmNew'), 'reservedNew max', max('reservedNew'), 'strictNew max', max('strictNew'), 'strictOutside max', max('strictOutside'));
  await ctx.close();
}
await browser.close();
