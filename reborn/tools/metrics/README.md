# REBORN performance-metrics tool

Analysis for device runs: 60 s frame windows, VFX screen coverage / overlap, allocation ledger.
Pure TypeScript (no deps, no DOM). Aligned to VFX_STANDARD §C, QA_STANDARDS R14-R16 and the S01 probe
(`spike/reborn-s01/perf/` on `reborn/spike-s01`).

## Files
| File | What |
|---|---|
| `windows.ts` | `splitWindows`, `windowStats`, `analyzeFrames`, `percentile` |
| `coverage.ts` | `analyzeCoverage`: coverage, union, overlap histogram, cumulative alpha |
| `ledger.ts` | `analyzeLedger`: per-window allocations / GC, growth trend |
| `cli.ts` | `node reborn/tools/metrics/cli.ts <log.json> [--window-ms N] [--gap-ms N] [--cell N] [--cap N] [--json]` |

## Method (stated so numbers can be checked)
- **Percentile = nearest-rank.** Sort ascending, take rank `ceil(p/100 * n)` (1-based, clamped to 1..n). The result is always a
  measured value, never interpolated. Same function as the S01 probe. Empty list gives 0.
- **FPS percentiles** are `1000 / (frame-time percentile)`. `fpsP95` is the fps at the 95th-percentile frame time (the slow tail), not the
  95th percentile of fps values. `meanFps = frames * 1000 / measured ms`.
- **Windows** are cut by *measured frame time*, not wall clock: a window closes when its accumulated frame time reaches `windowMs`
  (default 60 000). The frame that crosses the boundary stays in the window it closes. The last window is usually partial (`complete: false`).
  A 30-minute run is 30 complete windows.
- **Excluded samples** add no time and belong to no window: `paused`, `screenOff`, `ms` not finite or <= 0 (`invalid`). Counts are reported in `excluded`.
- **Stalls:** a frame longer than `gapMs` (default 1000 ms) with the screen on is NOT excluded: it stays in frame time (p99, `over100`, max) and is also reported in `stalls {count,totalMs,maxMs}`.
- **Long frames:** `over50` / `over100` count frame times strictly above 50 / 100 ms.
- **Coverage:** exact analytic area of each quad after clipping to the viewport (Sutherland-Hodgman, convex quads only), divided by viewport
  area. Layers add up, so it can exceed 1. Transparent texture parts are counted as given (R14); `alpha` is used only for
  cumulative alpha `1 - prod(1 - a_i)`, items without `alpha` count as 1. `additiveCoverage` sums items with `additive: true`.
- **Union / overlap** use a raster of `cell` x `cell` viewport units (default 2) sampled at cell centres, so they carry a cell-sized error;
  use `cell: 1` for finer. `overCapFraction` is the share of the viewport stacked deeper than `overlapCap` (default 4).
  Real texture alpha and actor silhouettes are not read here (VFX_SYSTEM_PLAN T8 gap).
- **Ledger:** per window, sums of `allocBytes`, `allocCount`, `gcEvents`, `gcMs`, frames that allocated, max bytes in one frame, bytes/s and the last
  `heapBytes`. A field nobody reported is `null` (not measured), never 0. **Trend** = least-squares slope over window index; needs >= 3 windows
  with data (else `insufficient`); `rising`/`falling` when the fitted first-to-last change exceeds 10% of the mean (`threshold`), else `flat`.

## Input log (JSON, any subset)
```json
{ "frames": [16.7, 16.6],
  "samples": [{ "t": 0, "ms": 16.7, "paused": false, "screenOff": false, "allocBytes": 120, "allocCount": 3, "gcEvents": 0, "gcMs": 0, "heapBytes": 52000000 }],
  "viewport": { "width": 430, "height": 775 },
  "items": [{ "x": 0, "y": 0, "w": 100, "h": 80, "rotation": 0.3, "alpha": 0.6, "additive": true }, { "points": [{"x":0,"y":0},{"x":9,"y":0},{"x":9,"y":9},{"x":0,"y":9}] }] }
```
`samples` wins over `frames`. Output is JSON plus Thai summary lines starting with `สรุป` (`--json` for JSON only).

## Known gaps
- The S01 probe saves only aggregated windows (`evidence/device/*.json`), not per-frame logs, so those files cannot be re-windowed here.
  A raw-frame dump (or `allocBytes`/`gc` fields) must be added to the probe for the ledger to have data.
- No pass/fail gate verdict is printed: thresholds stay with QA_STANDARDS; runs under 30 minutes are flagged as discovery only.
- Device status unchanged: PC / iPhone / Android remain NOT TESTED for the Performance Gate.

## Tests
`npx vitest run reborn/tools/metrics` (synthetic logs with known distributions).
