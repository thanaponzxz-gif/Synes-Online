import { actorPose, project, Q, stableYSort, V } from '../view/projection';
import { inShape, telegraphContours, triangulate } from '../view/geometry';
import type { ActorView, CameraFrame, CssPoint, CssRect, Ground, SceneManifest, Tier, WorldView } from '../view/types';
import type { Art } from './art';
export type SpriteItem = { kind: 'sprite'; layer: number; art: Art; x: number; y: number; w: number; h: number; alpha: number; additive: boolean };
export type MeshItem = { kind: 'mesh'; layer: number; points: number[]; color: number; alpha: number };
export type DrawItem = SpriteItem | MeshItem;
export type RenderOptions = { extra: number; footprints: boolean };
export type Effects = { bolts: ReadonlyMap<number, Ground>; meteors: readonly { foot: Ground; tick: number; pulse: number }[] };
export type SceneFrame = { items: DrawItem[]; rects: Map<number, CssRect>; quads: number; triangles: number };
const overlaps = (a: CssRect, b: CssRect) => a.left < b.left + b.width && a.left + a.width > b.left && a.top < b.top + b.height && a.top + a.height > b.top;
export function buildScene(manifest: SceneManifest, prev: WorldView, curr: WorldView, alpha: number, camera: CameraFrame,
  _tier: Tier, options: RenderOptions, effects: Effects): SceneFrame {
  const items: DrawItem[] = [], rects = new Map<number, CssRect>();
  const sprite = (art: Art, foot: Ground, widthM: number, heightM: number, layer: number, opacity = 1, elevation = 0, additive = false, ground = false): CssRect => {
    const p = project(foot, camera, elevation), w = widthM * camera.k, h = heightM * camera.k * (ground ? Q : V);
    const box = { left: p.x - w / 2, top: p.y - (ground ? h / 2 : h), width: w, height: h };
    items.push({ kind: 'sprite', layer, art, x: box.left, y: box.top, w, h, alpha: opacity, additive }); return box;
  };
  const mesh = (points: readonly Ground[], color: number, opacity: number, layer: number) => {
    if (!points.length) return;
    items.push({ kind: 'mesh', layer, color, alpha: opacity, points: points.flatMap(p => { const s = project(p, camera); return [s.x, s.y]; }) });
  };
  const stroke = (contour: readonly Ground[], color: number, px: number, layer: number, opacity = 1, closed = true) => {
    const pts: number[] = [];
    for (let i = 0; i < contour.length - (closed ? 0 : 1); i++) {
      const a = project(contour[i], camera), b = project(contour[(i + 1) % contour.length], camera);
      const d = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / d * px / 2, ny = (b.x - a.x) / d * px / 2;
      pts.push(a.x + nx, a.y + ny, b.x + nx, b.y + ny, a.x - nx, a.y - ny,
        a.x - nx, a.y - ny, b.x + nx, b.y + ny, b.x - nx, b.y - ny);
    }
    if (pts.length) items.push({ kind: 'mesh', layer, points: pts, color, alpha: opacity });
  };
  const circle = (foot: Ground, r: number, color: number, layer: number) => stroke(Array.from({ length: 64 }, (_, i) => ({ x: foot.x + r * Math.cos(i * Math.PI / 32), z: foot.z + r * Math.sin(i * Math.PI / 32) })), color, 1.5, layer);
  const b = curr.window;
  const visible = (p: Ground, margin = 2) => p.x >= b.x0 - margin && p.x <= b.x1 + margin && p.z >= b.z0 - margin && p.z <= b.z1 + margin;
  // A 16x16m player-centred sample, not a new map. Tile edges extend at most one metre.
  for (let z = Math.floor(b.z0); z < Math.ceil(b.z1); z++) for (let x = Math.floor(b.x0); x < Math.ceil(b.x1); x++) {
    const foot = { x: x + 0.5, z: z + 0.5 };
    const walk = manifest.walkable.some(s => (!s.gate || curr.gates[s.gate]) && inShape(s, foot));
    const path = manifest.paths.some(s => (!s.gate || curr.gates[s.gate]) && inShape(s, foot));
    sprite(walk && path ? 'path' : 'ground', foot, 1.015, 1.015, 0, walk ? 1 : 0.45, 0, false, true);
  }
  // A visual stream with a deck over the existing walkable trail. No simulation shapes are changed.
  const bridge = manifest.bridge;
  if (visible(bridge.foot, 8)) {
    for (let x = Math.floor(b.x0); x <= Math.ceil(b.x1); x++) sprite('water', { x: x + 0.5, z: bridge.foot.z }, 1.015, bridge.halfLength * 2, 0, 1, 0, false, true);
    sprite('bridge', bridge.foot, bridge.halfWidth * 2, bridge.halfLength * 2 + 0.4, 0, 1, 0, false, true);
  }
  const old = new Map(prev.actors.map(a => [a.id, a]));
  const actors = curr.actors.filter(a => visible(a.foot)).map(a => actorPose(old.get(a.id), a, alpha));
  const player = actors.find(a => a.id === curr.playerId);
  for (const a of actors) sprite('shadow', a.foot, a.radius * 2.8, a.radius * 1.8, 1, 0.35, 0, false, true);
  type QueueItem = { groundBand: number; footZ: number; tieOrder: number; stableId: number; actor?: ActorView; prop?: SceneManifest['props'][number]; rail?: Ground };
  const queue: QueueItem[] = actors.map(a => ({ groundBand: 0, footZ: a.foot.z, tieOrder: 1, stableId: a.id, actor: a }));
  for (const p of manifest.props) if (p.kind !== 'water' && visible(p.foot, 3)) queue.push({ groundBand: 0, footZ: p.foot.z, tieOrder: 0, stableId: p.id, prop: p });
  if (visible(bridge.foot, 8)) for (const sign of [-1, 1]) for (let z = -bridge.halfLength; z < bridge.halfLength; z += 0.65) {
    const rail = { x: bridge.foot.x + sign * bridge.halfWidth, z: bridge.foot.z + z };
    queue.push({ groundBand: 0, footZ: rail.z, tieOrder: 0, stableId: 200000 + queue.length, rail });
  }
  const canopies: { foot: Ground; r: number; rect: CssRect }[] = [];
  for (const entry of stableYSort(queue)) {
    if (entry.actor) {
      const a = entry.actor, h = a.kind === 'player' ? 1.7 : a.leader ? 1.9 : Math.max(1.05, a.radius * 2);
      const rect = sprite(a.kind === 'player' ? 'hero' : a.leader ? 'leader' : 'mob', a.foot, h * 0.85, h, 2);
      rects.set(a.id, rect);
    } else if (entry.rail) sprite('trunk', entry.rail, 0.18, 0.55, 2);
    else if (entry.prop) {
      const p = entry.prop;
      if (p.kind === 'tree') {
        sprite('trunk', p.foot, p.r * 2, 1.8, 2);
        const top = project(p.foot, camera, 1), width = p.r * 6 * camera.k, height = 2.5 * camera.k * V;
        canopies.push({ foot: p.foot, r: p.r, rect: { left: top.x - width / 2, top: top.y - height, width, height } });
      } else sprite('rock', p.foot, Math.max(0.6, p.r * 2), Math.max(0.6, p.r * 1.6), 2);
    }
  }
  const playerRect = player && rects.get(player.id);
  for (const c of canopies) {
    const fade = player && playerRect && player.foot.z < c.foot.z && overlaps(playerRect, c.rect);
    sprite('canopy', c.foot, c.r * 6, 2.5, 3, fade ? 0.22 : 1, 1);
  }
  const extra = Math.floor(options.extra);
  for (let i = 0; i < extra; i++) {
    // Fixed layout, no RNG and no impact on sim. Decorative alpha never exceeds 0.25.
    const p = { x: b.x0 + ((i * 73 % 997) / 997) * 16, z: b.z0 + ((i * 137 % 991) / 991) * 16 };
    sprite('leaf', p, 0.12, 0.25, 4, 0.2, 0.2 + (i % 7) * 0.08);
  }
  const vfx = (art: 'bolt' | 'meteor', foot: Ground, size: number, elevation: number) => {
    // Normal core + small additive halo; no fullscreen glow. Total decorative alpha <=0.25.
    sprite(art, foot, size, size, 4, 0.18, elevation);
    sprite('halo', foot, size * 1.3, size * 1.3, 4, 0.07, elevation, true);
  };
  for (const foot of effects.bolts.values()) if (visible(foot)) vfx('bolt', foot, 0.7, 0.65);
  for (const m of effects.meteors) if (visible(m.foot)) {
    const age = (curr.tick - m.tick + alpha) / 30;
    for (let i = 0; i < 3; i++) vfx('meteor', { x: m.foot.x + (i - 1) * 0.6, z: m.foot.z + (i % 2) * 0.5 }, 1.1, Math.max(0.1, 2 - age * 5));
  }
  // Footprint overlay belongs below warnings; warning geometry always comes from curr, not interpolation.
  if (options.footprints) {
    for (const a of curr.actors) if (visible(a.foot)) circle(a.foot, a.radius, 0xc9ffff, 4);
    for (const p of manifest.props) if (visible(p.foot)) circle(p.foot, p.r, 0xe4c4ff, 4);
  }
  for (const t of curr.telegraphs) {
    if (!visible(t.foot, t.r)) continue;
    const contours = telegraphContours(t), color = t.red ? 0xff3355 : 0xff7a1a;
    mesh(triangulate(contours), color, 0.19, 5);
    // Fixed-quality high-contrast double rim plus dashed inner accent distinguishes danger in greyscale.
    for (const contour of contours) { stroke(contour, 0x101724, 6, 5); stroke(contour, color, 3, 5); }
    const outer = contours[0];
    for (let i = 0; i < outer.length - 1; i += 4) stroke([outer[i], outer[i + 1]], 0xfff8df, 1.2, 5, 1, false);
  }
  // Conservatively cap the SUM of decorative sprite alpha over each actor rectangle.
  // This is a rectangle budget, not a per-pixel mask, and never touches Layer 5.
  const coverage = new Map<number, number>();
  for (const item of items) if (item.kind === 'sprite' && item.layer === 4) {
    const box = { left: item.x, top: item.y, width: item.w, height: item.h };
    const hit = [...rects].filter(([, rect]) => overlaps(box, rect)).map(([id]) => id);
    for (const id of hit) item.alpha = Math.min(item.alpha, Math.max(0, 0.25 - (coverage.get(id) ?? 0)));
    for (const id of hit) coverage.set(id, (coverage.get(id) ?? 0) + item.alpha);
  }
  // Stable sort retains the shared actor/prop ordering within each layer.
  items.sort((a, b) => a.layer - b.layer);
  const quads = items.filter(i => i.kind === 'sprite').length;
  return { items, rects, quads, triangles: quads * 2 + items.reduce((n, i) => n + (i.kind === 'mesh' ? i.points.length / 6 : 0), 0) };
}
