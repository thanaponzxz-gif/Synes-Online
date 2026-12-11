import type { World, SimEvent } from '../../../shared/sim/world';
import { CONE_INNER_R } from '../../../shared/data/tuning';
import type { SceneManifest, WorldView, ViewEvent, EventView } from './types';
/** Copies before freezing: this must never freeze or retain a World-owned object. */
export function immutableCopy<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(immutableCopy)) as T;
  if (value && typeof value === 'object') return Object.freeze(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, immutableCopy(v)]))) as T;
  return value;
}
export function extractView(w: World, runId: string, prev?: WorldView): WorldView {
  const old = new Map(prev?.actors.map(a => [a.id, a]));
  const respawn = w.events.some(e => e.t === 'respawn');
  return immutableCopy({ runId, zoneId: w.level.id, tick: w.tick, playerId: w.player.id,
    actors: w.actors.filter(a => a.alive).map(a => ({ id: a.id, kind: a.kind,
      foot: { x: a.x, z: a.z }, facing: { x: a.fx, z: a.fz }, radius: a.r,
      pose: a.kind === 'player' ? (w.ps.cast ? 'cast' : w.ps.moving ? 'run' : a.state) : a.state,
      poseAge: a.st, hp: a.hp, maxHp: a.maxHp, leader: !!a.lead,
      warp: !old.has(a.id) || (respawn && a.id === w.player.id) || Math.hypot(a.x - (old.get(a.id)?.foot.x ?? a.x), a.z - (old.get(a.id)?.foot.z ?? a.z)) > 3 })),
    telegraphs: w.tele.map(t => ({ id: t.id, owner: t.owner, shape: t.shape, foot: { x: t.x, z: t.z },
      direction: { x: t.dx, z: t.dz }, r: t.r, w: t.w, cos: t.cos, remaining: t.t, total: t.total,
      area: t.area, innerRadius: t.ri ?? 0, coneInner: t.ci ?? CONE_INNER_R,
      red: t.t * 30 <= (t.red ?? 9),
      ...(t.gap ? { gap: { direction: { x: t.gap.dx, z: t.gap.dz }, cos: t.gap.cos } } : {}),
      safe: (t.safe ?? []).map(s => ({ foot: { x: s.x, z: s.z }, r: s.r })), exits: (t.exits ?? []).map(s => ({ x: s.x, z: s.z })) })),
    gates: { ...w.gates }, window: { x0: w.player.x - 8, x1: w.player.x + 8, z0: w.player.z - 8, z1: w.player.z + 8 } });
}
export function extractEvents(events: readonly SimEvent[], runId: string, tick: number): readonly ViewEvent[] {
  const out: ViewEvent[] = [];
  events.forEach((e, ordinal) => {
    let payload: EventView | undefined;
    if (e.t === 'needle-spawn' && e.bolt) payload = { type: 'bolt', phase: 'spawn', id: e.id, foot: { x: e.x, z: e.z } };
    if (e.t === 'needle-move') payload = { type: 'bolt', phase: 'move', id: e.id, foot: { x: e.x, z: e.z } };
    if (e.t === 'needle-despawn' || e.t === 'needle-hit') payload = { type: 'bolt', phase: 'end', id: e.id };
    if (e.t === 'attack-pulse' && e.kind === 'lumen_loom') payload = { type: 'meteor', foot: { x: e.x, z: e.z }, pulse: e.pulseIndex };
    if (payload) out.push({ runId, tick, ordinal, payload });
  });
  return immutableCopy(out);
}
export function extractManifest(w: World): SceneManifest {
  // Visual bridge placed on the existing open trail capsule. Does not add collision or walkability.
  const trail = w.level.paths.find(s => s.type === 'capsule');
  const foot = trail?.type === 'capsule' ? { x: trail.ax, z: trail.az - 2 } : { ...w.level.start };
  return immutableCopy({ schemaVersion: 1, mapId: w.level.id, bounds: { ...w.level.bounds },
    walkable: w.level.walkable.map(s => ({ ...s })), paths: w.level.paths.map(s => ({ ...s })),
    props: w.level.obstacles.map((p, i) => ({ id: 100000 + i, kind: p.kind, foot: { x: p.x, z: p.z }, r: p.r })),
    bridge: { foot, halfWidth: 2.2, halfLength: 1.3 } });
}
