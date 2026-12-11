import { createWorld } from '../../../shared/sim/createWorld';
import { BTN, type TickInput } from '../../../shared/sim/input';
import { Bot } from '../../../tests/bot';
import { extractEvents, extractView } from './extract';
import type { RendererAdapter } from './types';
export const SEED = 1, LOG_TICKS = 3600;
export const makeWorld = () => createWorld(SEED, { dodgeCdTicks: 17, start: 'normal', combatClass: 'mage', ult: 'rain' }, 'ninja-roam-3');
/** Adapt the existing QA bot; only input bits change. All movement/combat stays in the original sim. */
export function makeInputLog(ticks = LOG_TICKS): readonly TickInput[] {
  const world = makeWorld(), bot = new Bot(1, { useSkills: true, unstick: true });
  const log: TickInput[] = [];
  for (let i = 0; i < ticks; i++) {
    const input = bot.think(world);
    const fixed = Object.freeze({ ...input, b: input.b | (i % 2 === 0 ? BTN.ULT : 0) });
    log.push(fixed); world.step(fixed);
  }
  return Object.freeze(log);
}
export class FixedDriver {
  world = makeWorld();
  run = 0; index = 0; accumulator = 0;
  curr = extractView(this.world, 's01-0');
  prev = this.curr;
  readonly log: readonly TickInput[];
  constructor(log: readonly TickInput[]) { if (!log.length) throw new Error('Empty input log'); this.log = log; }
  step(adapter: Pick<RendererAdapter, 'applyTick'>): void {
    if (this.index === this.log.length || this.world.finished) {
      this.world = makeWorld(); this.index = 0; this.run++;
      this.curr = extractView(this.world, `s01-${this.run}`); this.prev = this.curr;
      adapter.applyTick(this.curr, this.curr, []);
    }
    this.world.step(this.log[this.index++]);
    this.prev = this.curr; this.curr = extractView(this.world, `s01-${this.run}`, this.prev);
    adapter.applyTick(this.prev, this.curr, extractEvents(this.world.events, this.curr.runId, this.curr.tick));
  }
  advance(seconds: number, adapter: Pick<RendererAdapter, 'applyTick'>): number {
    // Drop wall-time debt after stalls/hidden tabs; each simulated step remains exactly 1/30s.
    this.accumulator += Math.max(0, Math.min(seconds, 0.1));
    while (this.accumulator + 1e-10 >= 1 / 30) { this.step(adapter); this.accumulator -= 1 / 30; }
    return Math.min(1, Math.max(0, this.accumulator * 30));
  }
}
