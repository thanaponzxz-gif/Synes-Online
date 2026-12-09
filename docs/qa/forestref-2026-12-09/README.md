# forest-ref-A: QA (2026-12-09, team B · Claude)

Design: `docs/design/REVIEW-teamA-2026-12-09-art-gap-vs-reference.md` (team A, `main` `c819abe`). Code: `src/render/forestRef.ts` + small hooks.
Branch `lane/forest-ref-a`, not merged. Everything is opt-in; with no flag the game draws as before.

## Flag (cumulative; `?forestref=1..4`; off with `?look=0` and with `?evening=1`)
| Level | Name | What changes (team A's numbers, nothing chosen by team B) |
|---|---|---|
| 0 | B0 | no flag |
| 1 | A1 | meadow tone (dewlight only): hemi #D4E8E2 / #52734E at 1.55 (Low) / 1.50 (Medium, High), sun #FFF0D2 at 2.1, ONE field sun offset [8,18,6], grass #71B64C / #43834B, path #E2CB9B / #AA9670. Exposure not touched (net about .9975) |
| 2 | A2 | + the ring palette (par.3 table) on the player's own rings. Warning rings untouched |
| 3 | A3 | + fog #9DBDB4 22 / 60 (both tiers) + Medium grade sat 1.04, contrast 1.10, warm [1.015, 1, .985] (bloom as before) |
| 4 | A4 | + portrait vignette #071C16, ellipse 70 % x 65 % at 50 % / 55 %, stops 0 % / 55 % = 0, 82 % = .06, 100 % = .12 (held beyond). Low: one CSS overlay between the canvas and the HUD (0 WebGL passes / draws). Medium: the same stops inside the grade pass (old vignette formula off there). Both are 0 at once while a warning ring is on screen and back to full within .15 s |

Level order follows the review's par.4 table: fog and grade belong to A3. The arena keeps its own atmosphere, the old grade and the old vignette:
the new grade / vignette weight is `1 - atmosW`.

## Ring palette (A2): how the table is applied
`strokeRole(hue, original half-width, height)`: a lumen / violet stroke at least .09 m wide is the area EDGE (lumen #5CF2E6 .65 or violet #A78BFA .55, 2 px);
thinner strokes, teal / lumen-white / orchid strokes, curves and anything in the air (y > .5) are inner PATTERN lines (teal #2BB3A3 .18, 1 px);
gold is a faint decoration (.25, 1 px); blossom is the heal role (.55, 2 px); soft discs become the fill (teal .035, violet .025, blossom .025).
Widths are CSS px turned into metres with the live camera (`View.fr.mPerPx` = 2 · distance · tan(fov / 2) / CSS height), never wider than before, no triangle added.
The hero ring and the gold target ring take the table's own rows (#5CF2E6 .90 2 px, #FFC857 .80 2 px). Knight sprite rings: gold circle / star .25, lumen circle .65, field rune teal .18.
Parked / not covered: bush tints (no hex slot), ninjaFx blade arcs, other classes' effects, the red fire ult.

## Tools (all through `C:/SYNES_ASSETS/_locks/heavylock.mjs`, `NODE_PATH` = the Codex runtime's node_modules, Edge + SwiftShader: not a phone)
- `tools/qa/forestref-shots.mjs <build> <out> [levels] [tiers] [orients] [dsf] [scenes]`: the frames (idle, ring, stack, warn-o, warn-r, warn-ult, blend, blend-warn, boss), PNG with and without the HUD, draw calls / triangles / lights / passes / effective light values, and the "rings hidden" pair for every warning frame.
- `tools/qa/forestref-rings.mjs <out>`: warning-ring contrast on the same pixels, B0 vs A1..A4 (contrast p05 >= baseline and >= 3, dRGB p05 >= 60 and >= baseline, no ring pixel lost).
- `tools/qa/forestref-sheet.mjs <out> <sheet dir>`: the owner's sheet (reference | B0 | A4) and the ladder.
- `tests/forestRef.test.ts`: flag, tone, palette table, reserved-colour check, vignette stops (CSS and GLSL), warning gate.

## Results (Edge + SwiftShader on the PC, seed 3, same ticks; NOT a phone. Android / iPhone: not tested)
Pictures (outside the repo, they carry the owner's mockup): `C:/SYNES_ASSETS/review/forestref-2026-12-09/` — `sheet-owner-<tier>-port.png` (reference | B0 | A4, 780x1688), `sheet-ladder-<tier>-port.png` (B0 / A1 / A2 / A3 / A4), `dsf1/` the 390x844 set. Raw frames: `C:/SYNES_ASSETS/_work/forestref/shots/`.
- **Default unchanged:** the 3D-only frames of this branch with no flag against a build of `main` `c819abe`: 0 pixels differ (idle, ring, stack, warn-r, Low portrait). The full frames differ by 0.4 % = the HUD's own clock text.
- **Budget** (`budget.md`): Low = +0 draw calls, +0 triangles, 0 lights, 1 pass in every level (the A4 vignette is a CSS div). Medium: 4 passes in every level (render, bloom, output, grade), lights 3. Medium calls +0 idle and +2 on the stacked frame and triangles -4.7 % from A1 on: the new sun offset changes which shadow casters the sun's pass draws, nothing was added.
- **Effective B0 is not team A's "current" column** (`budget.md`): the meadow tone goes through the env + v2 looks, so B0 holds hemi #A9C4E8 / 1.24, sun 3.0, fog #C9E8F6 34 / 60, not hemi 1.70, sun 2.10, fog 22 / 60. The literal A1 targets therefore RAISE the ambient (1.24 -> 1.55 / 1.50), LOWER the sun (3.0 -> 2.1) and, at A3, pull the fog nearer (34 -> 22). Measured (`forestref-lum.mjs`, idle, Low portrait): mean 123.5 -> 123.3, p05 46 -> 53, p95 172 -> 179, i.e. the dark end gets lighter, not deeper; the A4 vignette moves edge / centre from .856 to .799.
- **Own rings (A2):** hero ring 2.0 px (was 2.7), pixels of the ring x .65-.74 (`forestref-ringwidth.mjs`); the violet halo / hexagon / gold glow are gone or at .18-.25, one cyan edge stays. The knight's picture still has the cone wave and the wave-shaped sprite from `twirl_01`, which are not rings and are untouched.
- **Warning rings (line-axis pixels, alpha >= .8, same pixels as B0, `rings.md`):** Low, all frames: ring pixels 1450-1860, lost 0-2, dRGB p05 rises +3..+8 (orange 103.6 -> 109.7, red 114.8 -> 119.3, portrait); luminance contrast p05 moves within +-0.02. The boss arena is identical at every level (0 lost, 0 added, same p05). Medium: the line-axis mask is not stable (bloom and the grade move the ring colour), with the broader mask 27-102 of ~2600 ring pixels are not ring pixels any more (1-4 %) and the red dRGB p05 is 0.7-2.2 below B0 at A2-A4 (102.7 -> 100.6 portrait warn-r). **Team A's absolute limit (contrast p05 >= 3:1) is not met by B0 itself** (orange ring on the sand path: p05 about 1.03), so only the "not below baseline" half can be judged; it holds on Low except contrast -0.011 on orange (1.034 -> 1.023) and does not hold on Medium (dRGB p05 down up to 2.2). Not judged by eye: "no ring part lost".
- **A4 gate:** the overlay opacity goes to 0 in the frame a warning is on screen (`gate 0` in `summary.json`, overlay opacity 0 in every warning frame) and back to 1 within .15 s (unit test). The boss arena and the blend frames: field weight scales it (blend frame opacity .5). Flicker in a real hunt (many warnings) is not measured.
- Not done yet: Medium landscape A3 / A4 pictures (the first matrix hit its timeout; queued as `forest-ref-a-final` with the full vitest and lifecycle), real-time frame time, phone tests.
