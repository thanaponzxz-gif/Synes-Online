// The sim for a ruleset: World for the Wayfarer rulesets, NinjaWorld for `ninja-roam-1`. Server replay and new code make worlds here.
import { World } from './world.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import { FrostWorld } from './frostWorld.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { DEFAULT_RULESET, isNinja, stageRuleset, NINJA_STAGE2_FROST_RULESET, NINJA_FROST_PACK_RULESET, type Ruleset } from './ruleset.ts';
import type { Loadout } from './loadout.ts';

/** `loadout` (DES-037): the weapon the server fixed for this run; only the ninja sims read it (absent = +0 %, the DES-036 baseline). */
export function createWorld(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: Ruleset = DEFAULT_RULESET, loadout: Loadout | null = null): World {
  if (isNinja(ruleset) && (stageRuleset(ruleset) === NINJA_STAGE2_FROST_RULESET || ruleset === NINJA_FROST_PACK_RULESET)) return new FrostWorld(seed, variant, ruleset, loadout); // DES-023: the stage 2 boss Hymar (DES-043: also with pack leaders; DES-049: also its class-identity version)
  return isNinja(ruleset) ? new NinjaWorld(seed, variant, ruleset, loadout) : new World(seed, variant, ruleset);
}
