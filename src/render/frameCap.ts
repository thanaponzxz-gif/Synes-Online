// Owner 2026-12-04 "Low + 30fps on phones" (after "เล่นไปสักพัก มีกระตุก และเครื่องร้อน"): on a phone the page draws at most 30 frames
// a second. The sim already steps at 30 Hz (shared/), so every drawn frame still shows a new tick; only the in-between interpolated
// frames go, which roughly halves the GPU and main-thread work per second. A switch in the pause menu turns it off (60 again).
// docs/qa/perf-stage1/README.md "รอบ 2".

export const PHONE_FPS = 30;
const KEY = 'synes.fps30';

/** whether the 30 fps cap is on: `?fps=60` / `?fps=30` win (QA), then the player's saved choice, then on for phones / tablets */
export function capOn(h: { mobile: boolean; q?: string | null; saved?: string | null }): boolean {
  if (h.q === '60') return false;
  if (h.q === '30') return true;
  if (h.saved === '1') return true;
  if (h.saved === '0') return false;
  return h.mobile;
}
export const loadCapSaved = (): string | null => { try { return localStorage.getItem(KEY); } catch { return null; } };
export const saveCap = (on: boolean): void => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* storage blocked */ } };

/** Lets through at most `fps` animation frames a second (0 = all). On a 60 Hz screen that is every other frame, on 120 Hz every
 *  fourth, on a screen already at 30 Hz every frame. A skipped frame must do nothing, so the next drawn frame's dt covers it. */
export class FrameCap {
  private last = -Infinity;
  fps: number;
  constructor(fps: number) { this.fps = fps; }
  allow(now: number): boolean {
    if (!this.fps) return true;
    const period = 1000 / this.fps, elapsed = now - this.last;
    if (elapsed < period - 4) return false; // 4 ms slack: a frame that arrives a little early still counts
    // keep the cadence on the frame grid; after a gap (paused tab, a long hitch) start again from now
    this.last = elapsed > period * 2 ? now : this.last + period;
    return true;
  }
}
