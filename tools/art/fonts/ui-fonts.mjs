// ui-fonts.mjs: three candidate Thai UI fonts for general UI text (owner 2026-12-07 "ฟ้อนภาษาไทยในเกมดูไม่โปร ให้เปลี่ยนได้ไหม",
// then "โอเค จัดการเลยหัวหน้า" for downloading OFL fonts from Google Fonts). The game picks one with ?font=a|b|c (src/ui/uiFont.ts);
// the default stays system-ui until the owner or team A picks.
//   A = Kanit (Cadson Demak) · B = Prompt (Cadson Demak) · C = Chakra Petch (Cadson Demak)
// All three are SIL OFL 1.1 with NO Reserved Font Name (checked 2026-12-07 from ofl/<dir>/OFL.txt + METADATA.pb of google/fonts),
// so the subset keeps its names (the OFL asks for a rename only when a Reserved Font Name is declared). This script checks that
// again on every run and stops if an OFL.txt ever declares one.
// Source: the Google Fonts css2 API with text= (Google's own subsetter, the route used for the brush fonts in brush-fonts.mjs);
// a browser user agent gets WOFF2, which every browser the game runs on reads. Only 400 (Regular) and 700 (Bold) are kept:
// the UI asks for 700-900 in ~80 CSS rules and 600 in 3, so Bold (not SemiBold) keeps bold labels bold without a faked bold.
// Each WOFF2 is decoded here (Node's built-in brotli) to check: name table (copyright, family, version, licence), and that the
// whole Thai block U+0E01-0E3A, U+0E3F-0E5B is in the cmap. The licence files come from the same google/fonts folder.
//   node tools/art/fonts/ui-fonts.mjs <outDir>          (default public/assets/fonts)
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
const out = process.argv[2] || 'public/assets/fonts';

let thai = ''; for (let c = 0x0E01; c <= 0x0E3A; c++) thai += String.fromCodePoint(c); for (let c = 0x0E3F; c <= 0x0E5B; c++) thai += String.fromCodePoint(c);
let ascii = ''; for (let c = 0x20; c <= 0x7E; c++) ascii += String.fromCodePoint(c);
// the non-ASCII marks the UI text uses (scan of index.html + src/**/*.{ts,css,html}, 2026-12-07); a mark a font lacks falls back to the system font
const marks = '·°…→←−—×–©“”‘’‹›±≥≤•';
const TEXT = thai + ascii + marks;
const JOBS = [
  { id: 'kanit', letter: 'A', google: 'Kanit', dir: 'kanit', oflName: 'Kanit' },
  { id: 'prompt', letter: 'B', google: 'Prompt', dir: 'prompt', oflName: 'Prompt' },
  { id: 'chakra', letter: 'C', google: 'Chakra Petch', dir: 'chakrapetch', oflName: 'ChakraPetch' },
];
const WEIGHTS = [{ w: 400, tag: 'regular' }, { w: 700, tag: 'bold' }];
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ---- WOFF2 reader (enough to check the name + cmap tables; both are stored untransformed) ----
const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp',
  'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix',
  'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf',
  'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];
function readWoff2(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  const n = buf.readUInt16BE(12), compLen = buf.readUInt32BE(20); let o = 48; const tables = [];
  const b128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[o++]; v = v * 128 + (b & 0x7F); if (!(b & 0x80)) return v; } throw new Error('bad UIntBase128'); };
  for (let i = 0; i < n; i++) {
    const flags = buf[o++]; let tag = KNOWN[flags & 0x3F]; if ((flags & 0x3F) === 63) { tag = buf.toString('latin1', o, o + 4); o += 4; }
    const ver = flags >> 6, orig = b128(), xf = (tag === 'glyf' || tag === 'loca') ? ver === 0 : ver !== 0;
    tables.push({ tag, orig, len: xf ? b128() : orig, xf });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(o, o + compLen)); let off = 0;
  for (const t of tables) { t.data = data.subarray(off, off + t.len); off += t.len; }
  return Object.fromEntries(tables.map((t) => [t.tag, t]));
}
function nameRecords(name) {
  const count = name.readUInt16BE(2), so = name.readUInt16BE(4), out = {};
  for (let i = 0; i < count; i++) {
    const o = 6 + 12 * i, pid = name.readUInt16BE(o), nid = name.readUInt16BE(o + 6);
    if (pid !== 3) continue;
    out[nid] = Buffer.from(name.subarray(so + name.readUInt16BE(o + 10), so + name.readUInt16BE(o + 10) + name.readUInt16BE(o + 8))).swap16().toString('utf16le');
  }
  return out;
}
function cmapCodepoints(cmap) {
  const n = cmap.readUInt16BE(2), set = new Set();
  for (let i = 0; i < n; i++) {
    const pid = cmap.readUInt16BE(4 + 8 * i), eid = cmap.readUInt16BE(6 + 8 * i), so = cmap.readUInt32BE(8 + 8 * i), fmt = cmap.readUInt16BE(so);
    if (pid !== 3 && pid !== 0) continue;
    if (fmt === 4) {
      const segX2 = cmap.readUInt16BE(so + 6), ends = so + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cmap.readUInt16BE(ends + 2 * s), start = cmap.readUInt16BE(starts + 2 * s), delta = cmap.readInt16BE(deltas + 2 * s), ro = cmap.readUInt16BE(ranges + 2 * s);
        for (let c = start; c <= end && c !== 0xFFFF; c++) {
          const g = ro === 0 ? (c + delta) & 0xFFFF : (() => { const gi = cmap.readUInt16BE(ranges + 2 * s + ro + 2 * (c - start)); return gi ? (gi + delta) & 0xFFFF : 0; })();
          if (g) set.add(c);
        }
      }
    } else if (fmt === 12) {
      const groups = cmap.readUInt32BE(so + 12);
      for (let gI = 0; gI < groups; gI++) { const go = so + 16 + 12 * gI; for (let c = cmap.readUInt32BE(go); c <= cmap.readUInt32BE(go + 4); c++) set.add(c); }
    }
    void eid;
  }
  return set;
}

{
  fs.mkdirSync(out, { recursive: true });
  const report = [];
  for (const j of JOBS) {
    const ofl = Buffer.from(await (await fetch(`https://raw.githubusercontent.com/google/fonts/main/ofl/${j.dir}/OFL.txt`)).arrayBuffer());
    const meta = await (await fetch(`https://raw.githubusercontent.com/google/fonts/main/ofl/${j.dir}/METADATA.pb`)).text();
    const firstLine = ofl.toString('utf8').split('\n')[0];
    if (!/SIL Open Font License, Version 1\.1/.test(ofl.toString('utf8')) || !/^license: "OFL"/m.test(meta)) throw new Error(`${j.google}: not OFL 1.1`);
    if (/Reserved Font Name/i.test(firstLine)) throw new Error(`${j.google}: declares a Reserved Font Name (${firstLine}); rename the subset before shipping`);
    fs.writeFileSync(path.join(out, `OFL-${j.oflName}.txt`), ofl);
    const url = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(j.google)}:wght@${WEIGHTS.map((w) => w.w).join(';')}&text=${encodeURIComponent(TEXT)}&display=swap`;
    const css = await (await fetch(url, { headers: { 'User-Agent': UA } })).text();
    for (const w of WEIGHTS) {
      const block = css.split('@font-face').find((b) => new RegExp(`font-weight:\\s*${w.w}\\b`).test(b));
      const src = block?.match(/url\((https:[^)]+)\)\s*format\('woff2'\)/)?.[1]; if (!src) throw new Error(`${j.google} ${w.w}: no woff2 url in ${css.slice(0, 300)}`);
      const buf = Buffer.from(await (await fetch(src)).arrayBuffer());
      const t = readWoff2(buf), names = nameRecords(t.name.data), cps = cmapCodepoints(t.cmap.data);
      const missingThai = [...thai].filter((ch) => !cps.has(ch.codePointAt(0)));
      if (missingThai.length) throw new Error(`${j.google} ${w.w}: Thai missing ${missingThai.map((c) => 'U+' + c.codePointAt(0).toString(16)).join(' ')}`);
      if (!t.GSUB || !t.GPOS) throw new Error(`${j.google} ${w.w}: GSUB/GPOS dropped (Thai marks would not be placed)`);
      const file = `font_ui_${j.id}_${w.tag}_v01.woff2`;
      fs.writeFileSync(path.join(out, file), buf);
      const missingMarks = [...marks].filter((ch) => !cps.has(ch.codePointAt(0)));
      report.push({ file, letter: j.letter, from: `${j.google} ${w.w}`, bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'),
        glyphCodepoints: cps.size, gsubBytes: t.GSUB.orig, gposBytes: t.GPOS.orig, marksNotInFont: missingMarks.join(''),
        name: { copyright: names[0], family: names[1], subfamily: names[2], version: names[5], licence: names[13]?.slice(0, 80) } });
    }
  }
  for (const r of report) console.log(JSON.stringify(r));
}
