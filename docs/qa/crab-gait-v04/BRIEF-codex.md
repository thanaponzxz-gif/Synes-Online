# Brief: crab boss v04, legs walk out of step (owner order 2026-12-04)

You are the rig/animation producer (Codex, ADR-011/013). Team B (Claude) checks and puts the result in the game.
Owner's words (Thai): every leg of the stage-1 crab boss should move on its own when it walks, not together, like a real crab, driven by its own bones.

## 0. First
- If `assets/_inbox/mon_boss_crab_v04.PROGRESS.md` exists, read it and continue from the last done step. Otherwise create it.
- Update PROGRESS after every step (a few lines: done, numbers, next). The PC loses power often.

## 1. Facts (checked by team B)
- Inputs, private, git-ignored, all in `assets/_inbox/` of this worktree. Never modify them; work on copies:
  - `mon_boss_crab_v03.glb` (sha256 8ed6f5e570027f261714e44c332a8e6c07fc4633ec014d4b45fa2b7c3acdaae4, 1,891,588 bytes), `.manifest.json`, `.production.json`, `.md`
  - `mon_boss_crab_work_v03.blend` (production master saved by the v03 texture step; check that its `walk`/`idle` actions match the v03 GLB before you rely on it)
- The rig already has one 3-bone chain per walking leg: `leg_fl|fr|bl|br` x `_upper|_lower|_foot` (22 bones total). The mesh has 2 walking legs per side. DES-010 says do NOT add legs or bones. Do not rename or add bones.
- Old walk (`tools/blender/boss_crab/build_crab.py`, the `VERSION=='v02'` branch): a diagonal trot. fl+br have the same phase, fr+bl the same phase + pi, so two legs lift and land on exactly the same tick. That is the owner's complaint. Stride +-0.11 m, lift 0.10 m, 2-bone IK in `leg_pose()`, body bob twice per cycle, roll +-1.5 deg, arms +-5 deg.
- Game: no root motion. Walk clip time = distance moved / 1.6 m per cycle (`src/boss/bossClock.ts`). Idle and walk are blended by weight.
- The checker `src/boss/inspectBoss.ts` + `src/boss/spec.ts` needs: exactly the 22 bones and parents, 10 clips with the same names, ticks, loop, markers and phases (walk 24 ticks loop, marker step [0,12]; idle 48 ticks loop), file <= 2,097,152 bytes, 1 skin, <= 4 influences, manifest sha256 and bytes equal to the file.

## 2. Work (headless Blender only)
- Blender: `<local Blender 5.3> --background --factory-startup --disable-autoexec --python-exit-code 1 --python <script> -- <args>`
- NEVER connect to, drive or close the Blender window that is already open on this PC, and do not use the Blender MCP. Open a COPY of the master (save as `mon_boss_crab_work_v04.blend`).
- Re-author ONLY `walk` and `idle`. The other 8 clips stay exactly as in v03.

### walk (24 ticks, exact loop)
- Out-of-step 4-beat gait. Keep the two alternating sets of DES-010 so markers step 0/12 stay true: set A = front-left + back-right lands at tick 0, set B = front-right + back-left lands at tick 12. Inside each set offset the second leg by about 3 ticks (example: touch-down fl 0, br 3, fr 12, bl 15). No two legs may lift off or touch down on the same tick.
- Swing (foot in the air) about 8-9 ticks, stance the rest; at most 2 feet in the air at any tick.
- Small per-leg differences in lift height / stride (+-10-15 %) are welcome, as long as every leg loops exactly.
- Stance feet stay planted on their path, no foot below the floor by more than 0.01 m, bone length stretch <= 1 % (use IK like `leg_pose`).
- Body follows the legs: a small dip after each landing, slight roll/pitch toward the legs in the air (<= 2 deg); claws counter-swing with a 1-2 tick lag plus a small pincer twitch. Claws stay inside the old walk envelope (horizontal radius <= 2.10 m). Root bone and root motion stay 0.

### idle (48 ticks, exact loop)
- Calm weight shift with all feet planted: body sways/rolls side to side (<= 0.02 m, <= 1.5 deg), up/down <= 0.02 m, claws low. Optional: one leg does one small re-plant tap (lift <= 0.03 m). No danger cue.

## 3. Package
- Preferred: make `mon_boss_crab_v04.glb` from the v03 GLB by replacing ONLY the `walk` and `idle` animation data (samplers/accessors/buffer views) with the new keys. Mesh, skin, textures and the other 8 clips stay byte-identical (see `tools/blender/boss_crab/patch_v03.mjs` for a binary patch in this style). Node 26 (local); three.js is in `node_modules`.
- Only if the transplant is impossible: a full Blender re-export, and then the file must stay <= 2,097,152 bytes with unchanged textures. Say which way you used.
- Skin weights: change only if the new walk shows a visible tear at a leg joint. If you change them, report how many vertices and check the other clips.
- `mon_boss_crab_v04.manifest.json`: copy of v03 with version `v04`, new `output` {file, bytes, sha256}, `measurements` that the checker accepts, `tools` (Blender 5.3.0, Codex, date 2026-12-04), status `REVIEW`. Everything else identical.

## 4. Checks (all must pass; write the numbers in PROGRESS and in the result)
- `node --experimental-strip-types --no-warnings tools/qa/boss-inspect.ts assets/_inbox mon_boss_crab_v04 combat` -> every line PASS, ACCEPTED.
- An audit script: every buffer view that is not walk/idle animation is identical to v03; for each leg the lift-off and touch-down ticks; feet in the air per tick (max 2, never two lift-offs or two touch-downs on the same tick); loop error <= 1e-4; lowest foot height; worst bone stretch; widest horizontal radius of the posed mesh in walk and idle.
- Cheap renders (Workbench or EEVEE, small images, keep total render time under ~2 minutes): `assets/_inbox/qa_boss_crab_gait_v04/strip_walk.png` = v03 top row vs v04 bottom row, walk ticks 0,3,6,...,21, side view; also a 3/4 view strip; `strip_idle.png` ticks 0,12,24,36.

## 5. Provenance and scripts
- `assets/_inbox/mon_boss_crab_v04.provenance.json`: tools and versions, steps, scripts used, source files with sha256 (v03 GLB, master blend), license note: "derived from the owner-supplied raw model (source service/license unknown, same as v03); walk/idle animation authored by Codex in local headless Blender; no external service, download or install", status REVIEW, owner approval needed before real use.
- Scripts go in `tools/blender/boss_crab/` (for example `gait_v04.py`, `patch_v04.mjs`, `audit_v04.mjs`). No machine-specific paths inside them (pass paths by argument or env, like the README). Add a short "v04 gait" section to `tools/blender/boss_crab/README.md`.

## 6. Rules
- No install, no download, no network service. Do not commit or push. Do not edit `src/`, `shared/`, `tests/`, `docs/`. Read-only outside this worktree.
- Write files with apply_patch or as .py/.mjs files; never pipe a PowerShell here-string into node.
- Keep console output short (no big JSON or vertex dumps in the log).
- Final answer (the -o result file) in English: what changed, the numbers, check results, file list with sizes and sha256, how long each step took, anything you could not do.
