# R3-S01 device runs (FrameProbe, saved by serve.mjs)

Short runs are **discovery only**. A gate PASS needs 30 minutes on the real device (QA_STANDARDS, probe gate).
Build: `reborn/spike-s01` `a704f83` · scene: Gen-1 sim, 16×16 m sample, `tier=low&zoom=wide&n=200`.

## 2026-12-12 · iPhone (owner, rough runs)
Device: iOS 18.7 Safari, 4 cores, DPR 3, viewport 430×775 (portrait), model not reported. Heap: not available in Safari.

| Engine | Seconds | Mean FPS | p50 / p95 / p99 ms | >50 ms / >100 ms | Pauses | Draws | Quads / tris |
|---|---|---|---|---|---|---|---|
| Pixi 8.23.0 WebGL | 86 | **59.4** | 17 / 17 / 17 | 5 / 3 | 1 | n/a (no counter) | 556 / 1,112 |
| Three r187 WebGL2 | 78 | **33.5** | 30 / 34 / 36 | 2 / 1 | 0 | **1,194** | 565 / 1,832 |

Read with care:
- Too short for a gate: 1.4 min and 1.3 min instead of 30. Heat and throttling: not measured.
- Three draws one call per quad in this spike (no instancing or batching: known gap since `21f140b`).
  The gap measures this spike's adapters, not what each engine could reach.
- Portrait, while the game is landscape-first. Both runs used the same orientation, so they compare to each other only.
- Safari reports frame times in whole milliseconds (17 = one 60 Hz frame).

Android: not tested · PC: not tested.
