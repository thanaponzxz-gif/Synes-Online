// Builds the real combat / UI sounds and the optional stage music (owner 2026-12-05) into a folder OUTSIDE this public repo.
//   node tools/sfx/build-real-sfx.mjs <assetLibraryDir> <outDir> [spec]   (library = C:/SYNES_ASSETS/ASSET_LIBRARY/Audio)
// Reads tools/sfx/real-sfx-spec.json, or the spec given (tools/sfx/real-sfx-spec-cc0.json = the public CC0 set; spec.mjs merges its
// base). `src` is a file under the library, or `zip:<zip>!<member>` (pulled out with python's stdlib
// zipfile into <outDir>/_src). In headless Edge (WebCodecs needs a secure page: a routed https URL, no server): decode -> cut ->
// fades -> peak-normalise -> AAC-LC .m4a written by hand (no ffmpeg on this PC) -> decoded back to check. Sounds are mono 96 kbps;
// music is stereo when the encoder takes it, and carries `xfade` seconds past its loop so the game can crossfade each repeat.
// A sound may also set (2026-12-07, the CC0 set): `rate` (resample: < 1 = lower and longer; start / end stay in source seconds),
// `hp` / `lp` (Hz, a high- / low-pass on that source), `layers` (more sources mixed in: { src, start, end, rate, hp, lp, gainDb, at })
// `eq` (peaking filters on the whole mix: [[Hz, dB, Q]], e.g. a dip where the heavy warning sits so the warn stays the clearest cue)
// and `playDb` (written to the manifest as `gain`: the game plays this set's file that much louder / quieter, so a set can match
// another set's loudness while REAL_LEVEL stays one mix and every file keeps its -1 dBFS peak).
// A layer may set `variants` (2026-12-07, real-v04-cc0): one entry per sound variant, in turn (a src, or { src, start, end, ... } over
// the layer's own fields), so each variant of a hit gets its own crack.
// Writes <id>.m4a (or <id>_<n>.m4a per variant), manifest.json, PROVENANCE.md. No audio ever goes into git (ADR-028).
import { chromium } from '../qa/pw.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { loadSpec, usedPacks } from './spec.mjs';

const [libArg, outArg, specArg] = process.argv.slice(2);
if (!libArg || !outArg) { console.error('usage: node tools/sfx/build-real-sfx.mjs <assetLibraryDir> <outDir> [spec]'); process.exit(2); }
const lib = path.resolve(libArg), out = path.resolve(outArg), srcDir = path.join(out, '_src');
const specFile = specArg ? path.resolve(specArg) : fileURLToPath(new URL('./real-sfx-spec.json', import.meta.url));
const spec = loadSpec(specFile);
fs.mkdirSync(srcDir, { recursive: true });
const PY = "import zipfile,sys\nz=zipfile.ZipFile(sys.argv[1])\nopen(sys.argv[3],'wb').write(z.read([n for n in z.namelist() if n.endswith('/'+sys.argv[2]) and '__MACOSX' not in n][0]))\n";
/** the bytes of a spec source */
function readSrc(src) {
  if (!src.startsWith('zip:')) return fs.readFileSync(path.join(lib, src));
  const [zip, member] = src.slice(4).split('!'), tmp = path.join(srcDir, member.replace(/[\\/]/g, '__'));
  if (!fs.existsSync(tmp)) execFileSync('python', ['-I', '-c', PY, path.join(lib, zip), member, tmp], { stdio: 'inherit' });
  return fs.readFileSync(tmp);
}

/** runs in the page: one clip in, one m4a out (base64) + numbers. o.loop > 0: keep loop + xfade seconds; o.wrap: append the head (a seamless loop file) */
async function buildOne({ b64, layerB64 = [], s, sr, bitrates, channels, peakDb }) {
  const dec = (b) => new OfflineAudioContext(channels, 1, sr).decodeAudioData(Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer);
  const src = await dec(b64), layers = await Promise.all((s.layers ?? []).map(async (l, i) => ({ l, buf: await dec(layerB64[i]) })));
  const rate = s.rate ?? 1, st = s.start ?? 0, full = (src.duration - st) / rate;
  let D = s.loop > 0 ? s.loop + (s.xfade ?? 0) : Math.min(s.end !== undefined ? (s.end - st) / rate : full, 2.0);
  if (!(s.loop > 0) && s.wrap) D = full + s.wrap;
  // a sound gets `pad` s of silence in front: an AAC stream's first frames smear a transient that sits right at its start (measured
  // 2026-12-05: a click came back 21 dB down). The game skips leading silence (realSfx.ts decode). Music needs none.
  const pad = s.loop || s.wrap ? 0 : (s.pad ?? 0.05), len = Math.round((D + pad) * sr), oc = new OfflineAudioContext(channels, len, sr), g = oc.createGain();
  const fi = s.fadeIn ?? (s.loop || s.wrap ? 0 : 0.0005), fo = s.fadeOut ?? (s.loop || s.wrap ? 0 : 0.05);
  if (fi) { g.gain.setValueAtTime(0, pad); g.gain.linearRampToValueAtTime(1, pad + fi); }
  if (fo) { g.gain.setValueAtTime(1, pad + Math.max(fi, D - fo)); g.gain.linearRampToValueAtTime(0, pad + D); }
  g.connect(oc.destination);
  const mix = oc.createGain(); let tail = mix; // every source -> the eq -> the fades
  for (const [fq, db, q] of s.eq ?? []) { const f = oc.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = fq; f.gain.value = db; f.Q.value = q ?? 1; tail.connect(f); tail = f; }
  tail.connect(g);
  // one source into the fades: o = its rate / hp / lp / gainDb; dur in output seconds
  const play = (at, off, dur, buf = src, o = s) => {
    const b = oc.createBufferSource(), r = o.rate ?? 1; b.buffer = buf; b.playbackRate.value = r; let node = b;
    for (const [type, fq] of [['highpass', o.hp], ['lowpass', o.lp]]) if (fq) { const f = oc.createBiquadFilter(); f.type = type; f.frequency.value = fq; node.connect(f); node = f; }
    if (o.gainDb) { const lg = oc.createGain(); lg.gain.value = 10 ** (o.gainDb / 20); node.connect(lg); node = lg; }
    node.connect(mix); b.start(at, off, dur * r);
  };
  if (s.wrap) { play(0, st, full); play(full, st, s.wrap); } else play(pad, st, D);
  for (const { l, buf } of layers) { const ls = l.start ?? 0, ld = Math.min(((l.end ?? buf.duration) - ls) / (l.rate ?? 1), D - (l.at ?? 0)); if (ld > 0) play(pad + (l.at ?? 0), ls, ld, buf, l); }
  const r = await oc.startRendering(), chs = Array.from({ length: channels }, (_, k) => r.getChannelData(k));
  let pk = 0; for (const d of chs) for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  const k = 10 ** (peakDb / 20) / Math.max(pk, 1e-6); for (const d of chs) for (let i = 0; i < d.length; i++) d[i] *= k;
  // ---- AAC-LC through WebCodecs (the first bitrate this encoder takes)
  let bitrate = 0; for (const br of bitrates) { const ok = await AudioEncoder.isConfigSupported({ codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: channels, bitrate: br }); if (ok.supported) { bitrate = br; break; } }
  if (!bitrate) return { error: `no AAC ${channels} ch at ${bitrates}` };
  const frames = []; let asc = null;
  const enc = new AudioEncoder({ output: (c, m) => { const x = new Uint8Array(c.byteLength); c.copyTo(x); frames.push(x); if (m?.decoderConfig?.description) asc = new Uint8Array(m.decoderConfig.description); }, error: (e) => { throw e; } });
  enc.configure({ codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: channels, bitrate });
  const N = chs[0].length;
  for (let i = 0; i < N; i += 1024) {
    const n = Math.min(1024, N - i), buf = new Float32Array(n * channels);
    for (let c = 0; c < channels; c++) buf.set(chs[c].subarray(i, i + n), c * n);
    enc.encode(new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: channels, timestamp: Math.round((i / sr) * 1e6), data: buf }));
  }
  await enc.flush(); enc.close();
  const SRI = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000].indexOf(sr);
  if (!asc) asc = new Uint8Array([(2 << 3) | (SRI >> 1), ((SRI & 1) << 7) | (channels << 3)]); // AAC-LC, the rate index, the channels
  // ---- a minimal .m4a: ftyp, moov (one audio track: mp4a + esds, stts / stsc / stsz / stco), mdat
  const be = (n, bytes) => { const a = []; for (let i = bytes - 1; i >= 0; i--) a.push((n / 2 ** (8 * i)) & 255); return a; };
  const str = (t) => [...t].map((c) => c.charCodeAt(0));
  const box = (type, ...parts) => { const body = parts.flat(); return [...be(body.length + 8, 4), ...str(type), ...body]; };
  const fullb = (type, v, flags, ...parts) => box(type, [v, ...be(flags, 3)], ...parts);
  const desc = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body];
  const total = frames.length * 1024, durMs = Math.round((total / sr) * 1000);
  const matrix = [...be(0x10000, 4), 0, 0, 0, 0, 0, 0, 0, 0, ...be(0, 4), ...be(0x10000, 4), ...be(0, 4), 0, 0, 0, 0, 0, 0, 0, 0, ...be(0x40000000, 4)];
  const esds = fullb('esds', 0, 0, desc(3, [0, 0, 0, ...desc(4, [0x40, 0x15, 0, 0x18, 0, ...be(bitrate, 4), ...be(bitrate, 4), ...desc(5, [...asc])]), ...desc(6, [2])]));
  const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, ...be(channels, 2), ...be(16, 2), 0, 0, 0, 0, ...be(sr * 65536, 4)], esds);
  const ftyp = box('ftyp', str('M4A '), be(0, 4), str('M4A '), str('isom'), str('mp42'));
  const moovFor = (off) => box('moov',
    fullb('mvhd', 0, 0, be(0, 4), be(0, 4), be(1000, 4), be(durMs, 4), be(0x10000, 4), be(0x100, 2), be(0, 10), matrix, be(0, 24), be(2, 4)),
    box('trak',
      fullb('tkhd', 0, 3, be(0, 4), be(0, 4), be(1, 4), be(0, 4), be(durMs, 4), be(0, 8), be(0, 2), be(0, 2), be(0x100, 2), be(0, 2), matrix, be(0, 4), be(0, 4)),
      box('mdia',
        fullb('mdhd', 0, 0, be(0, 4), be(0, 4), be(sr, 4), be(total, 4), be(0x55c4, 2), be(0, 2)),
        fullb('hdlr', 0, 0, be(0, 4), str('soun'), be(0, 12), str('SoundHandler'), [0]),
        box('minf',
          fullb('smhd', 0, 0, be(0, 2), be(0, 2)),
          box('dinf', fullb('dref', 0, 0, be(1, 4), fullb('url ', 0, 1))),
          box('stbl',
            fullb('stsd', 0, 0, be(1, 4), mp4a),
            fullb('stts', 0, 0, be(1, 4), be(frames.length, 4), be(1024, 4)),
            fullb('stsc', 0, 0, be(1, 4), be(1, 4), be(frames.length, 4), be(1, 4)),
            fullb('stsz', 0, 0, be(0, 4), be(frames.length, 4), ...frames.map((f) => be(f.length, 4))),
            fullb('stco', 0, 0, be(1, 4), be(off, 4)))))));
  const moovLen = moovFor(0).length, dataLen = frames.reduce((n, f) => n + f.length, 0);
  const head = [...ftyp, ...moovFor(ftyp.length + moovLen + 8), ...be(dataLen + 8, 4), ...str('mdat')];
  const file = new Uint8Array(head.length + dataLen); file.set(head, 0); let at = head.length; for (const f of frames) { file.set(f, at); at += f.length; }
  // ---- decode it back: it must play, and how much encoder delay sits in front of the sound
  const back = await new OfflineAudioContext(channels, 1, sr).decodeAudioData(file.slice().buffer), bd = back.getChannelData(0);
  let lead = 0; while (lead < bd.length && Math.abs(bd[lead]) < 1e-3) lead++;
  let bp = 0, sq = 0; for (let i = 0; i < bd.length; i++) { bp = Math.max(bp, Math.abs(bd[i])); sq += bd[i] * bd[i]; }
  let s64 = ''; for (let i = 0; i < file.length; i += 0x8000) s64 += String.fromCharCode(...file.subarray(i, i + 0x8000));
  return { m4a: btoa(s64), bytes: file.length, channels, bitrate, durS: +D.toFixed(3), decodedS: +(bd.length / sr).toFixed(3), leadS: +(lead / sr).toFixed(4),
    decodedPeakDb: +(20 * Math.log10(bp)).toFixed(2), decodedRmsDb: +(10 * Math.log10(sq / bd.length)).toFixed(2) };
}

const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.route('https://sfx.local/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sfx build</title>' }));
await p.goto('https://sfx.local/');
await p.addScriptTag({ content: `window.__buildOne = ${buildOne.toString()};` });
const used = usedPacks(spec), manifest = { version: spec.version, packs: Object.fromEntries(Object.entries(spec.packs).filter(([k]) => used.includes(k))), sampleRate: spec.sampleRate, sounds: {}, music: {} }, rows = [];
/** a layer for variant vi: its `variants` entry (a src, or fields over the layer's own) in turn */
const layerFor = (l, vi) => { if (!l.variants) return l; const { variants, ...rest } = l, v = variants[vi % variants.length]; return typeof v === 'string' ? { ...rest, src: v } : { ...rest, ...v }; };
const run = async (spItem, srcPath, fileName, o, vi = 0) => {
  const item = spItem.layers ? { ...spItem, layers: spItem.layers.map((l) => layerFor(l, vi)) } : spItem;
  const r = await p.evaluate((a) => window.__buildOne(a), { b64: readSrc(srcPath).toString('base64'), layerB64: (item.layers ?? []).map((l) => readSrc(l.src).toString('base64')), s: item, sr: spec.sampleRate, peakDb: spec.peakDb, ...o });
  if (r.error) throw new Error(`${fileName}: ${r.error}`);
  fs.writeFileSync(path.join(out, fileName), Buffer.from(r.m4a, 'base64')); const { m4a, ...m } = r;
  const how = (o) => [o.rate && o.rate !== 1 ? `rate ${o.rate}` : '', o.hp ? `hp ${o.hp}` : '', o.lp ? `lp ${o.lp}` : '', o.gainDb ? `${o.gainDb} dB` : '', ...(o.eq ?? []).map(([f, d, q]) => `eq ${f} Hz ${d} dB Q${q ?? 1}`)].filter(Boolean).join(' ');
  const layerTxt = (item.layers ?? []).map((l) => ` + ${l.src} ${l.start ?? 0}-${l.end ?? 'end'}${l.at ? ` at ${l.at}` : ''} ${how(l)}`).join('');
  rows.push({ file: fileName, id: item.id, pack: item.pack, src: srcPath + layerTxt, cut: (item.loop > 0 ? `${item.start ?? 0}+${item.loop}+${item.xfade}` : `${item.start ?? 0}-${item.end ?? 'end'}`) + (how(item) ? ` ${how(item)}` : '') + (item.playDb ? ` (plays ${item.playDb > 0 ? '+' : ''}${item.playDb} dB)` : ''), ...m });
  console.log(`${fileName.padEnd(18)} ${String(m.bytes).padStart(7)} B ${m.channels}ch ${m.bitrate / 1000}k ${m.durS}s lead ${m.leadS}s peak ${m.decodedPeakDb} rms ${m.decodedRmsDb}  (${srcPath})`);
  return m;
};
for (const s of spec.sounds) {
  const srcs = s.variants ?? [s.src], files = [];
  for (let i = 0; i < srcs.length; i++) { const f = srcs.length > 1 ? `${s.id}_${i}.m4a` : `${s.id}.m4a`; await run(s, srcs[i], f, { channels: 1, bitrates: [spec.bitrate] }, i); files.push(f); }
  manifest.sounds[s.id] = { files, pack: s.pack, ...(s.playDb ? { gain: +(10 ** (s.playDb / 20)).toFixed(3) } : {}) };
}
for (const m of spec.music ?? []) {
  const item = { ...m, wrap: m.loop > 0 ? 0 : m.xfade || 2 }; if (!(m.loop > 0)) item.xfade = item.wrap;
  const r = await run(item, m.src, `music_${m.id}.m4a`, { channels: 2, bitrates: [96000, 128000] });
  manifest.music[m.id] = { file: `music_${m.id}.m4a`, pack: m.pack, loopS: +(r.durS - (item.xfade ?? 0)).toFixed(3), xfadeS: item.xfade ?? 0 };
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
fs.writeFileSync(path.join(out, 'PROVENANCE.md'), [`# ${spec.version}: ${spec.title ?? 'real sounds + stage music for Synes Online (NOT for the public repo)'}`, '',
  ...Object.entries(manifest.packs).map(([k, v]) => `- ${k}: ${v}`), '',
  `Built ${new Date().toISOString()} by tools/sfx/build-real-sfx.mjs from tools/sfx/${path.basename(specFile)}: cut, fades, peak ${spec.peakDb} dBFS, AAC-LC .m4a ${spec.sampleRate} Hz.`,
  ...(spec.notes ?? ['License checks 2026-12-05 (license-legal-checker): Ovani = builds only, not in the repo, no AI training; Kenney, HydroGene = CC0.']), '',
  '| file | id | pack | source | cut (s) | bytes |', '|---|---|---|---|---|---|', ...rows.map((r) => `| ${r.file} | ${r.id} | ${r.pack} | ${r.src} | ${r.cut} | ${r.bytes} |`), ''].join('\n'));
console.log('total bytes', rows.reduce((n, r) => n + r.bytes, 0), 'sounds', rows.filter((r) => !r.file.startsWith('music_')).reduce((n, r) => n + r.bytes, 0), 'errors', errs);
await b.close();
