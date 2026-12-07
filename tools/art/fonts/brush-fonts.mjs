// brush-fonts.mjs: the two brush fonts of the BRUSH HERO look (owner mockups 2026-12-05), self-hosted as small WOFF files.
// Both are SIL OFL 1.1 (checked 2026-12-05, docs/ASSETS.md). A subset is a Modified Version under the OFL, and Knewave's name is a
// Reserved Font Name, so every family name inside the files is renamed (name table) before they are written:
//   Pattaya (Cadson Demak; RFN "Lobster")  -> SynesBrushThai   the Thai block + a few marks, for titles
//   Knewave (Tyler Finck;  RFN "Knewave")  -> SynesBrushNum    digits, + − - – , . × x S A B C D !, for damage numbers / rank
// Source: the Google Fonts css2 API with text= (Google cuts the subset; TrueType is asked for so this script can edit the name table
// with no font tool), then each table is zlib-compressed into WOFF 1.0 (every browser the game runs on reads it).
//   node tools/art/fonts/brush-fonts.mjs <outDir>
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
const out = process.argv[2] || 'public/assets/fonts';
let thai = ''; for (let c = 0x0E01; c <= 0x0E3A; c++) thai += String.fromCodePoint(c); for (let c = 0x0E3F; c <= 0x0E5B; c++) thai += String.fromCodePoint(c);
const JOBS = [
  { google: 'Pattaya', text: thai + ' !?.,:()-–0123456789', family: 'SynesBrushThai', file: 'font_brush_thai_v01.woff' },
  { google: 'Knewave', text: '0123456789+−-–,.×xSABCD!', family: 'SynesBrushNum', file: 'font_brush_num_v01.woff' },
];
const pad4 = (n) => (n + 3) & ~3;
function checksum(buf) { let s = 0; const b = Buffer.concat([buf, Buffer.alloc(pad4(buf.length) - buf.length)]); for (let i = 0; i < b.length; i += 4) s = (s + b.readUInt32BE(i)) >>> 0; return s; }
function readSfnt(buf) {
  const n = buf.readUInt16BE(4), tables = [];
  for (let i = 0; i < n; i++) { const o = 12 + 16 * i; tables.push({ tag: buf.toString('latin1', o, o + 4), data: buf.subarray(buf.readUInt32BE(o + 8), buf.readUInt32BE(o + 8) + buf.readUInt32BE(o + 12)) }); }
  return { flavor: buf.readUInt32BE(0), tables };
}
/** rewrite name IDs 1, 3, 4, 6, 16 (and any other record that still says the old name) to the new family; keeps 0 (copyright), 13/14 (licence) */
function renameTable(name, oldFam, fam) {
  const count = name.readUInt16BE(2), so = name.readUInt16BE(4), recs = [];
  for (let i = 0; i < count; i++) {
    const o = 6 + 12 * i, r = { pid: name.readUInt16BE(o), eid: name.readUInt16BE(o + 2), lid: name.readUInt16BE(o + 4), nid: name.readUInt16BE(o + 6) };
    const raw = name.subarray(so + name.readUInt16BE(o + 10), so + name.readUInt16BE(o + 10) + name.readUInt16BE(o + 8));
    const utf16 = r.pid === 0 || r.pid === 3, dec = (b) => utf16 ? Buffer.from(b).swap16().toString('utf16le') : b.toString('latin1');
    let s = dec(raw);
    if (r.nid === 1 || r.nid === 16) s = fam;
    else if (r.nid === 4) s = fam;
    else if (r.nid === 6) s = `${fam}-Regular`;
    else if (r.nid === 3) s = `${fam}-Regular;Synes Online subset 2026-12-05`;
    else if (r.nid !== 0 && r.nid !== 13 && r.nid !== 14) s = s.split(oldFam).join(fam);
    recs.push({ ...r, bytes: utf16 ? Buffer.from(s, 'utf16le').swap16() : Buffer.from(s, 'latin1'), s });
  }
  const head = Buffer.alloc(6 + 12 * recs.length); head.writeUInt16BE(0, 0); head.writeUInt16BE(recs.length, 2); head.writeUInt16BE(head.length, 4);
  let off = 0; recs.forEach((r, i) => { const o = 6 + 12 * i; head.writeUInt16BE(r.pid, o); head.writeUInt16BE(r.eid, o + 2); head.writeUInt16BE(r.lid, o + 4); head.writeUInt16BE(r.nid, o + 6); head.writeUInt16BE(r.bytes.length, o + 8); head.writeUInt16BE(off, o + 10); off += r.bytes.length; });
  return { buf: Buffer.concat([head, ...recs.map((r) => r.bytes)]), recs };
}
/** sfnt with a correct head.checkSumAdjustment (its table checksums go into the WOFF directory) */
function fixHead(tables, flavor) {
  const head = tables.find((t) => t.tag === 'head'); head.data = Buffer.from(head.data); head.data.writeUInt32BE(0, 8);
  const n = tables.length, dir = Buffer.alloc(12 + 16 * n); dir.writeUInt32BE(flavor, 0); dir.writeUInt16BE(n, 4);
  let es = 0; while (1 << (es + 1) <= n) es++; dir.writeUInt16BE((1 << es) * 16, 6); dir.writeUInt16BE(es, 8); dir.writeUInt16BE(n * 16 - (1 << es) * 16, 10);
  let off = dir.length; const sorted = [...tables].sort((a, b) => (a.tag < b.tag ? -1 : 1));
  sorted.forEach((t, i) => { const o = 12 + 16 * i; dir.write(t.tag, o, 'latin1'); dir.writeUInt32BE(checksum(t.data), o + 4); dir.writeUInt32BE(off, o + 8); dir.writeUInt32BE(t.data.length, o + 12); off += pad4(t.data.length); });
  const whole = Buffer.concat([dir, ...sorted.map((t) => Buffer.concat([t.data, Buffer.alloc(pad4(t.data.length) - t.data.length)]))]);
  head.data.writeUInt32BE((0xB1B0AFBA - checksum(whole)) >>> 0, 8);
  return sorted;
}
function woff(tables, flavor) {
  const n = tables.length, entries = tables.map((t) => { const z = zlib.deflateSync(t.data, { level: 9 }); return { t, comp: z.length < t.data.length ? z : t.data }; });
  const headLen = 44 + 20 * n; let off = headLen; const dir = Buffer.alloc(20 * n);
  entries.forEach((e, i) => { const o = 20 * i; dir.write(e.t.tag, o, 'latin1'); dir.writeUInt32BE(off, o + 4); dir.writeUInt32BE(e.comp.length, o + 8); dir.writeUInt32BE(e.t.data.length, o + 12); dir.writeUInt32BE(checksum(e.t.data), o + 16); e.off = off; off += pad4(e.comp.length); });
  const total = off, sfntSize = 12 + 16 * n + tables.reduce((s, t) => s + pad4(t.data.length), 0), h = Buffer.alloc(44);
  h.write('wOFF', 0, 'latin1'); h.writeUInt32BE(flavor, 4); h.writeUInt32BE(total, 8); h.writeUInt16BE(n, 12); h.writeUInt32BE(sfntSize, 16); h.writeUInt16BE(1, 20); h.writeUInt16BE(0, 22);
  return Buffer.concat([h, dir, ...entries.map((e) => Buffer.concat([e.comp, Buffer.alloc(pad4(e.comp.length) - e.comp.length)]))]);
}
fs.mkdirSync(out, { recursive: true });
for (const j of JOBS) {
  const url = `https://fonts.googleapis.com/css2?family=${j.google}&text=${encodeURIComponent(j.text)}`;
  const css = await (await fetch(url, { headers: { 'User-Agent': 'curl/8.0' } })).text(); // a plain agent gets TrueType
  const src = css.match(/url\((https:[^)]+)\)\s*format\('truetype'\)/)?.[1]; if (!src) throw new Error(`${j.google}: no truetype url in ${css.slice(0, 200)}`);
  const ttf = Buffer.from(await (await fetch(src)).arrayBuffer());
  const { flavor, tables } = readSfnt(ttf), nt = tables.find((t) => t.tag === 'name');
  const { buf, recs } = renameTable(nt.data, j.google, j.family); nt.data = buf;
  const left = recs.filter((r) => r.nid !== 0 && r.nid !== 13 && r.nid !== 14 && /knewave|pattaya|lobster/i.test(r.s));
  if (left.length) throw new Error(`${j.google}: old name left in ${left.map((r) => r.nid)}`);
  const w = woff(fixHead(tables, flavor), flavor);
  fs.writeFileSync(path.join(out, j.file), w);
  console.log(JSON.stringify({ file: j.file, family: j.family, from: j.google, ttfBytes: ttf.length, woffBytes: w.length, sha256: crypto.createHash('sha256').update(w).digest('hex'),
    names: Object.fromEntries(recs.filter((r) => r.pid === 3).map((r) => [r.nid, r.s.length > 90 ? r.s.slice(0, 90) + '…' : r.s])) }));
}
