# REBORN VFX asset manifest validator

Schema + validator for the 2D VFX/sprite library manifest (docs/reborn/VFX_ASSET_SPEC.md, VFX_SYSTEM_PLAN.md section 3, VFX_STANDARD.md). Engine-free, no dependencies, no art.

- `schema.ts` types, enums and a JSON-schema-like description
- `validate.ts` `validateManifest(obj) -> { ok, errors: [{ path, code, message, th }] }` (`th` = short Thai reason)
- `cli.ts` `node --experimental-strip-types reborn/tools/manifest/cli.ts file.json` (exit 1 when invalid)
- `fixtures/` good example manifests (JSON only, no art); bad cases are built in `validate.test.ts`
- Test: `npx vitest run reborn/tools/manifest`

Rules enforced: 10 categories; frames 1..16; fps in 30/15/10/7.5 and durationTicks = frames*30/fps when frames>1; per-tier (low/medium/high) integer canvas sizes with pivot inside the canvas; space ground/upright/screen (ground needs sourceProjection "flat"); layers only 1/2/4 (5-6 rejected); blends normal/additive (additive only for glow_spark or role impactHighlight); tintMode neutral/fixed; atlas group; unique assetIds; reuse IDs must exist; unknown fields rejected. All values are starting values, NOT TESTED on devices.
