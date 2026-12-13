// Builds the two test sets for the hero walk page into a folder OUTSIDE the repo.
//   set A: rendered now from the M2 prototype (<src>/anim-v03/out/proto), CPU, walk/idle/cast x 8 directions
//   set B: packed from the AI-2D trial frames (<src>/m3-ai2d/out/frames + frames.json)
// Usage:
//   node reborn/sandbox/hero/export.mjs --src <asset folder R> [--out <dir>] [--height 256] [--jobs 6] [--only A|B]
// Output: <out>/sets.json, <out>/A/set.json + strips, <out>/B/set.json + strips (layout: see logic.js validateSet)
import { fork } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, encodePng } from '../../tools/atlas/png.ts';
import { DIRS, DIR_YAW, validateSet } from './logic.js';

const here = dirname(fileURLToPath(import.meta.url));
// default: sibling folder of the repo checkout (outside the repo); override with --out or REBORN_SANDBOX_DIR
const DEFAULT_OUT = process.env.REBORN_SANDBOX_DIR || resolve(here, '..', '..', '..', '..', 'reborn-sandbox');

function args(argv) {
  const o = { out: DEFAULT_OUT, height: 256, jobs: Math.max(1, Math.min(6, cpus().length - 2)), only: '' };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i], v = argv[i + 1];
    if (k === '--src') { o.src = v; i++; } else if (k === '--out') { o.out = v; i++; } else if (k === '--height') { o.height = +v; i++; } else if (k === '--jobs') { o.jobs = +v; i++; } else if (k === '--only') { o.only = String(v).toUpperCase(); i++; } else if (k === '-h' || k === '--help') { o.help = true; } else throw new Error(`unknown flag ${k}`);
  }
  return o;
}

const WALK_SPEED = 1 / 48; // T per tick: the prototype ground moves t/30/1.6 T (dir8.mjs) = 1/48 per tick
const GROUND_DEPTH = 0.65; // the prototype ground squeezes depth by .65

function clearPngs(dir) {
  mkdirSync(dir, { recursive: true });
  for (const f of readdirSync(dir)) if (f.endsWith('.png') || f === 'set.json') unlinkSync(join(dir, f));
}

// ---------- set A ----------
async function exportA(o) {
  const proto = join(o.src, 'anim-v03', 'out', 'proto');
  if (!existsSync(join(proto, 'hero.mjs'))) throw new Error(`set A: hero.mjs not found under ${proto}`);
  const outDir = join(o.out, 'A');
  clearPngs(outDir);
  const H = o.height, size = Math.ceil(H * 1.4), pivot = [Math.floor(size / 2), size - Math.ceil(H * 0.158)];
  const CLIPS = {
    walk: { loop: true, ticks: [...Array(18).keys()], hold: 1 },
    idle: { loop: true, ticks: [...Array(24).keys()].map((i) => i * 2), hold: 2 },
    cast: { loop: false, ticks: [...Array(18).keys()], hold: 1 },
  };
  const jobs = [];
  for (const [clip, c] of Object.entries(CLIPS)) DIRS.forEach((dir, i) => jobs.push({ clip, dir, yaw: DIR_YAW[i], ticks: c.ticks, file: `${clip}_${dir}.png` }));
  // biggest jobs first, round robin over workers
  jobs.sort((a, b) => b.ticks.length - a.ticks.length);
  const nw = Math.max(1, Math.min(o.jobs, jobs.length)), parts = [...Array(nw)].map(() => []);
  jobs.forEach((j, i) => parts[i % nw].push(j));
  const t0 = Date.now();
  await Promise.all(parts.map((part) => new Promise((ok, fail) => {
    const ch = fork(join(here, 'render-a.mjs'), [], { cwd: proto, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    ch.on('message', (m) => { ch.kill(); m.error ? fail(new Error(m.error)) : ok(m); });
    ch.on('exit', (code) => { if (code) fail(new Error(`render worker exit ${code}`)); });
    ch.send({ outDir: resolve(outDir), height: H, size, pivot, jobs: part });
  })));
  console.log(`set A: ${jobs.length} strips rendered in ${((Date.now() - t0) / 1000).toFixed(1)} s (${nw} workers)`);
  const clips = {};
  for (const [clip, c] of Object.entries(CLIPS)) {
    clips[clip] = { loop: c.loop, dirs: {} };
    for (const dir of DIRS) {
      clips[clip].dirs[dir] = {
        sheet: `${clip}_${dir}.png`,
        frames: c.ticks.map((t, i) => ({ id: `${clip}_${dir}_t${String(t).padStart(2, '0')}`, x: i * size, y: 0, w: size, h: size, px: pivot[0], py: pivot[1], hold: c.hold })),
      };
    }
  }
  return {
    schema: 'reborn-sandbox-set/1', id: 'A', label: 'A: 3D→2D (M2)', heightPx: H, walkSpeed: WALK_SPEED, groundDepth: GROUND_DEPTH,
    note: 'Rendered by the M2 prototype renderer (anim-v03/out/proto, hero.mjs + poses.mjs, motion_v02). Prototype quality, not approved for production. No turn clip (page turns by stepping directions).',
    clips,
  };
}

// ---------- set B ----------
const TOKEN = { s: 'S', se: 'SE', e: 'E', ne: 'NE', n: 'N', nw: 'NW', w: 'W', sw: 'SW' };

/** Remove big near-white blobs left by background removal (same rule as the prototype's three.mjs). */
function cleanWhite(img) {
  const { width: w, height: h, data: d } = img, N = w * h;
  const white = (i) => d[i * 4 + 3] > 40 && Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) >= 238;
  const seen = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (seen[i] || !white(i)) continue;
    const q = [i];
    seen[i] = 1;
    for (let k = 0; k < q.length; k++) {
      const u = q[k], x = u % w;
      for (const v of [x ? u - 1 : -1, x < w - 1 ? u + 1 : -1, u - w, u + w]) if (v >= 0 && v < N && !seen[v] && white(v)) { seen[v] = 1; q.push(v); }
    }
    if (q.length > 420) for (const u of q) d[u * 4 + 3] = 0;
  }
}

/** Area-average downscale (alpha weighted) to `s` of the size. */
function downscale(img, s) {
  const W = Math.round(img.width * s), H = Math.round(img.height * s), out = new Uint8Array(W * H * 4), d = img.data, iw = img.width, ih = img.height;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const x0 = x / s, x1 = (x + 1) / s, y0 = y / s, y1 = (y + 1) / s;
    let r = 0, g = 0, b = 0, a = 0, area = 0;
    for (let v = Math.floor(y0); v < Math.min(ih, Math.ceil(y1)); v++) {
      const wy = Math.min(y1, v + 1) - Math.max(y0, v);
      for (let u = Math.floor(x0); u < Math.min(iw, Math.ceil(x1)); u++) {
        const wgt = wy * (Math.min(x1, u + 1) - Math.max(x0, u)), q = (v * iw + u) * 4, al = d[q + 3] / 255 * wgt;
        r += d[q] * al; g += d[q + 1] * al; b += d[q + 2] * al; a += al; area += wgt;
      }
    }
    const o = (y * W + x) * 4;
    if (a > 0) { out[o] = Math.round(r / a); out[o + 1] = Math.round(g / a); out[o + 2] = Math.round(b / a); out[o + 3] = Math.round(a / area * 255); }
  }
  return { width: W, height: H, data: out };
}

function exportB(o) {
  const base = join(o.src, 'm3-ai2d', 'out');
  const list = JSON.parse(readFileSync(join(base, 'frames.json'), 'utf8'));
  const outDir = join(o.out, 'B');
  clearPngs(outDir);
  // the AI frames carry a 700 px hat-to-sole calibration; the prototype fitted them to the M2 size with one
  // global factor (proto/m3fit.json "scale"); use it so A and B stand the same height at the same size setting
  let fit = 1;
  const fitFile = join(o.src, 'anim-v03', 'out', 'proto', 'm3fit.json');
  if (existsSync(fitFile)) fit = JSON.parse(readFileSync(fitFile, 'utf8')).scale || 1;
  const srcHeight = 700 / fit, s = o.height / srcHeight;
  const groups = new Map();
  for (const f of list) {
    const m = /^(walk|idle|cast|turn)_([a-z]+)_f\d+$/.exec(f.id);
    if (!m || !TOKEN[m[2]]) { console.warn(`set B: skipped ${f.id}`); continue; }
    const key = `${m[1]}/${TOKEN[m[2]]}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(f);
  }
  const clips = {};
  for (const [key, fs] of groups) {
    const [clip, dir] = key.split('/');
    fs.sort((a, b) => a.tick - b.tick);
    const imgs = fs.map((f) => {
      const img = decodePng(readFileSync(join(base, 'frames', `${f.id}.png`)));
      cleanWhite(img);
      return downscale(img, s);
    });
    if (imgs.some(im => im.width !== imgs[0].width || im.height !== imgs[0].height)) throw new Error(`${clip}_${dir}: painted frames differ in size`);
    const cw = imgs[0].width, ch = imgs[0].height, W = cw * imgs.length, strip = new Uint8Array(W * ch * 4);
    imgs.forEach((im, i) => { for (let y = 0; y < ch; y++) strip.set(im.data.subarray(y * cw * 4, (y + 1) * cw * 4), (y * W + i * cw) * 4); });
    const sheet = `${clip}_${dir}.png`;
    writeFileSync(join(outDir, sheet), encodePng({ width: W, height: ch, data: strip }));
    clips[clip] ??= { loop: clip === 'walk' || clip === 'idle', dirs: {} };
    clips[clip].dirs[dir] = {
      sheet,
      frames: fs.map((f, i) => ({ id: f.id, x: i * cw, y: 0, w: cw, h: ch, px: +(f.pivot[0] * s).toFixed(2), py: +(f.pivot[1] * s).toFixed(2), hold: Math.max(1, f.hold | 0) })),
    };
  }
  console.log(`set B: ${list.length} frames packed into ${groups.size} strips`);
  return {
    schema: 'reborn-sandbox-set/1', id: 'B', label: 'B: AI 2D (M3)', heightPx: o.height, walkSpeed: WALK_SPEED, groundDepth: GROUND_DEPTH,
    note: `Packed from m3-ai2d/out/frames (frames.json ticks/holds/pivots). All frames failed the trial pose gate (accepted=false); shown for comparison only. Scale: hat-to-sole ${srcHeight.toFixed(1)} px (700 / m3fit scale ${fit}). m3fit per-frame shifts not applied: frames.json pivot used.`,
    clips,
  };
}

/** Crop every cell of a strip to the union of their opaque boxes (+2 px), and fix rects/pivots. Saves phone memory. */
function trimSet(set, dir) {
  for (const clip of Object.values(set.clips)) for (const view of Object.values(clip.dirs)) {
    const file = join(dir, view.sheet), img = decodePng(readFileSync(file)), fr = view.frames;
    const cw = fr[0].w, ch = fr[0].h;
    let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
    fr.forEach((f) => { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (img.data[((f.y + y) * img.width + f.x + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } });
    if (x1 < 0) continue;
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(cw - 1, x1 + 2); y1 = Math.min(ch - 1, y1 + 2);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, W = w * fr.length, out = new Uint8Array(W * h * 4);
    fr.forEach((f, i) => { for (let y = 0; y < h; y++) out.set(img.data.subarray(((f.y + y0 + y) * img.width + f.x + x0) * 4, ((f.y + y0 + y) * img.width + f.x + x0 + w) * 4), (y * W + i * w) * 4); });
    writeFileSync(file, encodePng({ width: W, height: h, data: out }));
    fr.forEach((f, i) => { f.x = i * w; f.y = 0; f.w = w; f.h = h; f.px = +(f.px - x0).toFixed(2); f.py = +(f.py - y0).toFixed(2); });
  }
}

async function main() {
  const o = args(process.argv.slice(2));
  if (o.help || !o.src) {
    console.log('usage: node reborn/sandbox/hero/export.mjs --src <asset folder R> [--out <dir>] [--height 256] [--jobs N] [--only A|B]');
    process.exit(o.help ? 0 : 2);
  }
  if (![64, 128, 192, 256, 384].includes(o.height)) throw new Error('--height must be 64, 128, 192, 256 or 384');
  const repo = resolve(here, '..', '..', '..');
  { const rel = relative(repo, resolve(o.out)); if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) throw new Error('--out must be outside the repo'); }
  mkdirSync(o.out, { recursive: true });
  const t0 = Date.now();
  const sets = [];
  for (const [id, fn] of [['A', exportA], ['B', exportB]]) {
    if (o.only && o.only !== id) continue;
    const set = await fn(o);
    trimSet(set, join(o.out, id));
    const bad = validateSet(set);
    if (bad.length) throw new Error(`set ${id} invalid:\n  ${bad.join('\n  ')}`);
    writeFileSync(join(o.out, id, 'set.json'), JSON.stringify(set, null, 1));
    sets.push({ id, label: set.label, path: `${id}/set.json` });
  }
  // keep sets already in the folder when only one was rebuilt
  const idxFile = join(o.out, 'sets.json');
  const old = existsSync(idxFile) ? JSON.parse(readFileSync(idxFile, 'utf8')).sets || [] : [];
  const all = [...sets, ...old.filter((s) => !sets.some((n) => n.id === s.id) && existsSync(join(o.out, s.path)))].sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(idxFile, JSON.stringify({ schema: 'reborn-sandbox-sets/1', sets: all }, null, 1));
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${resolve(o.out)}`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
