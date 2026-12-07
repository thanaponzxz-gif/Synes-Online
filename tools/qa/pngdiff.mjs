// Pixel diff of two same-size PNG screenshots, in plain Node (no browser): the share of pixels where any channel differs by more than
// `tol` (default 8, as tools/qa/cull-compare.mjs), and optionally a diff picture (red = changed, the rest the first image dimmed).
//   node tools/qa/pngdiff.mjs <a.png> <b.png> [diff.png] [tol=8]
//   node tools/qa/pngdiff.mjs --dirs <dirA> <dirB> <outDir> [pattern=regex] [tol=8]   (every file name in both folders that matches)
// Reads 8-bit RGB / RGBA non-interlaced PNGs (what Playwright writes).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { fileURLToPath } from 'node:url';

export function readPng(file) {
  const b = fs.readFileSync(file); let o = 8, w = 0, h = 0, ct = 0; const idat = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), type = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (type === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[12] !== 0) throw new Error(`${file}: only 8-bit non-interlaced`); ct = d[9]; }
    else if (type === 'IDAT') idat.push(d); else if (type === 'IEND') break;
    o += 12 + len;
  }
  const bpp = ct === 6 ? 4 : ct === 2 ? 3 : 0; if (!bpp) throw new Error(`${file}: colour type ${ct}`);
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * bpp, px = new Uint8Array(w * h * 4);
  let prev = new Uint8Array(stride), cur = new Uint8Array(stride);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0, up = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      cur[i] = v & 255;
    }
    for (let x = 0; x < w; x++) { px[(y * w + x) * 4] = cur[x * bpp]; px[(y * w + x) * 4 + 1] = cur[x * bpp + 1]; px[(y * w + x) * 4 + 2] = cur[x * bpp + 2]; px[(y * w + x) * 4 + 3] = bpp === 4 ? cur[x * bpp + 3] : 255; }
    [prev, cur] = [cur, prev];
  }
  return { w, h, px };
}
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (buf) => { let c = -1; for (const x of buf) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
export function writePng(file, w, h, px) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; Buffer.from(px.buffer, px.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1); }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t, 'ascii'), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
export function diffPng(a, b, out = '', tol = 8) {
  const A = readPng(a), B = readPng(b);
  if (A.w !== B.w || A.h !== B.h) throw new Error(`size ${A.w}x${A.h} vs ${B.w}x${B.h}`);
  const d = new Uint8Array(A.px.length); let n = 0;
  for (let i = 0; i < A.px.length; i += 4) {
    const off = Math.max(Math.abs(A.px[i] - B.px[i]), Math.abs(A.px[i + 1] - B.px[i + 1]), Math.abs(A.px[i + 2] - B.px[i + 2]));
    if (off > tol) { n++; d[i] = 255; d[i + 1] = 0; d[i + 2] = 0; } else { d[i] = A.px[i] >> 2; d[i + 1] = A.px[i + 1] >> 2; d[i + 2] = A.px[i + 2] >> 2; }
    d[i + 3] = 255;
  }
  if (out) writePng(out, A.w, A.h, d);
  return { changed: n, share: +(n / (A.w * A.h)).toFixed(5) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--dirs') {
    const [, da, db, outDir, pat = '.', tol = '8'] = args, re = new RegExp(pat); fs.mkdirSync(outDir, { recursive: true });
    const res = {};
    for (const f of fs.readdirSync(da).filter((f) => f.endsWith('.png') && re.test(f) && fs.existsSync(path.join(db, f)))) {
      res[f] = diffPng(path.join(da, f), path.join(db, f), path.join(outDir, `diff-${f}`), +tol); console.log(f, JSON.stringify(res[f]));
    }
    fs.writeFileSync(path.join(outDir, 'pngdiff.json'), JSON.stringify(res, null, 1));
  } else {
    const [a, b, out = '', tol = '8'] = args;
    if (!a || !b) { console.error('usage: pngdiff.mjs <a.png> <b.png> [diff.png] [tol] | --dirs <dirA> <dirB> <outDir> [pattern] [tol]'); process.exit(2); }
    console.log(JSON.stringify(diffPng(a, b, out, +tol)));
  }
}
