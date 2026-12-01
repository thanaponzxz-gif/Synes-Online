// EXPERIMENT (REQ-015, owner 2026-11-29 "เพิ่มมอนเข้าไปในแมพเยอะๆเป็นกลุ่มๆ ... แม้ในกระทั่งบนหญ้า หลายๆจุดอัดเข้าไป").
// ?dense=1|2|3 on an OFFLINE run adds groups of the two existing enemy kinds on the meadow circles. Off by default.
// Not a ruleset: an online run (server ticket) never gets it, so no recorded result or reward can come from it.
// Every number here (how many groups, where, how many per group, the mix) is a team B placeholder; team A decides the real ones
// (ADR-007). Owner 2026-12-01 "ตอนนี้มอนสุ่มเกินไป ต้องการกรุ้ปตัวที่เหมือนกัน 3 ตัวต่อกลุ่ม และมีระยะห่างระหว่างกลุ่ม" (team B designs in
// team A's place on that order, ADR-016; logged for team A in docs/design/PENDING_QUEUE.md P8):
//   - a group is 3 enemies of ONE kind, standing on a small triangle (members GROUP.ring m from its centre, about 2 m apart)
//   - group centres stay GROUP.gap m apart from each other and from every enemy the level itself places
//   - the picture of a group is one species too (monlib.ts picks by group + kind)
// The layout is fixed (no random): the same groups on every run.
import type { World } from '../../shared/sim/world.ts';

type Kind = 'puffcap' | 'thornling';
interface Mk { mkActor(kind: Kind, x: number, z: number, r: number, hp: number, group: string): unknown }

const MEADOWS = ['meadowS', 'meadowE', 'meadowW', 'meadowC', 'clearing', 'meadowEE', 'meadowSW', 'meadowN'];
/** groups per meadow at each level; level 1 uses every other meadow. Level 2 (the default) asks for 8 groups x 3 = 24 enemies, as
 *  many as the 12 pairs before (owner 2026-11-30 "ปรับลดจำนวนมอนลงอีกนิดนึง"); the gap rule leaves 6 (meadowC and the clearing
 *  already hold the level's own enemies), so 18 */
const LEVELS = { 1: { perMeadow: 1, everyOther: true }, 2: { perMeadow: 1, everyOther: false }, 3: { perMeadow: 2, everyOther: false } } as const;
/** size = enemies per group; ring = member distance from the group centre (members ~ring * sqrt 3 apart); gap = the least distance
 *  between two group centres, and between a group centre and an enemy the level places; edge = margin inside the meadow circle */
export const GROUP = { size: 3, ring: 1.15, gap: 8, edge: 0.4 } as const;

export interface DenseGroup { name: string; kind: Kind; x: number; z: number; members: { x: number; z: number }[] }

/** where the groups go on this level (pure: reads the level only) */
export function denseLayout(world: World, levelRaw: number): DenseGroup[] {
  const lv = LEVELS[(levelRaw === 2 || levelRaw === 3 ? levelRaw : 1) as 1 | 2 | 3];
  const L = world.level, E = (world as unknown as { E: Record<Kind, { radius: number; maxHp: number }> }).E;
  const taken: { x: number; z: number; r: number }[] = [
    ...L.obstacles.map((o) => ({ x: o.x, z: o.z, r: o.r })), ...L.spawns.map((s) => ({ x: s.x, z: s.z, r: 0.6 })),
    { x: L.start.x, z: L.start.z, r: 6 }, { x: L.spring.x, z: L.spring.z, r: L.spring.r + 1 },
  ];
  const free = (x: number, z: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + 0.25);
  const centres: { x: number; z: number }[] = L.spawns.map((s) => ({ x: s.x, z: s.z }));
  const out: DenseGroup[] = [];
  let made = 0;
  MEADOWS.forEach((id, mi) => {
    const s = L.walkable.find((w) => w.id === id);
    if (!s || s.type !== 'circle' || (lv.everyOther && mi % 2 === 1)) return;
    for (let g = 0; g < lv.perMeadow; g++) {
      // the old mix: one enemy in eight is a thornling, so one group in eight is thornlings
      const kind: Kind = made % 8 === 3 ? 'thornling' : 'puffcap', r = E[kind].radius, base = mi * 1.9 + (g * Math.PI * 2) / lv.perMeadow;
      // candidate centres: the meadow's middle (one group) or a point on the group's own side (two), then rings further out
      const tries: [number, number][] = [];
      for (const f of lv.perMeadow === 1 ? [0, 0.25, 0.45, 0.62] : [0.5, 0.35, 0.62]) for (let k = 0; k < (f === 0 ? 1 : 8); k++) tries.push([f, base + (k * Math.PI) / 4]);
      for (const [f, a] of tries) {
        const cx = s.x + Math.cos(a) * s.r * f, cz = s.z + Math.sin(a) * s.r * f;
        if (centres.some((c) => Math.hypot(c.x - cx, c.z - cz) < GROUP.gap)) continue;
        const members: { x: number; z: number }[] = [];
        for (let k = 0; k < GROUP.size; k++) {
          const ma = base + (k * Math.PI * 2) / GROUP.size;
          const x = +(cx + Math.cos(ma) * GROUP.ring).toFixed(2), z = +(cz + Math.sin(ma) * GROUP.ring).toFixed(2);
          if (Math.hypot(x - s.x, z - s.z) > s.r - r - GROUP.edge || !free(x, z, r)) break;
          members.push({ x, z });
        }
        if (members.length < GROUP.size) continue; // a group is always whole: try the next centre
        for (const m of members) taken.push({ x: m.x, z: m.z, r });
        centres.push({ x: cx, z: cz });
        out.push({ name: `dense-${id}-${g}`, kind, x: +cx.toFixed(2), z: +cz.toFixed(2), members });
        made++;
        break;
      }
    }
  });
  return out;
}

export function addDense(world: World, levelRaw: number): { added: number; groups: number } {
  const E = (world as unknown as { E: Record<Kind, { radius: number; maxHp: number }> }).E, mk = world as unknown as Mk;
  const groups = denseLayout(world, levelRaw);
  for (const g of groups) for (const m of g.members) mk.mkActor(g.kind, m.x, m.z, E[g.kind].radius, E[g.kind].maxHp, g.name);
  return { added: groups.length * GROUP.size, groups: groups.length };
}
