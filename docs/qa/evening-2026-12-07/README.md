# DES-046 evening mood + music map: team B checks (2026-12-07, `lane/evening-mood`)

Everything here is a headless PC run (Edge + SwiftShader, OfflineAudioContext). **Android / iPhone: ยังไม่ได้ทดสอบ.** Nobody has listened yet.
Shots: `C:/SYNES_ASSETS/review/evening-2026-12-07/shots/` (not in the public repo) · tool `tools/qa/evening-shots.mjs`.

## 1. Before / after shots (§7.1)
- 3 stages (meadow `ninja-roam-2`, frost `ninja-stage2-2`, windleaf `ninja-windleaf-1`) × Low / Medium × 844×390 / 390×844 × before / `?evening=1`
- per page, same seed 3, same ticks, same player spot, DPR 1: `camp` (tick 20), `edge` (player at (0, −6): the camp → field blend), `field` (Auto 3 s), `boss` (first warning 2.5 s into the fight), `boss-norings` (the same frame, warnings hidden)
- 120 PNG + `summary.json` (calls, tris, fog near/far, exposure per frame)
- **Not covered (gaps against §7.1):** the `?cam=wide` camera, crops of ring / hero, a warning over the ult, the arena boundary frame, High tier smoke

## 2. Draw calls / triangles (§7.4)
- **Low: 0 change** on every stage, frame and orientation (calls and triangles identical before / after)
- Medium: calls −1 to +3 and triangles −5 % to +1 % on some frames: the sun moved (DES-046 61°/53° instead of the look's sun), so the shadow pass sees other casters; no new mesh, light or pass
- fog far unchanged (60 / 60 / 64); meadow fog near 34 → **22** (the table value; the live v2 look had 34)

## 3. Warning rings (§3)
Ring core pixels of the boss frame (composite within 70 of #FF7A1A / #FF3355 and changed ≥ 40 when the warnings are hidden), against the same pixel without warnings:

| stage · tier · orient | orange dRGB p05 before → after | orange contrast p05 before → after | red dRGB p05 | red contrast p05 |
|---|---|---|---|---|
| meadow · Low · land | 173.3 → 170.8 | 4.04 → 3.69 | 125.8 → 125.5 | 1.15 → 1.14 |
| meadow · Low · port | 193.7 → 169.0 | 4.83 → 3.61 | 127.2 → 129.9 | 1.19 → 1.17 |
| meadow · Medium · land | 158.6 → 160.7 | 3.61 → 3.43 | 132.9 → 134.9 | 1.34 → 1.29 |
| meadow · Medium · port | 167.6 → 173.9 | 3.86 → 3.90 | 132.4 → 134.6 | 1.40 → 1.37 |
| frost (all 4) | 139.1–145.8, same before / after | 1.07–1.19, same | none in frame | – |
| windleaf (all 4) | 147.8–153.0, same before / after | 1.03–1.33, same | 128.4 (Medium land) | 1.97 |

- dRGB p05 ≥ 60: **pass everywhere**, before and after
- luminance contrast p05 ≥ 3:1: **fails before and after** for every red ring and for the orange rings on frost / windleaf (a hue contrast on a mid-tone ground: the baseline already fails); not made by the evening
- the frost / windleaf boss frames are identical before / after: the arenas keep their own blend at full weight (DES-046), and these stages' exposure is unchanged
- meadow boss: orange contrast p05 drops by up to 1.2 (4.83 → 3.61, still ≥ 3:1) in 3 of 4 pairs: the arena look is unchanged, only the meadow **exposure 1.05 → 1.00 from the §2 table** differs. By "no value below the baseline" this is a **not-pass for team A to judge** (team B does not change the table's values)
- palette check (tests/evening.test.ts): every DES-046 colour ≥ 60 from both warning colours, lowest **119** (#C9A77A vs orange), as §2 says
- occlusion oracle `tools/qa/ring-visibility.mjs` (copied from `lane/codex-qa-1`, `--query evening=1`, 20 s per config): 24/24 FAIL; offenders are the player marker drawn after the ring, HUD buttons, grass / crystals near the hero, none of them added by the evening (no mesh is added). Baseline without the flag: see §5

## 4. Sound (§5, §7.3): `audio.json`
Offline render `src/sound/eveningRender.ts` (`tools/qa/eveningRender.mjs`), 4 s calm lead, 4 warnings (over skill 1, over the skill-3 storm, over the ult's blows, alone over the bed + music); real-v03-cc0-amb set.
- warn over everything else in 2–5 kHz, first 100 ms of each cue, worst cue (≥ 6 dB required):

| place | music off | music on |
|---|---|---|
| camp (Peaceful Village +3 dB, pot loop) | 11.89 | 11.67 |
| field (Peaceful Village, wind loop) | 12.31 | 12.18 |
| boss (Battle Theme I) | **3.58** | **3.55** |

- the boss fails with the music OFF too (the cue over the skill-3 storm 3.6 dB, the cue alone over the boss bed 5.5 dB): the boss bed's tension layer + the storm fill 2–5 kHz. The music costs 0.03 dB there. **Not made by DES-046; a follow-up for the sound lane**
- 100 ms RMS (dBFS), music on, steady layers read before any duck: camp warn −39.2 · hit −38.0 · skill −43.2 · amb −49.4 · music −54.6; field amb −55.95 with the wind loop at 0 dB vs **−49.86 bed only** → the wind loop trim set **+6 dB** (`AMB_TRIM_DB`): now **−49.95** (the field keeps its bed level; warn margin 12.99 → 12.18 dB, still ≥ 6); boss amb −46.9 · music −51.1
- §5 order warn > hit > skill > amb > music: amb and music are the two lowest everywhere; **hits are 1.1 dB over the warning cue** (combat set, sound lane's) and the bed is about −10 rather than −12; music sits −15.5 (camp) / −18.5 (field) under the warning, 5–8 dB under the bed (target ≈ 3): left at the old trims (§5 "starting point"), to be set by ear
- music voices: ≤ 2 during any fade (older fade cut at once; a loop crossover inside a fade keeps only the newer repeat)

## 5. Final run (2026-12-07, heavylock `evening-final`)
- tsc pass · vitest 93 files **1491/1491** (golden files `ninjaGolden` + `rulesetGolden` 66/66) · **lifecycle 20/20** on a plain build (`npm run build` settings; the public Seyrin build times out lifecycle check 2, which waits 120 s for a bot to finish a run: not a pass / fail of this lane)
- ring oracle without the flag (baseline): 24/24 FAIL as with `?evening=1`; ring-covered frames **identical** in 23 configs, frost boss Low landscape 22 → 21 with the flag; player-covered frames differ by ±1–3 (HUD button fades are real-time CSS, not stepped) → the evening adds no occlusion; the failures are the oracle's existing offenders (player marker after the ring, HUD buttons, grass / crystals)
- audio again with the wind trim: the table in §4

## 6. Team A review fixes + merge of `origin/main` (run 2026-12-08/09, heavylock `evening-review`)
Review: `docs/design/REVIEW-teamA-2026-12-08-evening.md`. Fixes: sky colour per stage (`EVENING_SKY`), meadow arena exposure 1.00 → 1.05 by the arena weight, camp glass .35 → .15. Same PC set-up as above. **Android / iPhone: ยังไม่ได้ทดสอบ.**
- tsc pass · vitest 97 files **1624/1624** (golden included) · **lifecycle 20/20** (plain build) · Seyrin build with `real-v03-cc0-amb` builds
- shots `C:/SYNES_ASSETS/review/evening-2026-12-08/` (same seed 3, same spots as §1, plus the arena edge = the boss frame with the arena weight held at 0.5 by `View.qaAtmosW`):
  - `shots/`: 3 stages × Low / Medium × land / port × before / evening (168 PNG) · `shots-wide/`: `?cam=wide`, Low, both orientations (84 PNG) · `shots-high/`: High, landscape (42 PNG)
  - contact sheets (before | after, camp / field / boss / arena edge per stage): `shots/contact-sheet-low-land-default.png`, `shots-wide/contact-sheet-low-land-wide.png`, `shots-high/contact-sheet-high-land-default.png`
  - 0 page errors in all 42 pages

### 6.1 Cost (§7.4)
- **Low, default and wide camera, every stage / orientation / frame: 0 draw calls, 0 triangles, 0 lights (2), 0 post passes (none), shadow map off: identical before / after**
- Medium / High: lights 3 = 3, post pass on = on; calls −3 to +3 and triangles −12 % to +1 % on some frames (the shadow pass follows the DES-046 sun and the nearer meadow fog); no mesh, light or pass added

### 6.2 Warning rings vs the baseline (no flag)
`evening-shots.mjs` counts ring pixels per frame (changed ≥ 40 when the warnings are hidden, within 70 of #FF7A1A / #FF3355). That count moves when the ground behind a ring changes: when the ground gets darker, more of the ring's soft glow passes the "changed ≥ 40" test, and those glow pixels have a low contrast, so p05 drops although no ring pixel got weaker. `tools/qa/ring-same-pixels.mjs` compares only the pixels that are ring pixels in both frames (`same-pixels.json` + `same-pixels-*.txt` in the shots folder).

Luminance contrast p05, before → evening (per-frame count | same pixels):

| frame | ring | meadow Low land | meadow Low port | meadow Medium land | meadow Medium port |
|---|---|---|---|---|---|
| boss (arena weight 1) | orange | 4.36 → 4.01 \| **4.36 → 4.36** | 4.83 → 4.83 | 3.57 → 3.61 \| 3.61 → 3.61 | 3.86 → 3.86 |
| boss | red | 1.15 → 1.15 | 1.19 → 1.19 | 1.32 → 1.29 \| 1.32 → 1.28 | 1.40 → 1.40 |
| arena edge (0.5) | orange | 3.73 → 3.25 \| **3.73 → 3.96** | 3.76 → 3.26 \| **3.79 → 3.96** | 2.78 → 3.01 \| 2.92 → 3.05 | 2.78 → 2.99 \| 3.00 → 3.15 |
| arena edge | red | 1.21 → 1.18 \| **1.211 → 1.184** | 1.29 → 1.27 \| **1.294 → 1.268** | 1.30 → 1.31 \| 1.30 → 1.32 | 1.41 → 1.43 \| 1.42 → 1.44 |

- **boss frame: the ground behind every ring is identical before / after on all 21 pairs** (same-pixel ground luminance equal) → the exposure fix works; the round-1 drop (meadow orange 4.83 → 3.61) is gone. Meadow Low land 4.36 → 4.01 in the per-frame count = 6 extra glow pixels; on the same pixels 4.36 = 4.36
- meadow Medium land boss red 1.32 → 1.28: the ground behind is identical, the ring pixels themselves differ (ring luminance .2057 → .2079): not the evening's light; most likely the ring's animation at screenshot time (not proven)
- **arena edge, orange: up on the same pixels everywhere** (meadow Low 3.73 → 3.96, Medium / High 2.92 → 3.05, wide 3.73 → 3.96 and 3.79 → 3.99; frost 1.07 → 1.10, 1.08 → 1.12, 1.00 → 1.02)
- **arena edge, red, meadow Low only: p05 down 0.017–0.027** (land 1.211 → 1.184, port 1.294 → 1.268, wide land 1.210 → 1.186, wide port 1.321 → 1.304); median up 0.12 (2.03 → 2.15) and dRGB p05 up (112.1 → 116.5); Medium / High up. Windleaf arena edge orange p05 −0.001 to −0.006 (1.057 → 1.056, 1.041 → 1.039, wide port 1.082 → 1.076, Medium port 1.324 → 1.321), median up
  - why: at weight 0.5 the exposure is 1.025 (field 1.00 → arena 1.05, the position blend from the review) instead of 1.05, and the ground behind the ring is about 8 % darker (luminance .0966 → .0884); the few red-ring pixels whose ground is brighter than the ring get closer to it
  - by "nothing below the baseline" these are **not a pass: team A to judge** (team B keeps the review's values)
- frost and windleaf boss frames: identical before / after (arenas keep their own blend)
- luminance ≥ 3:1 still fails before and after for the red rings and the frost / windleaf orange rings (§3, the baseline's own)

### 6.3 Sound
- not re-rendered: the only sound change is the camp glass gain (.15), which the offline render does not play (it fires when walking back into the camp from ≥ 8 m). §4 numbers stand. **Nobody has listened:** if it sounds like breaking glass, set `CAMP_CHIME.gain = 0` in `src/sound/lane.ts`

### 6.4 §7 gaps before default-on
- done this round: wide camera (Low), arena edge, High smoke (landscape)
- **not done:** crops of ring / hero (only full frames), a warning over the ult, wide camera on Medium, High portrait, and every phone check (§7.4 on iPhone / Android)
