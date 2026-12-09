// DES-049 guard fixture for the class-identity rulesets themselves: bot-played runs of the given rulesets with the knight and the
// ranger (the new kits) and the mage (today's kit there). tests/classIdCiGolden.test.ts replays the recorded input logs and wants the
// same digest tick for tick; on these rulesets the digest covers the events, the whole state AND the class state `w.ci`
// (tests/ninjaDigest.ts). A trial version is recorded once, before the next version changes the sim, and never re-recorded:
// `ci1` was recorded at 71a3549 (the code team A reviewed), before `ci2` existed.
// Run: node tools/qa/class-id-ci-golden.ts <out.json> <commit> <ruleset> [<ruleset> ...]
import fs from 'node:fs';
import { createWorld } from '../../shared/sim/createWorld.ts';
import { InputLog } from '../../shared/sim/input.ts';
import { tuningHash, type Ruleset } from '../../shared/sim/ruleset.ts';
import type { RunVariant } from '../../shared/sim/variant.ts';
import type { World } from '../../shared/sim/world.ts';
import { Bot } from '../../tests/bot.ts';
import { runNinjaCase, type GoldenCase } from '../../tests/ninjaDigest.ts';

const RULESETS = process.argv.slice(4) as Ruleset[];
const CLASSES = ['knight', 'ranger', 'mage'] as const;
const TICKS = 1800; // one minute
const cases: (GoldenCase & { expect: unknown })[] = [];
for (const ruleset of RULESETS) for (const cls of CLASSES) for (const start of ['normal', 'boss'] as const) {
  const seed = 31 + cases.length, variant = { dodgeCdTicks: 17, start, combatClass: cls } as RunVariant;
  const w = createWorld(seed, variant, ruleset) as World, bot = new Bot(1, { useSkills: true }), log = new InputLog();
  for (let i = 0; i < TICKS && !w.finished; i++) { const inp = bot.think(w); log.push(inp); w.step(inp); }
  const c: GoldenCase = { id: `${ruleset}/${cls}/${start}`, ruleset, seed, variant, log: log.data };
  cases.push({ ...c, expect: runNinjaCase(c) });
}
const out = { generatedAt: process.argv[3] ?? 'unknown', tuningHash: Object.fromEntries(RULESETS.map((r) => [r, tuningHash(r)])), cases };
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(`${cases.length} cases -> ${process.argv[2]}`);
