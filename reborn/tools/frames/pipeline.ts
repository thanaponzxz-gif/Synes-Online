// Checker + fixer for AI-painted animation frames over 3D pose guides (hero route "2+3", DES-R008).
// In-memory: no file IO here (see cli.ts). All limits come from DES-R008 / DES-R006; the attribution rule
// for neighbour-based checks (a frame is blamed only when ALL its neighbour comparisons fail) is OUR choice.
import type { Image } from '../atlas/png.ts';
import { r2, r3 } from './color.ts';
import { clipOf, clipsOf, type GuideSet } from './guides.ts';
import { alphaMask, centroid, downMask, guideMask, iou, removePockets, removeWhiteBackground, type BgOptions, type PocketDecision, type PocketOptions } from './mask.ts';
import { applyTransform, iouAt, register, resizeTo, toGuide, type RegisterOptions } from './register.ts';
import { Assigner, type Palette } from './palette.ts';
import { colorVsMaster, colorVsNeighbour, correctColors, DEFAULT_COLOR_LIMITS, meanLightness, sampleColors, type ColorLimits, type ColorResult, type ColorSample, type CorrectionEntry } from './colorcheck.ts';
import { applyOutlineB, boxResize, labelsAt, LINE_WOBBLE_LIMIT_128, OUTLINE_B, OUTLINE_TIERS, paintedLineWidth, type OutlineTier } from './outline.ts';

export interface FrameCheckOptions {
  /** registration scale outside this range -> warning (DES-R008 pilot set: 1.12-1.17) */
  scaleWarn?: [number, number];
  iouLimits?: { 64: number; 128: number };
  color?: ColorLimits;
  /** grid for colour sampling (default 256) */
  colorRes?: number;
  minColorSamples?: number;
  /** step 6: correct failing materials and re-check (default false) */
  correct?: boolean;
  maxCorrectionDeltaE?: number;
  /** clips whose name matches loop (last -> first is checked). Default /^(idle|walk|run)/ */
  loopPattern?: RegExp;
  /** mean L* jump between neighbours counted as flicker (default 3, our starting value) */
  flickerL?: number;
  /** loop wrap step may be at most this x median step (DES-R008: 1.5) */
  wrapFactor?: number;
  /** fail when more than this % of opaque samples match no master shade (default 10) */
  unassignedMaxPct?: number;
  /** min centroid wrap tolerance in px @128 (DES-R008: loop centroid <= 1 px) */
  wrapCentroidMinPx?: number;
  lineWobble128?: number;
  register?: RegisterOptions;
  background?: BgOptions;
  pockets?: PocketOptions;
  /** skip outline B rendering (faster checks) */
  skipOutline?: boolean;
}

export type Status = 'pass' | 'warn' | 'fail';
export interface PairResult {
  a: string; b: string; wrap: boolean;
  shapeStep: number; centroidStepPx128: number; lightnessStep: number;
  colour: ColorResult | null; lineWidthStep128: number | null;
  flicker: boolean; colourFail: boolean; lineWobble: boolean;
}
export interface FrameReport {
  id: string; clip: string; status: Status; reasonsTh: string[]; warningsTh: string[];
  background?: { hadAlpha: boolean; removedBorderPx: number; pockets: PocketDecision[] };
  register?: { preScale: number; scale: number; dx: number; dy: number; iouAtGrid: number };
  iou?: { 64: number; 128: number };
  colour?: { vsMaster: ColorResult; vsMasterBefore?: ColorResult; meanL: number };
  correction?: CorrectionEntry[];
  outline?: { paintedLineWidth128: number; tiers: Record<string, { size: number; inkWidthPx: number; nominalOuter: number }> };
}
export interface ClipReport { clip: string; loop: boolean; ids: string[]; status: Status; reasonsTh: string[]; pairs: PairResult[]; medianShapeStep: number; medianCentroidStep: number }
export interface Report {
  tool: 'reborn-frames'; version: 1;
  input: { canvas: number; characterHeightPx: number; pivot: [number, number]; frames: number; painted: number };
  limits: Record<string, unknown>;
  summary: { total: number; pass: number; warn: number; fail: number };
  clips: ClipReport[]; frames: FrameReport[];
}
export interface FrameOutput { id: string; corrected: Image; tiers: Partial<Record<OutlineTier, Image>>; tierPivot: Partial<Record<OutlineTier, { x: number; y: number }>> }
export interface RunResult { report: Report; outputs: Map<string, FrameOutput>; guideMasks: Map<string, Uint8Array> }

export interface RunInput { guides: GuideSet; guideImages: Map<string, Image>; painted: Map<string, Image>; palette: Palette }

const median = (v: number[]) => { if (!v.length) return 0; const s = v.slice().sort((a, b) => a - b); return s[(s.length - 1) >> 1]; };

export function runFrameCheck(input: RunInput, opts: FrameCheckOptions = {}): RunResult {
  const g = input.guides, C = g.canvas, pivot = g.pivot;
  const scaleWarn = opts.scaleWarn ?? [1.12, 1.17], iouLim = opts.iouLimits ?? { 64: 0.85, 128: 0.9 };
  const climit = opts.color ?? DEFAULT_COLOR_LIMITS, cres = opts.colorRes ?? 256, minS = opts.minColorSamples ?? 30;
  const loopRe = opts.loopPattern ?? /^(idle|walk|run)/, flickerL = opts.flickerL ?? 3, wrapF = opts.wrapFactor ?? 1.5;
  const wrapCen = opts.wrapCentroidMinPx ?? 1, wobble = opts.lineWobble128 ?? LINE_WOBBLE_LIMIT_128;
  const asg = new Assigner(input.palette);
  const frames = new Map<string, FrameReport>();
  const masks128 = new Map<string, Uint8Array>(), samples = new Map<string, ColorSample>(), lw = new Map<string, number>();
  const outputs = new Map<string, FrameOutput>(), guideMasks = new Map<string, Uint8Array>();

  for (const gf of g.frames) {
    const fr: FrameReport = { id: gf.id, clip: clipOf(gf.id), status: 'pass', reasonsTh: [], warningsTh: [] };
    frames.set(gf.id, fr);
    const gi = input.guideImages.get(gf.id);
    if (!gi) { fr.reasonsTh.push('ไม่พบภาพไกด์ของเฟรมนี้'); continue; }
    const G = guideMask(gi.width === C && gi.height === C ? gi : resizeTo(gi, C));
    guideMasks.set(gf.id, G);
    const raw = input.painted.get(gf.id);
    if (!raw) { fr.reasonsTh.push('ไม่พบภาพวาดของเฟรมนี้'); continue; }
    if (raw.width !== raw.height) { fr.reasonsTh.push(`ภาพวาดไม่เป็นสี่เหลี่ยมจัตุรัส (${raw.width}x${raw.height})`); continue; }
    // (1) background, (2) registration, then enclosed pockets judged against the guide
    const preScale = C / raw.width;
    const bg = removeWhiteBackground(resizeTo(raw, C), opts.background);
    let reg = register(alphaMask(bg.image), G, C, pivot, opts.register);
    const outside = (x: number, y: number) => { const [gx, gy] = toGuide(reg, pivot, x, y); const X = Math.round(gx), Y = Math.round(gy); return X < 0 || Y < 0 || X >= C || Y >= C || !G[Y * C + X]; };
    const pockets = removePockets(bg.image, bg.candidates, outside, opts.pockets);
    if (pockets.some(p => p.removed)) reg = register(alphaMask(bg.image), G, C, pivot, opts.register);
    fr.background = { hadAlpha: bg.hadAlpha, removedBorderPx: bg.removedBorderPx, pockets: pockets.filter(p => p.removed || p.pixels >= 12) };
    fr.register = { preScale: r3(preScale), scale: reg.scale, dx: reg.dx, dy: reg.dy, iouAtGrid: reg.iouAtGrid };
    if (reg.scale < scaleWarn[0] || reg.scale > scaleWarn[1]) fr.warningsTh.push(`สเกลจัดภาพ ${reg.scale} อยู่นอกช่วงทดลอง ${scaleWarn[0]}–${scaleWarn[1]}`);
    const aligned = applyTransform(bg.image, reg, pivot);
    const am = alphaMask(aligned);
    if (!am.some(v => v)) { fr.reasonsTh.push('หลังลบพื้นหลังไม่เหลือภาพ'); continue; }
    // (3) silhouette IoU
    const S64 = Math.ceil((C * 64) / g.characterHeightPx), S128 = Math.ceil((C * 128) / g.characterHeightPx); // tiers are character-height based
    const i64 = r3(iouAt(am, G, C, S64)), i128 = r3(iouAt(am, G, C, S128));
    fr.iou = { 64: i64, 128: i128 };
    if (i64 < iouLim[64]) fr.reasonsTh.push(`รูปเงาไม่ตรงไกด์ที่ 64px: IoU ${i64} < ${iouLim[64]}`);
    if (i128 < iouLim[128]) fr.reasonsTh.push(`รูปเงาไม่ตรงไกด์ที่ 128px: IoU ${i128} < ${iouLim[128]}`);
    masks128.set(gf.id, downMask(am, C, C, S128));
    // (4) colour vs master
    let s = sampleColors(aligned, asg, cres);
    let vm = colorVsMaster(s, asg, climit, minS);
    let corrected = aligned;
    if (opts.correct && !vm.pass) {
      const failing = vm.materials.filter(m => m.pass === false).map(m => m.id);
      const c = correctColors(aligned, s, asg, { materials: failing, minSamples: minS, maxShiftDeltaE: opts.maxCorrectionDeltaE });
      fr.correction = c.entries;
      if (c.entries.some(e => e.applied)) {
        corrected = c.image;
        const before = vm;
        s = sampleColors(corrected, asg, cres);
        vm = colorVsMaster(s, asg, climit, minS);
        fr.colour = { vsMaster: vm, vsMasterBefore: before, meanL: 0 };
      }
    }
    fr.colour = { ...(fr.colour ?? {}), vsMaster: vm, meanL: r2(meanLightness(s, asg)) };
    samples.set(gf.id, s);
    const unMax = opts.unassignedMaxPct ?? 10;
    if (vm.unassignedPct > unMax) fr.reasonsTh.push(`สีไม่ตรงชุดสี master ${vm.unassignedPct}% ของพิกเซล (เกิน ${unMax}%): วัสดุอาจเพี้ยนไกลจนจับคู่ไม่ได้`);
    if (Number.isNaN(meanLightness(s, asg))) fr.warningsTh.push("ไม่มีพิกเซลวัสดุที่ตรวจสีได้ในเฟรมนี้ (ตรวจกระพริบไม่ได้)");
    for (const m of vm.materials) if (m.pass === false) fr.reasonsTh.push(`สีวัสดุ ${m.id} เพี้ยนจาก master: ΔE00 median ${m.median} / p95 ${m.p95} (เกณฑ์ ≤${climit.median} / ≤${climit.p95})`);
    if (fr.correction?.some(e => e.applied) && vm.pass) fr.warningsTh.push('ผ่านเรื่องสีหลังแก้สีรายวัสดุ (ภาพนี้ถูกแก้สี)');
    // (7) outline B tiers
    const out: FrameOutput = { id: gf.id, corrected, tiers: {}, tierPivot: {} };
    const t128 = boxResize(corrected, Math.ceil((C * 128) / g.characterHeightPx), Math.ceil((C * 128) / g.characterHeightPx));
    const plw = r3(paintedLineWidth(t128, asg.labs));
    lw.set(gf.id, plw);
    fr.outline = { paintedLineWidth128: plw, tiers: {} };
    if (!opts.skipOutline) for (const T of OUTLINE_TIERS) {
      const size = Math.ceil((C * T) / g.characterHeightPx);
      const tier = T === 128 ? t128 : boxResize(corrected, size, size);
      const ob = applyOutlineB(tier, labelsAt(corrected, size, size, asg), asg, OUTLINE_B[T]);
      out.tiers[T] = ob.image;
      out.tierPivot[T] = { x: Math.round((pivot[0] * size) / C), y: Math.round((pivot[1] * size) / C) };
      fr.outline.tiers[T] = { size, inkWidthPx: ob.inkWidthPx, nominalOuter: ob.nominalOuter };
    }
    outputs.set(gf.id, out);
  }

  // neighbour checks per clip: (4) colour vs neighbour, (5) flicker, (7) line wobble, loop wrap
  const clips: ClipReport[] = [];
  for (const { clip, ids } of clipsOf(g)) {
    const loop = loopRe.test(clip) && ids.length > 2;
    const pairs: PairResult[] = [];
    const n = ids.length;
    for (let i = 0; i < (loop ? n : n - 1); i++) {
      const a = ids[i], b = ids[(i + 1) % n];
      const ma = masks128.get(a), mb = masks128.get(b), sa = samples.get(a), sb = samples.get(b);
      if (!ma || !mb || !sa || !sb) continue;
      const S128 = Math.ceil((C * 128) / g.characterHeightPx), ca = centroid(ma, S128), cb = centroid(mb, S128);
      const col = colorVsNeighbour(sa, sb, asg, climit, minS), colR = colorVsNeighbour(sb, sa, asg, climit, minS);
      const colourFail = !col.pass || !colR.pass;
      const worse = !col.pass ? col : colR;
      const la = frames.get(a)!.colour!.meanL, lb = frames.get(b)!.colour!.meanL;
      const lws = lw.has(a) && lw.has(b) ? r3(Math.abs(lw.get(a)! - lw.get(b)!)) : null;
      pairs.push({
        a, b, wrap: i === n - 1, shapeStep: r3(1 - iou(ma, mb)), centroidStepPx128: r2(Math.hypot(ca.x - cb.x, ca.y - cb.y)),
        lightnessStep: r2(Math.abs(la - lb)), colour: worse, lineWidthStep128: lws,
        flicker: Math.abs(la - lb) > flickerL, colourFail, lineWobble: lws !== null && lws > wobble,
      });
    }
    // attribution: blame a frame when every comparison it takes part in is flagged
    const blame = (key: 'flicker' | 'colourFail' | 'lineWobble', id: string) => {
      const mine = pairs.filter(p => p.a === id || p.b === id);
      const bad = mine.filter(p => p[key]).length;
      return { all: mine.length > 0 && bad === mine.length, some: bad > 0 };
    };
    for (const id of ids) {
      const fr = frames.get(id)!;
      if (!samples.has(id)) continue;
      const c = blame('colourFail', id), f = blame('flicker', id), w = blame('lineWobble', id);
      const pairTxt = (key: 'flicker' | 'colourFail' | 'lineWobble') => pairs.filter(p => (p.a === id || p.b === id) && p[key]).map(p => (p.a === id ? p.b : p.a)).join(', ');
      if (c.all) fr.reasonsTh.push(`สีวัสดุต่างจากเฟรมข้างเคียงเกินเกณฑ์ (${pairTxt('colourFail')})`);
      else if (c.some) fr.warningsTh.push(`สีต่างจากเฟรมข้างเคียงบางคู่ (${pairTxt('colourFail')})`);
      if (f.all) fr.reasonsTh.push(`กระพริบ: ความสว่างกระโดดเกิน ${flickerL} เทียบเฟรมข้างเคียง (${pairTxt('flicker')})`);
      else if (f.some) fr.warningsTh.push(`ความสว่างกระโดดบางคู่ (${pairTxt('flicker')})`);
      if (w.all) fr.reasonsTh.push(`เส้นขอบแกว่งเกิน ${wobble}px@128 เทียบเฟรมข้างเคียง (${pairTxt('lineWobble')})`);
      else if (w.some) fr.warningsTh.push(`ความหนาเส้นต่างบางคู่ (${pairTxt('lineWobble')})`);
    }
    const inner = pairs.filter(p => !p.wrap);
    const mShape = median(inner.map(p => p.shapeStep)), mCen = median(inner.map(p => p.centroidStepPx128));
    const reasons: string[] = [];
    const wrap = pairs.find(p => p.wrap);
    if (wrap) {
      if (wrap.shapeStep > wrapF * mShape) reasons.push(`รอยต่อ loop ${wrap.a}→${wrap.b}: รูปเงาเปลี่ยน ${wrap.shapeStep} > ${wrapF}× ค่ากลาง ${mShape}`);
      const cenLim = Math.max(wrapCen, wrapF * mCen);
      if (wrap.centroidStepPx128 > cenLim) reasons.push(`รอยต่อ loop ${wrap.a}→${wrap.b}: จุดศูนย์กลางเลื่อน ${wrap.centroidStepPx128}px > ${r2(cenLim)}px`);
      for (const id of [wrap.a, wrap.b]) for (const r of reasons) frames.get(id)!.warningsTh.push(r);
    }
    clips.push({ clip, loop, ids, status: 'pass', reasonsTh: reasons, pairs, medianShapeStep: mShape, medianCentroidStep: mCen });
  }

  const list = g.frames.map(f => frames.get(f.id)!);
  for (const fr of list) fr.status = fr.reasonsTh.length ? 'fail' : fr.warningsTh.length ? 'warn' : 'pass';
  for (const c of clips) c.status = c.reasonsTh.length || c.ids.some(id => frames.get(id)!.status === 'fail') ? 'fail' : c.ids.some(id => frames.get(id)!.status === 'warn') ? 'warn' : 'pass';
  const report: Report = {
    tool: 'reborn-frames', version: 1,
    input: { canvas: C, characterHeightPx: g.characterHeightPx, pivot, frames: g.frames.length, painted: input.painted.size },
    limits: { scaleWarn, iou: iouLim, colour: climit, colorRes: cres, minColorSamples: minS, flickerL, wrapFactor: wrapF, wrapCentroidMinPx: wrapCen, lineWobble128: wobble, outlineB: OUTLINE_B, correct: !!opts.correct, loopPattern: String(loopRe) },
    summary: { total: list.length, pass: list.filter(f => f.status === 'pass').length, warn: list.filter(f => f.status === 'warn').length, fail: list.filter(f => f.status === 'fail').length },
    clips, frames: list,
  };
  return { report, outputs, guideMasks };
}
