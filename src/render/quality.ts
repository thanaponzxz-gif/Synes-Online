// Quality tiers + adaptive resolution. Player can force a tier in Settings; "auto" adapts to measured FPS.
export type Tier = 'low' | 'medium' | 'high';
export type QualityPref = 'auto' | Tier;

/** glow: DES-004 crystal halos (1 draw call) · rays: warm light shafts (1 draw call, large overdraw; off on low).
 *  `?glow=0` / `?rays=0` turn either off on any tier, `?atmos=0` turns off the whole DES-004 step-1 arena atmosphere. */
export interface QualitySettings { tier: Tier; maxPixelRatio: number; shadows: boolean; decoDensity: number; groundRes: number; particles: number; glow: boolean; rays: boolean; }

export const TIERS: Record<Tier, QualitySettings> = {
  low: { tier: 'low', maxPixelRatio: 1, shadows: false, decoDensity: 0.45, groundRes: 512, particles: 90, glow: true, rays: false },
  medium: { tier: 'medium', maxPixelRatio: 1.5, shadows: false, decoDensity: 0.8, groundRes: 1024, particles: 160, glow: true, rays: true },
  high: { tier: 'high', maxPixelRatio: 2, shadows: true, decoDensity: 1, groundRes: 1024, particles: 220, glow: true, rays: true },
};

const KEY = 'synes.quality';
export function loadPref(): QualityPref {
  try { const v = localStorage.getItem(KEY) as QualityPref | null; if (v && ['auto', 'low', 'medium', 'high'].includes(v)) return v; } catch { /* storage blocked */ }
  return 'auto';
}
export function savePref(p: QualityPref) { try { localStorage.setItem(KEY, p); } catch { /* ignore */ } }

/** The "auto" tier from device hints (pure). Owner 2026-12-04 "Low + 30fps on phones": every phone / tablet starts at Low (no sun
 *  shadows, no bloom / grade pass, fewer props), whatever its memory or cores; the player can still pick Medium / High in the menu. */
export function pickTier(h: { mobile: boolean; cores: number; q?: string | null }): Tier {
  if (h.q === 'low' || h.q === 'medium' || h.q === 'high') return h.q;
  if (h.mobile) return 'low';
  return h.cores >= 8 ? 'high' : 'medium';
}
/** Initial guess from device hints; refined at runtime by AdaptiveResolution. */
export function guessTier(): Tier {
  return pickTier({ mobile: matchMedia('(pointer: coarse)').matches, cores: navigator.hardwareConcurrency || 4, q: new URLSearchParams(location.search).get('q') });
}

/** Lowers/raises render scale to hold the target frame rate (60, or 30 under the phone frame cap). Returns a new pixel ratio when it
 *  changes. Lowers under 75% of the target (45 / 22.5 fps), raises after 3 windows within 2 fps of it (58 / 28). */
export class AdaptiveResolution {
  private frames = 0; private acc = 0; private goodWindows = 0;
  ratio: number; fps: number;
  max: number; min: number; target: number; private dpr: number;
  constructor(max: number, min = 0.6, target = 60, dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1) {
    this.max = max; this.min = min; this.target = target; this.fps = target; this.dpr = dpr; this.ratio = Math.min(max, dpr);
  }
  sample(dt: number): number | null {
    this.frames++; this.acc += dt;
    if (this.acc < 1.5) return null;
    this.fps = this.frames / this.acc; this.frames = 0; this.acc = 0;
    if (this.fps < this.target * 0.75 && this.ratio > this.min) { this.ratio = Math.max(this.min, +(this.ratio - 0.15).toFixed(2)); this.goodWindows = 0; return this.ratio; }
    if (this.fps > this.target - 2) { if (++this.goodWindows >= 3 && this.ratio < Math.min(this.max, this.dpr)) { this.ratio = Math.min(this.max, this.dpr, +(this.ratio + 0.1).toFixed(2)); this.goodWindows = 0; return this.ratio; } }
    else this.goodWindows = 0;
    return null;
  }
}
