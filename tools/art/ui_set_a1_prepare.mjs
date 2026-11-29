// Technical preparation only (team B, DES-013 A1): raw imagegen output -> runtime-size PNG, using team A's own PNG helpers
// (assets/_inbox/ui_set_a1_png_v01.mjs). No redraw: crop the transparent padding, area-resample (premultiplied, linear light) into the
// canvas, centre, encode; quantise RGB bits only if the file is over its byte cap. Same method as ui_potion_full_prepare_v02.mjs.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
const inbox = process.argv[2];
const { decode, encode, resize, bounds, audit } = await import('file:///' + path.join(inbox, 'ui_set_a1_png_v01.mjs').replace(/\\/g, '/').replace(/ /g, '%20'));
const JOBS = [
  // name, raw, canvas px, box px the art is fitted into, byte cap
  ['ui_btn_frame_v02', 'ui_btn_frame_raw_v02.png', 256, 256, 65536],
  ['ui_btn_attack_frame_v01', 'ui_btn_attack_frame_raw_v01.png', 384, 384, 98304],
  ['ui_icon_attack_katana_v01', 'ui_icon_attack_katana_raw_v01.png', 256, 224, 49152],
  ['ui_icon_dodge_v01', 'ui_icon_dodge_raw_v01.png', 256, 224, 49152],
  ['ui_icon_echo_needle_v01', 'ui_icon_echo_needle_raw_v01.png', 256, 224, 49152],
  ['ui_icon_shadow_thread_v01', 'ui_icon_shadow_thread_raw_v01.png', 256, 224, 49152],
  ['ui_icon_resonant_knot_v01', 'ui_icon_resonant_knot_raw_v01.png', 256, 224, 49152],
  ['ui_icon_lumen_loom_v01', 'ui_icon_lumen_loom_raw_v01.png', 256, 224, 49152],
];
const out = [];
for (const [name, rawFile, canvas, box, cap] of JOBS) {
  const rawBuf = fs.readFileSync(path.join(inbox, rawFile)), raw = decode(rawBuf), b = bounds(raw);
  const k = box / Math.max(b.w, b.h), w = Math.max(1, Math.round(b.w * k)), h = Math.max(1, Math.round(b.h * k));
  const small = resize(raw, w, h, b);
  const data = Buffer.alloc(canvas * canvas * 4), ox = Math.floor((canvas - w) / 2), oy = Math.floor((canvas - h) / 2);
  for (let y = 0; y < h; y++) small.data.copy(data, ((y + oy) * canvas + ox) * 4, y * w * 4, (y + 1) * w * 4);
  let png = null, bits = 8;
  for (; bits >= 4; bits--) {
    const d = Buffer.from(data);
    if (bits < 8) { const sh = 8 - bits, max = (1 << bits) - 1; for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) d[i + c] = Math.round(((d[i + c] >> sh) * 255) / max); }
    png = encode({ w: canvas, h: canvas, data: d });
    if (png.length <= cap) { out.push({ name, file: name + '.png', bytes: png.length, cap, rgbBits: bits, canvas, artBox: [w, h], rawFile, rawSha256: crypto.createHash('sha256').update(rawBuf).digest('hex'), rawBounds: b, final: audit({ w: canvas, h: canvas, data: d }), sha256: crypto.createHash('sha256').update(png).digest('hex') }); break; }
  }
  if (!png || png.length > cap) { out.push({ name, error: 'over byte cap at 4 bits', bytes: png?.length, cap }); continue; }
  fs.writeFileSync(path.join(inbox, name + '.png'), png);
}
fs.writeFileSync(path.join(inbox, 'ui_set_a1_prepare_teamB_v01.json'), JSON.stringify({ date: '2026-11-29', by: 'team B (technical preparation only; team A review pending)', method: 'crop transparent padding; premultiplied linear-light area resample; centred on a transparent canvas; RGB bit quantisation only when over the byte cap', jobs: out }, null, 1));
for (const o of out) console.log(o.name, o.error ?? `${o.bytes}B/${o.cap} bits${o.rgbBits} art ${o.artBox} reserved ${o.final.reservedVisible} transp ${o.final.transparentPixels}`);
