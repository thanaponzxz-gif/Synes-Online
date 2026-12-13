// Export: sandbox set (what reborn/sandbox/hero loads, layout of validateSet) and tools/atlas input (one-row sheets per clip and tier).
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createImage, encodePng, type Image } from '../atlas/png.ts';
import { boxResize } from '../frames/outline.ts';
import { rowSheet, TIER_OF } from '../frames/atlasAdapter.ts';
import type { Tier } from '../manifest/schema.ts';
import type { FrameOutput } from '../frames/pipeline.ts';
import type { GuideFrame } from '../frames/guides.ts';
import type { Vec2 } from './config.ts';

export const SANDBOX_DIRS = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
const DIR_TOKEN: Record<string, string> = { s: 'S', se: 'SE', e: 'E', ne: 'NE', n: 'N', nw: 'NW', w: 'W', sw: 'SW' };
// same values as sandbox/hero/export.mjs (test values of the prototype ground)
export const DEFAULT_WALK_SPEED = 1 / 48, DEFAULT_GROUND_DEPTH = 0.65;

export interface ExportSheet { id: string; frames: GuideFrame[]; images: Image[]; pivot: Vec2; outputs?: Map<string, FrameOutput> }

/** "walk_e" -> {clip:'walk', dir:'E'}; null when the sheet id is not <clip>_<direction> of the sandbox. */
export function sandboxName(id: string): { clip: string; dir: string } | null {
  const m = /^(walk|idle|cast|turn)_([a-z]+)$/.exec(id);
  return m && DIR_TOKEN[m[2]] ? { clip: m[1], dir: DIR_TOKEN[m[2]] } : null;
}

export function exportSandbox(setId: string, label: string, sheets: ExportSheet[], canvas: number, characterHeightPx: number, heightPx: number, outDir: string, opts: { walkSpeed?: number; groundDepth?: number } = {}) {
  const dir = join(outDir, 'sandbox', setId);
  mkdirSync(dir, { recursive: true });
  const size = Math.ceil((canvas * heightPx) / characterHeightPx), skipped: string[] = [];
  const clips: Record<string, { loop: boolean; dirs: Record<string, { sheet: string; frames: unknown[] }> }> = {};
  for (const sh of sheets) {
    const nm = sandboxName(sh.id);
    if (!nm) { skipped.push(sh.id); continue; }
    const imgs = sh.images.map(im => boxResize(im, size, size));
    const px = (sh.pivot[0] * size) / canvas, py = (sh.pivot[1] * size) / canvas;
    // trim to the union of opaque boxes (+2 px) like sandbox/hero/export.mjs, one rect for all frames
    let x0 = size, y0 = size, x1 = -1, y1 = -1;
    for (const im of imgs) for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (im.data[(y * size + x) * 4 + 3] > 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { skipped.push(sh.id); continue; }
    x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(size - 1, x1 + 2); y1 = Math.min(size - 1, y1 + 2);
    const w = x1 - x0 + 1, h = y1 - y0 + 1, W = w * imgs.length, strip = createImage(W, h);
    imgs.forEach((im, i) => { for (let y = 0; y < h; y++) strip.data.set(im.data.subarray(((y0 + y) * size + x0) * 4, ((y0 + y) * size + x0 + w) * 4), (y * W + i * w) * 4); });
    const file = `${nm.clip}_${nm.dir}.png`;
    writeFileSync(join(dir, file), encodePng(strip));
    clips[nm.clip] ??= { loop: nm.clip === 'walk' || nm.clip === 'idle', dirs: {} };
    clips[nm.clip].dirs[nm.dir] = { sheet: file, frames: sh.frames.map((f, i) => ({ id: f.id, x: i * w, y: 0, w, h, px: +(px - x0).toFixed(2), py: +(py - y0).toFixed(2), hold: f.hold })) };
  }
  const set = {
    schema: 'reborn-sandbox-set/1', id: setId, label, heightPx, walkSpeed: opts.walkSpeed ?? DEFAULT_WALK_SPEED, groundDepth: opts.groundDepth ?? DEFAULT_GROUND_DEPTH,
    note: 'Built by reborn/tools/sheets from painted action sheets. Trial quality, not approved for production.', clips,
  };
  writeFileSync(join(dir, 'set.json'), JSON.stringify(set, null, 1));
  const idx = join(outDir, 'sandbox', 'sets.json');
  const old = existsSync(idx) ? (JSON.parse(readFileSync(idx, 'utf8')).sets ?? []) as { id: string; label: string; path: string }[] : [];
  const all = [...old.filter(s => s.id !== setId), { id: setId, label, path: `${setId}/set.json` }].sort((a, b) => a.id.localeCompare(b.id));
  writeFileSync(idx, JSON.stringify({ schema: 'reborn-sandbox-sets/1', sets: all }, null, 1));
  return { dir, set, skipped, hasIdle: !!clips.idle };
}

/** atlas hand-over: <sheet>_T<tier>.png one-row sheets + pack-config.draft.json (meta and group are filled by a person). */
export function exportAtlasInput(sheets: ExportSheet[], canvas: number, characterHeightPx: number, outDir: string) {
  const dir = join(outDir, 'atlas-input');
  mkdirSync(dir, { recursive: true });
  const cfg: unknown[] = [];
  for (const sh of sheets) {
    const tiers: Record<string, unknown> = {};
    for (const t of Object.keys(TIER_OF) as Tier[]) {
      const T = TIER_OF[t], size = Math.ceil((canvas * T) / characterHeightPx);
      const imgs = sh.images.map((im, i) => sh.outputs?.get(sh.frames[i].id)?.tiers[T] ?? boxResize(im, size, size));
      const file = `${sh.id}_T${T}.png`;
      writeFileSync(join(dir, file), encodePng(rowSheet(imgs)));
      tiers[t] = { sheet: file, cols: imgs.length, rows: 1, pivot: { x: Math.round((sh.pivot[0] * size) / canvas), y: Math.round((sh.pivot[1] * size) / canvas) } };
    }
    cfg.push({ meta: null, group: null, clip: sh.id, tiers });
  }
  writeFileSync(join(dir, 'pack-config.draft.json'), JSON.stringify({ note: 'fill meta+group per asset (manifest schema is VFX-only today) then run tools/atlas/cli.ts pack', assets: cfg }, null, 2) + '\n');
  return dir;
}
