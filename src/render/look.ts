// Proof week (ADR-020) "look" defaults: warm one-way sun with real soft shadows, light bloom + colour grade, a high 3/4 camera.
// Default ON. `?look=0` switches every part off (the picture before the proof week); `?cam=old` keeps only the old low camera.
// Values are team B's picks (ADR-020 item 3), for team A to review afterwards. Render only: the sim never reads any of this.
import type { Tier } from './quality.ts';

/** `?look=0` (or `off`) = the old look; anything else (nothing, `v2`, `1`) = the proof-week look */
export function lookFromQuery(q: URLSearchParams): boolean {
  const v = (q.get('look') ?? '').toLowerCase();
  return v !== '0' && v !== 'off';
}
/** high 3/4 camera unless `?look=0` or `?cam=old` */
export function highCamFromQuery(q: URLSearchParams): boolean {
  return lookFromQuery(q) && (q.get('cam') ?? '').toLowerCase() !== 'old';
}

export interface LookTier {
  /** real shadow map from the sun (Low keeps the blob shadows only) */
  shadows: boolean; shadowMap: number; shadowRadius: number;
  /** post chain: bloom + grade. Low draws straight to the screen */
  post: boolean; msaa: number;
}
export const LOOK_TIERS: Readonly<Record<Tier, LookTier>> = {
  low: { shadows: false, shadowMap: 512, shadowRadius: 1, post: false, msaa: 0 },
  medium: { shadows: true, shadowMap: 1024, shadowRadius: 3, post: true, msaa: 2 },
  high: { shadows: true, shadowMap: 2048, shadowRadius: 4, post: true, msaa: 4 },
};

/** Portrait play (owner 2026-12-04, portrait mockup; team B numbers for team A's review): the landscape pitch, a taller view.
 *  At 390x844 the player's feet sit about 60% down the screen (above the bottom controls), about 9 m of ground shows across the
 *  player and a boss 9 m ahead stands about a third of the way down (under the top HUD). `aspect` = the screen these were solved
 *  for: a narrower screen moves the eye back so the ground width holds. Boss fight: the look point leans toward the boss sideways
 *  (`leanX`), follows a boss behind the player (`leanBack`) and the whole view backs off `bossPerM` per metre past `bossFrom` m. */
export const PORTRAIT_CAM = { pitch: 47, fov: 66, dist: 16.6, ahead: 2.34, aspect: 390 / 844, leanX: 0.45, leanBack: 0.6, bossFrom: 6, bossPerM: 0.05, bossMax: 0.45, nearFade: 0.55 } as const;

/** picked values (team B, ADR-020 item 3; review by team A) */
export const LOOK = {
  /** camera: pitch (deg below the horizon), eye distance from the look point (m), look point ahead of the player (m) */
  // DES-032 par.C: candidate B (closer: the player about 50-60 px tall); ?cam=a = the old A (dist 13, ahead 2, boss 16.5 / 0.4)
  cam: typeof location !== 'undefined' && new URLSearchParams(location.search).get('cam') === 'a'
    ? { pitch: 47, dist: 13, ahead: 2.0, bossDist: 16.5, bossLean: 0.4, nearFade: 0.55 }
    : { pitch: 47, dist: 11.5, ahead: 1.5, bossDist: 14.5, bossLean: 0.35, nearFade: 0.55 },
  /** shadow frustum half size around the look point (m) */
  shadowExtent: 17,
  /** sun offset from the look point (m): about 45 degrees up, from the right and a little toward the camera */
  sun: [12, 14, 5] as [number, number, number],
  /** blob shadow strength under actors when real shadows are on (contact shadow only) */
  blobWithShadows: 0.5,
  // DES-029 (team A, 2026-12-03): the bloom is for magic. Threshold 1.10 keeps the lit scene out; the mage effects feed HDR colour (mageGrandFx HDR).
  bloom: { strength: 0.85, radius: 0.35, threshold: 1.1, high: { strength: 1.15, radius: 0.45 } },
  /** grade in display space: saturation, contrast, warm lift (rgb multiplier), vignette strength */
  grade: { sat: 1.02, contrast: 1.12, warm: [1.035, 1.0, 0.955] as [number, number, number], vignette: 0.22 },
  exposure: 1.0,
} as const;
