// The sim for a ruleset: World for the Wayfarer rulesets, NinjaWorld for `ninja-roam-1`. Server replay and new code make worlds here.
import { World } from './world.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { DEFAULT_RULESET, isNinja, type Ruleset } from './ruleset.ts';
import type { Loadout } from './loadout.ts';

/** `loadout` (DES-037): the weapon the server fixed for this run; only the ninja sim reads it (absent = +0 %, the DES-036 baseline). */
export function createWorld(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: Ruleset = DEFAULT_RULESET, loadout: Loadout | null = null): World {
  return isNinja(ruleset) ? new NinjaWorld(seed, variant, ruleset, loadout) : new World(seed, variant, ruleset);
}
