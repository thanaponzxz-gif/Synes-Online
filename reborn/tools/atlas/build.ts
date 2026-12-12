// Atlas builder: frames -> shared trim -> extrude -> shelf pack per (group, tier) -> page PNGs + atlas data + manifest.
// The manifest passes reborn/tools/manifest validateManifest (checked here, throws with reasons if not).
import type { Image } from './png.ts';
import { blit, createImage, encodePng } from './png.ts';
import { trimFramesShared } from './trim.ts';
import { extrude } from './extrude.ts';
import { pack } from './pack.ts';
import { checkPivot, pivotInAtlas, type Point } from './pivot.ts';
import { validateManifest } from '../manifest/validate.ts';
import { TIERS, SCHEMA_VERSION, type AssetEntry, type AtlasGroup, type Manifest, type Tier } from '../manifest/schema.ts';

export interface TierInput { frames: Image[]; /** px on the untrimmed full canvas */ pivotPx: Point }
/** Everything in AssetEntry except frames/sizes/atlas, which the builder derives. */
export type AssetMeta = Omit<AssetEntry, 'frames' | 'sizes' | 'atlas'>;
export interface AssetInput { meta: AssetMeta; group: AtlasGroup; tiers: Record<Tier, TierInput> }
export interface BuildOptions { maxPage?: number; padding?: number; extrude?: number; powerOfTwo?: boolean }

export interface AtlasFrame {
  assetId: string; tier: Tier; index: number; page: string;
  /** sprite rect on the page, EXCLUDING the extrude gutter (UV inset not applied here) */
  rect: { x: number; y: number; w: number; h: number };
  trimOffset: Point; fullSize: { w: number; h: number };
  /** pivot on the untrimmed canvas, and the same point in page px */
  pivotPx: Point; pivotInPage: Point;
}
export interface AtlasPageInfo { name: string; group: string; tier: Tier; width: number; height: number; file: string }
export interface AtlasData { version: 1; padding: number; extrude: number; pages: AtlasPageInfo[]; frames: AtlasFrame[] }
export interface BuildResult { manifest: Manifest; atlas: AtlasData; pages: { name: string; file: string; png: Uint8Array }[] }

export function buildAtlas(inputs: AssetInput[], opts: BuildOptions = {}): BuildResult {
  const maxPage = opts.maxPage ?? 2048, padding = opts.padding ?? 2, ext = opts.extrude ?? 2;
  const ids = new Set<string>();
  const prepared: { input: AssetInput; tier: Tier; frames: Image[]; trimOffset: Point; full: { w: number; h: number } }[] = [];
  const sorted = inputs.slice().sort((a, b) => (a.meta.assetId < b.meta.assetId ? -1 : a.meta.assetId > b.meta.assetId ? 1 : 0));
  for (const input of sorted) {
    const id = input.meta.assetId;
    if (ids.has(id)) throw new Error(`duplicate assetId ${id}`);
    ids.add(id);
    if ((input.group as string) === 'standalone') throw new Error(`${id}: standalone assets (UV scroll) are not packed into an atlas`);
    const n = input.tiers.low?.frames.length;
    for (const t of TIERS) {
      const ti = input.tiers[t];
      if (!ti || !ti.frames.length) throw new Error(`${id}: tier ${t} has no frames`);
      if (ti.frames.length !== n) throw new Error(`${id}: frame count differs between tiers (${t} has ${ti.frames.length}, low has ${n})`);
      const tr = trimFramesShared(ti.frames);
      checkPivot(ti.pivotPx, tr.fullW, tr.fullH);
      prepared.push({ input, tier: t, frames: tr.frames, trimOffset: tr.trimOffset, full: { w: tr.fullW, h: tr.fullH } });
    }
  }
  const items = prepared.flatMap(p => p.frames.map((f, i) => ({ id: `${p.input.meta.assetId}|${p.tier}|${i}`, key: `${p.input.group}_${p.tier}`, w: f.width, h: f.height })));
  const packed = pack(items, { maxPage, padding, extrude: ext, powerOfTwo: opts.powerOfTwo });

  const pageName = (key: string, idx: number) => `atlas_${key}_${String(idx).padStart(2, '0')}`;
  const pageImgs = new Map<string, Image>();
  const pageInfos: AtlasPageInfo[] = packed.pages.map(p => {
    const name = pageName(p.key, p.index);
    pageImgs.set(name, createImage(p.width, p.height));
    const tier = p.key.slice(p.key.lastIndexOf('_') + 1) as Tier;
    return { name, group: p.key.slice(0, p.key.lastIndexOf('_')), tier, width: p.width, height: p.height, file: `${name}.png` };
  });
  const place = new Map(packed.placements.map(p => [p.id, p]));
  const frames: AtlasFrame[] = [];
  const firstPage = new Map<string, string>();
  for (const p of prepared) {
    p.frames.forEach((f, i) => {
      const pl = place.get(`${p.input.meta.assetId}|${p.tier}|${i}`)!;
      const name = pageName(pl.key, pl.page);
      blit(pageImgs.get(name)!, extrude(f, ext), pl.x - ext, pl.y - ext);
      const pivotPx = p.input.tiers[p.tier].pivotPx;
      frames.push({
        assetId: p.input.meta.assetId, tier: p.tier, index: i, page: name,
        rect: { x: pl.x, y: pl.y, w: pl.w, h: pl.h }, trimOffset: p.trimOffset, fullSize: p.full,
        pivotPx, pivotInPage: pivotInAtlas(pivotPx, p.trimOffset, pl),
      });
      if (p.tier === 'low' && i === 0) firstPage.set(p.input.meta.assetId, name);
    });
  }

  const assets: AssetEntry[] = sorted.map(input => {
    const sizes = {} as AssetEntry['sizes'];
    for (const t of TIERS) {
      const p = prepared.find(q => q.input === input && q.tier === t)!;
      sizes[t] = { w: p.full.w, h: p.full.h, pivotPx: { ...input.tiers[t].pivotPx }, trimOffset: { ...p.trimOffset } };
    }
    return { ...input.meta, frames: input.tiers.low.frames.length, sizes, atlas: { group: input.group, page: firstPage.get(input.meta.assetId) } };
  });
  const manifest: Manifest = { schemaVersion: SCHEMA_VERSION, assets };
  const v = validateManifest(manifest);
  if (!v.ok) throw new Error('emitted manifest is invalid: ' + v.errors.map(e => `${e.path} [${e.code}] ${e.message}`).join('; '));

  const pages = [...pageInfos].sort((a, b) => (a.name < b.name ? -1 : 1)).map(p => ({ name: p.name, file: p.file, png: encodePng(pageImgs.get(p.name)!) }));
  frames.sort((a, b) => (a.assetId < b.assetId ? -1 : a.assetId > b.assetId ? 1 : a.tier < b.tier ? -1 : a.tier > b.tier ? 1 : a.index - b.index));
  return { manifest, atlas: { version: 1, padding, extrude: ext, pages: pageInfos.sort((a, b) => (a.name < b.name ? -1 : 1)), frames }, pages };
}
