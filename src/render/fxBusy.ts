// DES-045 §7: at most 4 effect layers on one pixel; when they pile up, smoke goes first, then sparks, then glow, never the core or a
// warning. The player-VFX batch (src/seyrin/ninjaFx.ts) draws first in a frame and lists here the screen squares of this frame's hit
// cores (CSS px); the rock burst (rockBurstFx.ts) draws after it and leaves its dust out of those squares. Render only.
export const fxBusy = {
  /** [x0, y0, x1, y1, ...] CSS px of this frame */
  rects: [] as number[],
  clear() { this.rects.length = 0; },
  add(x: number, y: number, r: number) { this.rects.push(x - r, y - r, x + r, y + r); },
  /** ground spots where a rock / ice burst throws its own dust this moment (world x, z, radius m, the last sim tick): another layer's smoke
   *  and ground tear there give way to it (smoke first, §7). rockBurstFx.ts adds them on the step the burst starts, before the frame */
  ground: [] as { x: number; z: number; r: number; until: number }[],
  addGround(x: number, z: number, r: number, until: number) { this.ground.push({ x, z, r, until }); if (this.ground.length > 16) this.ground.shift(); },
  groundNear(x: number, z: number, t: number, pad = 0.5): boolean {
    for (const g of this.ground) if (t <= g.until && Math.hypot(x - g.x, z - g.z) <= g.r + pad) return true;
    return false;
  },
  /** a square of half size r at (x, y) overlaps one of them */
  hits(x: number, y: number, r: number): boolean {
    const R = this.rects;
    for (let i = 0; i < R.length; i += 4) if (x + r > R[i] && x - r < R[i + 2] && y + r > R[i + 1] && y - r < R[i + 3]) return true;
    return false;
  },
};
