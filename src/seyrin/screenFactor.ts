// The screen factor S of DES-008, shared by the player VFX, the camera impulse and the REVIEW label of `ninja-roam-1`
// (DES-007 answers round 2, item 5): the CSS viewport without the safe-area insets, not the window. No HUD is subtracted and the
// device pixel ratio is not used. The same probe and the same formula as the damage numbers (src/ui/floaters.ts).
export interface Insets { l: number; r: number; t: number; b: number }
export function screenS(viewportW: number, viewportH: number, inset: Insets): number {
  const s = Math.min((viewportW - inset.l - inset.r) / 844, (viewportH - inset.t - inset.b) / 390);
  return Math.min(1.25, Math.max(0.85, s));
}

/** S of this page now; measured again after a resize, a turn of the screen or a change of the safe area */
export function liveScreenS(): () => number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
  document.body.appendChild(probe);
  let S = 1, dirty = true;
  const mark = () => { dirty = true; };
  addEventListener('resize', mark); addEventListener('orientationchange', mark);
  try { new ResizeObserver(mark).observe(probe); } catch { /* old browser: resize is enough */ }
  return () => {
    if (dirty) {
      dirty = false;
      const cs = getComputedStyle(probe), px = (v: string) => parseFloat(v) || 0;
      S = screenS(innerWidth, innerHeight, { l: px(cs.paddingLeft), r: px(cs.paddingRight), t: px(cs.paddingTop), b: px(cs.paddingBottom) });
    }
    return S;
  };
}
