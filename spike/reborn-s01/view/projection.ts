import type { ActorView, Bounds, CameraFrame, CssPoint, CssRect, Ground, WorldView } from './types';
export const Q = 0.65, V = 0.76;
export const ZOOM = { wide: 40, close: 60 } as const;
export function project(p: Ground, c: CameraFrame, heightM = 0): CssPoint {
  return { x: c.origin.x + c.k * (p.x - c.center.x), y: c.origin.y + c.k * (Q * (p.z - c.center.z) - V * heightM) };
}
export function groundAt(p: CssPoint, c: CameraFrame): Ground {
  return { x: c.center.x + (p.x - c.origin.x) / c.k, z: c.center.z + (p.y - c.origin.y) / (c.k * Q) };
}
export function touchGround(client: CssPoint, canvas: Pick<CssRect, 'left' | 'top'>, c: CameraFrame): Ground {
  return groundAt({ x: client.x - canvas.left, y: client.y - canvas.top }, c);
}
/** Fits immediately, including zero-span axes. No DPR enters the transform. */
export function dangerFit(requested: number, b: Bounds, safe: CssRect, padding = 12): CameraFrame {
  const w = Math.max(1, safe.width - 2 * padding), h = Math.max(1, safe.height - 2 * padding);
  const dx = b.x1 - b.x0, dz = b.z1 - b.z0;
  const k = Math.max(0.001, Math.min(requested, dx > 0 ? w / dx : Infinity, dz > 0 ? h / (Q * dz) : Infinity));
  return { k, center: { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 },
    origin: { x: safe.left + safe.width / 2, y: safe.top + safe.height / 2 }, safe };
}
/** Zoom out immediately to protect the first warning frame; recover zoom over ~0.35s. */
export function recoverZoom(previous: CameraFrame | undefined, target: CameraFrame, dt: number): CameraFrame {
  if (!previous || target.k <= previous.k) return target;
  return { ...target, k: previous.k + (target.k - previous.k) * (1 - Math.exp(-Math.max(0, dt) / 0.35)) };
}
/** Include the full 16m sample, visible threats, safe discs, and a player-radius escape margin. */
export function cameraBounds(view: WorldView): Bounds {
  const b = { ...view.window };
  for (const t of view.telegraphs) {
    if (Math.abs(t.foot.x - (b.x0 + b.x1) / 2) > 8 + t.r || Math.abs(t.foot.z - (b.z0 + b.z1) / 2) > 8 + t.r) continue;
    const r = t.r + 1;
    b.x0 = Math.min(b.x0, t.foot.x - r); b.x1 = Math.max(b.x1, t.foot.x + r);
    b.z0 = Math.min(b.z0, t.foot.z - r); b.z1 = Math.max(b.z1, t.foot.z + r);
    for (const s of t.safe) {
      b.x0 = Math.min(b.x0, s.foot.x - s.r); b.x1 = Math.max(b.x1, s.foot.x + s.r);
      b.z0 = Math.min(b.z0, s.foot.z - s.r); b.z1 = Math.max(b.z1, s.foot.z + s.r);
    }
  }
  return b;
}
export type SortKey = Readonly<{ groundBand: number; footZ: number; tieOrder: number; stableId: number }>;
export function stableYSort<T extends SortKey>(items: readonly T[]): T[] {
  return items.map((value, index) => ({ value, index })).sort((a, b) =>
    a.value.groundBand - b.value.groundBand || a.value.footZ - b.value.footZ ||
    a.value.tieOrder - b.value.tieOrder || a.value.stableId - b.value.stableId || a.index - b.index).map(x => x.value);
}
export function actorPose(prev: ActorView | undefined, curr: ActorView, alpha: number): ActorView {
  if (!prev || curr.warp) return curr;
  const a = Math.min(1, Math.max(0, alpha));
  return { ...curr, foot: { x: prev.foot.x + (curr.foot.x - prev.foot.x) * a, z: prev.foot.z + (curr.foot.z - prev.foot.z) * a } };
}
