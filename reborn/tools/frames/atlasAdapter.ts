// Step 8: hand corrected + outlined frames to tools/atlas (buildAtlas) and tools/manifest.
// Tier mapping (our choice, to confirm): low = T64, medium = T128, high = T256 (T = character height in px).
// NOTE: the manifest schema is VFX-only today (category list has no "character"); a hero clip can be packed
// with buildAtlas only under a VFX category. That is an open question for team A / T4, not solved here.
import type { Image } from '../atlas/png.ts';
import type { AssetInput, AssetMeta, TierInput } from '../atlas/build.ts';
import type { AtlasGroup, Tier } from '../manifest/schema.ts';
import type { FrameOutput } from './pipeline.ts';
import type { OutlineTier } from './outline.ts';

export const TIER_OF: Record<Tier, OutlineTier> = { low: 64, medium: 128, high: 256 };

/** Frames of one clip (play order) -> atlas TierInputs. Throws when a frame is missing a tier. */
export function toTierInputs(frames: FrameOutput[]): Record<Tier, TierInput> {
  if (!frames.length) throw new Error('toTierInputs: no frames');
  const out = {} as Record<Tier, TierInput>;
  for (const t of Object.keys(TIER_OF) as Tier[]) {
    const T = TIER_OF[t];
    const imgs: Image[] = frames.map(f => { const im = f.tiers[T]; if (!im) throw new Error(`${f.id}: tier ${T} missing (outline skipped?)`); return im; });
    const pv = frames[0].tierPivot[T]!;
    out[t] = { frames: imgs, pivotPx: { x: pv.x, y: pv.y } };
  }
  return out;
}

export function toAssetInput(frames: FrameOutput[], meta: AssetMeta, group: AtlasGroup): AssetInput {
  return { meta, group, tiers: toTierInputs(frames) };
}

/** One-row sheet (frames left to right) for the atlas CLI `pack` config (cols = frames, rows = 1). */
export function rowSheet(frames: Image[]): Image {
  const w = frames[0].width, h = frames[0].height;
  if (frames.some(f => f.width !== w || f.height !== h)) throw new Error('rowSheet: frames differ in size');
  const data = new Uint8Array(w * frames.length * h * 4), stride = w * frames.length * 4;
  frames.forEach((f, i) => { for (let y = 0; y < h; y++) data.set(f.data.subarray(y * w * 4, (y + 1) * w * 4), y * stride + i * w * 4); });
  return { width: w * frames.length, height: h, data };
}
