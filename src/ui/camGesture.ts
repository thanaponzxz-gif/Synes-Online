// Owner 2026-11-30: "การปรับมุมกล้องควรกดตรงหน้าจอส่วนที่ว่างแล้วหมุนได้ หรือซูมได้". Team B controls (team A to review):
// one finger / mouse drag on empty screen turns the camera about the player (drag right = look right), two fingers pinch to zoom,
// the mouse wheel zooms, a quick double tap on empty screen puts the designed framing back. Empty screen = the game canvas:
// the stick zone and the buttons sit above it and keep their own touches. Only View.camYaw / camZoom change; the sim never sees it.
const TURN = 0.0065; // radians per CSS px of drag
const ZOOM_MIN = 0.7, ZOOM_MAX = 1.45;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function attachCamGestures(el: HTMLElement, cam: { camYaw: number; camZoom: number }) {
  el.style.touchAction = 'none';
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0, zoom0 = 1, lastTap = 0, moved = 0;
  const spread = () => { const [a, b] = [...pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { el.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (pts.size === 2) { pinch = spread(); zoom0 = cam.camZoom; }
    if (pts.size === 1) {
      const now = performance.now();
      if (now - lastTap < 300 && moved < 12) { cam.camYaw = 0; cam.camZoom = 1; lastTap = 0; } else lastTap = now;
      moved = 0;
    }
  });
  el.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; moved += Math.abs(dx) + Math.abs(e.clientY - p.y);
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) {
      const a = cam.camYaw - dx * TURN;
      cam.camYaw = a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;
    } else if (pts.size === 2 && pinch > 0) cam.camZoom = clamp(zoom0 * pinch / Math.max(1, spread()), ZOOM_MIN, ZOOM_MAX);
  });
  const end = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; };
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(t, end);
  el.addEventListener('wheel', (e) => { e.preventDefault(); cam.camZoom = clamp(cam.camZoom * Math.exp(e.deltaY * 0.0012), ZOOM_MIN, ZOOM_MAX); }, { passive: false });
}
