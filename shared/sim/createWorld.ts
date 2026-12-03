// The sim for a ruleset: World for the Wayfarer rulesets, NinjaWorld for `ninja-roam-1`. Server replay and new code make worlds here.
import { World } from './world.ts';
import { NinjaWorld } from './ninjaWorld.ts';
import { FrostWorld } from './frostWorld.ts';
import { DEFAULT_VARIANT, type RunVariant } from './variant.ts';
import { DEFAULT_RULESET, isNinja, NINJA_STAGE2_FROST_RULESET, type Ruleset } from './ruleset.ts';

export function createWorld(seed: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: Ruleset = DEFAULT_RULESET): World {
  if (ruleset === NINJA_STAGE2_FROST_RULESET) return new FrostWorld(seed, variant, ruleset); // DES-023: the stage 2 boss Hymar
  return isNinja(ruleset) ? new NinjaWorld(seed, variant, ruleset) : new World(seed, variant, ruleset);
}
