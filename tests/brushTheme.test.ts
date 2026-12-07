// BRUSH HERO (owner mockups 2026-12-05): the damage-number setting, the fixed torn edges, the colour rules and the font licence rule
// (OFL subsets are Modified Versions: no Reserved Font Name may stay in the files' name tables).
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { loadNumStyle, saveNumStyle, BRUSH_FONTS } from '../src/ui/brush.ts';
import { SWASH_SVG, BRUSH, BRUSH_ICONS, inkStrokeSvg, paperSvg, rankSmearSvg } from '../src/ui/brushCard.ts';

const RESERVED = ['#ff7a1a', '#ff3355'];
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

describe('BRUSH HERO: damage-number setting', () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = (v: string | null) => { const m = new Map<string, string>(); if (v) m.set('synes.dmgnum', v); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, x: string) => m.set(k, x) }); return m; };
  it('defaults to brush (owner: brush, the old look selectable)', () => { store(null); expect(loadNumStyle(new URLSearchParams())).toBe('brush'); });
  it('remembers "แบบเดิม" and a query overrides it for shots', () => {
    const m = store(null); saveNumStyle('classic'); expect(m.get('synes.dmgnum')).toBe('classic');
    expect(loadNumStyle(new URLSearchParams())).toBe('classic');
    expect(loadNumStyle(new URLSearchParams('dmgnum=brush'))).toBe('brush');
  });
  it('a storage that throws (private mode) still gives brush', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } });
    expect(loadNumStyle()).toBe('brush'); expect(() => saveNumStyle('classic')).not.toThrow();
  });
});

describe('BRUSH HERO: shapes and colours', () => {
  it('the brush shapes are the same every time (fixed seed, no Math.random) and each is one small SVG', () => {
    for (const make of [() => paperSvg(), () => paperSvg(true), () => rankSmearSvg(), () => inkStrokeSvg(5, 260, 64, true)]) { const a = make(); expect(make()).toBe(a); expect(a.startsWith('<svg')).toBe(true); expect(a.length).toBeLessThan(12000); }
    expect(paperSvg()).not.toBe(paperSvg(true));
  });
  it('crimson stays in the fire-ult ink range #8E1126-#B3132F, never the reserved warning colours', () => {
    for (const c of [BRUSH.crimson, BRUSH.crimsonDeep]) {
      const [r, g, b] = hex(c);
      expect(r).toBeGreaterThanOrEqual(0x8e); expect(r).toBeLessThanOrEqual(0xb3);
      expect(g).toBeGreaterThanOrEqual(0x11); expect(g).toBeLessThanOrEqual(0x13);
      expect(b).toBeGreaterThanOrEqual(0x26); expect(b).toBeLessThanOrEqual(0x2f);
    }
    const all = (SWASH_SVG + inkStrokeSvg(5, 260, 64, true) + paperSvg() + paperSvg(true) + rankSmearSvg() + Object.values(BRUSH_ICONS).join('')).toLowerCase();
    expect(inkStrokeSvg(5, 260, 64, true)).toBe(inkStrokeSvg(5, 260, 64, true));
    for (const r of RESERVED) expect(all).not.toContain(r);
  });
  it('the BRUSH HERO CSS block uses no reserved warning colour', () => {
    const css = fs.readFileSync('src/style.css', 'utf8'), i = css.indexOf('BRUSH HERO');
    expect(i).toBeGreaterThan(0);
    const block = css.slice(css.lastIndexOf('/*', i)).replace(/\/\*[\s\S]*?\*\//g, '').toLowerCase(); // rules only (comments may name the colours)
    for (const r of RESERVED) expect(block).not.toContain(r);
  });
});

/** the name records of a WOFF 1.0 file (zlib tables) */
function woffNames(file: string) {
  const b = fs.readFileSync(file); expect(b.toString('latin1', 0, 4)).toBe('wOFF');
  const n = b.readUInt16BE(12);
  for (let i = 0; i < n; i++) {
    const o = 44 + 20 * i; if (b.toString('latin1', o, o + 4) !== 'name') continue;
    const off = b.readUInt32BE(o + 4), comp = b.readUInt32BE(o + 8), orig = b.readUInt32BE(o + 12);
    const t = comp < orig ? zlib.inflateSync(b.subarray(off, off + comp)) : b.subarray(off, off + orig);
    const count = t.readUInt16BE(2), so = t.readUInt16BE(4), out: { id: number; s: string }[] = [];
    for (let k = 0; k < count; k++) {
      const r = 6 + 12 * k, pid = t.readUInt16BE(r), id = t.readUInt16BE(r + 6), len = t.readUInt16BE(r + 8), at = so + t.readUInt16BE(r + 10);
      const raw = Buffer.from(t.subarray(at, at + len));
      out.push({ id, s: pid === 0 || pid === 3 ? raw.swap16().toString('utf16le') : raw.toString('latin1') });
    }
    return out;
  }
  throw new Error('no name table');
}

describe('BRUSH HERO: OFL fonts', () => {
  for (const f of BRUSH_FONTS) it(`${f.file}: family ${f.family}, no reserved / original name left, copyright + licence kept, small`, () => {
    const p = `public/assets/fonts/${f.file}`, names = woffNames(p);
    expect(fs.statSync(p).size).toBeLessThan(32 * 1024);
    expect(names.filter((x) => x.id === 1).every((x) => x.s === f.family)).toBe(true);
    for (const x of names) if (x.id !== 0 && x.id !== 13 && x.id !== 14) expect(x.s).not.toMatch(/knewave|pattaya|lobster/i);
    expect(names.some((x) => x.id === 0 && /copyright/i.test(x.s))).toBe(true);
    expect(names.some((x) => (x.id === 13 || x.id === 14) && /OFL|Open Font/i.test(x.s))).toBe(true);
  });
  it('the OFL texts ship next to the fonts', () => {
    for (const t of ['OFL-Pattaya.txt', 'OFL-Knewave.txt']) expect(fs.readFileSync(`public/assets/fonts/${t}`, 'utf8')).toMatch(/licensed under the SIL Open Font License, Version 1\.1/i);
  });
});
