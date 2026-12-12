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

/** Trims `items[0..n)` in place to the tier caps and returns the new length. Dropped items are swapped out of the kept prefix (order of the kept ones preserved). */
export function applyGuard(items: VfxDrawItem[], n: number, tier: Tier, viewArea: number, caps: TierCaps = TIER_CAPS[tier]): { n: number; result: GuardResult } {
  const cov = new Array<number>(n);
  const alive = new Array<boolean>(n).fill(true);
  const ultOf = new Map<string, number>();
  let sprites = n, coverage = 0, additive = 0, trailsShortened = 0;
  const res: GuardResult = { kept: n, droppedDetail: 0, droppedField: 0, trailsShortened: 0, droppedMeteor: 0, coreOverBudget: false, sprites: n, coverage: 0, additive: 0, maxUltCoverage: 0 };
  for (let i = 0; i < n; i++) {
    cov[i] = itemCoverage(items[i], viewArea);
    coverage += cov[i];
    if (items[i].blend === 'additive') additive += cov[i];
    if (items[i].ult) ultOf.set(items[i].recordKey, (ultOf.get(items[i].recordKey) ?? 0) + cov[i]);
  }
  const eps = 1e-9;
  const violated = () => ({
    count: sprites > caps.sprites,
    cov: coverage > caps.coverage + eps,
    add: additive > caps.additive + eps,
    ult: [...ultOf.entries()].filter(([, v]) => v > caps.ultCoverage + eps).map(([k]) => k),
  });
  const helps = (i: number, v: ReturnType<typeof violated>): boolean =>
    v.count || v.cov || (v.add && items[i].blend === 'additive') || (v.ult.length > 0 && items[i].ult && v.ult.includes(items[i].recordKey));
  const anyViolated = (v: ReturnType<typeof violated>) => v.count || v.cov || v.add || v.ult.length > 0;
  const drop = (i: number) => {
    alive[i] = false; sprites--; coverage -= cov[i];
    if (items[i].blend === 'additive') additive -= cov[i];
    if (items[i].ult) ultOf.set(items[i].recordKey, (ultOf.get(items[i].recordKey) ?? 0) - cov[i]);
  };

  for (const stage of STAGES) {
    if (!anyViolated(violated())) break;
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
        if (it.ult) ultOf.set(it.recordKey, (ultOf.get(it.recordKey) ?? 0) + cov[i] - before);
        trailsShortened++;
      }
      continue;
    }
    // drop later-emitted items first (deterministic), one at a time, until the violated caps are met
    for (let i = n - 1; i >= 0; i--) {
      const v = violated();
      if (!anyViolated(v)) break;
      const it = items[i];
      if (!alive[i] || !helps(i, v)) continue;
      const inStage = stage === 'meteor' ? it.cut === 'meteor' && it.secondary : it.cut === stage;
      if (!inStage) continue;
      drop(i);
      if (stage === 'detail') res.droppedDetail++; else if (stage === 'field') res.droppedField++; else res.droppedMeteor++;
    }
  }
  res.coreOverBudget = anyViolated(violated());
  // compact the kept items to the front, preserving order; dropped objects move behind the kept prefix
  let w = 0;
  for (let i = 0; i < n; i++) {
    if (!alive[i]) continue;
    if (w !== i) { const t = items[w]; items[w] = items[i]; items[i] = t; }
    w++;
  }
  res.kept = w; res.trailsShortened = trailsShortened; res.sprites = sprites;
  res.coverage = Math.max(0, coverage); res.additive = Math.max(0, additive);
  res.maxUltCoverage = Math.max(0, ...ultOf.values(), 0);
  return { n: w, result: res };
}

