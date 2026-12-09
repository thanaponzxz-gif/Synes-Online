// DES-041 §8 (team A review 2026-12-08, pre-merge item 3): the boss fight with the old ult (three blows) against the long rain, as
// pairs: same seed, boss, class, gear (none) and ult policy; only the run variant differs. Pure sim, no browser.
// Who plays: Auto fights (hall, skills 1-3), the test bot's input is used only while a warning threatens it (it walks out / dodges, drinks,
// as tests/autoBossRun.ts "auto+dodge"), and the ult is pressed whenever the meter is full (every other tick, a press is an edge).
// The first defeat ends a run (Auto never retries). Run: node tools/qa/ult-rain-bots.ts [--seeds 30] [--md docs/qa/ult-fire/rain-long/bots.md]
import fs from 'node:fs';
import { createWorld } from '../../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import { BTN, NO_INPUT, type TickInput } from '../../shared/sim/input.ts';
import { NINJA, TICK } from '../../shared/data/tuning.ts';
import type { Ruleset } from '../../shared/sim/ruleset.ts';
import type { CombatClass, RunVariant } from '../../shared/sim/variant.ts';
import { Bot } from '../../tests/bot.ts';
import { AUTO_ON, MAX_TICKS, threatened } from '../../tests/autoBossRun.ts';

interface Run { win: boolean; fightS: number; ults: number; ultDmg: number; bossLeftPct: number }
function fight(ruleset: Ruleset, seed: number, cls: CombatClass, rain: boolean): Run {
  const v: RunVariant = { dodgeCdTicks: 17, start: 'boss', combatClass: cls, ...(rain ? { ult: 'rain' as const } : {}) };
  const w = createWorld(seed, v, ruleset) as NinjaWorld, bot = new Bot(1);
  let start = -1, down = -1, sent = false;
  for (let i = 0; i < MAX_TICKS && !w.finished && down < 0; i++) {
    const think = bot.think(w);
    let inp: TickInput = think;
    if (start >= 0) {
      inp = threatened(w) || (think.b & (BTN.POTION | BTN.RETRY)) !== 0 ? think : { ...NO_INPUT };
      if (!sent) { inp = { ...inp, auto: AUTO_ON }; sent = true; }
      if (w.ns.meter >= NINJA.loom.meterCost && i % 2 === 0) inp = { ...inp, b: inp.b | BTN.ULT };
    }
    for (const e of w.step(inp)) { if (e.t === 'boss-start' && start < 0) start = w.tick; if (e.t === 'player-down' && start >= 0) down = w.tick; }
  }
  return { win: w.victory && down < 0, fightS: start < 0 ? NaN : ((down >= 0 ? down : w.tick) - start) * TICK, ults: w.run.ults, ultDmg: w.run.dmg.lumen_loom ?? 0, bossLeftPct: Math.round((100 * Math.max(0, w.boss.hp)) / w.boss.maxHp) };
}
const median = (a: number[]) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isNaN(x) ? '–' : x.toFixed(d));
const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const N = Number(arg('--seeds') ?? 30), SEEDS = Array.from({ length: N }, (_, i) => i + 1);
const CASES: [string, Ruleset, CombatClass][] = [['stage 1 boss (ninja-roam-2), knight', 'ninja-roam-2' as Ruleset, 'knight'], ['stage 2 Hymar (ninja-stage2-2), knight', 'ninja-stage2-2' as Ruleset, 'knight'], ['stage 1 boss (ninja-roam-2), mage', 'ninja-roam-2' as Ruleset, 'mage']];
const out: string[] = ['| fight (' + N + ' seed pairs) | ult | wins | median kill s (wins) | median kill s (seeds both won) | ults / run | ult damage landed / run | per ult |', '|---|---|---|---|---|---|---|---|'];
const flags: string[] = [];
for (const [label, r, cls] of CASES) {
  const old = SEEDS.map((s) => fight(r, s, cls, false)), rain = SEEDS.map((s) => fight(r, s, cls, true));
  const both = SEEDS.map((_, i) => i).filter((i) => old[i].win && rain[i].win);
  const row = (name: string, R: Run[]) => `| ${label} | ${name} | ${R.filter((x) => x.win).length}/${N} (${Math.round((100 * R.filter((x) => x.win).length) / N)}%) | ${f(median(R.filter((x) => x.win).map((x) => x.fightS)))} | ${f(median(both.map((i) => R[i].fightS)))} | ${f(mean(R.map((x) => x.ults)), 2)} | ${f(mean(R.map((x) => x.ultDmg)), 0)} | ${f(mean(R.filter((x) => x.ults > 0).map((x) => x.ultDmg / x.ults)), 0)} |`;
  out.push(row('old (3 blows)', old), row('long rain', rain));
  const ko = median(old.filter((x) => x.win).map((x) => x.fightS)), kr = median(rain.filter((x) => x.win).map((x) => x.fightS)), dk = (100 * (kr - ko)) / ko;
  const dw = (100 * (rain.filter((x) => x.win).length - old.filter((x) => x.win).length)) / N;
  const line = `${label}: kill time ${dk >= 0 ? '+' : ''}${f(dk)}% · win rate ${dw >= 0 ? '+' : ''}${f(dw, 0)} points` + (Math.abs(dk) > 10 || Math.abs(dw) > 10 ? ' · **FLAG for team A (over ±10)**' : ' · within ±10');
  flags.push(line); console.log(line);
}
const md = `# Boss fight: old ult vs the long rain (bots, pure sim)\n\nPairs: same seed / boss / class / no gear / same ult policy (pressed whenever the meter is full); Auto fights, the test bot only walks out of warnings, dodges and drinks; the first defeat ends a run. Not a human: reactions are fixed.\n\n${out.join('\n')}\n\nDifference (rain against old):\n${flags.map((x) => '- ' + x).join('\n')}\n`;
console.log(md);
const to = arg('--md'); if (to) fs.writeFileSync(to, md);
