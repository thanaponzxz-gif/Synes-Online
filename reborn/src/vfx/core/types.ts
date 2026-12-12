// REBORN VFX Director core types (VFX_SYSTEM_PLAN section 3). Engine-free: no pixi/three/DOM, no random, no clock.
// World units are metres on the ground plane: x, z = ground position, y = height above the ground (0 on the ground).

export type Tier = 'low' | 'medium' | 'high';
export const TIERS: readonly Tier[] = ['low', 'medium', 'high'];
/** VFX may only live on Layer 1 (decals), 2 (actors + props queue) and 4 (world VFX). Layer 5/6 = telegraph / HUD echo: never VFX (ADR-031). */
export type VfxLayer = 1 | 2 | 4;
export const ALLOWED_LAYERS: readonly number[] = [1, 2, 4];
export type VfxSpace = 'ground' | 'upright' | 'screen';
export type VfxBlend = 'normal' | 'additive';
/** Cut order class (VFX_STANDARD A3): detail first, then secondary decal/field, then secondary meteor trail/count. `core` is never cut. */
export type CutClass = 'core' | 'detail' | 'field' | 'meteor';
export type PartRole = 'plain' | 'head' | 'trail';

/** One 2D sprite draw command. The adapter (Pixi/Three) maps (x, y, z) to the screen; the Director never knows the camera.
 *  Adapters sort by (layer, sortKey, tieOrder, id). `size` x `scale` = world width in metres; `stretch` lengthens along `rotation`
 *  (a trail extends backwards from its head). The array returned by evaluate() is reused: copy what must outlive the next call. */
export interface VfxDrawItem {
  id: string;
  assetId: string;
  frame: number;
  tint: number;
  blend: VfxBlend;
  space: VfxSpace;
  layer: VfxLayer;
  sortKey: number;
  tieOrder: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  size: number;
  stretch: number;
  rotation: number;
  opacity: number;
  // budget metadata (read by the quality guard; adapters may ignore)
  cut: CutClass;
  ult: boolean;
  part: PartRole;
  secondary: boolean;
  recordKey: string;
}

/** piecewise-linear curve over normalised age 0..1: [[t, value], ...] sorted by t */
export type Curve = readonly (readonly [number, number])[];

export interface TierVariant { enabled?: boolean; sizeK?: number; opacityK?: number }
export type PerTier<T> = Readonly<Record<Tier, T>>;

export interface FrameSpec { count: number; fps: number; loop: boolean }
export interface BurstEmitter { type: 'burst'; count: PerTier<number>; radius: number; rise: number }
export interface MeteorPart { type: 'meteor'; part: 'head' | 'trail' }

export interface ComponentDef {
  id: string;
  assetId: string;
  layer: VfxLayer;
  space: VfxSpace;
  blend: VfxBlend;
  tint: number;
  /** nominal world width (m) at scale 1 */
  size: number;
  cut: CutClass;
  /** start = once at the start event, pulse = per pulse event, flight = the meteor in the air (needs def.meteor) */
  trigger: 'start' | 'pulse' | 'flight';
  /** pulse trigger: every meteor spot of the wave, or only the primary one. default 'spot' */
  anchor?: 'centre' | 'spot' | 'primarySpot';
  /** ticks from the trigger tick (start tick / pulse tick); duration 'untilEnd' = until the end or cancel event */
  track: { start: number; duration: number | 'untilEnd' };
  frames?: FrameSpec;
  curves?: { scale?: Curve; opacity?: Curve; rotation?: Curve };
  /** size factor per wave (index = pulse ordinal - 1; last value repeats) */
  waveScale?: readonly number[];
  emitter?: BurstEmitter | MeteorPart;
  tiers?: Partial<Record<Tier, TierVariant>>;
}

/** staggered meteors (ADAPT of Gen-1 fireUlt rainPlan/rainSpots, rewritten for 2D draw items) */
export interface MeteorPlan {
  /** planned pulse offsets from the start tick (the sim's NINJA.loom.hits); the impact itself is drawn from the REAL pulse event */
  pulseOffsets: readonly number[];
  /** meteors per wave per tier (index 0 of each wave = the primary one; the first N of a fixed plan, so a tier never moves a spot) */
  counts: PerTier<readonly number[]>;
  /** ticks in the air per wave, plus per-meteor delta (index = meteor index, last repeats) and a +-jitter in whole ticks */
  fall: readonly number[];
  fallDelta: readonly number[];
  jitter: number;
  /** fall progress = u^ease (speeds up) */
  ease: number;
  /** start offset from the landing spot: dx, dz in metres, y = height */
  from: { dx: number; dz: number; y: number };
  /** impact base radius per wave (m): the WHOLE impact must sit inside the shape */
  footprint: readonly number[];
  /** secondary meteors scale head, trail and footprint by this */
  secondaryK: number;
  /** trail length in metres per wave */
  trailLen: readonly number[];
  /** ticks an in-air meteor takes to fade after a cancel */
  cancelFade: number;
  scatter: { tries: number; coneK: number; ahead: number };
  /** an open rune has no closed edge; impacts stay within this radius round its centre */
  runeRadius: number;
}

export interface EffectDef {
  schemaVersion: 1;
  /** the sim action this effect plays for */
  actionId: string;
  id: string;
  /** ultimates have a per-action coverage cap */
  class: 'basic' | 'ultimate';
  /** planned length in ticks (normalises 'untilEnd' curves) */
  endOffset: number;
  meteor?: MeteorPlan;
  components: readonly ComponentDef[];
}

export class EffectDefError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`invalid effect definition: ${problems.join('; ')}`);
    this.name = 'EffectDefError';
    this.problems = problems;
  }
}

/** quality caps per frame (VFX_STANDARD section C) */
export interface TierCaps { sprites: number; coverage: number; ultCoverage: number; additive: number }
export const TIER_CAPS: Readonly<Record<Tier, TierCaps>> = {
  low: { sprites: 64, coverage: 0.7, ultCoverage: 0.35, additive: 0.08 },
  medium: { sprites: 128, coverage: 1.1, ultCoverage: 0.55, additive: 0.12 },
  high: { sprites: 192, coverage: 1.5, ultCoverage: 0.8, additive: 0.18 },
};
