// Bridge between the pure field logic (plain "fx requests") and the REBORN VFX core (Director + events).
// The page bundles this file with esbuild (serve.mjs); the tests import it directly. No art, no engine.
import { VfxDirector, parseEffectDef } from '../../src/vfx/core';
import type { EffectDef, Tier } from '../../src/vfx/core';
import { makeEvent } from '../../src/view/dto/vfxEvents';
import type { VfxEvent } from '../../src/view/dto/vfxEvents';

/** what logic.js emits: plain data, no types from src/ */
export interface FxRequest {
  runId: string; actionId: string; kind: 'start' | 'pulse' | 'cancel' | 'end'; tick: number; ordinal: number;
  cx: number; cz: number; fx: number; fz: number; damage?: number;
}

export function toEvents(reqs: readonly FxRequest[]): VfxEvent[] {
  return reqs.map((r) => makeEvent(
    { runId: r.runId, actionId: r.actionId, ruleset: 'field-test', shape: { kind: 'circle', radius: 1 }, centre: { x: r.cx, z: r.cz }, facing: { x: r.fx, z: r.fz } },
    r.kind, r.tick, r.ordinal, r.damage,
  ));
}

export function makeDirector(defsJson: unknown, tier: Tier = 'medium'): VfxDirector {
  const defs: EffectDef[] = (defsJson as unknown[]).map((d) => parseEffectDef(d));
  return new VfxDirector({ defs, tier, maxRecords: 96 });
}

export { VfxDirector, parseEffectDef };
