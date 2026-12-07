// DES-043 §9 bot sweep: the test bot (tests/bot.ts, Bot(1), starting gear = no weapon) plays seeds 1-30 for every starting class
// (CLASS_IDS) on every stage, without leaders (the stage's ruleset) and with them (its DES-043 ruleset), from the camp to the boss.
// Reports per set: boss wins, time from the first command to kill 30 (stage 1 hunt: median and nearest-rank p90 = the 27th of 30
// sorted), whole-run time, defeats, HP lost, leader hits taken, the most rings up at once, the longest wait of a granted attack in the
// queue, and runs that never finished (a stuck queue or a stuck bot). Pure sim, no browser.
// Run: node --experimental-strip-types --no-warnings tools/qa/pack-leader-bots.ts [--seeds 30] [--md docs/qa/pack-leader/bots.md]
import fs from 'node:fs';
import path from 'node:path';
import { createWorld } from '../../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { Ruleset } from '../../shared/sim/ruleset.ts';
import { CLASS_IDS } from '../../shared/rules/loot.ts';
import { TICK, NINJA_HUNT, NINJA_LEADER } from '../../shared/data/tuning.ts';
import { Bot } from '../../tests/bot.ts';
import { packLayout } from '../../tests/packLayout.ts';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
const N = Number(arg('--seeds') ?? 30), SEEDS = Array.from({ length: N }, (_, i) => i + 1), MAX = Math.round(15 * 60 / TICK);
const STAGES: [string, Ruleset, Ruleset][] = [['stage 1 hunt', 'ninja-roam-2', 'ninja-roam-3'], ['stage 2 frost lake', 'ninja-stage2-2', 'ninja-stage2-3'], ['wind-leaf forest', 'ninja-windleaf-1', 'ninja-windleaf-2']];
const LEAD_IDS = new Set([NINJA_LEADER.basic.id, ...Object.values(NINJA_LEADER.types).map((T) => T.skill.id)]);

interface Run { win: boolean; done: boolean; s: number; k30: number; deaths: number; taken: number; leadHits: number; maxRings: number; maxWait: number }
function play(rs: Ruleset, seed: number, cls: string): Run {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'normal', combatClass: cls as never }, rs) as NinjaWorld, bot = new Bot(1, { unstick: true }), W = w as unknown as Record<string, any>;
  let k30 = -1, leadHits = 0, maxRings = 0, maxWait = 0;
  const grant = W.grantAttack?.bind(w);
  if (grant) W.grantAttack = (now: number) => { const req = new Map(W.atkReq as Map<number, number>); const before = W.mobNext; grant(now); if (W.mobNext !== before) for (const [id, t] of req) if (!(W.atkReq as Map<number, number>).has(id)) maxWait = Math.max(maxWait, now - t); };
  for (let i = 0; i < MAX && !w.finished; i++) {
    const ev = w.step(bot.think(w));
    if (k30 < 0 && w.kills >= NINJA_HUNT.need) k30 = w.tick - 1;
    for (const e of ev) if (e.t === 'hit' && !e.byPlayer && LEAD_IDS.has(w.ps.cause?.attackId ?? '')) leadHits++;
    if (W.ringsUp) maxRings = Math.max(maxRings, W.ringsUp());
  }
  return { win: w.victory, done: w.finished, s: w.tick * TICK, k30: k30 < 0 || w.run.start < 0 ? NaN : (k30 - w.run.start) * TICK, deaths: w.stats.deaths, taken: w.stats.damageTaken, leadHits, maxRings, maxWait };
}

const sorted = (a: number[]) => a.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y);
const median = (a: number[]) => { const s = sorted(a); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN; };
const nearest = (a: number[], p: number) => { const s = sorted(a); return s.length ? s[Math.max(0, Math.ceil((p / 100) * s.length) - 1)] : NaN; };
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const f = (x: number, d = 1) => (Number.isNaN(x) ? '–' : x.toFixed(d));

const out: string[] = [`# DES-043 bot sweep (tools/qa/pack-leader-bots.ts)`, '', `Test bot \`Bot(1)\` (tests/bot.ts), starting gear (no weapon), seeds 1-${N} per class, camp start, cap ${MAX * TICK / 60} min per run. "base" = the stage's own ruleset, "leaders" = its DES-043 ruleset. kill-30 = from the first command to the 30th kill (stage 1 hunt only); p90 = nearest rank (${Math.ceil(0.9 * N)}th of ${N}). Target (DES-043 §9, with leaders): median 90-150 s, p90 <= 180 s.`, ''];
const t0 = Date.now();
for (const [name, base, lead] of STAGES) {
  out.push(`## ${name}: ${base} vs ${lead}`, '', '| class | rules | boss wins | not finished | kill-30 median s | kill-30 p90 s | run median s | defeats | HP lost (mean) | leader hits taken | most rings at once | longest queue wait (ticks) |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const cls of CLASS_IDS) for (const [label, rs] of [['base', base], ['leaders', lead]] as [string, Ruleset][]) {
    const R = SEEDS.map((s) => play(rs, s, cls));
    const hunt = rs === 'ninja-roam-2' || rs === 'ninja-roam-3';
    out.push(`| ${cls} | ${label} | ${R.filter((r) => r.win).length}/${N} | ${R.filter((r) => !r.done).length} | ${hunt ? f(median(R.map((r) => r.k30))) : '–'} | ${hunt ? f(nearest(R.map((r) => r.k30), 90)) : '–'} | ${f(median(R.map((r) => r.s)))} | ${R.reduce((n, r) => n + r.deaths, 0)} | ${f(mean(R.map((r) => r.taken)), 0)} | ${R.reduce((n, r) => n + r.leadHits, 0)} | ${Math.max(...R.map((r) => r.maxRings))} | ${label === 'base' ? '–' : Math.max(...R.map((r) => r.maxWait))} |`); // (the base rulesets have no queue)
    console.log(out[out.length - 1]);
  }
  out.push('');
}
out.push('## DES-043 §2 layout check (tests/packLayout.ts)', '');
for (const [, , lead] of STAGES) {
  const L = packLayout(lead);
  out.push(`- ${lead}: ${L.issues.length || L.gaps.length ? 'FAILS' : 'passes'}${L.issues.map((i) => ` · pack ${i.pack} spawn ${i.spawn} (${i.x}, ${i.z}): ${i.why}`).join('')}${L.gaps.map((g) => ` · anchors of packs ${g.a} and ${g.b} ${g.d} m apart (< ${NINJA_LEADER.anchorGapM})`).join('')}`);
}
out.push('', `(${((Date.now() - t0) / 1000).toFixed(0)} s)`);
const md = arg('--md');
if (md) { fs.mkdirSync(path.dirname(md), { recursive: true }); fs.writeFileSync(md, out.join('\n') + '\n'); }
