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
