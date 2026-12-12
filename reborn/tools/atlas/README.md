# REBORN atlas toolchain

Engine-free, no dependencies (PNG codec on `node:zlib`). Spec: `docs/reborn/VFX_ASSET_SPEC.md` (Atlas), `VFX_SYSTEM_PLAN.md` T4. All numbers are starting values, NOT TESTED on devices.

| Module | Does |
|---|---|
| `png.ts` | decode (8/16-bit, palette, all filters) / deterministic encode RGBA |
| `slice.ts` | grid sheet -> frames |
| `alpha.ts` | per-frame bbox (visible/opaque), coverage %, semi-transparent fringe %, edge-touch + transparent-frame warnings |
| `trim.ts` | trim per frame, or shared union rect per flipbook (one `trimOffset`, no per-frame re-centre) |
| `pivot.ts` | pivot always on the untrimmed canvas; helpers to map to trimmed / atlas coords |
| `extrude.ts` | edge-pixel bleed, default 2 px |
| `pack.ts` | deterministic shelf packer, no rotation, per-key pages, padding + extrude accounted, oversize rejected |
| `build.ts` | frames -> pages + `atlas.json` + manifest (validated with `../manifest/validate.ts`) |

Groups: one atlas per (group, tier), page `atlas_<group>_<tier>_NN.png`. `standalone` (UV scroll) is rejected by the packer.
Defaults: max page 2048, power-of-two page sizes, padding 2, extrude 2. UV inset is for the renderer (rects exclude the gutter).

CLI (`node --experimental-strip-types reborn/tools/atlas/cli.ts ...`): `slice`, `report`, `pack <config.json> <outDir>` (config: `{maxPage?,padding?,extrude?,assets:[{meta,group,tiers:{low,medium,high:{sheet,cols,rows,count?,pivot}}}]}`; `pivot` is `{x,y}` or a mode name).

Tests: `npx vitest run reborn/tools/atlas`. No art lives in this repo; tests build synthetic images.
