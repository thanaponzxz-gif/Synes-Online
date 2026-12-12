// Quality + budget guard (VFX_STANDARD C caps, A3 cut order, DES-R003 R05). Pure over the candidate list.
// Cut order: 1 detail -> 2 secondary decal/field -> 3 shorter secondary-meteor trails -> 4 fewer secondary meteors.
// NEVER cut: core items (core impact, primary meteor head, warning-related). If core alone is over budget it is kept and reported;
// the guard never raises a cap to fit art that does not pack.
import type { Tier, TierCaps, VfxDrawItem } from './types';
import { TIER_CAPS } from './types';

export interface GuardResult {
  /** items kept, original order */
  kept: number;
  droppedDetail: number;
  droppedField: number;
  trailsShortened: number;
  droppedMeteor: number;
  /** core alone exceeds a cap: reported, never cut */
  coreOverBudget: boolean;
  sprites: number;
  coverage: number;
  additive: number;
  maxUltCoverage: number;
}

export const DEFAULT_VIEW_AREA_M2 = 324; // PLACEHOLDER: 24 x 13.5 m of ground in view; the real camera sets this (open question)
export const TRAIL_SHORTEN_K = 0.5;

export function itemCoverage(it: VfxDrawItem, viewArea: number): number {
  const w = it.size * it.scale;
  return (w * w * it.stretch) / viewArea;
}

const STAGES = ['detail', 'field', 'trail', 'meteor'] as const;

// Scratch storage reused by every call (applyGuard is synchronous and not re-entrant), so a frame allocates nothing here.
let covBuf = new Float64Array(256);
let aliveBuf = new Uint8Array(256);
const ultOf = new Map<string, number>();

/** Trims `items[0..n)` in place to the tier caps and returns the new length. Dropped items are swapped out of the kept prefix (order of the kept ones preserved).
 *  The violation state is kept incrementally (counters), never rebuilt inside the cut loops. */
export function applyGuard(items: VfxDrawItem[], n: number, tier: Tier, viewArea: number, caps: TierCaps = TIER_CAPS[tier]): { n: number; result: GuardResult } {
  if (covBuf.length < n) { const size = Math.max(n, covBuf.length * 2); covBuf = new Float64Array(size); aliveBuf = new Uint8Array(size); }
  const cov = covBuf, alive = aliveBuf;
  ultOf.clear();
  let sprites = n, coverage = 0, additive = 0, trailsShortened = 0;
  const res: GuardResult = { kept: n, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: n, coverage: 0, additive: 0, maxUltCoverage: 0 };
  for (let i = 0; i < n; i++) {
    alive[i] = 1;
    cov[i] = itemCoverage(items[i], viewArea);
    coverage += cov[i];
    if (items[i].blend === 'additive') additive += cov[i];
    if (items[i].ult) ultOf.set(items[i].recordKey, (ultOf.get(items[i].recordKey) ?? 0) + cov[i]);
  }
  const eps = 1e-9, ultLimit = caps.ultCoverage + eps;
  let ultOver = 0; // how many records are over their ultimate cap right now
  for (const v of ultOf.values()) if (v > ultLimit) ultOver++;
  /** sets one record's ultimate coverage to `before + plus - minus` (the same float operations as always, so results are bit-identical) and keeps `ultOver` exact */
  const addUlt = (key: string, plus: number, minus: number): void => {
    const before = ultOf.get(key) ?? 0, after = before + plus - minus;
    ultOf.set(key, after);
    if (before > ultLimit) { if (!(after > ultLimit)) ultOver--; } else if (after > ultLimit) ultOver++;
  };
  const anyViolated = (): boolean => sprites > caps.sprites || coverage > caps.coverage + eps || additive > caps.additive + eps || ultOver > 0;
  const helps = (it: VfxDrawItem): boolean =>
    sprites > caps.sprites || coverage > caps.coverage + eps || (additive > caps.additive + eps && it.blend === 'additive')
    || (ultOver > 0 && it.ult && (ultOf.get(it.recordKey) ?? 0) > ultLimit);
  const drop = (i: number) => {
    alive[i] = 0; sprites--; coverage -= cov[i];
    if (items[i].blend === 'additive') additive -= cov[i];
    if (items[i].ult) addUlt(items[i].recordKey, -cov[i], 0);
  };

  for (let s = 0; s < STAGES.length; s++) {
    const stage = STAGES[s];
    if (!anyViolated()) break;
    if (stage === 'trail') {
      // shorten every cuttable trail once (the secondary ones first matter most, but a uniform shorter trail keeps the look consistent)
      for (let i = 0; i < n; i++) {
        const it = items[i];
        if (!alive[i] || it.part !== 'trail' || it.cut !== 'meteor') continue;
        const before = cov[i];
        it.stretch *= TRAIL_SHORTEN_K;
        cov[i] = itemCoverage(it, viewArea);
        coverage += cov[i] - before;
        if (it.blend === 'additive') additive += cov[i] - before;
        if (it.ult) addUlt(it.recordKey, cov[i], before);
        trailsShortened++;
      }
      continue;
    }
    // drop later-emitted items first (deterministic), one at a time, until the violated caps are met
    for (let i = n - 1; i >= 0; i--) {
      if (!anyViolated()) break;
      const it = items[i];
      if (!alive[i] || !helps(it)) continue;
      const inStage = stage === 'meteor' ? it.cut === 'meteor' && it.secondary : it.cut === stage;
      if (!inStage) continue;
      drop(i);
      if (stage === 'detail') res.droppedDetail++; else if (stage === 'field') res.droppedField++; else res.droppedMeteor++;
    }
  }
  res.coreOverBudget = anyViolated();
  // compact the kept items to the front, preserving order; dropped objects move behind the kept prefix
  let w = 0;
  for (let i = 0; i < n; i++) {
    if (!alive[i]) continue;
    if (w !== i) { const t = items[w]; items[w] = items[i]; items[i] = t; }
    w++;
  }
  res.kept = w; res.trailsShortened = trailsShortened; res.sprites = sprites;
  res.coverage = Math.max(0, coverage); res.additive = Math.max(0, additive);
  let mu = 0;
  for (const v of ultOf.values()) if (v > mu) mu = v;
  res.maxUltCoverage = mu;
  return { n: w, result: res };
}

