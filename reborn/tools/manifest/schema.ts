// REBORN 2D VFX Asset Library manifest: types + JSON-schema-like description.
// Source of truth: docs/reborn/VFX_ASSET_SPEC.md, VFX_SYSTEM_PLAN.md section 3, VFX_STANDARD.md (R11/TA3/TA5). Spec docs win over this file.
// Engine-free. All numbers are starting values, NOT TESTED on devices.

export const SCHEMA_VERSION = 1;

export const CATEGORIES = [
  'magic_circle', 'fire_ring', 'meteor_projectile', 'flame_trail', 'explosion',
  'flame_pillar', 'smoke', 'shockwave', 'glow_spark', 'ground_decal',
] as const;
export type Category = (typeof CATEGORIES)[number];

export const TIERS = ['low', 'medium', 'high'] as const;
export type Tier = (typeof TIERS)[number];

export const SPACES = ['ground', 'upright', 'screen'] as const;
export type Space = (typeof SPACES)[number];

export const BLENDS = ['normal', 'additive'] as const;
export type Blend = (typeof BLENDS)[number];

/** Categories whose pivot/space is `ground` in VFX_ASSET_SPEC §2 (glow_spark may be upright or ground). */
export const GROUND_ONLY_CATEGORIES: readonly string[] = ['magic_circle', 'fire_ring', 'shockwave', 'ground_decal'];

/** VFX may live only in Layer 1 / 2 / 4. Layers 5-6 are rejected (ADR-031). */
export const ALLOWED_LAYERS = [1, 2, 4] as const;
export type Layer = (typeof ALLOWED_LAYERS)[number];

/** TA5: 30 / 15 / 10 / 7.5 fps = 1 / 2 / 3 / 4 sim ticks (30 Hz) per frame. */
export const ALLOWED_FPS = [30, 15, 10, 7.5] as const;
export const SIM_HZ = 30;
export const MAX_FRAMES = 16;
export const MAX_CANVAS_PX = 2048;

export const TINT_MODES = ['neutral', 'fixed'] as const;
export type TintMode = (typeof TINT_MODES)[number];

/** standalone = outside any atlas (UV-scroll textures) */
export const ATLAS_GROUPS = ['ground', 'fire', 'impact', 'neutral', 'standalone'] as const;
export type AtlasGroup = (typeof ATLAS_GROUPS)[number];

/** core / decor priority; impactHighlight marks the one additive impact highlight piece (TA3). */
export const ROLES = ['core', 'decor', 'impactHighlight'] as const;
export type Role = (typeof ROLES)[number];

/** Additive is allowed only for Core Glow, Halo, Spark, Impact Highlight (TA3). */
export const ADDITIVE_CATEGORIES: readonly string[] = ['glow_spark'];

/** vfx_<element>_<skill-or-shared>_<piece>_vNN */
export const ASSET_ID_PATTERN = /^vfx_[a-z0-9]+_[a-z0-9]+_[a-z0-9]+_v\d{2}$/;

export interface Point { x: number; y: number }
export interface TierSize {
  /** full canvas per frame BEFORE trim, integer px */
  w: number; h: number;
  /** pivot in px on the full canvas (same for every frame), inside [0,w]x[0,h] */
  pivotPx: Point;
  /** optional trim offset of the trimmed rect inside the full canvas, integer px >= 0 */
  trimOffset?: Point;
  /** optional size of the trimmed rect; when present offset + size must fit inside the canvas */
  trimSize?: { w: number; h: number };
}
export interface Provenance {
  tool: string; date: string; creator: string; license: string;
  prompt?: string; hash?: string;
}
export interface AtlasAllocation { group: AtlasGroup; page?: string }

export interface AssetEntry {
  assetId: string;
  category: Category;
  provenance: Provenance;
  frames: number;
  fps: number;
  loop: boolean;
  durationTicks: number;
  space: Space;
  /** required (= 'flat') when space is 'ground' */
  sourceProjection?: 'flat';
  sizes: Record<Tier, TierSize>;
  allowedLayers: Layer[];
  allowedBlends: Blend[];
  tintMode: TintMode;
  atlas: AtlasAllocation;
  role: Role;
  /** reuse IDs: other assetIds in the same manifest */
  reuse?: string[];
}
export interface Manifest { schemaVersion: number; assets: AssetEntry[] }

/** JSON-schema-like description (documentation + tooling; validate.ts is the authority). */
export const manifestSchema: Record<string, unknown> = {
  type: 'object', additionalProperties: false, required: ['schemaVersion', 'assets'],
  properties: {
    schemaVersion: { const: SCHEMA_VERSION },
    assets: { type: 'array', items: { $ref: '#/definitions/asset' } },
  },
  definitions: {
    asset: {
      type: 'object', additionalProperties: false,
      required: ['assetId', 'category', 'provenance', 'frames', 'fps', 'loop', 'durationTicks', 'space', 'sizes', 'allowedLayers', 'allowedBlends', 'tintMode', 'atlas', 'role'],
      properties: {
        assetId: { type: 'string', pattern: ASSET_ID_PATTERN.source, unique: true },
        category: { enum: [...CATEGORIES] },
        provenance: { type: 'object', required: ['tool', 'date', 'creator', 'license'], optional: ['prompt', 'hash'] },
        frames: { type: 'integer', minimum: 1, maximum: MAX_FRAMES },
        fps: { enum: [...ALLOWED_FPS] },
        loop: { type: 'boolean' },
        durationTicks: { type: 'integer', minimum: 1, note: 'frames>1: must equal frames * 30 / fps' },
        space: { enum: [...SPACES] },
        sourceProjection: { const: 'flat', note: 'required when space = ground' },
        sizes: { type: 'object', required: [...TIERS], tierShape: { w: 'int 1..2048', h: 'int 1..2048', pivotPx: 'integer px inside canvas', trimOffset: 'optional int >= 0, offset < canvas', trimSize: 'optional {w,h} ints, offset + size <= canvas', tierOrder: 'w,h low <= medium <= high' } },
        allowedLayers: { type: 'array', items: { enum: [...ALLOWED_LAYERS] }, minItems: 1, uniqueItems: true },
        allowedBlends: { type: 'array', items: { enum: [...BLENDS] }, minItems: 1, uniqueItems: true, note: 'additive only for glow_spark or role=impactHighlight' },
        tintMode: { enum: [...TINT_MODES] },
        atlas: { type: 'object', required: ['group'], properties: { group: { enum: [...ATLAS_GROUPS] }, page: { type: 'string' } } },
        role: { enum: [...ROLES] },
        reuse: { type: 'array', items: { type: 'string' }, note: 'must reference other assetIds in this manifest' },
      },
    },
  },
};
