// ALL TEST VALUES for the field sandbox: every number here is a placeholder for the test page, NOT a design value.
// The real numbers belong to the sim tuning and to team A. Nothing here is imported into shared/.
export const FIELD = {
  /** hero height in metres (hero logic works in hero heights: 1 T = HERO_M metres) */
  HERO_M: 1.7,
  HERO_RADIUS: 0.35,
  /** field half size in metres (x, z) */
  HALF: [14, 10],
  /** Fire Bolt */
  CAST_TICKS: 18, // fallback hero only: the length of the cast pose (a set with a cast clip uses its own length)
  RELEASE_TICK: 3, // bolt is released on this tick of the cast (DES-R006: R = B + 3)
  COOLDOWN_TICKS: 6, // after release, before the next cast may start
  CANCEL_BEFORE_RELEASE: true, // moving before release cancels the cast: no bolt, no cooldown
  CANCEL_AFTER_RELEASE: true, // moving after release ends the recovery pose early (the bolt is already out)
  BOLT_SPEED: 0.5, // metres per tick
  BOLT_RADIUS: 0.15,
  BOLT_RANGE: 9, // metres
  MUZZLE: 0.6, // metres in front of the hero
  DAMAGE: 25,
  AIM_RANGE: 8, // nearest dummy within this range ...
  AIM_CONE_DEG: 60, // ... and within this half-angle of the facing direction is auto-aimed
  HIT_STOP_TICKS: 3, // world freezes this many ticks on a hit (the VFX keep playing)
  /** training dummies */
  DUMMY_HP: 100,
  DUMMY_RADIUS: 0.5,
  RESPAWN_TICKS: 90, // 3 s at 30 Hz
  FLASH_TICKS: 4,
  NUMBER_TICKS: 24,
  /** drawing */
  PX_DEPTH: 0.65,
  TIER: 'medium',
};
/** a few round obstacles [x, z, radius, kind]; kind only picks the drawing */
export const OBSTACLES = [
  [-5, -2, 0.9, 'rock'],
  [4, 3, 0.7, 'rock'],
  [-2, 5, 0.6, 'bush'],
  [7, -4, 1.1, 'tree'],
  [-8, 4, 1.0, 'tree'],
];
/** dummies [x, z] */
export const DUMMIES = [[4, -1], [8, 1], [3, -5]];
/** hero spawn in metres */
export const HERO_START = [0, 0];
/** how high (metres) each effect asset is drawn above its ground point; only for the page */
export const LIFT = { fb_charge: 1.1, fb_muzzle: 1.0, fb_head: 1.0, fb_tail: 1.0, fb_ring: 0.5, fb_flash: 0.5, fb_spark: 0.5, fb_scorch: 0 };
