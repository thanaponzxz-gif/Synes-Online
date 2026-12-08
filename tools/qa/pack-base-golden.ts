// DES-043 guard: generates tests/fixtures/pack-base-golden.json, input logs + whole-state digests for the three ninja rulesets the pack
// leader work builds on (ninja-roam-2 stage 1 hunt, ninja-stage2-2 frost lake, ninja-windleaf-1 wind-leaf forest). Generated at
// origin/main 96cbf75 BEFORE any DES-043 change under shared/, so tests/packBaseGolden.test.ts proves those rulesets keep exactly the
// same results tick by tick. ONLY run it again on code whose three rulesets are known good: it overwrites the proof.
// Run: node --experimental-strip-types --no-warnings tools/qa/pack-base-golden.ts
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import type { World } from '../../shared/sim/world.ts';
import { createWorld } from '../../shared/sim/createWorld.ts';
import { InputLog, BTN, quantize, type TickInput } from '../../shared/sim/input.ts';
import { tuningHash, type Ruleset } from '../../shared/sim/ruleset.ts';
import { DEFAULT_VARIANT, type RunVariant } from '../../shared/sim/variant.ts';
import { Rng } from '../../shared/sim/rng.ts';
import { DIRS16 } from '../../shared/sim/math.ts';
import { Bot } from '../../tests/bot.ts';
import { runNinjaCase, type GoldenCase } from '../../tests/ninjaDigest.ts';
import { levelFingerprint } from '../../tests/rulesetDigest.ts';

export const PACK_BASE_RULESETS: Ruleset[] = ['ninja-roam-2', 'ninja-stage2-2', 'ninja-windleaf-1'];

function record(ruleset: Ruleset, seed: number, variant: RunVariant, next: (w: World, i: number) => TickInput, maxTicks: number): number[] {
  const w = createWorld(seed, variant, ruleset), log = new InputLog();
  for (let i = 0; i < maxTicks && !w.finished; i++) { const inp = next(w, i); log.push(inp); w.step(inp); }
  return log.data;
}
/** Random but reproducible play: stick changes, every button (including ULT) and retries (as tools/qa/ninja-golden.ts) */
function chaos(seed: number) {
  const r = new Rng(seed);
  let mx = 0, mz = 0;
  const BTNS = [BTN.ATTACK, BTN.ATTACK, BTN.ATTACK, BTN.DODGE, BTN.SKILL, BTN.SKILL2, BTN.SKILL3, BTN.POTION, BTN.RETRY, BTN.ULT];
  return (_w: World, i: number): TickInput => {
    if (i % 14 === 0) { const d = r.int(20); [mx, mz] = d < 16 ? DIRS16[d] : [0, 0]; if (r.next() < 0.35) [mx, mz] = [0, -1]; }
    const b = r.next() < 0.16 ? BTNS[r.int(BTNS.length)] : 0;
    return quantize(mx, mz, b);
  };
}

const cases: GoldenCase[] = [];
const add = (id: string, ruleset: Ruleset, seed: number, variant: RunVariant, next: (w: World, i: number) => TickInput, max: number) =>
  cases.push({ id: `${ruleset}/${id}`, ruleset, seed, variant, log: record(ruleset, seed, variant, next, max) });
for (const r of PACK_BASE_RULESETS) {
  const bot = new Bot(1);
  add('bot-s1', r, 1, { ...DEFAULT_VARIANT }, (w) => bot.think(w), 30 * 60 * 10);
  const knight = new Bot(1);
  add('bot-knight-s2', r, 2, { ...DEFAULT_VARIANT, combatClass: 'knight' }, (w) => knight.think(w), 30 * 60 * 10);
  const mage = new Bot(0.8);
  add('bot-mage-s3', r, 3, { ...DEFAULT_VARIANT, combatClass: 'mage' }, (w) => mage.think(w), 30 * 60 * 6);
  add('chaos-s7', r, 7, { ...DEFAULT_VARIANT }, chaos(70), 2400);
  add('chaos-boss-s9', r, 9, { ...DEFAULT_VARIANT, start: 'boss' }, chaos(90), 2400);
}

const out = {
  generatedAt: execSync('git rev-parse HEAD').toString().trim(),
  tuningHash: Object.fromEntries(PACK_BASE_RULESETS.map((r) => [r, tuningHash(r)])),
  level: Object.fromEntries(PACK_BASE_RULESETS.map((r) => [r, levelFingerprint(r)])),
  cases: cases.map((c) => ({ ...c, expect: runNinjaCase(c) })),
};
const head = JSON.stringify({ ...out, cases: undefined }, null, 1);
const body = out.cases.map((c) => '  ' + JSON.stringify(c)).join(',\n');
fs.writeFileSync(new URL('../../tests/fixtures/pack-base-golden.json', import.meta.url), head.replace(/\n}$/, `,\n "cases": [\n${body}\n ]\n}\n`));
console.log(`${cases.length} cases`, out.cases.map((c) => `${c.id}: ${c.expect.ticks} ticks, victory ${(c.expect.summary as { victory: boolean }).victory}`).join('\n'));
