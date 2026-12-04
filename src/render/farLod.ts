// Wide camera plan steps 2-3 (docs/team/2026-12-05-wide-camera-plan.md): which distance rule each forest mesh gets (instanceCull.ts
// CullRule). Distances are from the eye to each instance's base (m). Team B numbers, measured with tools/qa/perf-camzoom.mjs
// (docs/qa/perf-widecam/README.md), for team A's review. At the designed framing (zoom 1) the farthest ground on screen is about
// 31 m from the eye (the top corners) and most of it is under 24 m, so the rules only reach the far top corners there (measured:
// the zoom-1 picture is unchanged within the 1% the plan allows).
// `?far=0` = no distance rules (the forest as before), `?cards=0` = no far cards (trees keep their models at every distance).
import type { InstancedMesh } from 'three';
import type { CullRule } from './instanceCull.ts';
import { FAR_FADE } from './impostor.ts';

export const FAR_LOD = {
  /** grass, ferns, flowers: all up to d0, a quarter at d1, none past d2 */
  small: [26, 36, 0.25, 46] as const,
  /** bushes, mushrooms, small rocks and stones: all up to d0, 40% at d1, none past d2 */
  low: [28, 40, 0.4, 52] as const,
  /** trees with far cards: the model stops at the card band's end (+0.6 m: the culler re-checks every 0.5 m of camera travel) */
  treeFar: FAR_FADE[1] + 0.6,
  /** the cards start at the band's start (-0.6 m) */
  cardNear: FAR_FADE[0] - 0.6,
} as const;

const TREE = /^(forest|windleaf)_(tree|birch|pine)/, SMALL = /^(forest|windleaf)_(grass|fern|fl_)/, LOW = /^(forest|windleaf)_(bush|mush|stones|rock_[abc]$|log)/, CARDS = /^(forest|windleaf)_cards$/;

/** the rule for one forest instanced mesh (by its name); `cards` = far cards stand in for the tree models */
export function farRule(im: InstancedMesh, cards: boolean): CullRule | null {
  const n = im.name;
  if (CARDS.test(n)) return { near: FAR_LOD.cardNear };
  if (TREE.test(n)) return cards ? { far: FAR_LOD.treeFar, nearGone: true } : { nearGone: true };
  if (SMALL.test(n)) return { thin: FAR_LOD.small, nearGone: true };
  if (LOW.test(n)) return { thin: FAR_LOD.low, nearGone: true };
  if (PLAIN.test(n)) return { nearGone: true }; // tall rocks, camp props, the bridge: near-faded like the rest, never thinned
  return null; // anything else (e.g. windleaf crystals: not near-faded) as before
}
const PLAIN = /^(forest|windleaf)_(rock_[tk]|p_|bridge)/;
