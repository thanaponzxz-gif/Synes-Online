# GAP: current Fire Bolt and Meteor against the fire target (package 18a)

Date 2026-12-14. Facts first; every opinion is marked OPINION. Numbers read off still pictures are marked "~" (error about +-25%, one picture each, not a frame-by-frame measurement). Nothing here was tested on PC, Android or iPhone.

Sources used (all private study material, not in the repo): the owner's fire target stills, the owner's style target picture, the hero sheet, three headless shots of the sandbox, and the 6-style comparison pictures. Code read-only: `reborn/sandbox/field/config.js`, `fireBolt.defs.json`, `meteor.js`, `reborn/src/vfx/core/meteorStorm.def.json`. Docs read-only: DES-R016, VFX_STANDARD, ADR-039 to ADR-048.

## 1. What the fire target shows (owner, 2026-12-14)
From the 4-frame close-up (907-917 s) and the owner's own words in its NOTES:
| Item | Fact from the picture |
|---|---|
| Size | One burst spans ~290 px of a 400 px wide frame (~70% of that crop, about 40% of the full screen per NOTES). The player sprite there is ~40 px tall, so the burst is ~7 hero heights wide. |
| Colour steps | 4 steps plus glow: dark red edge, red-orange body, yellow, near-white core. The red edge blends softly into the scene (glow). |
| Line | No dark outline round the flame. Inside the fire there are sharp flame tongues. |
| Layers at one moment | 5 or more: ground ring (double, broken), fire body, bright core, sparks, warm light over the scene (NOTES item 5). |
| Phases seen | ground ring -> falling ball/column with a light sigil (917 s) -> big burst -> flames keep burning inside the ring -> sparks and scorch cracks (911, 917 s). That is 5 phases: cast mark, travel, impact, lingering fire, ground leftovers. |
| Ground | Flat rings in the game's perspective, scorch marks and glowing cracks remain. |
| Weak point (NOTES 7) | Monsters and the ground under the burst are hard to see. Ours must keep warnings, enemies and the dodge landing spot visible (ADR-039 item 4, VFX_STANDARD). |
Frame count and speed of the target cannot be read from stills: unknown.

## 2. What the owner's scene target shows (style-target img-1)
Four scenes, hero ~75 px tall in a ~760 px wide panel (~10% of panel width, eyeballed). Line: dark brown outline ~2-3 px (about 5% of hero height), uniform on every object. Colour: flat fills with 2-3 tone steps per object (light, base, shade), warm lantern glow as the only soft element. The hero's own flame (staff tip and hat) uses 3 steps: dark red, orange, yellow, with a dark outline. Scene 04 (lava rocks) shows glowing cracks drawn as bright orange lines with a darker outer line. OPINION: this scene target is outline-and-flat, the fire target is soft-glow-no-outline; the two only meet if fire is treated as light (soft) and everything it lights keeps the outline.

## 3. Current Fire Bolt (sandbox, headless shots + code)
Shots: `field-headless-meteor/art-set/landscape-day-cast.png`, `landscape-day-hit.png` (844 x 390 px, hero sprite ~95 px tall; damage number 25 = Fire Bolt, not Meteor).
| Item | Measured / read |
|---|---|
| Size in the cast shot | Orb at the target ~24 px (~0.25 hero heights); sunburst symbol at the staff tip ~35 px (~0.37). |
| Size in the hit shot | The hit is one star ~58 x 55 px (~0.6 hero heights) on a small dark ground ellipse ~65 px wide. Smaller than the hero. Target burst is ~7 heights: about 11 times larger across. |
| Line width | Star: dark red-brown outline ~3 px (~3% of hero height). Staff flame: ~2 px outline. Hero: ~2 px. The star's outline is thicker than the hero's; the ground ellipse has none. |
| Colour steps | Star: 4 (dark outline, orange rays, yellow centre, cream core). No glow halo visible in the day shot. |
| Layers at the hit | 2 seen: star + dark ground ellipse. Defs list flash, ring, sparks (5 to 8 on Medium/High), so up to 3 to 4 layers; no warm light over the scene is visible in the day shot. |
| Phases (defs) | cast: charge 3 ticks + muzzle 4 ticks. travel: head 1-tick marker + tail 5 ticks, speed 0.5 m/tick, range 9 m (<= 18 ticks). impact: flash 3, ring 7, sparks 8, whole hit def 24 ticks. Hit-stop 3 ticks. fade: curves only (opacity to 0). lingering and ground leftovers: none defined. |
| Frames | Single images scaled by curves (no flipbook) for the bolt; the star is a still scaled 0.7 to 1.1. |
| Timing at 30 Hz | cast pose 18 ticks (0.6 s), release at tick 3 (0.1 s), cooldown 6 ticks (0.2 s), damage 25. The whole visible effect is ~7 ticks of cast plus ~24 ticks of hit. |

Tested PM observation ("small icon-like star, little cast, travel, impact, fade, ground light; mixed line weights"):
- Small, icon-like star: SUPPORTED. The hit is a single sunburst ~0.6 hero heights, the same shape as the icon sunburst on the staff tip.
- Little cast: PARTLY. A charge (3 ticks) and muzzle (4 ticks) exist in data; in the cast shot only an orb and a small symbol are visible.
- Little travel: SUPPORTED by data (1-tick head + 5-tick tail, tail size 0.4 m).
- Little ground light: SUPPORTED. No light pool is visible in the day shot; only a dark ellipse.
- Mixed line weights: PARTLY. The star outline (~3 px) is thicker than hero/flame (~2 px); the ground ellipse has no outline. Different packs/pieces in the 6-style picture also differ (see 5).
- Little fade: NOT SUPPORTED by data (opacity curve to 0 exists) but cannot be judged from a still.

## 4. Current Meteor (code + docs; no Meteor frame exists in the headless shots)
The headless folder holds Fire Bolt moments only, so Meteor numbers come from code and from the style sheets in 5. Not seen in motion by me.
| Item | Read |
|---|---|
| Hits (DES-R016, owner approved, ADR-047) | cast starts tick 0, release 12, big burst 56 (48 dmg), 8 hits at 63/70/76/83/89/96/103/109 (9 dmg), silence and clear 117. Cast lock [0,27). Gaps 44, 7, then 7/6/7/6/7/7/6 ticks, tail 8. Whole run 3.9 s. |
| Ground rune | `meteorStorm.def.json` (older 3-pulse version, still in `reborn/src`): rune size 9 m (radius 4.5 m ~ 2.6 hero heights, ~5.3 heights across), layer 1, opacity 0 to 0.8, open rune, no closed ring. |
| Per hit pieces (def) | head (8 frames, 15 fps, 6 ticks flight), trail, impact (8 frames at 30 fps = 8 ticks, size 3 m), residual flame (8 frames at 15 fps, only 5 ticks played = about 2.5 frames), scorch decal 5 ticks, sparks 4 (Medium) / 8 (High), light pool. DES-R016 timing: impact life 7 ticks (first) / 6 ticks (rain), residual [P+1,P+6), decal [P+3,P+6), light P to P+3, head and tail 3 ticks before landing, rain impact force 0.60 of the first burst. |
| Phases | cast mark (ground rune): present. travel (head + tail): present but only 3 ticks per rain hit. impact: present. lingering fire: present, 5 ticks (0.17 s). ground leftovers: scorch 3 ticks, light 3 ticks. fade: curves. |
| Budget limits | coverage of draw boxes <= 0.30 / 0.50 / 0.75 of screen (Low / Medium / High), overlap <= 4 per pixel, decorative alpha on the character <= 0.25. |
| Target comparison | Target burst ~7 hero heights wide and the fire keeps burning inside the ring; ours: impact size 3 m = ~1.8 heights, fire lingers 0.17 s. |

From `styles-day.png` / `styles-night.png` (6 candidate styles, the owner chose "style 2 + big move style 3", ADR-042), reading the 3 columns of 6 pictures: the compared fire pieces are about 0.4 to 1.5 hero heights tall (bolts ~0.5, bonfire-like flame ~1.0 to 1.2, column ~1.8, explosion cloud ~1.3). None reaches the target's ~7 heights. The pieces come from different packs: outlined cartoon star and flame (dark outline ~3 px, 3 to 4 flat steps), a soft realistic fire/explosion (no outline, many steps), a pixel flame (hard pixels), and a thin soft smoke column. OPINION: that mix is the likely reason the owner said "the VFX now will not do".

## 5. Gap table (fire target vs current)
| Aspect | Target | Fire Bolt now | Meteor now |
|---|---|---|---|
| Size of hit | ~7 hero heights | ~0.6 | ~1.8 (impact), up to ~5.3 across for the rune |
| Outline | none on flame, soft glow | dark outline ~3 px | outline on cartoon pieces, none on realistic ones (mixed) |
| Colour steps | 4 steps + glow, smooth | 4 hard steps, no glow seen | 3 to 4 steps per piece, differs by piece |
| Layers at impact | 5+ | 2 seen (3 to 4 in data) | 6 pieces defined, 3 ticks to 8 ticks each |
| Lingering fire | long, keeps burning in ring | none | 5 ticks (0.17 s) |
| Ground marks | rings, cracks, scorch remain | dark ellipse | scorch 3 ticks |
| Light on scene | warm light over scene | not visible | light pool 3 ticks |
| Phases present | 5 | cast, travel, impact | cast mark, travel, impact, short lingering |
| Missing | none | lingering, ground leftovers, light, real fade | long lingering, scorch that stays, glowing cracks |

## 6. OPINION (not facts)
- The biggest visible gap is size and duration, not the art style of one piece: a 0.6-height star cannot read as the target even if it were painted perfectly.
- To approach the target within ADR-039/DES-R016: grow the first burst (tick 56) and keep the ring/lingering fire past the hit by reusing the ground layer, not by adding ticks; rain hits stay at 0.60 force.
- Fire Bolt: drop the outline and use soft glow only on the small bolt = a larger gap to the hero outline; the owner asked to see both, so test with and without outline.
- Where VFX_STANDARD (outline style B, "flat bands") is older than ADR-042 and the owner's later fire target, the owner's fire target wins for fire; for other elements ADR-042 wins. This is a conflict to note, not to resolve here.
