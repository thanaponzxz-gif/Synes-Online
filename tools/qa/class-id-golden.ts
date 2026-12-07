// DES-049 guard fixture: bot-played runs of the three stage rulesets the class-identity rulesets are built on (`ninja-roam-2`,
// `ninja-stage2-2`, `ninja-windleaf-1`), for the classes the new kit touches and two it does not. Made ONCE from the code of
// origin/main before the class-identity work (run from an untouched copy of the repo), then tests/classIdGolden.test.ts replays the
// recorded input logs on the current code and wants the same whole-state digest, tick for tick.
// Run (from a copy of the base commit): node tools/qa/class-id-golden.ts <out.json> <base commit>
import fs from 'node:fs';
import { createWorld } from '../../shared/sim/createWorld.ts';
import { InputLog } from '../../shared/sim/input.ts';
import { tuningHash, type Ruleset } from '../../shared/sim/ruleset.ts';
import type { RunVariant } from '../../shared/sim/variant.ts';
import type { World } from '../../shared/sim/world.ts';
import { Bot } from '../../tests/bot.ts';
import { runNinjaCase, type GoldenCase } from '../../tests/ninjaDigest.ts';

const RULESETS = ['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1'] as Ruleset[];
const CLASSES = ['knight', 'ranger', 'mage', 'rogue'] as const;
const TICKS = 1800; // one minute
const cases: (GoldenCase & { expect: unknown })[] = [];
for (const ruleset of RULESETS) for (const cls of CLASSES) for (const start of ['normal', 'boss'] as const) {
  const seed = 11 + cases.length, variant = { dodgeCdTicks: 17, start, combatClass: cls } as RunVariant;
  const w = createWorld(seed, variant, ruleset) as World, bot = new Bot(1, { useSkills: true }), log = new InputLog();
  for (let i = 0; i < TICKS && !w.finished; i++) { const inp = bot.think(w); log.push(inp); w.step(inp); }
  const c: GoldenCase = { id: `${ruleset}/${cls}/${start}`, ruleset, seed, variant, log: log.data };
  cases.push({ ...c, expect: runNinjaCase(c) });
}
const out = { generatedAt: process.argv[3] ?? 'unknown', tuningHash: Object.fromEntries(RULESETS.map((r) => [r, tuningHash(r)])), cases };
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(`${cases.length} cases -> ${process.argv[2]}`);
