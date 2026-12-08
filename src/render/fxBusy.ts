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

/** DES-045 B9 / B18 (team A review 2026-12-09): at most MAX effect layers on any pixel in every frame, all the VFX batches together.
 *  A coarse grid over the screen (cells of CELL CSS px) counts this frame's layers. A layer (a sprite, one line of a stroke) is a group: its
 *  quads claim every cell their screen boxes touch, once per group (a stroke's segments are one layer, its teal under-line another). The
 *  boxes are larger than the quads, so the grid never counts fewer layers than the real pixels.
 *  Tiers (TIER): a main shape and a hit core always draw and claim; a field / crack line, glow, trace and smoke draw only where every
 *  cell under the quad is still under MAX, claimed in that order (smoke is the first to go, then trace, then glow, DES-045 §7). The
 *  first batch drawn in a frame starts the grid (sync) and runs the `early` hooks, where the fire ult claims its main shapes, so the
 *  player's details drawn before it already leave room for them. Render only: it never reads or writes the sim. */
export const TIER = { shape: 0, core: 1, line: 2, glow: 3, trace: 4, smoke: 5 } as const;
export const fxLayers = {
  CELL: 6, MAX: 4,
  frameNo: -1, gw: 0, gh: 0, W: 0, H: 0,
  cnt: new Uint8Array(0), stamp: new Int32Array(0),
  /** the open group (a stamp in `stamp` marks the cells it already counted) */
  gid: 1,
  /** hooks run once at the start of every frame, after the grid is cleared (the fire ult's main shapes) */
  early: [] as (() => void)[],
  /** QA: layers refused this frame, per tier */
  refused: [0, 0, 0, 0, 0, 0],
  /** start the frame's grid once (the first caller in a frame; `frame` = the renderer's frame number) */
  sync(frame: number, W: number, H: number) {
    if (frame === this.frameNo) return;
    this.frameNo = frame; this.W = W; this.H = H;
    const gw = Math.max(1, Math.ceil(W / this.CELL)), gh = Math.max(1, Math.ceil(H / this.CELL));
    if (gw * gh !== this.cnt.length) { this.cnt = new Uint8Array(gw * gh); this.stamp = new Int32Array(gw * gh); } else this.cnt.fill(0);
    this.gw = gw; this.gh = gh; this.refused.fill(0);
    for (const f of this.early) f();
  },
  /** a new layer */
  group(): number { return ++this.gid; },
  /** one quad (or triangle) of the open group, its screen box in CSS px: a must (`tier` <= core) always claims; anything else claims
   *  only when every cell under the box (not counting this group's own) is under MAX. `gid` = the layer (default: the open group).
   *  Returns whether it may draw */
  take(x0: number, y0: number, x1: number, y1: number, tier: number, gid?: number): boolean {
    if (!(x1 >= 0 && y1 >= 0 && x0 <= this.W && y0 <= this.H)) return true; // off screen: costs no pixel
    const C = this.CELL, gw = this.gw, cx0 = Math.max(0, Math.floor(x0 / C)), cx1 = Math.min(gw - 1, Math.floor(x1 / C)), cy0 = Math.max(0, Math.floor(y0 / C)), cy1 = Math.min(this.gh - 1, Math.floor(y1 / C));
    const g = gid ?? this.gid, cnt = this.cnt, st = this.stamp;
    if (tier > TIER.core) {
      for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) { const i = y * gw + x; if (cnt[i] - (st[i] === g ? 1 : 0) >= this.MAX) { this.refused[tier]++; return false; } }
    }
    for (let y = cy0; y <= cy1; y++) for (let x = cx0; x <= cx1; x++) { const i = y * gw + x; if (st[i] !== g) { st[i] = g; if (cnt[i] < 255) cnt[i]++; } }
    return true;
  },
  /** QA: the most layers the grid counted on one cell this frame */
  most(): number { let m = 0; for (let i = 0; i < this.cnt.length; i++) if (this.cnt[i] > m) m = this.cnt[i]; return m; },
};
