// Config + frame-list parsing for the sheet tool. Paths in a config are relative to the config file (or absolute).

import { isAbsolute, join } from 'node:path';
import { clipOf, parseGuideSet, type GuideFrame, type GuideSet } from '../frames/guides.ts';

export type Vec2 = [number, number];
/** guide cell: guide canvas px -> cell px is  cell = scale * canvas + shift.  'auto' = chosen per sheet from the guide silhouettes. */
export interface CellSpec { size: number; scale?: number; shift?: Vec2; margin?: number }
export interface SheetSpec {
  id: string;
  /** painted action sheet (png) */
  painted?: string;
  cols: number; rows: number;
  /** row-major ids, null = blank cell. Default: frames of this sheet in listed order, trailing cells blank. */
  cells?: (string | null)[];
  /** canvas pivot of this sheet (never per frame). Default: pivot of its frames in the list, else the config pivot. */
  pivot?: Vec2;
  cell?: CellSpec;
  /** cutter: share of the cell width removed on every edge (grid lines) and of the height at the bottom (chips), in percent */
  edgePct?: number; bottomPct?: number;
}
export interface SheetsConfig {
  id: string; label?: string;
  canvas: number; characterHeightPx: number; pivot: Vec2;
  /** plain list [{id,tick,hold,pivot?}] or the guides.json format of tools/frames */
  frames: string;
  /** folder with one guide png per frame id, at canvas size */
  guideDir: string;
  /** palette json of tools/frames (optional: without it colour correction and colour checks are skipped) */
  palette?: string;
  sheets: SheetSpec[];
  sandbox?: { heightPx?: number; walkSpeed?: number; groundDepth?: number };
}

export interface FrameList { frames: GuideFrame[]; pivots: Map<string, Vec2>; canvas?: number; characterHeightPx?: number; pivot?: Vec2 }

/** Accepts the plain list (frames.json: [{id,tick,hold,pivot?}]) and the guides.json object ({canvas,characterHeightPx,pivot,frames}). */
export function parseFrameList(json: unknown): FrameList {
  const pivots = new Map<string, Vec2>();
  const take = (arr: unknown[]): GuideFrame[] => arr.map((f, i) => {
    const o = f as { id?: string; tick?: number; hold?: number; pivot?: unknown; yaw?: number; w?: number };
    if (!o || typeof o !== 'object') throw new Error(`frames[${i}] is not an object`);
    if (Array.isArray(o.pivot) && o.pivot.length === 2 && o.pivot.every(v => typeof v === 'number')) pivots.set(String(o.id), [o.pivot[0], o.pivot[1]]);
    return { id: o.id as string, tick: o.tick as number, hold: o.hold as number, ...(o.yaw !== undefined ? { yaw: o.yaw } : {}), ...(o.w !== undefined ? { w: o.w } : {}) };
  });
  if (Array.isArray(json)) return { frames: take(json), pivots };
  const g = json as { frames?: unknown[]; canvas?: number; characterHeightPx?: number; pivot?: Vec2 };
  if (!g || typeof g !== 'object' || !Array.isArray(g.frames)) throw new Error('frames file: need a plain list or {frames:[...]}');
  return { frames: take(g.frames), pivots, canvas: g.canvas, characterHeightPx: g.characterHeightPx, pivot: g.pivot };
}

export interface SheetPlan { spec: SheetSpec; cells: (string | null)[]; ids: string[]; pivot: Vec2; guides: GuideSet; warnings: string[] }

/** Splits the frame list into sheets: cells (row-major, blanks allowed), pivot (one per sheet) and a per-sheet GuideSet for the tools/frames checks. */
export function planSheets(cfg: SheetsConfig, list: FrameList): SheetPlan[] {
  const byId = new Map(list.frames.map(f => [f.id, f]));
  const seen = new Set<string>();
  return cfg.sheets.map(spec => {
    if (!/^[A-Za-z0-9_-]+$/.test(spec.id)) throw new Error(`sheet id "${spec.id}" has unsafe characters`);
    if (seen.has(spec.id)) throw new Error(`duplicate sheet id ${spec.id}`);
    seen.add(spec.id);
    if (!Number.isInteger(spec.cols) || !Number.isInteger(spec.rows) || spec.cols < 1 || spec.rows < 1) throw new Error(`${spec.id}: cols/rows must be integers >= 1`);
    const cells = spec.cells ?? list.frames.filter(f => clipOf(f.id) === spec.id).map(f => f.id);
    if (cells.length > spec.cols * spec.rows) throw new Error(`${spec.id}: ${cells.length} cells do not fit a ${spec.cols}x${spec.rows} grid`);
    const full: (string | null)[] = [...cells];
    while (full.length < spec.cols * spec.rows) full.push(null);
    const ids = full.filter((c): c is string => c !== null);
    if (!ids.length) throw new Error(`${spec.id}: no frames`);
    const frames = ids.map(id => byId.get(id) ?? (() => { throw new Error(`${spec.id}: frame ${id} is not in the frame list`); })());
    const warnings: string[] = [];
    const given = frames.map(f => list.pivots.get(f.id)).filter((p): p is Vec2 => !!p);
    let pivot: Vec2 = spec.pivot ?? given[0] ?? list.pivot ?? cfg.pivot;
    if (!spec.pivot && given.some(p => p[0] !== given[0][0] || p[1] !== given[0][1])) warnings.push(`pivot ต่างกันระหว่างเฟรมในชีทนี้ ใช้ของเฟรมแรก [${given[0]}] (ห้ามใช้ pivot ต่อเฟรม)`);
    pivot = [pivot[0], pivot[1]];
    const guides = parseGuideSet({ canvas: cfg.canvas, characterHeightPx: cfg.characterHeightPx, pivot, frames });
    return { spec, cells: full, ids, pivot, guides, warnings };
  });
}

export function parseConfig(json: unknown): SheetsConfig {
  const c = json as SheetsConfig;
  const bad = (m: string): never => { throw new Error(`config: ${m}`); };
  if (!c || typeof c !== 'object') bad('not an object');
  if (typeof c.id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(c.id)) bad('id missing or has unsafe characters');
  if (!Number.isInteger(c.canvas) || c.canvas < 8) bad('canvas must be an integer >= 8');
  if (!(c.characterHeightPx > 0)) bad('characterHeightPx must be > 0');
  if (!Array.isArray(c.pivot) || c.pivot.length !== 2) bad('pivot must be [x,y]');
  if (typeof c.frames !== 'string' || typeof c.guideDir !== 'string') bad('frames and guideDir (paths) are required');
  if (!Array.isArray(c.sheets) || !c.sheets.length) bad('sheets must be a non-empty array');
  return c;
}

/** Resolve a config-relative path. */
export const resolveIn = (base: string, p: string) => (isAbsolute(p) ? p : join(base, p));
