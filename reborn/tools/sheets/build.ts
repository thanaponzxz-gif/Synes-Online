// Orchestration: painted action sheets -> cut -> one joint scale+shift per sheet -> one colour vector per material per sheet
// -> tools/frames checks -> sandbox set + atlas input + Thai report. Output folder must be outside the repo.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { decodePng, encodePng, type Image } from '../atlas/png.ts';
import { alphaMask, guideMask, removePockets, type Mask } from '../frames/mask.ts';
import { Assigner, parsePalette } from '../frames/palette.ts';
import { runFrameCheck, type RunResult } from '../frames/pipeline.ts';
import { register, resizeTo, type Transform } from '../frames/register.ts';
import { contactSheet } from '../frames/contact.ts';
import { buildGuideSheet, chooseCell, type CellLayout } from './guidesheet.ts';
import { cutCell } from './cut.ts';
import { applyJoint, jointFit, startFromLayout, type Joint } from './joint.ts';
import { applySheetColour, fitSheetColour, type MaterialVector } from './colour.ts';
import { exportAtlasInput, exportSandbox, type ExportSheet } from './export.ts';
import { parseConfig, parseFrameList, planSheets, resolveIn, type SheetPlan, type SheetsConfig } from './config.ts';
import { assertOutsideRepo } from './paths.ts';
import { renderReportTh } from './report.ts';

const load = (p: string): Image => decodePng(new Uint8Array(readFileSync(p)));

export interface SheetResult {
  id: string; plan: SheetPlan; layout: CellLayout; joint: (Joint & { meanIoU: number; iou: number[] }) | null;
  missing: string[]; pockets: Record<string, number>; colour: MaterialVector[];
  diagnostic: Record<string, { scale: number; dx: number; dy: number }>;
  check: RunResult | null; images: Map<string, Image>; warnings: string[];
}
export interface BuildSummary { id: string; outDir: string; sheets: SheetResult[]; totals: { frames: number; pass: number; warn: number; fail: number; missing: number }; hasPalette: boolean; sandbox: { skipped: string[]; hasIdle: boolean } | null }

export function loadConfig(path: string) {
  const base = dirname(path);
  const cfg = parseConfig(JSON.parse(readFileSync(path, 'utf8')));
  return { cfg, base };
}

function readGuides(cfg: SheetsConfig, base: string, plans: SheetPlan[]): Map<string, Image> {
  const dir = resolveIn(base, cfg.guideDir), m = new Map<string, Image>();
  for (const p of plans) for (const id of p.ids) {
    const f = join(dir, `${id}.png`);
    if (!existsSync(f)) throw new Error(`guide image missing: ${id}.png`);
    const im = load(f);
    m.set(id, im.width === cfg.canvas && im.height === cfg.canvas ? im : resizeTo(im, cfg.canvas));
  }
  return m;
}

/** Guide sheets only (what the painter receives): <out>/guide-sheets/<sheet>.png + <sheet>.layout.json */
export function buildGuides(cfgPath: string, out: string) {
  const outDir = assertOutsideRepo(out), { cfg, base } = loadConfig(cfgPath);
  const plans = planSheets(cfg, parseFrameList(JSON.parse(readFileSync(resolveIn(base, cfg.frames), 'utf8'))));
  const guides = readGuides(cfg, base, plans);
  mkdirSync(join(outDir, 'guide-sheets'), { recursive: true });
  return plans.map(p => {
    const gs = buildGuideSheet(p.cells, p.spec.cols, p.spec.rows, guides, cfg.canvas, p.pivot, p.spec.cell ?? { size: 342 });
    writeFileSync(join(outDir, 'guide-sheets', `${p.spec.id}.png`), encodePng(gs.image));
    writeFileSync(join(outDir, 'guide-sheets', `${p.spec.id}.layout.json`), JSON.stringify({ sheet: p.spec.id, pivot: p.pivot, ...gs.layout }, null, 1));
    return { id: p.spec.id, layout: gs.layout };
  });
}

export function buildSheets(cfgPath: string, out: string): BuildSummary {
  const outDir = assertOutsideRepo(out), { cfg, base } = loadConfig(cfgPath);
  const list = parseFrameList(JSON.parse(readFileSync(resolveIn(base, cfg.frames), 'utf8')));
  const plans = planSheets(cfg, list);
  const guides = readGuides(cfg, base, plans);
  const asg = cfg.palette ? new Assigner(parsePalette(JSON.parse(readFileSync(resolveIn(base, cfg.palette), 'utf8')))) : null;
  const C = cfg.canvas;
  for (const d of ['cut', 'frames', 'guide-sheets']) mkdirSync(join(outDir, d), { recursive: true });
  const results: SheetResult[] = [];

  for (const plan of plans) {
    const { spec } = plan, warnings = [...plan.warnings];
    const res: SheetResult = { id: spec.id, plan, layout: null as unknown as CellLayout, joint: null, missing: [], pockets: {}, colour: [], diagnostic: {}, check: null, images: new Map(), warnings };
    results.push(res);
    const gmask = new Map<string, Mask>(plan.ids.map(id => [id, guideMask(guides.get(id)!)]));
    const gs = buildGuideSheet(plan.cells, spec.cols, spec.rows, guides, C, plan.pivot, spec.cell ?? { size: 342 });
    res.layout = gs.layout;
    writeFileSync(join(outDir, 'guide-sheets', `${spec.id}.png`), encodePng(gs.image));
    writeFileSync(join(outDir, 'guide-sheets', `${spec.id}.layout.json`), JSON.stringify({ sheet: spec.id, pivot: plan.pivot, ...gs.layout }, null, 1));
    if (!gs.layout.fits) warnings.push('ท่าทั้งหมดของชีทนี้ไม่พอดีช่อง (ขอบเหลือน้อยกว่า margin) ควรลดสเกลชีทหรือเลื่อน pivot');
    if (!spec.painted) { warnings.push('ไม่มีภาพวาดของชีทนี้ (ทำได้แค่ guide)'); continue; }
    const sheet = load(resolveIn(base, spec.painted));
    const cellRaw = sheet.width / spec.cols, cellRawH = sheet.height / spec.rows;
    if (Math.abs(cellRaw - cellRawH) / Math.max(cellRaw, cellRawH) > 0.01) warnings.push(`ช่องของชีทไม่เป็นสี่เหลี่ยมจัตุรัส: กว้าง/คอลัมน์ = ${cellRaw.toFixed(1)} px แต่สูง/แถว = ${cellRawH.toFixed(1)} px (ต่างกันเกิน 1%) ตรวจจำนวนคอลัมน์/แถวหรือขนาดภาพ เพราะการตัดช่องและการจัดภาพอาจเพี้ยน`);
    // cut
    const cuts = new Map<string, ReturnType<typeof cutCell>>();
    plan.cells.forEach((id, j) => {
      if (!id) return;
      const c = cutCell(sheet, spec.cols, spec.rows, j, { edgePct: spec.edgePct, bottomPct: spec.bottomPct });
      if (c.empty) { res.missing.push(id); return; }
      cuts.set(id, c);
    });
    const fitIds = plan.ids.filter(id => cuts.has(id));
    if (!fitIds.length) { warnings.push('ไม่มีเฟรมเหลือหลังตัดช่อง'); continue; }
    // one joint transform
    const masks = fitIds.map(id => { const im = cuts.get(id)!.bg.image; return { m: alphaMask(im), w: im.width, h: im.height }; });
    const fit = jointFit(masks, fitIds.map(id => gmask.get(id)!), C, startFromLayout(gs.layout, cellRaw));
    res.joint = { s: fit.s, dx: fit.dx, dy: fit.dy, meanIoU: fit.meanIoU, iou: fit.iou };
    const tr: Joint = { s: fit.s, dx: fit.dx, dy: fit.dy };
    // enclosed white: judged against the guide through the SAME transform
    const aligned = new Map<string, Image>();
    for (const id of fitIds) {
      const c = cuts.get(id)!, G = gmask.get(id)!;
      const outside = (x: number, y: number) => { const X = Math.round(tr.s * (x + 0.5) + tr.dx - 0.5), Y = Math.round(tr.s * (y + 0.5) + tr.dy - 0.5); return X < 0 || Y < 0 || X >= C || Y >= C || !G[Y * C + X]; };
      const dec = removePockets(c.bg.image, c.bg.candidates, outside);
      res.pockets[id] = dec.filter(d => d.removed).length;
      aligned.set(id, applyJoint(c.bg.image, tr, C));
      writeFileSync(join(outDir, 'cut', `${id}.png`), encodePng(c.bg.image));
    }
    // one colour vector per material per sheet
    let images = aligned;
    if (asg) {
      res.colour = fitSheetColour([...aligned.values()], asg);
      images = new Map([...aligned].map(([id, im]) => [id, applySheetColour(im, res.colour, asg)]));
    } else warnings.push('ไม่มี palette: ข้ามการแก้สีและการตรวจสี');
    res.images = images;
    // checks of tools/frames on the already-aligned frames (identity registration: nothing moves per frame)
    const palette = asg ? asg.palette : parsePalette({ version: 1, materials: [{ id: 'unset', kind: 'line', shades: ['#000000'] }] });
    const checkGuides = { ...plan.guides, frames: plan.guides.frames.filter(f => images.has(f.id) || res.missing.includes(f.id)) };
    res.check = runFrameCheck({ guides: checkGuides, guideImages: new Map(plan.ids.map(id => [id, guides.get(id)!])), painted: images, palette }, { register: { identity: true }, scaleWarn: [0, 1e9], skipOutline: !asg, unassignedMaxPct: asg ? undefined : 100 });
    // diagnostic only: where would each frame go alone? never applied
    // one source of truth: what tools/frames produced (second background/pocket pass included) is what frames/, sandbox/ and atlas-input/ all use
    for (const id of fitIds) { const o = res.check.outputs.get(id); if (o) images.set(id, o.corrected); }
    for (const id of fitIds) {
      const t: Transform = register(alphaMask(images.get(id)!), gmask.get(id)!, C, plan.pivot);
      res.diagnostic[id] = { scale: t.scale, dx: t.dx, dy: t.dy };
    }
    for (const [id, im] of images) writeFileSync(join(outDir, 'frames', `${id}.png`), encodePng(im));
    writeFileSync(join(outDir, `contact_${spec.id}.png`), encodePng(contactSheet(res.check, checkGuides)));
  }

  // exports
  const exSheets: ExportSheet[] = results.filter(r => r.images.size).map(r => {
    const frames = r.plan.guides.frames.filter(f => r.images.has(f.id));
    return { id: r.id, frames, images: frames.map(f => r.images.get(f.id)!), pivot: r.plan.pivot, outputs: r.check?.outputs };
  });
  let sandbox: BuildSummary['sandbox'] = null;
  if (exSheets.length) {
    const ex = exportSandbox(cfg.id, cfg.label ?? cfg.id, exSheets, C, cfg.characterHeightPx, cfg.sandbox?.heightPx ?? 256, outDir, cfg.sandbox);
    sandbox = { skipped: ex.skipped, hasIdle: ex.hasIdle };
    exportAtlasInput(exSheets, C, cfg.characterHeightPx, outDir);
    writeFileSync(join(outDir, 'frames.json'), JSON.stringify(exSheets.flatMap(s => s.frames.map(f => ({ id: f.id, tick: f.tick, hold: f.hold, pivot: s.pivot }))), null, 1));
  }
  // every frame id is counted exactly once: missing (no picture) or its checked status, so pass+warn+fail+missing == frames
  const totals = { frames: 0, pass: 0, warn: 0, fail: 0, missing: 0 };
  for (const r of results) {
    const byId = new Map((r.check?.report.frames ?? []).map(f => [f.id, f]));
    for (const id of r.plan.ids) {
      totals.frames++;
      const f = byId.get(id);
      if (r.missing.includes(id) || !f || !r.images.has(id)) totals.missing++;
      else totals[f.status]++;
    }
  }
  const summary: BuildSummary = { id: cfg.id, outDir, sheets: results, totals, hasPalette: !!asg, sandbox };
  writeFileSync(join(outDir, 'report.th.md'), renderReportTh(summary));
  writeFileSync(join(outDir, 'report.json'), JSON.stringify({
    tool: 'reborn-sheets', version: 1, id: cfg.id, totals, hasPalette: !!asg, sandbox,
    sheets: results.map(r => ({ id: r.id, pivot: r.plan.pivot, cell: r.layout, joint: r.joint, missing: r.missing, pockets: r.pockets, colour: r.colour, diagnostic: r.diagnostic, warnings: r.warnings, check: r.check?.report ?? null })),
  }, null, 1));
  return summary;
}
