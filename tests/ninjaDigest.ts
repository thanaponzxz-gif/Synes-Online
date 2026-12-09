// Whole-state per-tick digest of a recorded ninja-ruleset run (DES-023 guard): the ninja rulesets that existed before the stage 2
// frost work must keep exactly the same results. Same idea as rulesetDigest.ts, plus the ninja's own state (`ns`).
import type { NinjaWorld } from '../shared/sim/ninjaWorld.ts';
import { createWorld } from '../shared/sim/createWorld.ts';
import { InputLog } from '../shared/sim/input.ts';
import type { Ruleset } from '../shared/sim/ruleset.ts';
import type { RunVariant } from '../shared/sim/variant.ts';
import { fnv } from './rulesetDigest.ts';

export const NINJA_GOLDEN_RULESETS: Ruleset[] = ['ninja-roam-1', 'ninja-stage2-1', 'ninja-stage3-1', 'ninja-stage4-1', 'ninja-stage5-1'];
export interface GoldenCase { id: string; ruleset: Ruleset; seed: number; variant: RunVariant; log: number[]; }
export interface GoldenResult { digest: string; summary: unknown; ticks: number; }

export function runNinjaCase(c: GoldenCase): GoldenResult {
  const w = createWorld(c.seed, c.variant, c.ruleset) as NinjaWorld;
  let h = 0x811c9dc5, ticks = 0;
  // the class-identity rulesets (DES-049) also carry the class state; older rulesets have no kit, so their digests stay as recorded
  const state = () => JSON.stringify([
    ...(w.ciKit ? [w.ci] : []),
    w.actors.map((a) => [a.id, a.kind, a.x, a.z, a.fx, a.fz, a.hp, a.alive, a.active, a.state, a.st, a.atk, a.travel, a.hitDone, a.flinch]),
    w.ps, w.ns, w.tele.map((t) => [t.id, t.owner, t.atk.id, t.shape, t.x, t.z, t.dx, t.dz, t.r, t.w, t.t, t.total]),
    w.pillars.map((p) => p.alive), w.gates, w.bossStarted, w.phase, w.bossNext, w.checkpoint, w.stats, w.finished, w.victory,
  ]);
  for (const inp of InputLog.iterate(c.log)) {
    const ev = w.step(inp);
    h = fnv(JSON.stringify(ev), h);
    h = fnv(state(), h);
    ticks++;
    if (w.finished) break;
  }
  return { digest: h.toString(16), summary: w.summary(), ticks };
}
