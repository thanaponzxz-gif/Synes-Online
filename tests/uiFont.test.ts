// Thai UI font (owner 2026-12-07, picked A Kanit): the ?font= switch, Kanit as the default, ?font=system for the old stack, the brush faces left alone,
// and the shipped files (WOFF2 subsets of OFL fonts, licence next to each, copyright kept, the whole Thai block present).
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { UI_FONTS, SYSTEM_STACK, DEFAULT_UI_FONT_ID, pickUiFont, uiFontStack, uiFontFaces, applyUiFont } from '../src/ui/uiFont.ts';

const DIR = 'public/assets/fonts';
const css = fs.readFileSync('src/style.css', 'utf8');

describe('UI font: ?font= switch', () => {
  it('a/b/c, the ids and the names pick the fonts; nothing or a typo = Kanit (owner picked A); only "system" keeps the old stack', () => {
    const id = (v: string | null) => pickUiFont(new URLSearchParams(v === null ? '' : `font=${encodeURIComponent(v)}`))?.id ?? null;
    expect([id('a'), id('A'), id('kanit'), id('Kanit')]).toEqual(['kanit', 'kanit', 'kanit', 'kanit']);
    expect([id('b'), id('prompt')]).toEqual(['prompt', 'prompt']);
    expect([id('c'), id('chakra'), id('Chakra Petch'), id('chakrapetch')]).toEqual(['chakra', 'chakra', 'chakra', 'chakra']);
    expect(DEFAULT_UI_FONT_ID).toBe('kanit');
    expect([id(null), id(''), id('comic'), id('system'), id('System')]).toEqual(['kanit', 'kanit', 'kanit', null, null]);
    expect(pickUiFont()?.id).toBe('kanit');
  });
  it('each candidate falls back to the system stack the game uses today', () => {
    for (const f of UI_FONTS) { const s = uiFontStack(f); expect(s.startsWith(`"${f.family}", `)).toBe(true); expect(s.endsWith(SYSTEM_STACK)).toBe(true); }
  });
  it('two faces per candidate, Regular up to 550 and Bold above (no faked bold for the 700-900 labels)', () => {
    for (const f of UI_FONTS) {
      const d = uiFontFaces(f, './');
      expect(d.map((x) => x.weight)).toEqual(['1 550', '551 1000']);
      expect(d[0]!.src).toBe(`url(./assets/fonts/${f.files.regular}) format('woff2')`);
      expect(d[1]!.src).toBe(`url(./assets/fonts/${f.files.bold}) format('woff2')`);
    }
  });
});

describe('UI font: applying it', () => {
  afterEach(() => vi.unstubAllGlobals());
  const fakeDoc = () => {
    const props = new Map<string, string>(), added: unknown[] = [];
    const doc = { documentElement: { style: { setProperty: (k: string, v: string) => props.set(k, v) }, dataset: {} as Record<string, string> }, fonts: { add: (f: unknown) => added.push(f) } };
    return { doc: doc as unknown as Document, props, added };
  };
  it('?font=system: --ui-font stays unset (the old stack) and no font is fetched', () => {
    const made = vi.fn(); vi.stubGlobal('FontFace', made);
    const { doc, props, added } = fakeDoc();
    expect(applyUiFont(new URLSearchParams('font=system'), './', doc)).toBeNull();
    expect(props.size).toBe(0); expect(added.length).toBe(0); expect(made).not.toHaveBeenCalled();
    expect(doc.documentElement.dataset.uiFont).toBe('system');
  });
  it('no ?font: Kanit, both faces with display swap, and the promise is not something the start waits on (it only settles)', async () => {
    const made: { family: string; src: string; desc: FontFaceDescriptors }[] = [];
    vi.stubGlobal('FontFace', class { constructor(family: string, src: string, desc: FontFaceDescriptors) { made.push({ family, src, desc }); } load() { return Promise.resolve(this); } });
    const { doc, props, added } = fakeDoc();
    const p = applyUiFont(new URLSearchParams(''), './', doc);
    expect(props.get('--ui-font')).toBe(`"SynesUiKanit", ${SYSTEM_STACK}`);
    expect(doc.documentElement.dataset.uiFont).toBe('kanit');
    expect(await p).toBe(true);
    expect(added.length).toBe(2);
    expect(made.map((m) => [m.family, m.desc.display, m.desc.weight])).toEqual([['SynesUiKanit', 'swap', '1 550'], ['SynesUiKanit', 'swap', '551 1000']]);
    expect(made.map((m) => m.src)).toEqual(["url(./assets/fonts/font_ui_kanit_regular_v01.woff2) format('woff2')", "url(./assets/fonts/font_ui_kanit_bold_v01.woff2) format('woff2')"]);
  });
  it('?font=b sets --ui-font and loads both faces with display swap', async () => {
    const made: { family: string; src: string; desc: FontFaceDescriptors }[] = [];
    vi.stubGlobal('FontFace', class { constructor(family: string, src: string, desc: FontFaceDescriptors) { made.push({ family, src, desc }); } load() { return Promise.resolve(this); } });
    const { doc, props, added } = fakeDoc();
    const p = applyUiFont(new URLSearchParams('font=b'), '/base/', doc);
    expect(props.get('--ui-font')).toBe(`"SynesUiPrompt", ${SYSTEM_STACK}`);
    expect(await p).toBe(true);
    expect(added.length).toBe(2);
    expect(made.map((m) => m.desc.display)).toEqual(['swap', 'swap']);
    expect(made[0]!.src).toContain('/base/assets/fonts/font_ui_prompt_regular_v01.woff2');
  });
  it('a face that fails to load leaves the system font (resolves false, never throws)', async () => {
    vi.stubGlobal('FontFace', class { load() { return Promise.reject(new Error('404')); } });
    const { doc } = fakeDoc();
    expect(await applyUiFont(new URLSearchParams('font=a'), './', doc)).toBe(false);
  });
});

describe('UI font: style.css', () => {
  it('the body reads --ui-font and falls back to exactly the old system stack (?font=system, or before the script runs)', () => {
    expect(css).toContain(`font-family: var(--ui-font, ${SYSTEM_STACK});`);
  });
  it('the brush title and the damage numbers keep their own fonts (no rule with a brush face reads --ui-font)', () => {
    const rules = css.split('}').filter((r) => /SynesBrush(Thai|Num)/.test(r));
    expect(rules.length).toBeGreaterThan(3);
    for (const r of rules) expect(r).not.toContain('--ui-font');
    const floaters = css.split('}').find((r) => r.includes('.fl > span {'));
    expect(floaters).toBeDefined(); expect(floaters).not.toContain('--ui-font');
  });
});

// a WOFF2 reader just big enough for the untransformed name + cmap tables
const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH',
  'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB'];
function woff2Tables(buf: Buffer): Record<string, Buffer> {
  const n = buf.readUInt16BE(12), comp = buf.readUInt32BE(20); let o = 48; const t: { tag: string; len: number }[] = [];
  const b128 = () => { let v = 0; for (;;) { const b = buf[o++]!; v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return v; } };
  for (let i = 0; i < n; i++) {
    const fl = buf[o++]!; let tag = TAGS[fl & 0x3f] ?? '?'; if ((fl & 0x3f) === 63) { tag = buf.toString('latin1', o, o + 4); o += 4; }
    const ver = fl >> 6, orig = b128(), xf = tag === 'glyf' || tag === 'loca' ? ver === 0 : ver !== 0; t.push({ tag, len: xf ? b128() : orig });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(o, o + comp)); let off = 0; const out: Record<string, Buffer> = {};
  for (const x of t) { out[x.tag] = data.subarray(off, off + x.len); off += x.len; }
  return out;
}
function names(name: Buffer): Record<number, string> {
  const c = name.readUInt16BE(2), so = name.readUInt16BE(4), r: Record<number, string> = {};
  for (let i = 0; i < c; i++) { const o = 6 + 12 * i; if (name.readUInt16BE(o) !== 3) continue; const s = so + name.readUInt16BE(o + 10); r[name.readUInt16BE(o + 6)] = Buffer.from(name.subarray(s, s + name.readUInt16BE(o + 8))).swap16().toString('utf16le'); }
  return r;
}
function cmap4(cmap: Buffer): Set<number> {
  const set = new Set<number>(), n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const so = cmap.readUInt32BE(8 + 8 * i); if (cmap.readUInt16BE(so) !== 4) continue;
    const seg = cmap.readUInt16BE(so + 6), ends = so + 14, starts = ends + seg + 2, deltas = starts + seg, ranges = deltas + seg;
    for (let s = 0; s < seg / 2; s++) {
      const end = cmap.readUInt16BE(ends + 2 * s), start = cmap.readUInt16BE(starts + 2 * s), ro = cmap.readUInt16BE(ranges + 2 * s);
      for (let ch = start; ch <= end && ch !== 0xffff; ch++) if (ro === 0 || cmap.readUInt16BE(ranges + 2 * s + ro + 2 * (ch - start))) set.add(ch);
    }
  }
  return set;
}

describe('UI font: shipped files (OFL)', () => {
  for (const f of UI_FONTS) {
    it(`${f.letter} ${f.name}: two small WOFF2 files, the OFL text beside them, copyright kept, the whole Thai block`, () => {
      const ofl = fs.readFileSync(`${DIR}/OFL-${f.name.replace(/\s+/g, '')}.txt`, 'utf8');
      expect(ofl).toContain('SIL Open Font License, Version 1.1');
      expect(ofl.split('\n')[0]).not.toMatch(/Reserved Font Name/i); // no RFN: the subset may keep its name (checked 2026-12-07)
      for (const file of [f.files.regular, f.files.bold]) {
        const buf = fs.readFileSync(`${DIR}/${file}`);
        expect(buf.toString('latin1', 0, 4)).toBe('wOF2');
        expect(buf.length).toBeGreaterThan(8_000); expect(buf.length).toBeLessThan(40_000);
        const t = woff2Tables(buf), nm = names(t.name!);
        expect(nm[1]).toContain(f.name); // family name as published (no RFN)
        expect(ofl.split('\n')[0]).toContain(nm[0]!.replace(/^Copyright /, '').slice(0, 20)); // the font's copyright line = the licence's
        expect(t.GSUB && t.GPOS).toBeTruthy(); // Thai tone marks are placed by GPOS / GSUB
        const cps = cmap4(t.cmap!);
        for (let c = 0x0e01; c <= 0x0e5b; c++) if (c < 0x0e3b || c > 0x0e3e) expect(cps.has(c), `U+${c.toString(16)} in ${file}`).toBe(true);
      }
    });
  }
});
