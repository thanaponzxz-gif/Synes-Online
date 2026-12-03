# DES-010 local crab production

Uses the owner's existing Blender 5.3, its bundled NumPy and installed Node/Three.js.
No download, service, live Blender session, game-code edit or upload is needed.
Run from repository root. Set `$crabBlender` to the local Blender executable and
`$crabNode` to the local Node 26 executable; no machine-specific paths are stored here.

```powershell
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/build_crab.py -- --stage preview
& $crabNode tools/blender/boss_crab/pack_crab.mjs
& $crabNode --experimental-strip-types --no-warnings tools/blender/boss_crab/check_crab.mjs
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/verify_crab.py
& $crabNode tools/blender/boss_crab/verify_three.mjs

& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/build_crab.py -- --stage combat
& $crabNode tools/blender/boss_crab/pack_crab.mjs --combat
& $crabNode --experimental-strip-types --no-warnings tools/blender/boss_crab/check_crab.mjs --combat
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/verify_crab.py -- --combat
& $crabNode tools/blender/boss_crab/verify_three.mjs --combat
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/make_sheets.py
```

Stop on any nonzero exit code. `verify_crab.py --metrics-only` skips renders;
append `--combat` to select C1. Checks use the actual delivered GLB. Quarter-tick
pose checks cover interpolation, floor, envelope, loop/hold and bone-length error.
The Three.js check uses a PNG-dimension shim and CPU skinning; it is not WebGL QA.

Input hash is pinned. `preview` starts from raw; `combat` loads the same private
production mesh/rig and preserves its two locomotion actions. The library `.blend`
includes packed source atlases, independently of delivery texture quantization.
Packing is skipped when the current file already matches its packed record.
Run the validator after packing to regenerate the matching hash/manifest.

All outputs, including private source, production master, images, metrics and
manifests, stay in ignored `assets/_inbox/`. Preview has 2 clips; combat has 10.
Manifest schema is `synes.boss-manifest/1`, not the hero contract. Status remains
`REVIEW`. Game integration, VFX/telegraph timing, mobile/performance/lifecycle QA
and owner approval are separate work; these scripts do not claim them complete.

## v02 pose revision

`build_crab.py --stage combat --version v02` reads the v01 private production
master and writes `mon_boss_crab_work_v02.blend` plus the v02 GLB/production record.
It preserves v01/raw. Run packing and both validators with `--combat --version v02`.
Use `verify_crab.py -- --combat --version v02 --metrics-only` for metrics without
studio renders. `verify_master.py` reopens and checks the private v02 master.
`compare_game_angle.py` renders v01/v02 at fixed perspective, 844x390, with v01
idle 110 pixels wide; compare images are left v01/right v02. It writes hashes
and projected measurements into the private comparison JSON. These Blender
renders do not reproduce in-game lighting, fade, telegraphs or mobile performance.

## v03 underside texture revision

This starts from the immutable delivered v02 GLB, not a new animation export.
`tint_v03.py` rasterizes exclusive underside/inner-claw UV ownership, protects
other surfaces and moss, starts with the prescribed 0.60 sRGB palette blend,
then refines exposed facets (specified facet palette at 1.08 gain, retaining
brighter source detail). Roughness is 0.80 and metallic 0 within the owned mask;
AO and texels outside that mask remain unchanged. No runtime emissive is added.
All art, masks, reports and the cleaned production master remain in the inbox.

```powershell
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/tint_v03.py -- --mix 0.60
& $crabNode tools/blender/boss_crab/patch_v03.mjs
& $crabNode tools/blender/boss_crab/pack_crab.mjs --combat --version v03
& $crabNode --experimental-strip-types --no-warnings tools/blender/boss_crab/check_crab.mjs --combat --version v03
& $crabNode tools/blender/boss_crab/audit_v03.mjs
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/verify_master.py -- --version v03
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/verify_crab.py -- --combat --version v03
& $crabNode tools/blender/boss_crab/verify_three.mjs --combat --version v03
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/compare_texture_v03.py
```

Run sequentially and stop on any nonzero exit. Packing must say `alreadyPacked`.
The patch/audit preserve every non-image buffer view and all contract JSON;
the audit also compares the two manifests after removing version, output and
texture byte counts. It verifies unchanged raw/v01/v02 hashes, unchanged AO,
out-of-mask texels and the actual delivered roughness/metallic values.

Comparison images are left v02/right v03 at 844x390 per half. Whole-crab RGB
selection uses the same >24 RGB-difference threshold and weighted mean as Team B,
but Blender lighting and rendering are different from the game. The visible UV
mask is measured separately for the slam17/roar15 target (Y >=70, gain >=15).
The temporary mask shader is used only for review and never enters the GLB.
Read `comparison.json.targetAccepted`; the renderer writes measurements even
when that visual target is false. Game/mobile/fade/telegraph QA remains separate.

## v04 gait

RIG-CRAB-1, owner order 2026-12-04. Run sequentially, from the repository root:

```powershell
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/gait_v04.py -- --inbox assets/_inbox
& $crabNode tools/blender/boss_crab/patch_v04.mjs assets/_inbox
& $crabNode tools/blender/boss_crab/audit_v04.mjs assets/_inbox
& $crabBlender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/blender/boss_crab/render_v04.py -- --inbox assets/_inbox
& $crabNode tools/blender/boss_crab/finish_v04.mjs assets/_inbox
```

The author opens the immutable v03 master and saves a new v04 master. Its baseline
export is compared with delivered v03 locomotion before accepting the new keys.
Only walk/idle channels are transplanted by name; all 401 original buffer views
are retained byte for byte (including now-unused old locomotion data). No mesh,
skin, texture, bone or other clip is changed. Walk lands FL/BR/FR/BL at 0/3/12/15,
swings for eight ticks and keeps the marker contract at 0/12. Idle plants all feet.
Quarter-tick audit uses Three.js CPU skinning; contacts use a 2 mm tolerance.
Leg stretch compares hip-knee and knee-ankle distances to bind lengths; body
translation is measured separately from segment length. Walk stance follows a
linear in-place path; this does not assert zero world-space sliding at game speed.
Strips are top v03/bottom v04, with tick order in their adjacent README.
Finalization refreshes locomotion measurements, runs the actual boss checker,
hashes inputs/deliverables and writes the English RESULT and provenance.
Stop on any failure. REVIEW only; Team B integration and device QA still required.
