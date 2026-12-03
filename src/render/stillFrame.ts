// Owner 2026-12-04 "แลค และเล่นจบด่าน1เครื่องร้อน" (docs/qa/perf-stage1/README.md, set A1). While the game is paused the sim is
// stopped and every clock of the view gets dt 0, so each frame would draw the same picture 60 times a second. Draw it once; draw
// again only when the canvas size changes (rotate, resize, pixel ratio) or something calls invalidate() (quality change, context
// restored). The canvas keeps showing the last frame it drew. Picture unchanged; the GPU and CPU rest while the pause menu is open.
export class StillFrame {
  private drawn = false; private key = '';
  /** once per animation frame: `still` = nothing on screen can move this frame; `key` = the canvas size. True = draw this frame. */
  shouldDraw(still: boolean, key: string): boolean {
    if (!still) { this.drawn = false; return true; }
    if (this.drawn && key === this.key) return false;
    this.drawn = true; this.key = key;
    return true;
  }
  /** the scene changed while still (a rebuilt level, a new quality tier): draw it once more */
  invalidate() { this.drawn = false; }
}
