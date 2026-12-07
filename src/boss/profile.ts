// Which picture the boss gets (DES-010 §1): the crab only with the ruleset it was approved for, only where its file can be
// had (the dev server's private inbox, or the public Seyrin test build that ships the pair: owner order 2026-11-28, REQ-010 §5),
// and never when the old boss is asked for. Everything else keeps Prismback.
import { BOSS_RULESET } from './spec.ts';
import { stageRuleset, type Ruleset } from '../../shared/sim/ruleset.ts';

export type BossPicture = 'crab' | 'prismback';
export function bossPictureFor(ruleset: string, hasFile: boolean, query: URLSearchParams): BossPicture {
  ruleset = stageRuleset(ruleset as Ruleset); // DES-049: a class-identity ruleset shows its stage's boss
  return hasFile && (ruleset === BOSS_RULESET || ruleset === 'ninja-stage2-1' || ruleset === 'ninja-stage2-2' || ruleset === 'ninja-stage3-1' || ruleset === 'ninja-stage4-1' || ruleset === 'ninja-stage5-1' || ruleset === 'ninja-windleaf-1' || ruleset === 'ninja-roam-2') && query.get('boss') !== 'old' ? 'crab' : 'prismback';
}
