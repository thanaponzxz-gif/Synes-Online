// Tests on SYNTHETIC pictures generated here (no art files). Output goes to the OS temp folder (outside the repo).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { mkdirSync as mk, symlinkSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { createImage, decodePng, encodePng, type Image } from '../atlas/png.ts';
import { Assigner, parsePalette } from '../frames/palette.ts';
import { sampleColors } from '../frames/colorcheck.ts';
import { assertOutsideRepo, repoRoot } from './paths.ts';
import { isInside, realPathLoose, stripExtended } from '../common/outside.mjs';
import { boxResize } from '../frames/outline.ts';
import { parseFrameList, planSheets, parseConfig } from './config.ts';
import { buildGuideSheet, chooseCell } from './guidesheet.ts';
import { cutCell } from './cut.ts';
import { jointFit, startFromLayout } from './joint.ts';
import { applySheetColour, fitSheetColour } from './colour.ts';
import { buildGuides, buildSheets } from './build.ts';
import { sandboxName } from './export.ts';
// @ts-expect-error plain js module of the sandbox page
import { validateSet } from '../../sandbox/hero/logic.js';

const C = 128, CELL = 120, TMP = mkdtempSync(join(tmpdir(), 'reborn-sheets-test-'));
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

type Rect = [number, number, number, number, [number, number, number]];
const COAT: [number, number, number] = [58, 42, 107], COAT_TINT: [number, number, number] = [58, 42, 125], SKIN: [number, number, number] = [224, 176, 144];
const GREY: [number, number, number] = [128, 128, 128];
// figure in canvas px: body, head, an arm that moves with the frame
const figure = (k: number, tint = COAT): Rect[] => [[52, 30, 24, 78, tint], [56, 14, 16, 16, SKIN], [76, 50, 6 + k * 3, 6, tint]];

function paint(img: Image, rects: Rect[], a: number, bx: number, by: number, colour?: [number, number, number]) {
  for (const [x, y, w, h, c] of rects) {
    const x0 = Math.round(a * x + bx), x1 = Math.round(a * (x + w) + bx), y0 = Math.round(a * y + by), y1 = Math.round(a * (y + h) + by);
    for (let Y = y0; Y < y1; Y++) for (let X = x0; X < x1; X++) if (X >= 0 && Y >= 0 && X < img.width && Y < img.height) img.data.set([...(colour ?? c), 255], (Y * img.width + X) * 4);
  }
}
const white = (w: number, h: number) => createImage(w, h, [255, 255, 255, 255]);
const hole = (img: Image, x: number, y: number, w: number, h: number, c: [number, number, number], a: number, bx: number, by: number) => paint(img, [[x, y, w, h, c]], a, bx, by);

interface Fix { dir: string; cfg: string; truth: { a: number; bx: number; by: number } }
/** one config with sheets walk_e (4 frames, 2x2 grid, one hole in f0) and idle_s (3 frames in a 2x2 grid, blank last cell, own pivot) */
function makeFixture(name: string, opts: { tintSheets?: boolean; noPalette?: boolean; blank?: string; sheetW?: number } = {}): Fix {
  const dir = join(TMP, name);
  mkdirSync(join(dir, 'guides'), { recursive: true }); mkdirSync(join(dir, 'raw'), { recursive: true });
  const truth = { a: 0.8 * 1.04, bx: 8 + 3, by: 8 - 2 }; // layout says (0.8, 8, 8): the painter is a bit off
  const ids: { sheet: string; n: number; pivot: [number, number] }[] = [{ sheet: 'walk_e', n: 4, pivot: [64, 110] }, { sheet: 'idle_s', n: 3, pivot: [70, 112] }];
  const list: unknown[] = [];
  for (const s of ids) {
    const sheet = white(CELL * 2 + (opts.sheetW && s.sheet === 'walk_e' ? opts.sheetW : 0), CELL * 2);
    for (let k = 0; k < s.n; k++) {
      const id = `${s.sheet}_f${k}`;
      list.push({ id, tick: k * 2, hold: 2, pivot: s.pivot });
      const g = white(C, C);
      paint(g, figure(k), 1, 0, 0, GREY);
      if (k === 0) paint(g, [[56, 60, 8, 8, [255, 255, 255]]], 1, 0, 0); // a hole in the GUIDE
      writeFileSync(join(dir, 'guides', `${id}.png`), encodePng(g));
      const ox = (k % 2) * CELL, oy = Math.floor(k / 2) * CELL;
      const cell = white(CELL, CELL);
      if (id !== opts.blank) paint(cell, figure(k, opts.tintSheets ? COAT_TINT : COAT), truth.a, truth.bx, truth.by);
      if (k === 0 && id !== opts.blank) {
        paint(cell, [[56, 60, 8, 8, [255, 255, 255]]], truth.a, truth.bx, truth.by); // enclosed white pocket: not in the guide -> background
        paint(cell, [[58, 40, 5, 5, [255, 255, 255]]], truth.a, truth.bx, truth.by); // eye white: inside the guide silhouette -> stays
      }
      for (let y = 0; y < CELL; y++) sheet.data.set(cell.data.subarray(y * CELL * 4, (y + 1) * CELL * 4), ((oy + y) * sheet.width + ox) * 4);
    }
    // grid lines
    for (let i = 0; i < sheet.width; i++) sheet.data.set([190, 190, 190, 255], (CELL * sheet.width + i) * 4);
    for (let i = 0; i < sheet.height; i++) sheet.data.set([190, 190, 190, 255], (i * sheet.width + CELL) * 4);
    writeFileSync(join(dir, 'raw', `${s.sheet}.png`), encodePng(sheet));
  }
  writeFileSync(join(dir, 'frames.json'), JSON.stringify(list));
  writeFileSync(join(dir, 'palette.json'), JSON.stringify({ version: 1, materials: [{ id: 'coat', shades: ['#3A2A6B'] }, { id: 'skin', shades: ['#E0B090'] }] }));
  const cfg = {
    id: name, label: name, canvas: C, characterHeightPx: 100, pivot: [64, 110], frames: 'frames.json', guideDir: 'guides', ...(opts.noPalette ? {} : { palette: 'palette.json' }),
    sheets: ids.map(s => ({ id: s.sheet, painted: `raw/${s.sheet}.png`, cols: 2, rows: 2, cell: { size: CELL, scale: 0.8, shift: [8, 8] } })),
  };
  writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg));
  return { dir, cfg: join(dir, 'config.json'), truth };
}

describe('frame list parsing', () => {
  it('reads the plain list (id,tick,hold,pivot) and the guides.json object', () => {
    const plain = parseFrameList([{ id: 'walk_e_f0', tick: 0, hold: 2, pivot: [10, 20] }, { id: 'walk_e_f1', tick: 2, hold: 2, pivot: [10, 20] }]);
    expect(plain.frames.map(f => f.id)).toEqual(['walk_e_f0', 'walk_e_f1']);
    expect(plain.pivots.get('walk_e_f1')).toEqual([10, 20]);
    const obj = parseFrameList({ canvas: 128, characterHeightPx: 100, pivot: [64, 110], frames: [{ id: 'idle_s_f0', tick: 0, hold: 1 }] });
    expect(obj.canvas).toBe(128); expect(obj.pivot).toEqual([64, 110]); expect(obj.frames[0].hold).toBe(1);
    expect(() => parseFrameList({ nope: 1 })).toThrow();
  });
  it('plans sheets: blank cells, one pivot per sheet, warns when frames of a sheet disagree', () => {
    const cfg = parseConfig({ id: 't', canvas: 128, characterHeightPx: 100, pivot: [64, 110], frames: 'f', guideDir: 'g', sheets: [{ id: 'walk_e', cols: 2, rows: 2 }, { id: 'idle_s', cols: 2, rows: 2, cells: ['idle_s_f0', null, 'idle_s_f1'] }] });
    const list = parseFrameList([
      { id: 'walk_e_f0', tick: 0, hold: 1, pivot: [60, 100] }, { id: 'walk_e_f1', tick: 1, hold: 1, pivot: [61, 100] },
      { id: 'idle_s_f0', tick: 0, hold: 1, pivot: [70, 100] }, { id: 'idle_s_f1', tick: 1, hold: 1, pivot: [70, 100] }]);
    const [w, i] = planSheets(cfg, list);
    expect(w.pivot).toEqual([60, 100]); expect(w.warnings.length).toBe(1); expect(w.cells).toEqual(['walk_e_f0', 'walk_e_f1', null, null]);
    expect(i.pivot).toEqual([70, 100]); expect(i.cells).toEqual(['idle_s_f0', null, 'idle_s_f1', null]); expect(i.ids.length).toBe(2);
  });
});

describe('guide sheet builder', () => {
  const guides = (union: [number, number, number, number]) => { const g = white(C, C); paint(g, [[union[0], union[1], union[2], union[3], GREY]], 1, 0, 0); return g; };
  it('shared scale, grid geometry, blank cells stay white, union fits with margin', () => {
    const gm = new Map([['a', guides([20, 20, 60, 90])], ['b', guides([50, 10, 50, 100])]]);
    const gs = buildGuideSheet(['a', null, 'b', null], 2, 2, gm, C, [64, 110], { size: 100 });
    expect(gs.image.width).toBe(200); expect(gs.image.height).toBe(200);
    expect(gs.layout.fits).toBe(true);
    const px = (x: number, y: number) => gs.image.data[(y * 200 + x) * 4];
    expect(px(150, 50)).toBe(255); // blank cell (col 1,row 0)
    expect(px(150, 150)).toBe(255); // blank cell (col 1,row 1)
    expect(px(100, 30)).toBe(190); // grid line
    const u = gs.layout.union!, l = gs.layout;
    expect(l.scale * u.x0 + l.shift[0]).toBeGreaterThanOrEqual(l.margin - 1e-6);
    expect(l.scale * u.y1 + l.shift[1]).toBeLessThanOrEqual(100 - l.margin + 1e-6);
    // same scale in every cell: the cell-0 figure is drawn at scale*size, the cell-2 figure uses the same mapping
    expect(px(Math.round(l.scale * 40 + l.shift[0]), Math.round(l.scale * 60 + l.shift[1]))).toBeLessThan(255);
  });
  it('per-sheet pivot differs with the union; explicit values are kept and misfit is flagged', () => {
    const a = chooseCell({ size: 100 }, [guides([20, 20, 40, 80])], C, [30, 100]);
    const b = chooseCell({ size: 100 }, [guides([70, 20, 40, 80])], C, [100, 100]);
    expect(a.pivotInCell[0]).not.toBeCloseTo(b.pivotInCell[0], 1);
    expect(chooseCell({ size: 100, scale: 0.8, shift: [0, 0] }, [guides([20, 20, 100, 100])], C, [64, 110]).fits).toBe(false);
  });
});

describe('cutter and joint fit', () => {
  it('cuts a cell, whitens grid edges and the bottom margin, keeps enclosed white as candidates', () => {
    const sheet = white(CELL * 2, CELL * 2);
    paint(sheet, [[10, 10, 40, 60, COAT]], 1, 0, 0);
    paint(sheet, [[20, 20, 6, 6, [255, 255, 255]]], 1, 0, 0);
    paint(sheet, [[10, 115, 30, 4, [200, 30, 30]]], 1, 0, 0); // "chip" in the bottom margin of cell 0
    const c = cutCell(sheet, 2, 2, 0);
    expect(c.empty).toBe(false);
    expect(c.bg.candidates.some(k => k.pixels === 36)).toBe(true);
    expect(c.bg.image.data[(116 * CELL + 15) * 4 + 3]).toBe(0); // chip removed with the margin
    expect(c.bg.image.data[(40 * CELL + 30) * 4 + 3]).toBe(255);
    expect(cutCell(sheet, 2, 2, 3).empty).toBe(true);
  });
  it('recovers one transform for the whole sheet from a deliberate offset', () => {
    const fx = makeFixture('joint');
    const out = join(TMP, 'joint-out');
    const s = buildSheets(fx.cfg, out);
    for (const r of s.sheets) {
      expect(r.joint!.meanIoU).toBeGreaterThan(0.93);
      // layout start is s = 1/0.8, true s = 1/(0.8*1.04)
      expect(r.joint!.s).toBeCloseTo(1 / fx.truth.a, 1);
    }
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    for (const sh of rep.sheets) for (const f of sh.check.frames) { expect(f.register.scale).toBe(1); expect(f.register.dx).toBe(0); expect(f.register.dy).toBe(0); }
  });
  it('jointFit works directly on masks (single scale and shift)', () => {
    const w = 60, h = 60, m = new Uint8Array(w * h);
    for (let y = 10; y < 50; y++) for (let x = 20; x < 40; x++) m[y * w + x] = 1;
    const G = new Uint8Array(C * C);
    for (let y = 20; y < 100; y++) for (let x = 40; x < 80; x++) G[y * C + x] = 1; // exactly s=2, d=0
    const f = jointFit([{ m, w, h }], [G], C, { s: 1.9, dx: 3, dy: -4 });
    expect(f.s).toBeCloseTo(2, 1); expect(f.meanIoU).toBeGreaterThan(0.95);
    expect(startFromLayout({ size: 100, scale: 0.5, shift: [10, 20] }, 200)).toEqual({ s: 1, dx: -20, dy: -40 });
  });
});

describe('colour: one constant vector per material per sheet', () => {
  const asg = new Assigner(parsePalette({ version: 1, materials: [{ id: 'coat', shades: ['#3A2A6B'] }, { id: 'skin', shades: ['#E0B090'] }] }));
  const frame = (tint: [number, number, number], k: number) => { const im = createImage(C, C); paint(im, figure(k, tint), 1, 0, 0); return im; };
  it('same vector for every frame; frames land on the master colour', () => {
    const frames = [0, 1, 2].map(k => frame(COAT_TINT, k));
    const v = fitSheetColour(frames, asg, { minSamples: 10, res: 128 });
    const coat = v.find(x => x.material === 'coat')!;
    expect(coat.applied).toBe(true);
    expect(v.filter(x => x.material === 'coat').length).toBe(1);
    const fixed = frames.map(f => applySheetColour(f, v, asg));
    const at = (im: Image) => [...im.data.subarray((60 * C + 60) * 4, (60 * C + 60) * 4 + 3)];
    expect(at(fixed[0])).toEqual(at(fixed[1])); expect(at(fixed[1])).toEqual(at(fixed[2]));
    const s = sampleColors(fixed[0], asg, 128);
    const labs = s.labs.filter((_, i) => s.shade[i] === 0);
    expect(labs.length).toBeGreaterThan(50);
  });
  it('refuses a huge shift (material is wrong, not tinted)', () => {
    const v = fitSheetColour([frame([180, 120, 20], 0)], asg, { minSamples: 10, res: 128, maxShift: 2 });
    expect(v.find(x => x.material === 'coat')!.applied).toBe(false);
  });
});

describe('full build', () => {
  const fx = makeFixture('full', { tintSheets: true });
  const out = join(TMP, 'full-out');
  const summary = buildSheets(fx.cfg, out);
  it('writes the whole file set (sandbox set, atlas input, frames, cut, guides, reports)', () => {
    for (const f of ['report.th.md', 'report.json', 'frames.json', 'contact_walk_e.png', 'contact_idle_s.png', 'sandbox/sets.json', `sandbox/full/set.json`, 'sandbox/full/walk_E.png', 'sandbox/full/idle_S.png',
      'atlas-input/pack-config.draft.json', 'atlas-input/walk_e_T64.png', 'atlas-input/walk_e_T128.png', 'atlas-input/idle_s_T256.png', 'guide-sheets/walk_e.png', 'guide-sheets/walk_e.layout.json', 'cut/walk_e_f0.png', 'frames/walk_e_f3.png', 'frames/idle_s_f2.png']) expect(existsSync(join(out, f)), f).toBe(true);
    expect(existsSync(join(out, 'frames', 'idle_s_f3.png'))).toBe(false); // blank cell: no frame
    expect(readdirSync(join(out, 'frames')).length).toBe(7);
    expect(decodePng(new Uint8Array(readFileSync(join(out, 'frames', 'walk_e_f0.png')))).width).toBe(C);
  });
  it('sandbox set passes the sandbox validator and keeps one pivot per sheet', () => {
    const set = JSON.parse(readFileSync(join(out, 'sandbox/full/set.json'), 'utf8'));
    expect(validateSet(set)).toEqual([]);
    const w = set.clips.walk.dirs.E.frames, i = set.clips.idle.dirs.S.frames;
    expect(new Set(w.map((f: { px: number; py: number }) => `${f.px},${f.py}`)).size).toBe(1);
    expect(new Set(i.map((f: { px: number; py: number }) => `${f.px},${f.py}`)).size).toBe(1);
    expect(w[0].px).not.toBe(i[0].px); // pivots differ per sheet
    expect(w.map((f: { hold: number }) => f.hold)).toEqual([2, 2, 2, 2]);
    const rows = JSON.parse(readFileSync(join(out, 'frames.json'), 'utf8'));
    expect(rows.find((r: { id: string }) => r.id === 'idle_s_f0').pivot).toEqual([70, 112]);
    expect(rows.find((r: { id: string }) => r.id === 'walk_e_f0').pivot).toEqual([64, 110]);
    expect(sandboxName('walk_nw')).toEqual({ clip: 'walk', dir: 'NW' }); expect(sandboxName('weird')).toBeNull();
  });
  it('colour vector is shared per sheet, enclosed white pocket is removed, eye white stays', () => {
    const rep = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8'));
    for (const sh of rep.sheets) {
      const coat = sh.colour.filter((c: { material: string }) => c.material === 'coat');
      expect(coat.length).toBe(1); expect(coat[0].applied).toBe(true);
      for (const f of sh.check.frames) expect(f.colour.vsMaster.pass, f.id).toBe(true);
    }
    const w0 = rep.sheets.find((s: { id: string }) => s.id === 'walk_e');
    expect(w0.pockets.walk_e_f0).toBeGreaterThanOrEqual(1);
    const im = decodePng(new Uint8Array(readFileSync(join(out, 'frames', 'walk_e_f0.png'))));
    // find alpha at the pocket centre (canvas 60,64) and the eye white (canvas 60,42)
    expect(im.data[(64 * C + 60) * 4 + 3]).toBeLessThan(40);
    expect(im.data[(42 * C + 60) * 4 + 3]).toBe(255);
  });
  it('writes a Thai report', () => {
    const t = readFileSync(join(out, 'report.th.md'), 'utf8');
    expect(/[฀-๿]{5,}/.test(t)).toBe(true);
    expect(t).toContain('## ชีท walk_e'); expect(t).toContain('## ชีท idle_s');
    expect(summary.totals.frames).toBe(7);
    // the summary line carries the real numbers and they add up
    const m = /เฟรมทั้งหมด (\d+) · ผ่าน (\d+) · ผ่านแต่มีข้อสังเกต (\d+) · ไม่ผ่าน (\d+) · ช่องว่าง\/ไม่มีภาพ (\d+)/.exec(t);
    expect(m, 'summary line').not.toBeNull();
    const [total, ...parts] = m!.slice(1).map(Number);
    expect(total).toBe(7);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(7);
    expect(parts).toEqual([summary.totals.pass, summary.totals.warn, summary.totals.fail, summary.totals.missing]);
  });
  it('a missing frame is counted once: pass+warn+fail+missing == frames', () => {
    const f2 = makeFixture('blank', { blank: 'walk_e_f3' });
    const s = buildSheets(f2.cfg, join(TMP, 'blank-out'));
    const t = s.totals;
    expect(t.frames).toBe(7);
    expect(t.missing).toBe(1);
    expect(t.pass + t.warn + t.fail + t.missing).toBe(t.frames);
    expect(existsSync(join(TMP, 'blank-out', 'frames', 'walk_e_f3.png'))).toBe(false);
  });
  it('warns in Thai when sheet width/cols and height/rows differ by more than 1%', () => {
    const f2 = makeFixture('skew', { sheetW: 40 });
    const s = buildSheets(f2.cfg, join(TMP, 'skew-out'));
    expect(s.sheets.find(r => r.id === 'walk_e')!.warnings.some(w => /ไม่เป็นสี่เหลี่ยมจัตุรัส/.test(w) && /1%/.test(w))).toBe(true);
    expect(s.sheets.find(r => r.id === 'idle_s')!.warnings.some(w => /ไม่เป็นสี่เหลี่ยมจัตุรัส/.test(w))).toBe(false);
  });
  it('frames/, sandbox/ and atlas-input/ hold the same pictures (the checked, corrected ones)', () => {
    const f2 = makeFixture('same', { noPalette: true });
    const o2 = join(TMP, 'same-out');
    const s = buildSheets(f2.cfg, o2);
    const sh = s.sheets.find(r => r.id === 'walk_e')!;
    const set = JSON.parse(readFileSync(join(o2, 'sandbox/same/set.json'), 'utf8'));
    const strip = decodePng(new Uint8Array(readFileSync(join(o2, 'sandbox/same/walk_E.png'))));
    const fr = set.clips.walk.dirs.E.frames as { id: string; x: number; w: number; h: number; px: number; py: number }[];
    const size = Math.ceil((C * 256) / 100);
    const atlas64 = decodePng(new Uint8Array(readFileSync(join(o2, 'atlas-input/walk_e_T64.png'))));
    const s64 = Math.ceil((C * 64) / 100);
    expect(fr.length).toBe(4);
    fr.forEach((f, i) => {
      const onDisk = decodePng(new Uint8Array(readFileSync(join(o2, 'frames', `${f.id}.png`))));
      // 1) frames/ == the pipeline's corrected output == what the report/summary holds
      expect(Buffer.from(onDisk.data).equals(Buffer.from(sh.check!.outputs.get(f.id)!.corrected.data)), f.id).toBe(true);
      expect(Buffer.from(onDisk.data).equals(Buffer.from(sh.images.get(f.id)!.data))).toBe(true);
      // 2) sandbox strip frame == the same picture, box-resized and cropped at the trimmed rect
      const big = boxResize(onDisk, size, size);
      const x0 = Math.round((64 * size) / C - f.px), y0 = Math.round((110 * size) / C - f.py);
      for (let y = 0; y < f.h; y++) expect(Buffer.from(strip.data.subarray((y * strip.width + f.x) * 4, (y * strip.width + f.x + f.w) * 4)).equals(Buffer.from(big.data.subarray(((y0 + y) * size + x0) * 4, ((y0 + y) * size + x0 + f.w) * 4))), `${f.id} row ${y}`).toBe(true);
      // 3) atlas-input tier == the same picture box-resized to the tier
      const t = boxResize(onDisk, s64, s64);
      for (let y = 0; y < s64; y++) expect(Buffer.from(atlas64.data.subarray((y * atlas64.width + i * s64) * 4, (y * atlas64.width + (i + 1) * s64) * 4)).equals(Buffer.from(t.data.subarray(y * s64 * 4, (y + 1) * s64 * 4))), `${f.id} atlas row ${y}`).toBe(true);
    });
  });
  it('without a palette it still builds and says colour checks were skipped', () => {
    const f2 = makeFixture('nopal', { noPalette: true });
    const s = buildSheets(f2.cfg, join(TMP, 'nopal-out'));
    expect(s.hasPalette).toBe(false);
    expect(readFileSync(join(TMP, 'nopal-out', 'report.th.md'), 'utf8')).toContain('ไม่มี palette');
  });
  it('guide command writes guide sheets for every sheet', () => {
    const g = buildGuides(fx.cfg, join(TMP, 'guide-out'));
    expect(g.map(x => x.id)).toEqual(['walk_e', 'idle_s']);
    expect(existsSync(join(TMP, 'guide-out', 'guide-sheets', 'idle_s.png'))).toBe(true);
  });
});

describe('output folder', () => {
  it('rejects a folder inside the repo, accepts one outside', () => {
    const root = repoRoot()!;
    expect(() => assertOutsideRepo(join(root, 'reborn', 'sheets-out'))).toThrow(/OUTSIDE the repo/);
    expect(() => assertOutsideRepo(root)).toThrow();
    expect(assertOutsideRepo(join(TMP, 'x'))).toContain('x');
    const fx = makeFixture('guard');
    expect(() => buildSheets(fx.cfg, join(root, 'reborn', 'sheets-out'))).toThrow(/OUTSIDE the repo/);
    expect(existsSync(join(root, 'reborn', 'sheets-out'))).toBe(false);
  });
  it('a name that merely starts with two dots is INSIDE the repo (rejected), a real parent escape is outside', () => {
    const root = repoRoot()!;
    expect(isInside(join(root, '..pics'), root)).toBe(true);
    expect(() => assertOutsideRepo(join(root, '..pics'))).toThrow(/OUTSIDE the repo/);
    expect(() => assertOutsideRepo(join(root, '..pics', 'x'))).toThrow(/OUTSIDE the repo/);
    expect(isInside(join(root, '..'), root)).toBe(false);
    expect(isInside(join(root, '..', 'elsewhere'), root)).toBe(false);
    expect(isInside(join(root, 'a', '..', '..pics'), root)).toBe(true);
  });
  it('a different drive / absolute relative result is outside; \\?\\ prefixes are normalised', () => {
    expect(isInside('D:\\x', 'C:\\repo')).toBe(false);
    expect(realPathLoose('\\\\?\\C:\\Windows').toLowerCase()).toBe(realPathLoose('C:\\Windows').toLowerCase());
    expect(stripExtended('\\\\?\\UNC\\h\\s')).toBe('\\\\h\\s');
  });
  it('a symlink / junction inside the repo that points outside is still treated by its real target; one that points in is inside', () => {
    const root = repoRoot()!, outside = join(TMP, 'real-outside'), linkIn = join(TMP, 'link-into-repo');
    mk(outside, { recursive: true });
    try { symlinkSync(root, linkIn, 'junction'); } catch { return; } // no permission to link on this machine: nothing to check
    expect(() => assertOutsideRepo(join(linkIn, 'new-folder'))).toThrow(/OUTSIDE the repo/); // a path through a link INTO the repo
    expect(isInside(join(outside, 'x'), root)).toBe(false);
    expect(sep.length).toBe(1);
  });
});
