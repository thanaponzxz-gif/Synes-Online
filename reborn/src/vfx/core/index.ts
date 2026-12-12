export * from './types';
export { VfxDirector, type DirectorOptions, type DirectorStats } from './director';
export { parseEffectDef, validateEffectDef } from './effectDef';
export { planSpots, flightOf, discInShape, type Spot, type Flight } from './emitter';
export { applyGuard, DEFAULT_VIEW_AREA_M2, TRAIL_SHORTEN_K, type GuardResult } from './guard';
export { ObjectPool } from './pool';
export { fxHash, flipFrame, evalCurve } from './hash';
