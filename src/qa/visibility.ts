// Copied from lane/codex-qa-1 (ring check); DES-047 lane adds the damage-number elements (the painted spans #floaters .fl-num > .fl-o / .fl-st > .fl-s) to the covers.
import { Box3, Mesh, Raycaster, Vector2, Vector3, type Camera, type Material, type Object3D, type Scene } from 'three';

export type Rect = { l: number; t: number; r: number; b: number };
export const overlaps = (a: Rect, b: Rect) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
export const pointInside = (r: Rect, x: number, y: number) => x >= r.l && x <= r.r && y >= r.t && y <= r.b;
export function shown(o: Object3D): boolean { for (let p: Object3D | null = o; p; p = p.parent) if (!p.visible) return false; return true; }
export function label(o: Object3D): string {
  for (let p: Object3D | null = o; p; p = p.parent) if (p.name) return p.name;
  return `${o.type}#${o.id}`;
}
export function materials(o: Mesh): Material[] { return Array.isArray(o.material) ? o.material : [o.material]; }
export const seeThrough = (opacity: number) => opacity <= .4;
export function groupOrder(o: Object3D): number {
  for (let p = o.parent; p; p = p.parent) if (p.type === 'Group') return p.renderOrder;
  return 0;
}

/** Scene-graph oracle, sampled on demand only. Transparent objects at <=40% satisfy the fade rule.
 * It is a geometry/fade check, not an image-quality metric. Occlusion points are returned for evidence.
 */
export function checkVisibility(scene: Scene, camera: Camera, player: Object3D, rings: Mesh[],
  width: number, height: number, faded: (mesh: Mesh, point: Vector3, instance?: number) => boolean, ignoredPlayer: Object3D[] = []) {
  scene.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const meshes: Mesh[] = [];
  scene.traverse(o => { if ((o as Mesh).isMesh && shown(o)) meshes.push(o as Mesh); });
  const ray = new Raycaster(), v = new Vector3(), ndc = new Vector2();
  const failures: { target: string; object: string; reason: string; x?: number; y?: number }[] = [];
  const controls = [...document.querySelectorAll<HTMLElement>('#hud button, #top-right button, #stick-base, .act, #floaters .fl-num > .fl-o, #floaters .fl-st > .fl-s')].map(el => {
    const b = el.getBoundingClientRect(); let alpha = 1, visible = true;
    for (let p: HTMLElement | null = el; p; p = p.parentElement) {
      const css = getComputedStyle(p); alpha *= Number(css.opacity);
      if (css.display === 'none' || css.visibility === 'hidden') visible = false;
    }
    // The game's seethru style deliberately preserves icons while clearing the button background.
    const css = getComputedStyle(el), before = getComputedStyle(el, '::before');
    const bgAlpha = (s: string) => s === 'transparent' ? 0 : s.startsWith('rgba') ? Number(s.match(/[\d.]+(?=\s*\)$)/)?.[0] ?? 1) : 1;
    const clear = el.classList.contains('seethru') && bgAlpha(css.backgroundColor) <= .4 && (before.content === 'none' || Number(before.opacity) <= .4);
    return { name: el.id || el.className, rect: { l: b.left, r: b.right, t: b.top, b: b.bottom }, visible: visible && b.width > 0 && b.height > 0 && alpha > .05, clear: clear || alpha <= .4 };
  });
  const hud = (target: string, x: number, y: number) => {
    for (const c of controls) if (c.visible && !c.clear && pointInside(c.rect, x, y)) failures.push({ target, object: `HUD:${c.name}`, reason: 'opaque-control', x, y });
  };
  const project = (p: Vector3) => { v.copy(p).project(camera); return { x: (v.x + 1) * width / 2, y: (1 - v.y) * height / 2, visible: Math.abs(v.x) <= 1 && Math.abs(v.y) <= 1 && Math.abs(v.z) <= 1 }; };
  const ringPoints: { ring: Mesh; points: Vector3[] }[] = [];
  for (const ring of rings) {
    if (!shown(ring)) continue;
    const target = `ring:${label(ring)}`;
    for (const mat of materials(ring)) if (ring.renderOrder !== 10 || mat.depthTest || !mat.transparent) failures.push({ target, object: label(ring), reason: 'warning-layer-contract' });
    // Ray/triangle hits in the warning plane are filtered by its shader shape (including gaps/safe islands).
    const points: Vector3[] = [];
    const box = new Box3().setFromObject(ring), corners = [];
    for (let i = 0; i < 8; i++) corners.push(project(new Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)));
    const l = Math.max(0, Math.min(...corners.map(p => p.x))), r = Math.min(width, Math.max(...corners.map(p => p.x)));
    const t = Math.max(0, Math.min(...corners.map(p => p.y))), b = Math.min(height, Math.max(...corners.map(p => p.y)));
    for (let y = t; y <= b; y += 6) for (let x = l; x <= r; x += 6) {
      ndc.set(x / width * 2 - 1, 1 - y / height * 2); ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObject(ring, false)[0]; if (!hit?.uv) continue;
      const u = (ring.material as any).uniforms;
      if (!warningPoint(u, hit.uv.x, hit.uv.y)) continue;
      hud(target, x, y); points.push(hit.point.clone());
    }
    ringPoints.push({ ring, points });
  }
  // Sample the actual player triangles, rather than counting empty space in its screen rectangle.
  const playerMeshes = meshes.filter(m => {
    for (let p: Object3D | null = m; p; p = p.parent) { if (ignoredPlayer.includes(p)) return false; if (p === player) return true; }
    return false;
  });
  const body = new Box3(), projected: { x: number; y: number; visible: boolean }[] = [];
  for (const mesh of playerMeshes) body.union(new Box3().setFromObject(mesh));
  if (body.isEmpty()) return { rings: rings.length, ringSamples: ringPoints.reduce((n, p) => n + p.points.length, 0), playerSamples: 0, failures };
  for (let i = 0; i < 8; i++) projected.push(project(new Vector3(i & 1 ? body.max.x : body.min.x, i & 2 ? body.max.y : body.min.y, i & 4 ? body.max.z : body.min.z)));
  const rect = { l: Math.min(...projected.map(p => p.x)), r: Math.max(...projected.map(p => p.x)), t: Math.min(...projected.map(p => p.y)), b: Math.max(...projected.map(p => p.y)) };
  let playerSamples = 0;
  for (let iy = 0; iy < 7; iy++) for (let ix = 0; ix < 5; ix++) {
    const x = rect.l + (ix + .5) * (rect.r - rect.l) / 5, y = rect.t + (iy + .5) * (rect.b - rect.t) / 7;
    if (x < 0 || y < 0 || x > width || y > height) continue;
    ndc.set(x / width * 2 - 1, 1 - y / height * 2); ray.setFromCamera(ndc, camera);
    const own = ray.intersectObjects(playerMeshes, false)[0]; if (!own) continue;
    playerSamples++; hud('player', x, y);
    for (const hit of ray.intersectObjects(meshes, false)) {
      if (hit.distance >= own.distance - .03) break;
      let ancestor: Object3D | null = hit.object; while (ancestor && ancestor !== player) ancestor = ancestor.parent;
      if (ancestor || rings.includes(hit.object as Mesh)) continue;
      const m = hit.object as Mesh, mat = materials(m)[hit.face?.materialIndex ?? 0] ?? materials(m)[0];
      if (!mat.visible || (mat.transparent && seeThrough(mat.opacity)) || faded(m, hit.point, hit.instanceId)) continue;
      // Additive effects do not count as solid props.
      if (mat.transparent && mat.blending !== 1) continue;
      failures.push({ target: 'player', object: label(m) + (hit.instanceId === undefined ? '' : `[${hit.instanceId}]`), reason: 'unfaded-geometry', x, y }); break;
    }
  }
  // A transparent prop can cover warnings only in a later render group/order. Opaque objects always precede them.
  for (const { ring, points } of ringPoints) for (const p of points.filter((_, i) => i % 12 === 0)) {
    const screen = project(p); ndc.set(screen.x / width * 2 - 1, 1 - screen.y / height * 2); ray.setFromCamera(ndc, camera);
    const depthBlocked = materials(ring).some(mat => mat.depthTest);
    for (const hit of ray.intersectObjects(meshes.filter(m => m !== ring && (depthBlocked || groupOrder(m) > groupOrder(ring) || (groupOrder(m) === groupOrder(ring) && m.renderOrder > ring.renderOrder))), false)) {
      if (hit.distance > ray.ray.origin.distanceTo(p) + .03) continue;
      const m = hit.object as Mesh;
      if (materials(m).some(mat => mat.visible && ((!mat.transparent && depthBlocked && mat.depthWrite) || (mat.transparent && !seeThrough(mat.opacity)))) && !faded(m, hit.point, hit.instanceId)) failures.push({ target: `ring:${label(ring)}`, object: label(m), reason: depthBlocked ? 'warning-depth-occluder' : 'later-transparent-geometry', x: screen.x, y: screen.y });
    }
  }
  const unique = [...new Map(failures.map(f => [`${f.target}/${f.object}/${f.reason}`, f])).values()];
  return { rings: rings.length, ringSamples: ringPoints.reduce((n, p) => n + p.points.length, 0), playerSamples, failures: unique };
}

/** Mirrors only the shader's discard footprint, not the sim or ButtonFade implementation. */
export function warningPoint(u: any, x: number, y: number): boolean {
  if (!u) return true;
  const shape = u.uShape.value, px = x * 2 - 1, py = y * 2 - 1, d = Math.hypot(px, py);
  if (shape < 2 || shape > 2.5) {
    if (d > 1) return false;
    if (shape > 2.5 && shape < 3.5) {
      if (d < u.uInner.value) return false;
      if (u.uCos.value < 1 && (px * u.uGap.value.x + py * u.uGap.value.y) / Math.max(d, .001) >= u.uCos.value) return false;
    } else if (shape > .5 && shape < 1.5 && d > u.uInner.value && py / Math.max(d, .001) < u.uCos.value) return false;
    if (shape > 3.5) for (let i = 0; i < u.uSafeN.value; i++) { const s = u.uSafe.value[i]; if (Math.hypot(px - s.x, py - s.y) < s.z) return false; }
  }
  return true;
}
