// Pilot Meteor Storm fixture (VFX_SYSTEM_PLAN section 5). Derived from the sim's 3-blow ult NINJA.loom (NOT the 10-beat
// NINJA_ULT_RAIN variant, which has 10 beats and is deliberately not used). Importing shared/ is read-only: numbers cannot drift.
import { NINJA } from '../../../../shared/data/tuning';
import { makeEvent, dedupeEvents, type EventBase, type VfxEvent, type VfxShape, type Vec2 } from './vfxEvents';

export type MeteorCase = 'aimedCircle' | 'noAimCone' | 'openRune';

export interface MeteorFixtureOpts {
  runId?: string; actionId?: string; ruleset?: string;
  /** action start tick B (default 0) */
  startTick?: number;
  caster?: Vec2; target?: Vec2; facing?: Vec2;
}

const L = NINJA.loom;

export function meteorShape(c: MeteorCase): VfxShape {
  if (c === 'aimedCircle') return { kind: 'circle', radius: L.range };
  if (c === 'noAimCone') return { kind: 'cone', range: L.range, cosHalf: L.cosHalf };
  return { kind: 'rune' };
}

/** Events: start at B, pulse 1..3 at B+hits[i] with dmg[i], end at B+end. Ordered. */
export function buildMeteorEvents(c: MeteorCase, o: MeteorFixtureOpts = {}): VfxEvent[] {
  const B = o.startTick ?? 0;
  const caster = o.caster ?? { x: 0, z: 0 };
  const facing = o.facing ?? { x: 1, z: 0 };
  const target = o.target ?? { x: 6, z: 0 };
  const base: EventBase = {
    runId: o.runId ?? 'fixture-run', actionId: o.actionId ?? 'meteor_storm', ruleset: o.ruleset ?? `fixture-${c}`,
    shape: meteorShape(c), centre: c === 'aimedCircle' ? target : caster, facing,
  };
  const ev: VfxEvent[] = [makeEvent(base, 'start', B)];
  L.hits.forEach((h, i) => ev.push(makeEvent(base, 'pulse', B + h, i + 1, L.dmg[i])));
  ev.push(makeEvent(base, 'end', B + L.end));
  return dedupeEvents(ev);
}

export const METEOR_CASES: readonly MeteorCase[] = ['aimedCircle', 'noAimCone', 'openRune'];
export const FIXTURE_FILES: Readonly<Record<MeteorCase, string>> = {
  aimedCircle: 'meteor-aimed-circle.json', noAimCone: 'meteor-noaim-cone.json', openRune: 'meteor-open-rune.json',
};
