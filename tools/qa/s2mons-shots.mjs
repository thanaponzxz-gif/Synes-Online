// T1 trial ?s2mons=1 (owner 2026-12-07): the owner's stage-2 golem / yeti on the frost lake. Frozen-sim shots + filmstrips:
// walk (golem + yeti), the basic attacks at their impact tick, the ringed attacks (golem hop / stomp, yeti rush / swipe) from the
// tell through the last ring tick to the impact frame. Each strip frame is cropped around the monster and captioned with the tick
// offset from the impact, the clip and its frame. Calls / triangles of every full shot are in the JSON.
//   node tools/qa/s2mons-shots.mjs <Seyrin build dir> <outDir> [--tiers low,medium] [--vps 844x390,390x844] [--qs '&x=1']
// The build must be a Seyrin offline build (SYNES_SEYRIN_PUBLIC=1). Edge + SwiftShader, touch phone context, DPR 1.
// Run it through C:/SYNES_ASSETS/_locks/heavylock.mjs (one heavy job at a time).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from './pw.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const pos = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [build, out] = pos;
if (!build || !out || !fs.existsSync(build)) { console.error('usage: s2mons-shots.mjs <build dir> <outDir> [--tiers low,medium] [--vps WxH,WxH] [--qs q]'); process.exit(2); }
const TIERS = opt('tiers', 'low,medium').split(','), VPS = opt('vps', '844x390,390x844').split(',').map((s) => s.split('x').map(Number)), QS = opt('qs', '');
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.bin': 'application/octet-stream', '.gltf': 'model/gltf+json', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => { let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html'; const f = path.join(build, p); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); res.end(fs.readFileSync(f)); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/`;
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const report = { qs: QS, note: 'Edge + SwiftShader, touch, DPR 1, sim frozen and stepped (?qafreeze); calls/tris = the last drawn frame', runs: {} };

// page helpers (run in the page) --------------------------------------------------------------------------------------------------
const STEP = (n) => { const w = window.__synes.world; window.__synesQA.stepTicks(n); w.player.hp = w.player.maxHp; return w.tick; };
async function step(page, n = 1) { return page.evaluate(STEP, n); }
async function settle(page) { await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))); }
/** actor facts + the puppet's clip state + where it is on screen */
async function look(page, id) {
  return page.evaluate((id) => {
    const s = window.__synes, w = s.world, v = s.view, a = w.actors.find((x) => x.id === id), av = v.actors.get(id), lib = av?.lib;
    const q = lib?.qa ? lib.qa() : null, cam = v.camera, p = cam.position.clone();
    p.set(a.x, 0.9, a.z).project(cam);
    const i = v.renderer.info.render;
    return { id, kind: a.kind, state: a.state, atk: a.atk, st: +a.st.toFixed(3), x: +a.x.toFixed(2), z: +a.z.toFixed(2), tick: w.tick, species: lib?.species ?? null,
      clip: q?.clip ?? null, frame: q ? +(q.curTime * 30).toFixed(1) : null, impactFrame: q ? Math.round(q.impactT * 30) : null, ts: q?.ts ?? null, walkRate: q ? +q.walkRate.toFixed(2) : null,
      rings: w.tele.filter((t) => t.owner === id).length, sx: (p.x + 1) / 2 * innerWidth, sy: (1 - p.y) / 2 * innerHeight, calls: i.calls, tris: i.triangles };
  }, id);
}
async function crop(page, l, file, W, H) {
  const s = Math.round(Math.min(W, H) * 0.45), x = Math.max(0, Math.min(W - s, Math.round(l.sx - s / 2))), y = Math.max(0, Math.min(H - s, Math.round(l.sy - s * 0.55)));
  fs.writeFileSync(file, await page.screenshot({ clip: { x, y, width: s, height: s } }));
}
/** a captioned sheet of strip frames */
async function sheet(page, frames, title, file) {
  const p = await browser.newPage({ viewport: { width: 1400, height: 700 } });
  await p.setContent(`<html><body style="margin:0;background:#141b24;color:#e8eef5;font:13px sans-serif"><h3 style="margin:8px">${title}</h3><main style="display:flex;flex-wrap:wrap;gap:6px;padding:0 8px 8px"></main></body></html>`);
  await p.evaluate((cards) => {
    const m = document.querySelector('main');
    for (const c of cards) { const d = document.createElement('div'); d.style.width = '220px'; const i = document.createElement('img'); i.src = c.src; i.style.width = '220px'; i.style.border = c.mark ? '3px solid #fff' : '3px solid transparent'; const t = document.createElement('div'); t.textContent = c.cap; d.append(i, t); m.append(d); }
  }, frames.map((f) => ({ src: 'data:image/png;base64,' + fs.readFileSync(f.file).toString('base64'), cap: f.cap, mark: f.mark })));
  await p.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  fs.writeFileSync(file, await p.screenshot({ fullPage: true })); await p.close();
}
const cap = (l, k) => `${k >= 0 ? '+' : ''}${k}t · ${l.state}${l.atk ? '/' + l.atk : ''} · ${l.clip ?? '-'} f${l.frame ?? '-'}${l.rings ? ' · ring' : ''}`;

/** steps (without drawing) until a `kind` actor starts an `atk` tell; returns its id on that tick, or null after `max` ticks */
async function waitTell(page, kind, atk, max = 900) {
  return page.evaluate(({ kind, atk, max }) => {
    const w = window.__synes.world, prev = new Map(w.actors.map((a) => [a.id, a.state]));
    for (let i = 0; i < max; i++) {
      window.__synesQA.stepTicks(1, false); w.player.hp = w.player.maxHp;
      for (const a of w.actors) { if (a.kind === kind && a.alive && a.state === 'windup' && prev.get(a.id) !== 'windup' && a.atk === atk) return a.id; prev.set(a.id, a.state); }
    }
    return null;
  }, { kind, atk, max });
}

for (const tier of TIERS) for (const [W, H] of VPS) {
  const tag = `${tier}-${W > H ? 'land' : 'port'}`, dir = path.join(out, tag); fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { try { localStorage.setItem('synes.player', 'knight'); } catch {} });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&stage=2&q=${tier}&autostart&qafreeze&qa&seed=3&s2mons=1${QS}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing' && window.__synesQA, null, { timeout: 240000 });
  await page.addStyleTag({ content: '#hint{visibility:hidden!important}' });
  const run = { species: await page.evaluate(() => [...window.__synes.view.actors.values()].filter((v) => v.lib).map((v) => `${v.a.kind}:${v.lib.species}`).reduce((m, s) => (m[s] = (m[s] ?? 0) + 1, m), {})), strips: {}, shots: {}, errors };
  console.log(tag, 'species', JSON.stringify(run.species));
  const roll = (n) => page.evaluate((n) => { const r = window.__synes.world.rng; r.__int ??= r.int.bind(r); r.int = n === null ? r.__int : () => n; }, n);
  const place = (x, z) => page.evaluate(([x, z]) => { const p = window.__synes.world.player; p.x = x; p.z = z; p.fx = 0; p.fz = -1; }, [x, z]);

  // QA set-up (frozen sim, written directly like frost-span's teleport): one monster of `kind` on the open ice of the lake at
  // (mx, mz), awake; every other common monster idle at the camp, 40 m away; the player at (px, pz) facing it. Returns its id.
  const isolate = (kind, mx, mz, px, pz) => page.evaluate(([kind, mx, mz, px, pz]) => {
    const w = window.__synes.world, mobs = w.actors.filter((a) => (a.kind === 'puffcap' || a.kind === 'thornling') && a.alive);
    const t = mobs.find((a) => a.kind === kind);
    mobs.forEach((a, i) => { if (a === t) return; a.x = -6 + (i % 6) * 2; a.z = 2 + Math.floor(i / 6) * 2; a.active = false; a.state = 'idle'; a.atk = ''; });
    w.tele = w.tele.filter((x) => x.owner !== t.id);
    t.x = mx; t.z = mz; t.active = true; t.state = 'approach'; t.atk = ''; t.st = 0; t.fx = 0; t.fz = 1;
    const p = w.player; p.x = px; p.z = pz; p.fx = 0; p.fz = -1;
    return t.id;
  }, [kind, mx, mz, px, pz]);
  const LAKE = [2, -42];

  // 1) walk: one golem / one yeti starts 7 m north of the player on the ice and walks in (rate = the walk clip's play rate)
  await roll(99);
  for (const [kind, name] of [['puffcap', 'golem'], ['thornling', 'yeti']]) {
    const id = await isolate(kind, LAKE[0], LAKE[1] - 7, LAKE[0], LAKE[1]); const strip = run.strips[`walk-${name}`] = [];
    for (let k = 0; k <= 36; k += 4) {
      await step(page, k ? 4 : 1); await settle(page);
      const l = await look(page, id), f = path.join(dir, `walk-${name}-${k}.png`); await crop(page, l, f, W, H);
      strip.push({ k, ...l, file: f, cap: `${k}t · ${l.state}${l.atk ? '/' + l.atk : ''} · ${l.clip} f${l.frame} · ×${l.walkRate}` });
    }
  }
  // 2) the basic attacks (no ring) and 3) the ringed ones (golem hop -> stomp, yeti rush -> swipe): the monster 1.6 m from the
  // player; frames from the tell to past the impact; the ring's last tick and the impact tick as full shots too
  for (const [kind, atk, name, lead, ringLast, r] of [['puffcap', 'basic', 'basic-golem', 21, -1, 99], ['thornling', 'basic', 'basic-yeti', 24, -1, 99], ['puffcap', 'hop', 'golem-hop', 38, 34, 0], ['thornling', 'rush', 'yeti-rush', 30, 26, 0]]) {
    await roll(r); await isolate(kind, LAKE[0], LAKE[1] - 1.6, LAKE[0], LAKE[1]);
    const id = await waitTell(page, kind, atk, 300); if (id === null) { run.strips[name] = 'no tell'; continue; }
    const strip = run.strips[name] = [];
    const keep = ringLast < 0 ? [0, Math.round(lead / 2), lead - 4, lead - 2, lead - 1, lead, lead + 3, lead + 6, lead + 10] : [0, 10, 20, ringLast - 4, ringLast, ringLast + 1, lead - 1, lead, lead + 4, lead + 8];
    for (let k = 0; k <= keep[keep.length - 1]; k++) {
      await step(page, k ? 1 : 0); // k = 0: draw the tell tick the search stepped to without drawing
      if (!keep.includes(k)) continue;
      await settle(page); const l = await look(page, id), f = path.join(dir, `${name}-${k}.png`); await crop(page, l, f, W, H);
      strip.push({ k: k - lead, ...l, file: f, cap: cap(l, k - lead), mark: k === lead || k === ringLast });
      if (k === ringLast || k === lead) { const tagk = k === lead ? 'impact' : 'ringlast', full = path.join(dir, `${name}-${tagk}-full.png`); fs.writeFileSync(full, await page.screenshot()); run.shots[`${name}-${tagk}`] = { ...l, file: full }; }
    }
  }
  await roll(null);
  for (const [name, s] of Object.entries(run.strips)) if (Array.isArray(s) && s.length) await sheet(page, s, `${tag} · ${name} (k = ticks from the impact tick; white = ring's last tick / impact)`, path.join(dir, `sheet-${name}.png`));
  console.log(tag, 'errors', errors.length, Object.entries(run.shots).map(([k, v]) => `${k}: calls ${v.calls} tris ${v.tris} ${v.clip} f${v.frame} ring ${v.rings}`).join(' | '));
  report.runs[tag] = run;
  await ctx.close();
}
fs.writeFileSync(path.join(out, 's2mons-shots.json'), JSON.stringify(report, (k, v) => (k === 'file' ? path.relative(out, v) : v), 2));
await browser.close(); srv.close();
