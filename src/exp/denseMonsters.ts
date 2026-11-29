// EXPERIMENT (REQ-015, owner 2026-11-29 "เพิ่มมอนเข้าไปในแมพเยอะๆเป็นกลุ่มๆ ... แม้ในกระทั่งบนหญ้า หลายๆจุดอัดเข้าไป").
// ?dense=1|2|3 on an OFFLINE run adds groups of the two existing enemy kinds on the meadow circles. Off by default.
// Not a ruleset: an online run (server ticket) never gets it, so no recorded result or reward can come from it.
// Every number here (how many groups, where, how many per group, the mix) is a team B placeholder for measuring only;
// team A decides the real ones (ADR-007).
import type { World } from '../../shared/sim/world.ts';

type Kind = 'puffcap' | 'thornling';
interface Mk { mkActor(kind: Kind, x: number, z: number, r: number, hp: number, group: string): unknown }

const MEADOWS = ['meadowS', 'meadowE', 'meadowW', 'meadowC', 'clearing', 'meadowEE', 'meadowSW', 'meadowN'];
// owner 2026-11-29: "เยอะเกินลดลงครึ่งนึง", then "ปรับให้เยอะเปนกลุ่มน้อยลง 2ตัวพอ มันกระจุกเกินไป": many spots, 2 per spot, spread out.
// `groups` = pairs per meadow (8 meadows).
const LEVELS = { 1: { groups: 1, size: 2 }, 2: { groups: 2, size: 2 }, 3: { groups: 3, size: 2 } } as const;

export function addDense(world: World, levelRaw: number): { added: number; groups: number } {
  const lv = LEVELS[(levelRaw === 2 || levelRaw === 3 ? levelRaw : 1) as 1 | 2 | 3];
  const L = world.level, E = (world as unknown as { E: Record<Kind, { radius: number; maxHp: number }> }).E, mk = world as unknown as Mk;
  const taken: { x: number; z: number; r: number }[] = [
    ...L.obstacles.map((o) => ({ x: o.x, z: o.z, r: o.r })), ...L.spawns.map((s) => ({ x: s.x, z: s.z, r: 0.6 })),
    { x: L.start.x, z: L.start.z, r: 6 }, { x: L.spring.x, z: L.spring.z, r: L.spring.r + 1 },
  ];
  const free = (x: number, z: number, r: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.r + r + 0.25);
  let added = 0, groups = 0;
  MEADOWS.forEach((id, mi) => {
    const s = L.walkable.find((w) => w.id === id);
    if (!s || s.type !== 'circle') return;
    const here = lv.groups === 2 ? (mi % 2 === 0 ? 2 : 1) : lv.groups; // owner 2026-11-30 "ปรับลดจำนวนมอนลงอีกนิดนึง": level 2 (the default) = 12 pairs, was 16
    for (let g = 0; g < here; g++) {
      const ga = mi * 1.9 + (g * Math.PI * 2) / here, gr = here === 1 ? 0 : s.r * 0.6;
      const cx = s.x + Math.cos(ga) * gr, cz = s.z + Math.sin(ga) * gr, name = `dense-${id}-${g}`;
      let n = 0;
      for (let k = 0; k < lv.size * 3 && n < lv.size; k++) { // ring of members round the group centre; skip spots on scenery / off the meadow
        const a = ga + k * 2.4, d = k === 0 ? 0 : 2.2 + 0.45 * (k % 3);
        const kind: Kind = n === 0 && (mi + g) % 4 === 0 ? 'thornling' : 'puffcap', def = E[kind];
        const x = +(cx + Math.cos(a) * d).toFixed(2), z = +(cz + Math.sin(a) * d).toFixed(2);
        if (Math.hypot(x - s.x, z - s.z) > s.r - def.radius - 0.4 || !free(x, z, def.radius)) continue;
        mk.mkActor(kind, x, z, def.radius, def.maxHp, name); taken.push({ x, z, r: def.radius }); n++; added++;
      }
      if (n) groups++;
    }
  });
  return { added, groups };
}
