// Owner 2026-12-04 "ทำทั้งสองอย่าง": a fullscreen on / off switch in the pause menu. Shown only where a page can really go fullscreen
// (Android Chrome, desktop browsers). iPhone Safari and iPhone Chrome cannot put a page in fullscreen (only videos), so there the row
// stays hidden and the way in is the home-screen web app (index.html + public/manifest.webmanifest). Also hidden when the game already
// runs as that web app (no browser bars to hide).
export interface FsDoc {
  fullscreenEnabled?: boolean;
  fullscreenElement?: unknown;
  documentElement: { requestFullscreen?: (opt?: { navigationUI?: 'hide' | 'show' | 'auto' }) => Promise<void> };
  exitFullscreen?: () => Promise<void>;
}
export type HeldOrientation = 'landscape' | 'portrait';
export interface FsOrientation { lock?: (o: HeldOrientation) => Promise<void> }

/** `standalone` = running from the home screen (display-mode standalone / fullscreen, or iOS navigator.standalone) */
export function fullscreenState(d: FsDoc, standalone: boolean): { show: boolean; on: boolean } {
  const can = typeof d.documentElement.requestFullscreen === 'function' && d.fullscreenEnabled !== false;
  return { show: can && !standalone, on: !!d.fullscreenElement };
}

/** on -> off, off -> on, locked to `held` (portrait play, owner 2026-12-04: the way the phone is held when fullscreen starts, so a tilt
 *  mid-fight does not flip the layout; leaving fullscreen frees it again). Never throws: a browser may refuse either step. */
export async function toggleFullscreen(d: FsDoc, orientation: FsOrientation | undefined, held: HeldOrientation = 'landscape'): Promise<void> {
  try {
    if (d.fullscreenElement) { await d.exitFullscreen?.(); return; }
    await d.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
  } catch { return; /* refused (no user gesture, blocked in an in-app browser) */ }
  try { await orientation?.lock?.(held); } catch { /* unsupported (desktop) */ }
}

/** running as a home-screen web app */
export const isStandalone = (): boolean =>
  matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

/** how the screen is held now: taller than wide = portrait */
export const heldOrientation = (w = innerWidth, h = innerHeight): HeldOrientation => (h > w ? 'portrait' : 'landscape');
