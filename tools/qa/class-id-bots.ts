// DES-049 §5 / §8 bot table: the knight and the ranger with their class-identity kit against the stage 1 boss (Prismback), next to
// the same classes on today's kit and to the four classes that have no kit yet. Pure sim, no browser.
// Every run starts at the pre-boss checkpoint (variant start 'boss', HP 150, meter 0, potions 45 x 2); the fight time runs from the
// boss start to the victory (or the first defeat / the 180 s cap). Same seeds for every row.
//   manual      = tests/bot.ts Bot(1) (dodges rings, walks out, drinks) + a fixed kit policy for the class (policy v1, below)
//   auto        = no input at all after the boss starts, Auto on, for each of the 8 on/off sets of slots 1-3
//   auto+dodge  = Auto on (slots 1-3), the test bot's input only while a warning threatens it (it walks out / dodges / drinks)
// The bot is not a human: fixed reactions (0.25 s to see a warning, dodge at 0.45 s left), no pillar luring on purpose.
// Run: node tools/qa/class-id-bots.ts [--seeds 100] [--md docs/qa/class-id/bots.md]
import fs from 'node:fs';
import { createWorld } from '../../shared/sim/createWorld.ts';
import type { NinjaWorld } from '../../shared/sim/ninjaWorld.ts';
import type { SimEvent } from '../../shared/sim/world.ts';
import { BTN, NO_INPUT, quantize, type TickInput } from '../../shared/sim/input.ts';
import { packAuto } from '../../shared/sim/auto.ts';
import { NINJA, NINJA_SKILL_AIM, TICK } from '../../shared/data/tuning.ts';
import { tuningHash, type Ruleset } from '../../shared/sim/ruleset.ts';
import type { CombatClass } from '../../shared/sim/variant.ts';
import { len, norm } from '../../shared/sim/math.ts';
import { Bot } from '../../tests/bot.ts';
import { threatened } from '../../tests/autoBossRun.ts';

export const POLICY = 'class-id-bot v1';
const CAP = Math.round(180 / TICK);
type Mode = 'manual' | 'auto' | 'auto+dodge';
/** what a run had on the tick the boss started (DES-049 §5: the same for every class and seed) */
export interface StartState { tick: number; hp: number; maxHp: number; meter: number; potions: number; weaponPct: number; pillars: number; bossHp: number; px: number; pz: number; bx: number; bz: number }
export interface Run { win: boolean; fightS: number; taken: number; potions: number; perfect: number; pillar: number; dmg: Record<string, number>; bossLeftPct: number; at: StartState | null }

/** The kit policy on top of the test bot (only while nothing threatens it): the ult when the meter is full and the boss is in reach;
 *  slot 2 in the boss's ✦ window (stunned) or its rest; slot 3 and slot 1 on cooldown when in reach.
 *  Ranger with the kit: stands 3.5-4.5 m from the boss's edge and keeps stepping sideways while it shoots (the angle rule). */
function kitInput(w: NinjaWorld, base: TickInput, t: number, strafe: { dir: number; until: number }): TickInput {
  const p = w.player, b = w.boss, ns = w.ns;
  if (!w.bossStarted || !b.alive || ns.down || base.b & (BTN.DODGE | BTN.POTION | BTN.RETRY) || threatened(w)) return base;
  const d = len(b.x - p.x, b.z - p.z), edge = d - b.r, open = b.state === 'stunned' || b.state === 'recover';
  const press = t % 2 === 1; // buttons go down every other tick so the sim sees edges
  let mx = base.mx, mz = base.mz, btn = base.b;
  const ranger = w.ciKit === 'ranger' || (w.ranged && !w.ciKit);
  if (ranger) {
    const [ux, uz] = d > 1e-6 ? norm(b.x - p.x, b.z - p.z) : [0, -1];
    if (t >= strafe.until) { strafe.dir = -strafe.dir; strafe.until = t + 90; }
    const radial = edge > 4.5 ? 1 : edge < 3.5 ? -1 : 0, q = quantize(ux * radial + -uz * strafe.dir * 0.8, uz * radial + ux * strafe.dir * 0.8, 0);
    mx = q.mx; mz = q.mz; btn = edge <= NINJA.mageBolt.aimRange && t % 3 === 0 ? BTN.ATTACK : 0;
  }
  if (press) {
    const reach2 = w.ciKit === 'ranger' ? edge <= NINJA.mageBolt.aimRange : d <= NINJA.knot.range + b.r;
    const reach1 = w.ciKit === 'ranger' ? edge <= NINJA.mageBolt.aimRange : d <= NINJA.spin.radius + b.r;
    const reach3 = w.ciKit ? w.skillTargetId() === b.id || d <= 2 : d <= NINJA.auto.stormM + b.r;
    if (ns.meter >= NINJA.loom.meterCost && (w.skillTargetId() === b.id || d <= NINJA_SKILL_AIM.ultR)) btn |= BTN.ULT;
    else if (w.ready(2) && open && reach2) btn |= BTN.SKILL2;
    else if (w.ready(3) && reach3) btn |= BTN.SKILL3;
    else if (w.ready(1) && reach1) btn |= BTN.SKILL;
  }
  return { mx, mz, b: btn };
}

/** `see`: every event of the fight (from the boss start on), for tools/qa/class-id-trace.ts. Reading only: the run is the same with or without it. */
export function fight(ruleset: Ruleset, cls: CombatClass, seed: number, mode: Mode, slots: [boolean, boolean, boolean] = [true, true, true], see?: (e: SimEvent, w: NinjaWorld) => void): Run {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'boss', ...(cls === 'melee' ? {} : { combatClass: cls }) }, ruleset) as NinjaWorld;
  const bot = new Bot(1), strafe = { dir: 1, until: 0 }, auto = packAuto({ enabled: true, kinds: 0, hall: true, radius: 8, skills: slots, keep: false });
  let start = -1, end = -1, taken0 = 0, pot0 = 0, perf0 = 0, pillar = 0, sent = false, dmg0: Record<string, number> = {}, at: StartState | null = null;
  for (let i = 0; i < 60 * 30 + CAP && !w.finished; i++) {
    const think = bot.think(w);
    let inp: TickInput = start < 0 || mode === 'manual' ? kitInput(w, think, i, strafe) : mode === 'auto' ? { ...NO_INPUT } : threatened(w) || (think.b & BTN.POTION) !== 0 ? think : { ...NO_INPUT };
    if (start >= 0 && mode !== 'manual' && !sent) { inp = { ...inp, auto }; sent = true; }
    const before = w.boss.state;
    for (const e of w.step(inp)) {
      if (e.t === 'boss-start' && start < 0) { start = w.tick; taken0 = w.stats.damageTaken; pot0 = w.stats.potionsUsed; perf0 = w.stats.perfect; dmg0 = { ...w.run.dmg };
        at = { tick: start, hp: w.player.hp, maxHp: w.player.maxHp, meter: w.ns.meter, potions: w.ns.potions, weaponPct: w.weaponPct, pillars: w.pillars.filter((p) => p.alive).length, bossHp: w.boss.hp, px: w.player.x, pz: w.player.z, bx: w.boss.x, bz: w.boss.z }; }
      if (start >= 0) see?.(e, w);
      if (e.t === 'player-down' && start >= 0 && end < 0) end = w.tick;
    }
    if (start >= 0 && before === 'charge' && w.boss.state === 'stunned' && w.boss.st > NINJA.bossStunTicks.miss * TICK) pillar++;
    if (end >= 0 || (start >= 0 && w.tick - start >= CAP)) break;
  }
  const dmg: Record<string, number> = {};
  for (const k of Object.keys(w.run.dmg)) dmg[k] = w.run.dmg[k] - (dmg0[k] ?? 0);
  return { win: w.victory && end < 0, fightS: start < 0 ? NaN : ((end >= 0 ? end : w.tick) - start) * TICK, taken: w.stats.damageTaken - taken0, potions: w.stats.potionsUsed - pot0,
    perfect: w.stats.perfect - perf0, pillar, dmg, bossLeftPct: Math.round((100 * Math.max(0, w.boss.hp)) / w.boss.maxHp), at };
}

const pct = (a: number[], q: number) => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * (s.length - 1) + 0.5))]; };
const f = (x: number, d = 1) => (Number.isNaN(x) ? '–' : x.toFixed(d));
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN);
const SRC: [string, (kit: boolean, cls: string) => string][] = [['basic', () => 'attack'], ['1', (kit, cls) => (kit && cls === 'ranger' ? 'echo_needle' : 'spin_slash')], ['2', () => 'resonant_knot'], ['3', () => 'chime_storm'], ['U', () => 'lumen_loom']];
function share(runs: Run[], kit: boolean, cls: string): string {
  const tot = SRC.map(([, k]) => runs.reduce((s, r) => s + (r.dmg[k(kit, cls)] ?? 0), 0)), all = tot.reduce((a, b) => a + b, 0) || 1;
  return tot.map((v) => Math.round((100 * v) / all)).join(' / ');
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('tools/qa/class-id-bots.ts')) {
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i < 0 ? null : process.argv[i + 1]; };
  const N = Number(arg('--seeds') ?? 100), SEEDS = Array.from({ length: N }, (_, i) => i + 1);
  const CI = 'ninja-roam-3-ci2' as Ruleset, CI1 = 'ninja-roam-3-ci1' as Ruleset, BASE = 'ninja-roam-2' as Ruleset;
  const out: string[] = [];
  const say = (s: string) => { out.push(s); console.log(s); };
  say(`# DES-049 bot table: stage 1 boss (Prismback), ${N} seeds (1-${N}), policy "${POLICY}"`);
  say('');
  say(`Rulesets: \`${CI}\` (tuning hash \`${tuningHash(CI)}\`) and, for comparison, ninja-roam-3-ci1 (the version before team A's review of 2026-12-08; same tool and policy, so where a ci2 row differs from its ci1 row the sim differs, not the measuring) and \`${BASE}\` (\`${tuningHash(BASE)}\`). Made by \`node tools/qa/class-id-bots.ts --seeds ${N}\`. Pure sim: PC only. Android / iPhone: ยังไม่ได้ทดสอบ.`);
  say('');
  say('DES-049 §5 targets (targets, not results): win >= 95 %, median fight 68-92 s, median damage taken <= 75, Auto alone 0 wins.');
  say('');
  say('## Manual bot');
  say('');
  say('| class · ruleset | kit | win | fight s median (wins) | P10 | P90 | dmg taken median (before healing) | P10 | P90 | potions avg | perfect avg | pillar hits avg | damage share % basic / 1 / 2 / 3 / U |');
  say('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const med: Record<string, number> = {};
  const rows: [CombatClass, Ruleset, boolean][] = [['knight', CI, true], ['ranger', CI, true], ['knight', CI1, true], ['ranger', CI1, true], ['knight', BASE, false], ['ranger', BASE, false], ['barbarian', CI, false], ['mage', CI, false], ['rogue', CI, false], ['rogue_hooded', CI, false]];
  for (const [cls, rs, kit] of rows) {
    const R = SEEDS.map((s) => fight(rs, cls, s, 'manual')), W = R.filter((r) => r.win), ft = W.map((r) => r.fightS), tk = R.map((r) => r.taken);
    if (rs === CI) med[cls] = pct(ft, 0.5);
    say(`| ${cls} · ${rs} | ${kit ? '**DES-049**' : 'today'} | ${W.length}/${N} | ${f(pct(ft, 0.5))} | ${f(pct(ft, 0.1))} | ${f(pct(ft, 0.9))} | ${f(pct(tk, 0.5), 0)} | ${f(pct(tk, 0.1), 0)} | ${f(pct(tk, 0.9), 0)} | ${f(mean(R.map((r) => r.potions)))} | ${f(mean(R.map((r) => r.perfect)))} | ${f(mean(R.map((r) => r.pillar)))} | ${share(R, kit, cls)} |`);
  }
  const all = pct(Object.values(med), 0.5);
  say('');
  say(`Median of the six class medians on \`${CI}\`: ${f(all)} s; +-15 % = ${f(all * 0.85)}-${f(all * 1.15)} s. ${Object.entries(med).map(([c, m]) => `${c} ${f(m)} (${m >= all * 0.85 && m <= all * 1.15 ? 'in' : 'OUT'})`).join(', ')}.`);
  say('');
  say('## Auto alone (no input after the boss starts), every set of slots 1-3');
  say('');
  say('| class | slots on | wins | fight s to the defeat, median | boss HP left at the defeat, median % |');
  say('|---|---|---|---|---|');
  for (const cls of ['knight', 'ranger'] as CombatClass[]) for (let m = 0; m < 8; m++) {
    const slots: [boolean, boolean, boolean] = [!!(m & 1), !!(m & 2), !!(m & 4)];
    const R = SEEDS.map((s) => fight(CI, cls, s, 'auto', slots)), L = R.filter((r) => !r.win);
    say(`| ${cls} | ${slots.map((x, i) => (x ? i + 1 : '–')).join(' ')} | ${R.length - L.length}/${N} | ${f(pct(L.map((r) => r.fightS), 0.5))} | ${f(pct(L.map((r) => r.bossLeftPct), 0.5), 0)} |`);
  }
  say('');
  say('## Auto + a player who only dodges');
  say('');
  say('| class | wins | fight s median (wins) | dmg taken median |');
  say('|---|---|---|---|');
  for (const cls of ['knight', 'ranger'] as CombatClass[]) {
    const R = SEEDS.map((s) => fight(CI, cls, s, 'auto+dodge')), W = R.filter((r) => r.win);
    say(`| ${cls} | ${W.length}/${N} | ${f(pct(W.map((r) => r.fightS), 0.5))} | ${f(pct(R.map((r) => r.taken), 0.5), 0)} |`);
  }
  const md = arg('--md');
  if (md) { fs.mkdirSync(md.replace(/[\\/][^\\/]*$/, ''), { recursive: true }); fs.writeFileSync(md, out.join('\n') + '\n'); }
}
