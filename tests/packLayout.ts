// DES-043 §2 placement check of a pack level: every pack spot stands on open walkable ground for its body (the hit radius of a leader
// or of that minion kind) and clear of every obstacle circle, and the anchors (leaders' spots) of different packs are at least
// NINJA_LEADER.anchorGapM apart. Used by tests/packLeader.test.ts and tools/qa/pack-leader-bots.ts. Nothing here moves a spot: a spot
// that fails is reported (DES-043: it goes back to team A), never replaced.
import { createWorld } from '../shared/sim/createWorld.ts';
import { levelFor, type Ruleset } from '../shared/sim/ruleset.ts';
import { NINJA_LEADER } from '../shared/data/tuning.ts';
import { NINJA_ENEMIES } from '../shared/data/ninjaStage.ts';
import type { World } from '../shared/sim/world.ts';

export interface SpotIssue { pack: number; spawn: number; lead: boolean; x: number; z: number; why: string }
export interface AnchorGap { a: number; b: number; d: number }

export function packLayout(rs: Ruleset): { issues: SpotIssue[]; gaps: AnchorGap[]; anchors: { pack: number; x: number; z: number }[] } {
  const L = levelFor(rs), w = createWorld(1, undefined, rs) as World, issues: SpotIssue[] = [], anchors: { pack: number; x: number; z: number }[] = [];
  L.spawns.forEach((s, i) => {
    if (s.pack === undefined) return;
    const r = s.lead ? NINJA_LEADER.types[s.lead].radius : NINJA_ENEMIES[s.kind].radius;
    if (s.lead) anchors.push({ pack: s.pack, x: s.x, z: s.z });
    const [cx, cz] = w.clampWalk(s.x, s.z, r);
    if ((cx - s.x) ** 2 + (cz - s.z) ** 2 > 1e-12) issues.push({ pack: s.pack, spawn: i, lead: !!s.lead, x: s.x, z: s.z, why: `off open ground for r ${r} (nearest open spot ${cx.toFixed(2)}, ${cz.toFixed(2)})` });
    for (const o of L.obstacles) {
      const d = Math.hypot(s.x - o.x, s.z - o.z);
      if (d < o.r + r) issues.push({ pack: s.pack, spawn: i, lead: !!s.lead, x: s.x, z: s.z, why: `inside a ${o.kind} at (${o.x}, ${o.z}) r ${o.r}: ${d.toFixed(2)} m from its centre < ${(o.r + r).toFixed(2)}` });
    }
  });
  const gaps: AnchorGap[] = [];
  for (let i = 0; i < anchors.length; i++) for (let j = i + 1; j < anchors.length; j++) {
    const d = Math.hypot(anchors[i].x - anchors[j].x, anchors[i].z - anchors[j].z);
    if (d < NINJA_LEADER.anchorGapM) gaps.push({ a: anchors[i].pack, b: anchors[j].pack, d: Math.round(d * 100) / 100 });
  }
  return { issues, gaps, anchors };
}
