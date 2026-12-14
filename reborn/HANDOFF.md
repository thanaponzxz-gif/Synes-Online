# REBORN tools — HANDOFF (lane/reborn-tools, 2026-12-13)

Branch `lane/reborn-tools`, pushed. Nothing merged, nothing deployed, `main` untouched. Everything is under `reborn/`. `shared/`, `src/`, `server/` unchanged (`git diff 2a615eb..HEAD -- shared src server` is empty). No engine chosen. No art, keys or LAN addresses in the repo.

## What works (all engine-free, TypeScript)
| Package | Folder | What it does |
|---|---|---|
| 1 | `tools/manifest/` | Asset manifest schema + validator. Bad manifests rejected with code + English + Thai reason (layers 5/6, bad pivot, trim out of canvas, screen-space on VFX, wrong space per category, tier size order, bad date, unknown fields...). CLI. |
| 2 | `src/view/dto/`, `tests/fixtures/vfx/` | VFX event DTOs (start/pulse/hit/cancel/end, dedupe key, visual seed) + 3-pulse Meteor fixtures (aimed circle / no-aim cone / open rune) derived from `NINJA.loom` in `shared/` (pulses 6/12/18, end 27, damage 24/32/64). |
| 3 | `tools/metrics/` | 60 s windows, nearest-rank p50/p95/p99, stall counting, coverage/overlap (rotated + clipped quads), allocation ledger, CLI with Thai summary. |
| 4 | `tools/atlas/` | PNG codec (node:zlib), slice, alpha report, trim, pivot, 2 px extrude, deterministic shelf packer, manifest output validated by package 1. |
| 5 | `src/vfx/core/` | VFX Director: pure `evaluate(tick, alpha)` (seek = play = repeat = restart), staggered Meteor emitter, pools, quality guard (cut order detail → secondary field → trail → secondary meteors; core impact never cut), layer 5/6 rejected, example Meteor def. |
| 6 | `tools/review/` | Thai phone review page: เอา / ไม่เอา / แก้ + note, JSON export/import, head/body drift + bad-edge warnings (advisory). |
| 7 | — | Independent review by an agent that wrote none of the code, fixes applied, second review of the rewritten core (see below). |

## Tests run (by the lead, on this PC)
- `npx vitest run reborn`: 303/303 passed (8 files) at the final commit (core 110 tests incl. determinism after prune, 33-record pool case, validator holes, soak).
- Fresh clone with `core.autocrlf=true` (Windows default): re-run at the final commit (see last line of this section). The first review found 4 failures here; fixed with `reborn/.gitattributes` + CRLF-safe tests.
- Two independent reviews of the core (reviewers wrote none of the code); every must-fix and most should-fix items fixed and re-tested. Third review of the final core rewrite NOT done.
- Review page: opened in Edge headless (412x915) by the reviewer via CDP with synthetic PNGs: load, warnings, decide, notes, export, clear, import, filter, bad-JSON message all worked, no JS errors.

## NOT tested
- PC by hand, **Android, iPhone**: not tested (no device runs; review page not tried on a real phone, drag-drop and swipe on touch not tested).
- No performance measurement of any tool; CLIs `metrics/cli.ts` and `atlas/cli.ts` only lightly exercised.
- No real art ran through atlas or the review warnings; thresholds are unvalidated starting values. Head/body drift needs a visible neck (hats/capes may be "not measurable").
- `npm run typecheck` does NOT cover `reborn/` (root `tsconfig.json` include). Files were type-checked individually with strict flags. Adding `reborn/` to tsconfig is outside this lane's allowed files.
- Adapter (Pixi/Three), sandbox page, and real flipbook assets do not exist yet.

## Open questions (for PM / team A / owner)
0. **Team A rulings needed (left as NOTE comments in `director.ts`/`guard.ts`):** (a) a pulse and a cancel on the same tick: today the impact is NOT drawn though the sim dealt damage; spec contradicts itself ("cancel clears all" vs "every pulse visible"). (b) The "field" cut step also removes the main spot's decal/light-pool; spec says "secondary decal/field" and Low must keep light-pool.
1. **Manifest layout:** the spec gave no concrete JSON layout; field names (`sizes.{low,medium,high}`, `allowedLayers`, `allowedBlends`, `atlas.{group,page}`, `role`, `trimOffset/trimSize`) were chosen by us. Team A / T4 to confirm or rename.
2. **Hit sparks:** Director ignores `hit` events; VFX_ASSET_SPEC §4 says sparks only on real hits. Currently sparks draw on every pulse. TODO marked in `director.ts`. Design call.
3. **Light-pool gain:** def uses opacity factors .6/.8/1.0; spec says gains .18/.24/.30 and night ×.70. Not implemented.
4. **Coverage targets:** `DEFAULT_VIEW_AREA_M2 = 324` is a placeholder; need real camera value. Reviewer found low-tier Meteor coverage above the pilot target (rune alone ≈ .25); the item coverage estimate treats images as squares.
5. **Own choices to confirm:** `HOLD_MAX_TICKS = 12` (meteor head kept waiting for a late pulse), prune tail 48 ticks, `cancelFade` 3 ticks for in-air meteors (DES-R003 says cancel clears everything; Gen-1 faded), stall threshold 1000 ms.
6. Overlap ≤4/pixel and draw-call caps are not enforced in core (need alpha + batching data) — belong to adapter/metrics.
7. Atlas: one `trimOffset` per tier (shared union rect per flipbook); frame rects live in a separate `atlas.json`; `standalone` assets (UV scroll) are rejected by the packer; every asset needs all three tiers. UV inset left to the renderer. `atlas.page` points to the low-tier page only.
8. Metrics input format (`frames: number[]` or `samples[{ms,paused,screenOff,allocBytes,...}]`) is ours; the S01 probe JSONs hold only aggregated windows and cannot be re-windowed — probe needs to emit per-frame logs.
9. Review page: a manual "head bottom" marker would serve hat/neckless characters; not added.
10. Heavy jobs / benchmarks were not needed; no heavylock use.

## Next
Wire a Pixi/Three adapter to `VfxDrawItem[]` (after OAR 9 engine decision), build the sandbox page on the Director, run real art through atlas + review page, feed S01 per-frame logs to metrics.

## Round 2 (packages 8, 9, 10)
- Package 8 `reborn/tools/frames/` done: 58 tests. Tried on the owner's real frames (palette derived automatically, so colour failures there are expected until a person names the materials). `sheet-v2` uses a different guides.json layout (batch files): not supported yet.
- Package 9 `reborn/sandbox/hero/` done earlier (25 tests). Default folder is now a sibling `reborn-sandbox` of the checkout, or `REBORN_SANDBOX_DIR`, or `--out`.
- Package 10: independent review by an agent that wrote none of it. Fixed: IoU/centroid measured at character-height scale; whole-material colour drift now fails (unassigned > 10%); NaN lightness warns; slow test given room; out-of-repo check via `relative()`; strip-size mismatch throws; no machine paths. Full `npx vitest run reborn`: 387/387.
- Round 3 (review fixes): (a) pruneBefore tombstone: a late pulse/cancel for a pruned record is ignored (documented contract + test); (b) sandbox size buttons now mean device pixels; (c) frames CLI retry choice uses natural numeric order (tools/frames/pick.ts); shared out-of-repo rule in tools/common/outside.mjs (realpath, UNC, `..pics` is inside); sheets: missing not double counted, frames/sandbox/atlas share the pipeline-corrected pictures, Thai warning on non-square cells; field: cast pressed while moving does not start (open design question for team A), short cast clips release before ending. Still open: (d) second short review done (APPROVE, no must-fix); its should-fix: headless wait fixed; open: outside.mjs does not follow a symlink whose target is missing (low risk), tombstone does not cover reused runIds (contract: runId must not be reused after prune); sandbox hero still uses one sheet for all sizes (per-tier art not built).
- NOT tested: PC browser run of the page by a person, Android, iPhone.
- Final: `npx vitest run reborn` 442/442, field headless 22/22 (both run by the lead). Open design questions for team A: cast pressed while moving is dropped; hit stop still ticks cooldown/respawn timers; Fire Bolt flight is one VFX start per tick (no projectile primitive in core).

## Round 4 (packages 14-17)
- 14 `reborn/audio/`: 27 proposed cues (CUES.md, cues.json; a PROPOSAL, team A did not design sound), candidates from owned packs with measured duration/peak and quoted licence words, GAPS.md (CC0 leads, pages NOT opened, nothing downloaded), `synth/` recipes + tests. Listening page is outside the repo (`_work/sound-picker/index.html`). Nothing was listened to. Music layers have no stems (TODO). Kenney OGG peaks not measured. 400 Sounds Pack CC0 rests on the recorded itch.io referrer in our PROVENANCE.
- 15 `reborn/src/skills/`: loadout + versioned save validation, tests mapped to ADR-039. Open questions for team A in `OPEN_QUESTIONS.md` (tie order = slot order, one or all auto skills per tick, slot-count change, duplicate put, clear keeps auto flag).
- 16 `reborn/reviews/PLAN-AUDIT-01.md`: 20 findings (4 High). Not all docs read fully (list in file). Findings 2, 3, 5, 6 only mean "no approval written down".
- 17 independent review (Opus, wrote none): 10 licence claims and 12 audit quotes verified; found and fixed a TOCTOU getter hole in save validation, stronger synth click tests.
- Tests run by the lead: `npx vitest run reborn` (see commit). NOT tested: PC by hand, Android, iPhone, listening, `reborn/` typecheck by root tsconfig.

## Round 5 (packages 18-22, VFX research)
- Files in `reborn/vfx-research/`: GAP.md (current Fire Bolt/Meteor vs fire target, numbers from stills), OWNED.md + owned.json (15 usable packs, 7 blocked for no licence, FX.zip caution), SOURCES.md + sources.json (27 web entries, 23 verified, only 4 with a preview seen), HOWTO.md (technique, phone-cost table with sources, layer recipes in ticks: PROPOSAL FOR TEAM A).
- Comparison page for the owner is OUTSIDE the repo: `_work/vfx-picker/index.html` (shots in `shots/`). Fire Bolt and Meteor, 3 combos each next to a rough copy of the current look, day/night, JSON save button.
- Independent review (Opus, wrote none of it): 20 licence claims re-checked; fixed S08 (page says AI-made), S11 link, S14 set UNCHECKED (recorded link opens another product); fixed Meteor tick windows on the page (hits 56,63,70,76,83,89,96,103,109, end 117).
- Honest result: NO combo matches the fire target yet. Bursts are smaller, Meteor A is a white smoke puff, B/C lean on a pixel-art Reactor_Heatwave disc, ground is a flat stand-in. Biggest gap: no owned no-outline flame-ring/ground-fire at good resolution; best candidate to look at by hand: S04 Cartoon Coffee 2D Fire (USD 24.99, no preview seen) and ArtStation "Anime Sprite Sheet Effects" (403, unchecked).
- Open for team A: B's closed ground ring vs DES-R016 "ground pattern not a closed ring"; fire target "keeps burning" vs DES-R016 3-tick scorch; additive blend for fire body (VFX_STANDARD); outline colour/width undefined; real Fire Bolt timing unknown (page uses placeholder release 8, impact 23).
- Credit "elie automata" needed if Elie pieces are used. No pack files, previews or reference pictures in the repo.
- NOT tested: PC by hand, Android, iPhone; page only rendered in headless Edge (1280 and 390 px); no real file download of the JSON.
