// DES-042 boss-fight runner shared by tests/autoBoss.test.ts and tools/qa/auto-boss-bots.ts (the owner's bot table). Pure sim.
// Every run starts at the pre-boss checkpoint (variant start 'boss') and the test bot walks into the arena; from the tick the boss starts:
//   manual      = tests/bot.ts Bot(1) plays the fight (it dodges, attacks, drinks, presses retry);
//   auto        = no input at all, Auto on (hall, skills 1-3 on, keep off: the UI defaults for Seyrin);
//   auto+dodge  = Auto on, and the test bot's input is sent ONLY while a warning threatens it (or it drinks / retries): it walks out and
//                 dodges, Auto does everything else.
// The bot is not a human: its reactions are fixed (0.25 s to see a warning, dodge when 0.45 s are left).
import { createWorld } from '../shared/sim/createWorld.ts';
import type { World } from '../shared/sim/world.ts';
import { BTN, NO_INPUT, type TickInput } from '../shared/sim/input.ts';
import { packAuto } from '../shared/sim/auto.ts';
import { TICK } from '../shared/data/tuning.ts';
import { len } from '../shared/sim/math.ts';
import type { Ruleset } from '../shared/sim/ruleset.ts';
import type { CombatClass } from '../shared/sim/variant.ts';
import { Bot } from './bot.ts';

export type BossMode = 'manual' | 'auto' | 'auto+dodge';
/** win1 = the boss fell before the first defeat; fightS = boss start to that victory / first defeat (or the time cap); taken = HP lost in
 *  the fight; bossLeftPct = boss HP left when the run ended; deaths = defeats within the cap (only `manual` presses retry) */
export interface BossRun { win1: boolean; win: boolean; fightS: number; taken: number; deaths: number; bossLeftPct: number; potions: number }
export const MAX_TICKS = Math.round(300 / TICK); // 5 minutes from the checkpoint
export const AUTO_ON = packAuto({ enabled: true, kinds: 0, hall: true, radius: 8, skills: [true, true, true], keep: false });

/** the test bot's threat check (tests/bot.ts section 1): a warning it can see covers it, or the boss charges at it */
export function threatened(w: World): boolean {
  const p = w.player;
  for (const t of w.tele) if (t.total - t.t >= 0.25 && w.insideTele(t, p.x, p.z, 0.7)) return true;
  return w.boss.state === 'charge' && len(w.boss.x - p.x, w.boss.z - p.z) < 4;
}

/** `hp` (comparison only): start with this HP instead of the ruleset's (e.g. the 120 before DES-042) */
export function runBoss(ruleset: Ruleset, seed: number, mode: BossMode, cls: CombatClass = 'melee', hp?: number): BossRun {
  const w = createWorld(seed, { dodgeCdTicks: 17, start: 'boss', ...(cls === 'melee' ? {} : { combatClass: cls }) }, ruleset) as World;
  if (hp !== undefined) { w.player.maxHp = hp; w.player.hp = hp; }
  const bot = new Bot(1);
  let start = -1, first = -1, takenAtStart = 0, autoSent = false;
  for (let i = 0; i < MAX_TICKS && !w.finished; i++) {
    const think = bot.think(w); // the bot always thinks (it keeps its own state); its input is used or not per mode
    let inp: TickInput = think;
    if (start >= 0 && mode !== 'manual') {
      inp = mode === 'auto' ? { ...NO_INPUT } : threatened(w) || (think.b & (BTN.POTION | BTN.RETRY)) !== 0 ? think : { ...NO_INPUT };
      if (!autoSent) { inp = { ...inp, auto: AUTO_ON }; autoSent = true; }
    }
    for (const e of w.step(inp)) {
      if (e.t === 'boss-start' && start < 0) { start = w.tick; takenAtStart = w.stats.damageTaken; }
      if (e.t === 'player-down' && first < 0 && start >= 0) first = w.tick;
    }
    if (mode !== 'manual' && first >= 0) break; // Auto never presses retry: the first defeat ends these modes
  }
  const b = w.boss;
  return { win1: w.victory && first < 0, win: w.victory, fightS: start < 0 ? NaN : ((first >= 0 ? first : w.tick) - start) * TICK, taken: w.stats.damageTaken - takenAtStart,
    deaths: w.stats.deaths, bossLeftPct: Math.round((100 * Math.max(0, b.hp)) / b.maxHp), potions: w.stats.potionsUsed };
}
