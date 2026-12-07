// Server-side authoritative replay. The client submits only its input log; the server re-simulates.
import type { World } from '../sim/world.ts';
import { createWorld } from '../sim/createWorld.ts';
import { InputLog, isV2Log, LOG_OP } from '../sim/input.ts';
import { unpackAuto } from '../sim/auto.ts';
import { type RunVariant, DEFAULT_VARIANT } from '../sim/variant.ts';
import { type Ruleset, DEFAULT_RULESET, HUNT_RULESETS, stageRuleset } from '../sim/ruleset.ts';
import { TICK } from '../data/tuning.ts';
import type { Loadout } from '../sim/loadout.ts';

export const MAX_RUN_TICKS = Math.round(20 * 60 / TICK); // 20 minutes
export interface ReplayVerdict {
  ok: boolean; reason?: string; summary?: ReturnType<World['summary']>;
  /** DES-037 par.B (ninja sim only): the level spawns that really died, as 's<index in level.spawns>', plus 'boss'.
   *  DES-039 step A, `ninja-roam-2` only: one entry per fall, in fall order, as 's<index>#<n>' (the n-th fall of that spawn), plus 'boss' */
  kills?: string[];
  /** DES-036 par.C / DES-037 gate: the whole-run effective damage by action kind (HP really taken off, no overkill) */
  runDmg?: Record<string, number>;
}

/** The spawns of a replayed world that died: level spawns in order ('s0'..), then 'boss'. The server adds no extra monsters.
 *  DES-039 step A: on the hunt stage (`ninja-roam-2`, DES-038) a fallen monster stands up again with the same actor, so "dead at the
 *  end" missed every fall but the last. There each fall is its own entry, in fall order: 's<index>#<n>' = the n-th fall (1, 2, ...) of
 *  level spawn <index>; the boss stays 'boss'. Every other ruleset keeps the old list exactly (one entry per dead spawn, spawn order). */
export function killsOf(w: World, ruleset: Ruleset = DEFAULT_RULESET): string[] {
  const out: string[] = [];
  let i = 0;
  if (!(HUNT_RULESETS as readonly string[]).includes(stageRuleset(ruleset))) { // the old list, unchanged (DES-043: ninja-roam-3 is a hunt stage too)
    for (const a of w.actors) {
      if (a.kind === 'player') continue;
      if (a.kind === 'prismback') { if (!a.alive) out.push('boss'); continue; }
      if (!a.alive) out.push('s' + i);
      i++;
    }
    return out;
  }
  const index = new Map<number, number>(), falls = new Map<number, number>();
  let boss = false;
  for (const a of w.actors) {
    if (a.kind === 'player') continue;
    if (a.kind === 'prismback') { boss ||= !a.alive; continue; }
    index.set(a.id, i++);
  }
  for (const id of w.killLog) {
    const s = index.get(id);
    if (s === undefined) continue; // not a level spawn (never happens: the log holds field enemies only)
    const n = (falls.get(s) ?? 0) + 1;
    falls.set(s, n);
    out.push(`s${s}#${n}`);
  }
  if (boss) out.push('boss');
  return out;
}

/** Strict structural check of an input log (v1 or v2, see shared/sim/input.ts). Returns the total tick count when well-formed. */
export function checkLog(log: unknown): { ok: true; version: 1 | 2; ticks: number } | { ok: false; reason: string } {
  if (!Array.isArray(log) || log.length % 4 !== 0 || log.length > 400_000) return { ok: false, reason: 'bad-log-shape' };
  const v2 = isV2Log(log as number[]);
  let total = 0;
  for (let i = v2 ? 4 : 0; i < log.length; i += 4) {
    const [c, mx, mz, b] = log.slice(i, i + 4);
    if (![c, mx, mz, b].every((v) => Number.isInteger(v))) return { ok: false, reason: 'non-integer' };
    if (v2 && c === 0) { // command tuple: only AUTO_SET, with settings that decode
      if (mx !== LOG_OP.AUTO_SET || !unpackAuto({ a: mz, b })) return { ok: false, reason: 'bad-auto-cmd' };
      continue;
    }
    if (c < 1 || c > 65535 || Math.abs(mx) > 64 || Math.abs(mz) > 64 || b < 0 || b > 255) return { ok: false, reason: 'out-of-range' };
    total += c;
  }
  return { ok: true, version: v2 ? 2 : 1, ticks: total };
}

export function replayRun(seed: number, log: unknown, realElapsedMs?: number, variant: RunVariant = DEFAULT_VARIANT, ruleset: Ruleset = DEFAULT_RULESET, loadout: Loadout | null = null): ReplayVerdict {
  const shape = checkLog(log);
  if (!shape.ok) return { ok: false, reason: shape.reason };
  const total = shape.ticks;
  if (total > MAX_RUN_TICKS) return { ok: false, reason: 'too-long' };
  if (realElapsedMs !== undefined && realElapsedMs + 3000 < total * TICK * 1000 * 0.95) return { ok: false, reason: 'faster-than-real-time' };
  const w = createWorld(seed, variant, ruleset, loadout); // the ruleset decides which sim replays it (ninja-roam-1 = NinjaWorld); the loadout is the server's
  for (const inp of InputLog.iterate(log as number[])) { w.step(inp); if (w.finished) break; }
  const run = (w as unknown as { run?: { dmg: Record<string, number> } }).run;
  return { ok: true, summary: w.summary(), ...(run ? { kills: killsOf(w, ruleset), runDmg: { ...run.dmg } } : {}) };
}
