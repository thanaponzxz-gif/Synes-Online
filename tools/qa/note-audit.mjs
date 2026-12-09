// note-audit.mjs: which synthesized tones ("notes") a player hears on a build (owner 2026-12-07 "เสียงในเกมยังมีเป็นโน้ตอยู่").
//   node tools/qa/note-audit.mjs <url> <outDir> [classes=knight,mage,ranger] [huntS=60] [bossS=60]
// Every OscillatorNode the page starts is logged with its wave, frequencies, length, the sim tick and the call stack (use a build made
// with `--minify false`: the stack then names the function that made the tone). Buffer sources are logged too, marked real (a decoded
// sound file) or synth (generated noise). Per class two runs, both offline (no server), Low quality:
//   hunt = stage 1 from the camp with Auto on (it fights the field), the player taps dodge / potion / ult by keyboard now and then;
//   boss = the pre-boss checkpoint, the hero is put into the arena, Auto fights the boss, dodge / ult taps as above; after `bossS` the
//          boss is set to 1 HP and the hero hits it (victory sound); the pause button is tapped once (UI tap).
// The hero's HP is held high (offline only) so a run is not cut short; the meter is filled before each ult tap. Writes
// <outDir>/notes-<class>-<run>.json (raw) and <outDir>/summary.json (grouped by the function that made the tone).
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [url, out = 'note-audit', clsArg = 'knight,mage,ranger', huntS = '60', bossS = '60'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const base = url.replace(/\/?$/, '/');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** runs in the page before any of its code: wraps the Web Audio node factories */
function instrument() {
  const W = window; W.__notes = []; W.__fetched = [];
  const decoded = new WeakSet();
  const dec = BaseAudioContext.prototype.decodeAudioData;
  BaseAudioContext.prototype.decodeAudioData = function (buf, ok, bad) {
    const p = dec.call(this, buf, ok && ((b) => { decoded.add(b); ok(b); }), bad);
    return p && p.then ? p.then((b) => { decoded.add(b); return b; }) : p;
  };
  const frames = () => (new Error().stack || '').split('\n').slice(3, 13).map((s) => s.trim().replace(/^at /, '').replace(/ \(.*$/, '').replace(/^https?:.*$/, '?'));
  const now = () => ({ t: Math.round(performance.now()), tick: W.__synes?.world?.tick ?? -1, state: W.__synes?.state ?? '' });
  const osc = BaseAudioContext.prototype.createOscillator;
  BaseAudioContext.prototype.createOscillator = function () {
    const o = osc.call(this), rec = { k: 'osc', ...now(), hz: [], stack: frames() };
    const f = o.frequency, sv = f.setValueAtTime.bind(f), d = Object.getOwnPropertyDescriptor(AudioParam.prototype, 'value');
    f.setValueAtTime = (v, t) => { rec.hz.push(Math.round(v * 100) / 100); return sv(v, t); };
    Object.defineProperty(f, 'value', { configurable: true, get() { return d.get.call(f); }, set(v) { rec.hz.push(Math.round(v * 100) / 100); d.set.call(f, v); } });
    const st = o.start.bind(o), sp = o.stop.bind(o);
    o.start = (t = 0) => { rec.type = o.type; rec.at = t; rec.ctxT = this.currentTime; W.__notes.push(rec); return st(t); };
    o.stop = (t = 0) => { rec.dur = Math.round((t - (rec.at || this.currentTime)) * 1000) / 1000; return sp(t); };
    return o;
  };
  const bsrc = BaseAudioContext.prototype.createBufferSource;
  BaseAudioContext.prototype.createBufferSource = function () {
    const s = bsrc.call(this), rec = { k: 'buf', ...now(), stack: frames() };
    const st = s.start.bind(s);
    s.start = (...a) => { rec.real = s.buffer ? decoded.has(s.buffer) : null; rec.len = s.buffer ? Math.round(s.buffer.duration * 1000) / 1000 : null; W.__notes.push(rec); return st(...a); };
    return s;
  };
  const f0 = W.fetch; W.fetch = (u, ...a) => { const s = String(u && u.url || u); if (/\/sfx\//.test(s)) W.__fetched.push(s.replace(/^.*\/sfx\//, 'sfx/')); return f0(u, ...a); };
}

async function open(vw, vh, q) {
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
  await ctx.addInitScript(instrument);
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?offline&offlinevault=0&q=low&seed=3&autostart${q}&nc=${Date.now()}`);
  await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 240000 });
  return { ctx, page, errors };
}
const hold = (page) => page.evaluate(() => { const w = window.__synes.world; w.player.maxHp = 99999; w.player.hp = 99999; });
/** `secs` of play: Auto on, a dodge every ~2.6 s, an ult every ~7 s (meter filled first), a potion once (hurt first) */
async function play(page, secs) {
  await page.evaluate(() => document.querySelector('#btn-auto')?.click());
  const t0 = Date.now(); let k = 0;
  while (Date.now() - t0 < secs * 1000) {
    await sleep(650); k++; await hold(page);
    if (k % 4 === 0) await page.keyboard.press('KeyK');
    if (k % 11 === 5) { await page.evaluate(() => { const ns = window.__synes.world.ns; if (ns) ns.meter = 100; }); await page.keyboard.press('Digit4'); }
    if (k === 7) { await page.evaluate(() => { const p = window.__synes.world.player; p.hp = Math.round(p.maxHp * 0.5); }); await page.keyboard.press('KeyQ'); }
    const st = await page.evaluate(() => window.__synes.state); if (st !== 'playing') break;
  }
}
async function grab(page, errors, tag) {
  const r = await page.evaluate(() => ({ notes: window.__notes, fetched: window.__fetched, real: (() => { try { const l = window.__soundLane, x = l?.real; if (!x) return null; const all = ['swing', 'spin', 'hit', 'hit_heavy', 'hit_light', 'counter', 'glass', 'hurt', 'slam', 'storm', 'bolt', 'bow', 'arrow', 'fire_down', 'ult_hit', 'ult_final', 'fire_tail', 'ui_tap']; return { state: x.state ?? null, has: typeof x.has === 'function' ? all.filter((k) => x.has(k)) : null }; } catch (e) { return String(e); } })() }));
  r.errors = errors; fs.writeFileSync(path.join(out, `notes-${tag}.json`), JSON.stringify(r, null, 1));
  return r;
}

const all = {};
for (const cls of clsArg.split(',')) {
  { // hunt
    const { ctx, page, errors } = await open(844, 390, `&player=${cls}`);
    await sleep(1500); await play(page, +huntS);
    all[`${cls}-hunt`] = await grab(page, errors, `${cls}-hunt`); await ctx.close();
  }
  { // boss
    const { ctx, page, errors } = await open(844, 390, `&player=${cls}&start=boss`);
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) { const ok = await page.evaluate(() => { const w = window.__synes.world; w.player.hp = w.player.maxHp = 99999; if (!w.bossStarted) { const b = w.boss; w.player.x = b.x; w.player.z = b.z + 7; } return w.bossStarted; }); if (ok) break; await sleep(150); }
    await play(page, +bossS);
    await page.evaluate(() => { document.querySelector('#btn-pause')?.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await sleep(400);
    await page.evaluate(() => document.querySelector('#btn-resume')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await sleep(400);
    const t1 = Date.now();
    while (Date.now() - t1 < 30000) {
      const won = await page.evaluate(() => { const w = window.__synes.world; if (w.victory) return true; w.player.hp = w.player.maxHp = 99999; w.boss.hp = Math.min(w.boss.hp, 1); const b = w.boss; w.player.x = b.x; w.player.z = b.z + b.r + 0.9; w.player.fx = 0; w.player.fz = -1; return false; });
      if (won) break;
      await page.keyboard.press('KeyJ'); await sleep(120);
    }
    await sleep(2500); // the victory jingle
    all[`${cls}-boss`] = await grab(page, errors, `${cls}-boss`); await ctx.close();
  }
}
await browser.close();

// ---- grouping: by the function that made the tone and its caller (stack frames 0-2, the wrapper frames already dropped)
const groups = {};
for (const [run, r] of Object.entries(all)) for (const n of r.notes) {
  if (n.k === 'buf' && n.real) { const g = groups['REAL FILE'] ??= { kind: 'real', runs: {}, n: 0 }; g.n++; g.runs[run] = (g.runs[run] ?? 0) + 1; continue; }
  const key = `${n.k === 'osc' ? 'TONE' : 'NOISE'} · ${n.stack.slice(0, 3).join(' < ')}`;
  const g = groups[key] ??= { kind: n.k === 'osc' ? 'tone' : 'noise', runs: {}, n: 0, hz: {}, types: {}, durs: [], states: {} };
  g.n++; g.runs[run] = (g.runs[run] ?? 0) + 1; if (n.k === 'osc') { const h = n.hz.join('>') || '440(default)'; g.hz[h] = (g.hz[h] ?? 0) + 1; g.types[n.type] = (g.types[n.type] ?? 0) + 1; if (g.durs.length < 6) g.durs.push(n.dur); }
  g.states[n.state] = (g.states[n.state] ?? 0) + 1;
}
const summary = { url, runs: Object.fromEntries(Object.entries(all).map(([k, r]) => [k, { tones: r.notes.filter((n) => n.k === 'osc').length, noise: r.notes.filter((n) => n.k === 'buf' && !n.real).length, real: r.notes.filter((n) => n.k === 'buf' && n.real).length, fetched: r.fetched.length, lane: r.real, errors: r.errors }])), groups };
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary.runs));
for (const [k, g] of Object.entries(groups).sort((a, b) => b[1].n - a[1].n)) console.log(String(g.n).padStart(5), k, g.hz ? JSON.stringify(g.hz).slice(0, 160) : '');
