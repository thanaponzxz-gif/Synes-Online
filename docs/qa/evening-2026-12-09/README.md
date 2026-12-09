# DES-046 evening: B1 same-pixel check, B2 crops, ring over the ult (team A review 2026-12-09, part B)

Brief: `docs/design/REVIEW-teamA-2026-12-09-hub-evening.md` part B (main `d28fa9f`). Lane `lane/evening-mood`, built from `4f317f3` (= main `097be8a` with the long-rain ult + this lane). heavylock `evening-mood-b1` (shots) and `evening-mood-b2` (ult frames). **Edge + SwiftShader on the PC (Gaming Mode: no real GPU). Android / iPhone: ยังไม่ได้ทดสอบ.** Colours and p05 are approximate: SwiftShader, not a phone.

Frames, crops and sheets are outside the repo: `C:/SYNES_ASSETS/review/evening-2026-12-09/` (`shots/`, `shots-wide/`, `ult/`). Numbers in this folder: `same-pixels-default.json`, `same-pixels-wide.json` (every row below), `ult-rings.json` (§4).

## 0. What changed in the measuring (why the numbers differ from `evening-2026-12-07` §6)
- The HTML HUD (`#hud`) fades on wall-clock timers while the 3D frame is frozen (`?qafreeze`). Its pixels sat in the ring mask and moved the counts and p05 between "before" and "evening". All ring numbers below are on **3D-only frames** (HUD hidden), with the rings hidden for the no-ring frame (`tools/qa/evening-shots.mjs`, `pair()`).
- The ring state of every pair is recorded (`summary.json` → `ringState`): `View.time`, tick, hero position, ring id, `uProg`, colour are identical before / evening on **all 18 pairs (36 pages)** (`pairSameTime: true`). So nothing about the ring's animation differs between the two frames.
- Same-pixel comparison (`tools/qa/ring-same-pixels.mjs`): only pixels that are ring pixels in both frames; `lost` = ring pixels before that fall under the "changed ≥ 40" test in the evening frame, `new` = the other way.
- The earlier "meadow Medium land full arena 1.316 → 1.276" was the HUD fading, not the evening: on 3D-only frames it is **1.296 → 1.296** (n 4819, 0 lost, 0 new, ground luminance .0684 = .0684).

## 1. B1: arena edge (weight 0.5, exposure 1.025, baseline ground), same-pixel, before → evening
Limits (review part B): meadow Low red p05 may drop ≤ 0.030 **and** ≤ 3 %; windleaf Low orange p05 ≤ 0.006 **and** ≤ 1 %; median and dRGB p05 must not drop. Exposures are the review's (meadow 1.00 / arena 1.05 / edge 1.025). No value was changed by team B.

| frame | ring | n | lost / new | p05 | drop | limit | median | dRGB p05 |
|---|---|---|---|---|---|---|---|---|
| meadow Low land | red | 4133 | 32 / 1 | 1.191 → 1.157 | **0.034 (2.85 %)** | 0.030 / 3 % | +0.145 | +3.18 |
| meadow Low port | red | 6591 | 46 / 6 | 1.252 → 1.222 | 0.030 (2.4 %) | 0.030 / 3 % | +0.151 | +2.74 |
| meadow Low land, wide | red | 2926 | 20 / 2 | 1.183 → 1.178 | 0.005 (0.42 %) | 0.030 / 3 % | +0.153 | +3.09 |
| meadow Low port, wide | red | 4115 | 28 / 1 | 1.304 → 1.290 | 0.014 (1.07 %) | 0.030 / 3 % | +0.158 | +2.66 |
| windleaf Low land | orange | 2897 | 0 / 4 | 1.012 → 1.015 | −0.003 (up) | 0.006 / 1 % | +0.057 | **−0.32** |
| windleaf Low port | orange | 4324 | 0 / 3 | 1.037 → 1.036 | 0.001 (0.1 %) | 0.006 / 1 % | +0.056 | **−0.59** |
| windleaf Low land, wide | orange | 1844 | 0 / 3 | 1.021 → 1.017 | 0.004 (0.39 %) | 0.006 / 1 % | +0.035 | **−0.66** |
| windleaf Low port, wide | orange | 2504 | 1 / 3 | 1.075 → 1.071 | 0.004 (0.37 %) | 0.006 / 1 % | +0.054 | **−0.66** |
| snow Low land | orange | 1227 | 0 / 0 | 1.076 → 1.107 | up | no drop | +0.002 | **−0.10** |
| snow Low port | orange | 1825 | 0 / 2 | 1.089 → 1.127 | up | no drop | **−0.011** | **−0.60** |
| snow Low land, wide | orange | 790 | 0 / 0 | 1.078 → 1.106 | up | no drop | **−0.005** | **−0.98** |
| snow Low port, wide | orange | 1084 | 0 / 1 | 1.086 → 1.119 | up | no drop | **−0.007** | **−0.38** |

- Medium (not in the review's Low trial), same pixels: meadow red p05 1.385 → 1.384 (land), 1.416 → 1.441 (port); snow median −0.025 / −0.013, dRGB p05 +1.5 / +1.4; windleaf orange p05 1.280 → 1.280 / 1.307 → 1.309, dRGB p05 −0.78 / −0.84.
- Boss frame (arena weight 1) in all 12 default + 6 wide pairs: p05, median, dRGB p05 and ground luminance **identical** (0 lost, 0 new).

**Verdict against the limits as written (strict): not all met.**
1. meadow Low land (default camera) red p05 drops **0.034**: 0.004 over the 0.030 limit (2.85 % is inside 3 %). Port is exactly 0.030 (at the limit); both wide frames are well inside. Median and dRGB p05 go up.
2. windleaf and snow arena edge: p05 is inside / up, but **dRGB p05 is 0.1–0.98 lower** (of about 146, so 0.07–0.7 %) and the snow median 0.005–0.011 lower (of about 1.4–1.7). Read literally, "median and dRGB p05 must not drop" fails there.
3. Not found: the ring is not harder to see in the crops (below). The lost pixels are specks of the ring's soft outer edge (0.5–0.7 % of the ring's pixels on meadow Low; none on windleaf / snow Low).

Why (measured, not proven for dRGB): at weight 0.5 the evening sun and hemisphere make the ground about 8 % darker on the meadow (luminance .0954 → .0871 for the red ring's ground) and a little warmer; the few ring pixels whose ground is brighter than the ring (the pale arc and the cracks) get closer to it, which is what the worst 5 % (cyan in the crops) are. The warmer ground is the likely reason the orange ring's RGB distance falls a few tenths of a point on windleaf / snow while its contrast p05 rises.

**What team B did not do:** the review says to restore the baseline atmosphere / exposure for the entry blend when a limit is exceeded. That needs a blend curve (how far from the arena the evening values fade to baseline), which is a design value, so it was **not** done here; team A to choose: (a) accept these margins, (b) a fixed fade of the evening fog / hemisphere / sun toward baseline over the arena weight (team A gives the curve and which stage / tier), (c) meadow Low only. `View.applyAtmosphere` (`src/render/view.ts`) is the only place that blend lives.

## 2. B2 crops (ring + hero, before | evening | mask) in `shots/` and `shots-wide/`
`<tag>-arenaedge-crop.png` (cyan = worst 5 % ring pixels on the same pixels, magenta = ring pixels only "before" had, cross = hero) and `<tag>-boss-crop.png` for every tag in the table; **meadow arena edge Low: `s1-low-land-arenaedge-crop.png`, `s1-low-port-arenaedge-crop.png`, `s1-low-land-wide-arenaedge-crop.png`, `s1-low-port-wide-arenaedge-crop.png`** (the worst-p05 spots are the cyan patches where the ring crosses the pale arena arc, lower left / right of the hero). Medium full arena: `s1-medium-land-boss-crop.png`.
- Looking at them: the ring's colour, width and edge are the same in both frames; the evening differs in the ground (darker, more violet) and sky. Nothing of the ring is missing.
- Wide Medium and High portrait: not done (team A said they can wait).

## 3. Cost
- **Low, default and wide camera, 3 stages × both orientations × camp / edge / field / boss / arena edge (60 frames): 0 draw calls, 0 triangles, 0 lights (2 = 2), 0 post passes (none), shadow map off: identical before / evening.**
- Medium: lights 3 = 3, post on = on; calls −2 to +3 and triangles −11.8 % to +1.3 % on some of the 30 frames (the shadow pass follows the evening sun); no mesh, light or pass added.
- 0 page errors in all 36 pages.
