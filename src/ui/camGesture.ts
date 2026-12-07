// Owner 2026-11-30: "การปรับมุมกล้องควรกดตรงหน้าจอส่วนที่ว่างแล้วหมุนได้ หรือซูมได้". Team B controls (team A to review):
// one finger / mouse drag on empty screen turns the camera about the player (drag right = look right), two fingers pinch to zoom,
// the mouse wheel zooms. Owner 2026-11-30 "ถ้าคลิกที่หน้าจอเป็นโจมตีได้ไหม": a quick tap or click that does not move = attack (on release,
// so a drag never attacks); the camera reset moved from a double tap (it fought fast attack taps) to a two-finger tap. Empty screen = the game canvas:
// the stick zone and the buttons sit above it and keep their own touches. Only View.camYaw / camZoom change; the sim never sees it.
const TURN = 0.0065; // radians per CSS px of drag
const ZOOM_MIN = 0.7, ZOOM_MAX = 1.45;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

const TAP_PX = 10, TAP_MS = 300;

/** `zoom`: the pinch / wheel range (default 0.7-1.45; the wide camera set uses 0.7-1.3, look.ts WIDE.zoom) */
export function attachCamGestures(el: HTMLElement, cam: { camYaw: number; camZoom: number }, onTap: () => void = () => {}, zoom: readonly [number, number] = [ZOOM_MIN, ZOOM_MAX]) {
  el.style.touchAction = 'none';
  const [zMin, zMax] = zoom;
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0, zoom0 = 1, moved = 0, t0 = 0, most = 0;
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (pts.size === 1) { moved = 0; t0 = performance.now(); most = 1; }
    if (pts.size === 2) { pinch = spread(); zoom0 = cam.camZoom; most = 2; }
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; moved += Math.abs(dx) + Math.abs(e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) {
      const a = cam.camYaw - dx * TURN;
      cam.camYaw = a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
    } else if (pts.size === 2 && pinch > 0) cam.camZoom = clamp(zoom0 * pinch / Math.max(1, spread()), zMin, zMax);
  });
  const end = (e: PointerEvent) => {
    if (!pts.delete(e.pointerId)) return;
    if (pts.size < 2) pinch = 0;
    if (pts.size > 0 || e.type !== 'pointerup') return;
    const quick = performance.now() - t0 < TAP_MS && moved < TAP_PX * most;
    if (quick && most === 1) onTap(); // one still finger / click = attack
    else if (quick && most === 2) { cam.camYaw = 0; cam.camZoom = 1; } // two still fingers = the designed framing back
  };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.camZoom = clamp(cam.camZoom * Math.exp(e.deltaY * 0.0012), zMin, zMax); }, { passive: false });
}
