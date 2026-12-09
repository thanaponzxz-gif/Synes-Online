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
