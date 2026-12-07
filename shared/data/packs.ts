// DES-043 §2 (team A, owner "Approve DES-043" 2026-12-07): the pack layout of a level. A pack = 1 leader + 2 minions, an encounter of
// its own, apart from the `group` the gates and triggers use (groups and triggers stay as they were). Built from a stage's spawn list:
//   · members are named by group and order inside that group in the ORIGINAL list ("ลำดับอ้างอิงรายการ spawns เดิม ภายใน group"),
//     or `fill` = one new spawn (DES-043 "เติม 1") of the level's fill kind in the given group, added after the original spawns;
//   · the first member stays where it was (the pack's anchor) and is replaced by the leader of the given type: its spawn kind becomes the
//     type's base (puffcap / thornling line, so its picture and its DES-039 drop table are that kind's); the other two keep their kind
//     and stand at NINJA_LEADER.offsets from the anchor (x, z);
//   · the original spawns keep their order (their indices, so the server's 's<i>#<n>' drop rights mean the same spawn); fills follow.
// No spot is moved anywhere else: tests/packLeader.test.ts checks every spot (open ground, clear of scenery, anchors >= 8 m apart) and
// reports the ones that fail instead of picking new ones (DES-043: those go back to team A).
import type { LevelDef } from './level.ts';
import type { EnemyKind } from './tuning.ts';
import { NINJA_LEADER, type LeaderType } from './tuning.ts';

export type PackMember = { g: string; i: number } | { fill: string };
export interface PackPlan { lead: LeaderType; members: readonly [PackMember, PackMember, PackMember]; }

export function packLevel(base: LevelDef, plans: readonly PackPlan[], fillKind: EnemyKind): LevelDef {
  const spawns: LevelDef['spawns'] = base.spawns.map((s) => ({ ...s }));
  const byGroup = new Map<string, number[]>();
  base.spawns.forEach((s, i) => { const l = byGroup.get(s.group) ?? []; l.push(i); byGroup.set(s.group, l); });
  const used = new Set<number>();
  plans.forEach((plan, pack) => {
    let ax = 0, az = 0;
    plan.members.forEach((m, j) => {
      let s: LevelDef['spawns'][number];
      if ('fill' in m) {
        if (j === 0) throw new Error(`pack ${pack}: a fill cannot be the anchor`);
        s = { kind: fillKind, x: 0, z: 0, group: m.fill };
        spawns.push(s);
      } else {
        const idx = byGroup.get(m.g)?.[m.i];
        if (idx === undefined || used.has(idx)) throw new Error(`pack ${pack}: no free spawn ${m.g}[${m.i}]`);
        used.add(idx); s = spawns[idx];
      }
      s.pack = pack;
      if (j === 0) { ax = s.x; az = s.z; s.lead = plan.lead; s.kind = NINJA_LEADER.types[plan.lead].base; } // the leader replaces the first member: its line's kind
      else { const [ox, oz] = NINJA_LEADER.offsets[j - 1]; s.x = Math.round((ax + ox) * 1000) / 1000; s.z = Math.round((az + oz) * 1000) / 1000; }
    });
  });
  if (used.size !== base.spawns.length) throw new Error(`${base.id}: ${base.spawns.length - used.size} spawn(s) in no pack`);
  return { ...base, spawns };
}
