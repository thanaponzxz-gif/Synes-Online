// Minimal PNG codec (node:zlib only). Image = straight (non-premultiplied) RGBA, 8 bit.
import { deflateSync, inflateSync } from 'node:zlib';

export interface Image { width: number; height: number; data: Uint8Array }

export function createImage(width: number, height: number, fill: [number, number, number, number] = [0, 0, 0, 0]): Image {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 0 || height < 0) throw new Error(`bad image size ${width}x${height}`);
  const data = new Uint8Array(width * height * 4);
  if (fill[0] || fill[1] || fill[2] || fill[3]) for (let i = 0; i < data.length; i += 4) data.set(fill, i);
  return { width, height, data };
}

const SIG = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, body: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + body.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, body.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(body, 8);
  dv.setUint32(8 + body.length, crc32(out.subarray(4, 8 + body.length)));
  return out;
}

/** Deterministic: filter 0 on every row, fixed zlib level 9, no ancillary chunks. */
export function encodePng(img: Image): Uint8Array {
  const { width, height, data } = img;
  if (width < 1 || height < 1) throw new Error('cannot encode empty image');
  if (data.length !== width * height * 4) throw new Error('image data length mismatch');
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const ihdr = new Uint8Array(13);
  const dv = new DataView(ihdr.buffer);
  dv.setUint32(0, width); dv.setUint32(4, height);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const parts = [SIG, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function decodePng(buf: Uint8Array): Image {
  if (buf.length < 8 || SIG.some((v, i) => buf[i] !== v)) throw new Error('not a PNG (bad signature)');
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let pos = 8, w = 0, h = 0, depth = 0, ctype = -1, interlace = 0, sawEnd = false;
  let plte: Uint8Array | null = null, trns: Uint8Array | null = null;
  const idat: Uint8Array[] = [];
  while (pos + 12 <= buf.length && !sawEnd) {
    const len = dv.getUint32(pos);
    const type = String.fromCharCode(buf[pos + 4], buf[pos + 5], buf[pos + 6], buf[pos + 7]);
    if (pos + 12 + len > buf.length) throw new Error('truncated PNG chunk');
    const body = buf.subarray(pos + 8, pos + 8 + len);
    if (crc32(buf.subarray(pos + 4, pos + 8 + len)) !== dv.getUint32(pos + 8 + len)) throw new Error(`bad CRC in ${type}`);
    if (type === 'IHDR') { w = dv.getUint32(pos + 8); h = dv.getUint32(pos + 12); depth = body[8]; ctype = body[9]; interlace = body[12]; }
    else if (type === 'PLTE') plte = body;
    else if (type === 'tRNS') trns = body;
    else if (type === 'IDAT') idat.push(body);
    else if (type === 'IEND') sawEnd = true;
    pos += 12 + len;
  }
  if (!w || !h) throw new Error('PNG missing IHDR');
  if (interlace) throw new Error('interlaced PNG not supported');
  const chans = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[ctype];
  if (!chans) throw new Error(`unsupported color type ${ctype}`);
  if (ctype === 3 ? ![1, 2, 4, 8].includes(depth) : ![8, 16].includes(depth)) throw new Error(`unsupported bit depth ${depth} for color type ${ctype}`);
  if (ctype === 3 && !plte) throw new Error('palette PNG missing PLTE');
  const bpp = Math.max(1, (chans * depth) >> 3); // bytes per pixel for filtering
  const stride = Math.ceil((w * chans * depth) / 8);
  const inflated = inflateSync(Buffer.concat(idat));
  if (inflated.length < (stride + 1) * h) throw new Error('PNG data too short');
  const cur = new Uint8Array(stride * h);
  for (let y = 0; y < h; y++) {
    const f = inflated[y * (stride + 1)];
    if (f > 4) throw new Error(`bad filter ${f}`);
    const src = inflated.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = cur.subarray(y * stride, (y + 1) * stride);
    const prev = y > 0 ? cur.subarray((y - 1) * stride, y * stride) : null;
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? row[i - bpp] : 0, b = prev ? prev[i] : 0, c = prev && i >= bpp ? prev[i - bpp] : 0;
      const x = src[i];
      row[i] = (f === 0 ? x : f === 1 ? x + a : f === 2 ? x + b : f === 3 ? x + ((a + b) >> 1) : x + paeth(a, b, c)) & 0xff;
    }
  }
  const out = new Uint8Array(w * h * 4);
  const sample = (row: Uint8Array, idx: number): number => { // idx = sample index within row
    if (depth === 8) return row[idx];
    if (depth === 16) return row[idx * 2]; // keep high byte
    const bitPos = idx * depth, v = row[bitPos >> 3];
    return (v >> (8 - depth - (bitPos & 7))) & ((1 << depth) - 1);
  };
  const rawSample = (row: Uint8Array, idx: number): number => (depth === 16 ? (row[idx * 2] << 8) | row[idx * 2 + 1] : sample(row, idx));
  for (let y = 0; y < h; y++) {
    const row = cur.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4;
      if (ctype === 6) { for (let k = 0; k < 4; k++) out[o + k] = sample(row, x * 4 + k); }
      else if (ctype === 2) {
        for (let k = 0; k < 3; k++) out[o + k] = sample(row, x * 3 + k);
        // tRNS for RGB = one transparent color (3 x 16-bit big-endian), compared at full sample depth
        const keyed = trns !== null && trns.length >= 6 && [0, 1, 2].every((k) => rawSample(row, x * 3 + k) === ((trns![k * 2] << 8) | trns![k * 2 + 1]));
        out[o + 3] = keyed ? 0 : 255;
      }
      else if (ctype === 0) {
        const g = sample(row, x); out[o] = out[o + 1] = out[o + 2] = g;
        const keyed = trns !== null && trns.length >= 2 && rawSample(row, x) === ((trns[0] << 8) | trns[1]);
        out[o + 3] = keyed ? 0 : 255;
      }
      else if (ctype === 4) { const g = sample(row, x * 2); out[o] = out[o + 1] = out[o + 2] = g; out[o + 3] = sample(row, x * 2 + 1); }
      else { const p = sample(row, x); out[o] = plte![p * 3]; out[o + 1] = plte![p * 3 + 1]; out[o + 2] = plte![p * 3 + 2]; out[o + 3] = trns && p < trns.length ? trns[p] : 255; }
    }
  }
  return { width: w, height: h, data: out };
}

export function getPixel(img: Image, x: number, y: number): [number, number, number, number] {
  const o = (y * img.width + x) * 4;
  return [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]];
}

/** Copy a sub-rect (must be inside the image) into a new image. */
export function crop(img: Image, x: number, y: number, w: number, h: number): Image {
  if (x < 0 || y < 0 || w < 0 || h < 0 || x + w > img.width || y + h > img.height) throw new Error('crop rect outside image');
  const out = createImage(w, h);
  for (let r = 0; r < h; r++) out.data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
  return out;
}

/** Overwrite blit (no blending) of src onto dst at (dx,dy). */
export function blit(dst: Image, src: Image, dx: number, dy: number): void {
  if (dx < 0 || dy < 0 || dx + src.width > dst.width || dy + src.height > dst.height) throw new Error('blit outside destination');
  for (let r = 0; r < src.height; r++) dst.data.set(src.data.subarray(r * src.width * 4, (r + 1) * src.width * 4), ((dy + r) * dst.width + dx) * 4);
}
