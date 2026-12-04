// Builds the real combat sounds (owner 2026-12-05) from a licensed pack into a folder OUTSIDE this public repo.
//   node tools/sfx/build-real-sfx.mjs <pack.zip> <outDir>
// Reads tools/sfx/real-sfx-spec.json (which slice of which file becomes which game sound), pulls only those WAVs out of the zip
// (python's stdlib zipfile, into <outDir>/_src), then in headless Edge (WebCodecs needs a secure page: a routed https URL, no server):
// decode -> cut [start, end] -> mono -> fade in / out -> peak-normalise -> AAC-LC 96 kbps -> a small .m4a written here (no ffmpeg on
// this PC) -> decoded back to check it plays and to measure it. Writes <id>.m4a, manifest.json and PROVENANCE.md.
// The audio files never go into git (license check 2026-12-05: raw / edited files stay out of the public repo, builds only).
import { chromium } from '../qa/pw.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [zip, outArg] = process.argv.slice(2);
if (!zip || !outArg) { console.error('usage: node tools/sfx/build-real-sfx.mjs <pack.zip> <outDir>'); process.exit(2); }
const out = path.resolve(outArg), srcDir = path.join(out, '_src');
const spec = JSON.parse(fs.readFileSync(new URL('./real-sfx-spec.json', import.meta.url), 'utf8'));
fs.mkdirSync(srcDir, { recursive: true });
const wanted = [...new Set(spec.sounds.map((s) => s.src))];
const PY = "import zipfile,sys,os\nz=zipfile.ZipFile(sys.argv[1])\nwant=set(sys.argv[3:])\nfor n in z.namelist():\n  if '__MACOSX' in n: continue\n  k=n.split('/',1)[-1]\n  if k in want:\n    open(os.path.join(sys.argv[2],k.replace('/','__')),'wb').write(z.read(n))\n";
execFileSync('python', ['-I', '-c', PY, path.resolve(zip), srcDir, ...wanted], { stdio: 'inherit' });

/** runs in the page: one sound in, one m4a out (base64) + numbers */
async function buildOne({ b64, s, sr, bitrate, peakDb }) {
  const u8 = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const src = await new OfflineAudioContext(1, 1, sr).decodeAudioData(u8.buffer);
  const D = s.end - s.start, len = Math.round(D * sr), oc = new OfflineAudioContext(1, len, sr);
  const b = oc.createBufferSource(), g = oc.createGain(), fi = s.fadeIn ?? 0.003, fo = s.fadeOut ?? 0.05;
  b.buffer = src; g.gain.setValueAtTime(0, 0); g.gain.linearRampToValueAtTime(1, fi); g.gain.setValueAtTime(1, Math.max(fi, D - fo)); g.gain.linearRampToValueAtTime(0, D);
  b.connect(g); g.connect(oc.destination); b.start(0, s.start); // a stereo source into a mono destination = 0.5 (L + R)
  const d = (await oc.startRendering()).getChannelData(0);
  let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
  const k = 10 ** (peakDb / 20) / Math.max(pk, 1e-6); for (let i = 0; i < d.length; i++) d[i] *= k;
  // ---- AAC-LC through WebCodecs
  const frames = []; let asc = null;
  const enc = new AudioEncoder({ output: (c, m) => { const x = new Uint8Array(c.byteLength); c.copyTo(x); frames.push(x); if (m?.decoderConfig?.description) asc = new Uint8Array(m.decoderConfig.description); }, error: (e) => { throw e; } });
  enc.configure({ codec: 'mp4a.40.2', sampleRate: sr, numberOfChannels: 1, bitrate });
  for (let i = 0; i < d.length; i += 1024) {
    const n = Math.min(1024, d.length - i);
    enc.encode(new AudioData({ format: 'f32-planar', sampleRate: sr, numberOfFrames: n, numberOfChannels: 1, timestamp: Math.round((i / sr) * 1e6), data: d.slice(i, i + n) }));
  }
  await enc.flush(); enc.close();
  const SRI = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000].indexOf(sr);
  if (!asc) asc = new Uint8Array([(2 << 3) | (SRI >> 1), ((SRI & 1) << 7) | (1 << 3)]); // AAC-LC, the rate index, mono
  // ---- a minimal .m4a: ftyp, moov (one audio track: mp4a + esds, stts / stsc / stsz / stco), mdat
  const be = (n, bytes) => { const a = []; for (let i = bytes - 1; i >= 0; i--) a.push((n / 2 ** (8 * i)) & 255); return a; };
  const str = (t) => [...t].map((c) => c.charCodeAt(0));
  const box = (type, ...parts) => { const body = parts.flat(); return [...be(body.length + 8, 4), ...str(type), ...body]; };
  const full = (type, v, flags, ...parts) => box(type, [v, ...be(flags, 3)], ...parts);
  const desc = (tag, body) => [tag, 0x80, 0x80, 0x80, body.length, ...body];
  const total = frames.length * 1024, durMs = Math.round((total / sr) * 1000);
  const matrix = [...be(0x10000, 4), 0, 0, 0, 0, 0, 0, 0, 0, ...be(0, 4), ...be(0x10000, 4), ...be(0, 4), 0, 0, 0, 0, 0, 0, 0, 0, ...be(0x40000000, 4)];
  const esds = full('esds', 0, 0, desc(3, [0, 0, 0, ...desc(4, [0x40, 0x15, 0, 0x18, 0, ...be(bitrate, 4), ...be(bitrate, 4), ...desc(5, [...asc])]), ...desc(6, [2])]));
  const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, ...be(1, 2), ...be(16, 2), 0, 0, 0, 0, ...be(sr * 65536, 4)], esds);
  const ftyp = box('ftyp', str('M4A '), be(0, 4), str('M4A '), str('isom'), str('mp42'));
  const moovFor = (off) => box('moov',
    full('mvhd', 0, 0, be(0, 4), be(0, 4), be(1000, 4), be(durMs, 4), be(0x10000, 4), be(0x100, 2), be(0, 10), matrix, be(0, 24), be(2, 4)),
    box('trak',
      full('tkhd', 0, 3, be(0, 4), be(0, 4), be(1, 4), be(0, 4), be(durMs, 4), be(0, 8), be(0, 2), be(0, 2), be(0x100, 2), be(0, 2), matrix, be(0, 4), be(0, 4)),
      box('mdia',
        full('mdhd', 0, 0, be(0, 4), be(0, 4), be(sr, 4), be(total, 4), be(0x55c4, 2), be(0, 2)),
        full('hdlr', 0, 0, be(0, 4), str('soun'), be(0, 12), str('SoundHandler'), [0]),
        box('minf',
          full('smhd', 0, 0, be(0, 2), be(0, 2)),
          box('dinf', full('dref', 0, 0, be(1, 4), full('url ', 0, 1))),
          box('stbl',
            full('stsd', 0, 0, be(1, 4), mp4a),
            full('stts', 0, 0, be(1, 4), be(frames.length, 4), be(1024, 4)),
            full('stsc', 0, 0, be(1, 4), be(1, 4), be(frames.length, 4), be(1, 4)),
            full('stsz', 0, 0, be(0, 4), be(frames.length, 4), ...frames.map((f) => be(f.length, 4))),
            full('stco', 0, 0, be(1, 4), be(off, 4)))))));
  const moovLen = moovFor(0).length, dataLen = frames.reduce((n, f) => n + f.length, 0);
  const head = [...ftyp, ...moovFor(ftyp.length + moovLen + 8), ...be(dataLen + 8, 4), ...str('mdat')];
  const file = new Uint8Array(head.length + dataLen); file.set(head, 0); let at = head.length; for (const f of frames) { file.set(f, at); at += f.length; }
  // ---- decode it back: it must play, and how much encoder delay sits in front of the sound
  const back = await new OfflineAudioContext(1, 1, sr).decodeAudioData(file.slice().buffer), bd = back.getChannelData(0);
  let lead = 0; while (lead < bd.length && Math.abs(bd[lead]) < 1e-3) lead++;
  let bp = 0, sq = 0; for (let i = 0; i < bd.length; i++) { bp = Math.max(bp, Math.abs(bd[i])); sq += bd[i] * bd[i]; }
  let s64 = ''; for (let i = 0; i < file.length; i += 0x8000) s64 += String.fromCharCode(...file.subarray(i, i + 0x8000));
  return { m4a: btoa(s64), bytes: file.length, frames: frames.length, srcPeakDb: +(20 * Math.log10(pk)).toFixed(2), durS: +D.toFixed(3), decodedS: +(bd.length / sr).toFixed(3), leadS: +(lead / sr).toFixed(4),
    decodedPeakDb: +(20 * Math.log10(bp)).toFixed(2), decodedRmsDb: +(10 * Math.log10(sq / bd.length)).toFixed(2), asc: [...asc].map((x) => x.toString(16)).join(' ') };
}

const b = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: true });
const p = await b.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
await p.route('https://sfx.local/', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>sfx build</title>' }));
await p.goto('https://sfx.local/');
await p.addScriptTag({ content: `window.__buildOne = ${buildOne.toString()};` });
const manifest = { version: spec.version, pack: spec.pack, sampleRate: spec.sampleRate, sounds: {} }, rows = [];
for (const s of spec.sounds) {
  const wav = fs.readFileSync(path.join(srcDir, s.src.replace('/', '__')));
  const r = await p.evaluate((a) => window.__buildOne(a), { b64: wav.toString('base64'), s, sr: spec.sampleRate, bitrate: spec.bitrate, peakDb: spec.peakDb });
  fs.writeFileSync(path.join(out, `${s.id}.m4a`), Buffer.from(r.m4a, 'base64'));
  const { m4a, ...m } = r; manifest.sounds[s.id] = { file: `${s.id}.m4a`, ...m }; rows.push({ id: s.id, src: s.src, start: s.start, end: s.end, ...m });
  console.log(`${s.id.padEnd(10)} ${String(m.bytes).padStart(6)} B  ${m.durS}s -> decoded ${m.decodedS}s lead ${m.leadS}s peak ${m.decodedPeakDb} rms ${m.decodedRmsDb}  (${s.src})`);
}
fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
fs.writeFileSync(path.join(out, 'PROVENANCE.md'), [`# ${spec.version}: real combat sounds for Synes Online (NOT for the public repo)`, '', `Pack: ${spec.pack}`,
  `Built ${new Date().toISOString()} by tools/sfx/build-real-sfx.mjs from tools/sfx/real-sfx-spec.json: cut, mono, fades, peak ${spec.peakDb} dBFS, AAC-LC ${spec.bitrate / 1000} kbps ${spec.sampleRate} Hz .m4a.`,
  'License check 2026-12-05 (license-legal-checker): game use and edits allowed; keep raw / edited files out of the public repo; builds OK; credit appreciated; no AI training; non-transferable.', '',
  '| id | source file | cut (s) | bytes |', '|---|---|---|---|', ...rows.map((r) => `| ${r.id} | ${r.src} | ${r.start}-${r.end} | ${r.bytes} |`), ''].join('\n'));
console.log('total bytes', rows.reduce((n, r) => n + r.bytes, 0), 'errors', errs);
await b.close();
