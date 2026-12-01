# N-09 · สำรวจเครื่องมือภายในก่อนเสนอ "Developer Studio" · กะกลางคืน 2026-12-02

- ผู้ทำ: Tools Engineer (subagent, **อ่านอย่างเดียว**) · ฐาน: worktree `pm-main` ที่ `093e39f` (= `main`)
- **ไม่ได้รัน** build, server, เบราว์เซอร์, Blender, เทสต์ใด ๆ · ไม่ได้ checkout branch อื่น (อ่านด้วย `git show` / `git diff --stat` เท่านั้น)
- ทุกข้อใน "ข้อเท็จจริง" อ้าง file:line หรือคำสั่งที่รันจริง (grep / ls / git) · ข้อที่ไม่ได้ตรวจเขียนว่า "ยังไม่ทราบ"
- "ใช้ครั้งล่าสุด" = วันที่ commit ล่าสุดของไฟล์ (`git log -1 --format=%cs`) หรือที่ HANDOFF/qa อ้างถึง ไม่ใช่วันที่รันจริงทุกกรณี

---

## ส่วน A · ข้อเท็จจริง

### A0. สภาพแวดล้อมของเครื่องนี้ (ตรวจจริง)
| รายการ | ผล |
|---|---|
| Playwright ใน `node_modules` ของ repo | **ไม่มี** (`ls node_modules` ไม่พบ playwright/puppeteer; `package.json` ไม่ประกาศ) |
| `tools/qa/pw.mjs:2-3` | `createRequire(...)('playwright')` = ต้องหา Playwright ผ่าน NODE_PATH/ติดตั้งส่วนกลาง **ไม่มี fallback** |
| Playwright ทางอ้อมบนเครื่องนี้ | `docs/knowledge/LESSONS_LEARNED.md:17` (L-027): ใช้ตัวที่มากับ Codex runtime ผ่าน `NODE_PATH=%USERPROFILE%/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules` · พบโฟลเดอร์นั้นมีอยู่จริง (มี `@img`, `@napi-rs`, `@oai`, `@pdf-lib`, `accepts`...) · **ยังไม่ได้ยืนยันว่ามี `playwright` อยู่ในนั้น** (ผม `ls` แสดงแค่ 10 รายการแรก) |
| Node | ไม่อยู่ใน PATH ของ shell ผม (`node: command not found`) · `HANDOFF.md:88`: v26.13.1 portable ที่ `%LOCALAPPDATA%/Programs/nodejs-v26` (พบโฟลเดอร์จริง) ต้อง `export PATH=...` เอง |
| Edge | `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe` มีจริง · เครื่องมือ QA **24 ไฟล์** ฮาร์ดโค้ด path นี้ (หรือ `SYNES_BROWSER`) แล้วส่งเป็น `executablePath` ให้ Playwright |
| ffmpeg | ไม่อยู่ใน PATH (Get-Command ไม่พบ) · 12 สคริปต์ใน `tools/qa/` เรียก ffmpeg (clip, stage1-shots แปลง JPEG ฯลฯ) |
| GPU ในการรัน QA | SwiftShader (`profiles.mjs:LAUNCH_ARGS`) = ซอฟต์แวร์ ไม่ใช่ GPU จริง · ตัวเลข FPS ใช้ไม่ได้ ใช้ได้เฉพาะ draw calls/tris/ภาพ/ความถูกต้อง |
| Blender | 5.3 + MCP ตามคำสั่งงานนี้ (ไม่ได้ตรวจเอง) · สคริปต์ใน `tools/blender/**` ระบุ build ด้วย Blender 4.5.3 (`HANDOFF.md:296`) ไม่ได้ทดสอบกับ 5.3 |

**สรุปความเป็นไปได้บนเครื่อง Claude ตอนนี้:** สคริปต์ `tools/qa/*.mjs` ที่ใช้ Playwright (ราว 56 ไฟล์ที่เรียก `chromium.launch`) **รันไม่ได้ทันที** จนกว่าจะมี Playwright (L-027) · ที่รันได้โดยไม่พึ่ง Playwright: `glb-check.mjs`, `serve.mjs`, `pixeldiff.mjs`(ไม่ได้ — ใช้ Chromium ถอดรหัส PNG), สคริปต์ `.ts` แบบ pure-sim ผ่าน `npx vite-node` (clip-seeds, combo-*, dodge-cd-*, ruleset-golden, seyrin-cloth, boss-inspect), `npm test`, `npm run typecheck`

### A1. ทะเบียนเครื่องมือ (สรุปเป็นกลุ่ม; ทั้งหมดอยู่ใน `main` เว้นแต่ระบุ)

คอลัมน์ "พึ่ง": PW = Playwright+Edge · DS = ต้องมีเซิร์ฟเวอร์ (dist ที่ build แล้ว หรือ vite dev) · BL = Blender · SIM = pure sim ไม่ต้องเบราว์เซอร์ · NODE = node ล้วน

**A1.1 ภาพนิ่ง / ก่อน-หลัง / คลิป (Playwright)**
| เครื่องมือ | path | ทำอะไร / วิธีเรียก (จากหัวไฟล์) | พึ่ง | ล่าสุด |
|---|---|---|---|---|
| shot | `tools/qa/shot.mjs` | `node shot.mjs <url> <outPrefix> [profile] [times] [dpr]` ถ่ายภาพ + พิมพ์ `__synes` info | PW DS | 2026-11-19 |
| stage1-shots | `tools/qa/stage1-shots.mjs` | ภาพ baseline ด่าน 1 ฉากคงที่ seed=1, tier low+medium, `--tag --only --base --qs 'arena=A' --jpeg`, เสิร์ฟ `dist/` ในตัว (`:1-8`) | PW (ffmpeg ถ้าเกิน 15 MB) | 2026-11-21 |
| atmos-shots | `tools/qa/atmos-shots.mjs` | ก่อน/หลังเฟรม tick เดียวกัน + ค่าพิกเซล + draw calls ต่อ tier (DES-004) | PW | 2026-11-21 |
| hud-shots / hud-fixes-shots / hud-fixes-compare / hud-fixes-hint-realtime / hud-press-clip | `tools/qa/hud-*.mjs` | ภาพ HUD ก่อน/หลัง, วัด hit target ด้วย `elementFromPoint`, `--css` ฉีดสไตล์เทียบค่า, compare รวมภาพ | PW DS | 2026-11-20 |
| roam-shots | `tools/qa/roam-shots.mjs` | ภาพแผนที่มุมสูง + มุมกล้องเกมที่จุดคงที่ `--tag before|after --qs` | PW | 2026-11-27 |
| vfx-shots / vfx-calls / vfx-roi / vfx-clip / vfx-layered / ninja-fx | `tools/qa/vfx-*.mjs`, `ninja-fx.mjs` | ภาพ VFX tick เดียวกัน + นับ draw calls เปิด/ปิด batch ผ่าน `__ninjaFx.calls()` / `__layeredFx.calls()` | PW | 2026-11-21 … 11-30 |
| opening-compare / opening-probe / opening-smoke | `tools/qa/opening-*.mjs` | เทียบ look A/B ของฉากเปิด, probe ค่าแสง O1–O9 | PW | 2026-11-21 |
| arena-probe, tele-roi, camera-pullback, c1-rotate | `tools/qa/` | ค่าแสงลานบอส, ROI ขอบวงเตือน, กล้อง pull-back (`?nopull` = before), หมุนจอ | PW | 2026-11-20…24 |
| auto-shots / auto-clip / stage1-clip / combo-clip / clip | `tools/qa/` | คลิปทีละเฟรม: freeze sim + `stepTicks` + screenshot + ffmpeg (`clip.mjs` เป็นต้นแบบ) | PW + ffmpeg | 2026-11-20…21 |
| crab-boss / crab-pose / crab-perf / crab-notes / crab-lifecycle / crab-public / crab-same-result | `tools/qa/crab-*.mjs` | QA บอสปู (DES-010): แต่ละคลิป 10 ท่า, เทียบท่า, perf ก่อน/หลัง `?boss=old`, ผลเท่าเดิม | PW + dev server | 2026-11-28 |
| hero-compare, seyrin-play/-preview/-lan, ninja-placeholder | `tools/qa/` | QA ฮีโร่/เซย์ริน/โหมดเดินเล่นบน dev server (`SYNES_SEYRIN_DIR`) | PW + vite dev | 2026-11-28 |
| pixeldiff | `tools/qa/pixeldiff.mjs` | diff พิกเซลสองโฟลเดอร์ PNG ชื่อไฟล์ตรงกัน (ถอดรหัสใน Chromium) | PW | 2026-11-20 |
| tone-studies | `tools/qa/tone-studies.mjs` | เรนเดอร์ 10 โทน (`?study=&tone=`) | PW DS | 2026-11-19 |

**A1.2 perf / ความเข้ากันได้ (Playwright)**
| เครื่องมือ | path | ทำอะไร | พึ่ง | ล่าสุด |
|---|---|---|---|---|
| bench (`npm run qa:bench`) | `tools/qa/bench.mjs` | เวลาโหลด, FPS ตอนบอทเล่น, heap, draw calls ข้ามโปรไฟล์ `profiles.mjs` (android-low/mid, iphone-class, pc) | PW DS | 2026-11-19 |
| perf-field, baseline | `tools/qa/` | แจกแจง draw call ตามฉาก×tier + ภาพคงที่ | PW | 2026-11-20 |
| dmg-* (11 ไฟล์) | `tools/qa/dmg-*.mjs` | ตัวเลขดาเมจ (DES-008): control, perf 60 วิ, heap ข้าม restart, hidden-tab, replay, oracle | PW | 2026-11-27…28 |
| lifecycle | `tools/qa/lifecycle.mjs` | วงจรชีวิต + layout (20 ข้อ), มี Edge fallback (`:6-8`) · **กฎ CLAUDE.md ข้อ 2 ให้รันก่อนจบรอบ** | PW DS | 2026-11-21 |
| webgl2-probe | `tools/qa/webgl2-probe.mjs` | ตรวจ WebGL2 พร้อมก่อนรัน QA ทั้งชุด; `--exe --channel`; exit 0/2/1/3 | PW | 2026-11-24 |
| playtest-harness | `tools/qa/playtest-harness.mjs` | ให้ agent เพลย์เทสต์ผ่านจอสัมผัสจำลอง (API `/start /act /ui /screen /log`) ใช้กับสกิล `synes-playtest` | PW | 2026-11-20 |

**A1.3 ไม่พึ่งเบราว์เซอร์ (ใช้ได้บนเครื่องนี้ถ้ามี node)**
| เครื่องมือ | path | ทำอะไร | พึ่ง | ล่าสุด |
|---|---|---|---|---|
| glb-check | `tools/qa/glb-check.mjs` | อ่าน .glb ตรง ๆ ไม่มี dependency: ข้อมูล loader เห็น + ตรวจงบ (`--expect --max-tris --max-tex --max-bytes --json`) exit 1 ถ้าไม่ผ่าน; ระบุว่าเกมไม่มี Draco/meshopt/KTX2 (`:5`) | NODE | 2026-11-24 |
| boss-inspect | `tools/qa/boss-inspect.ts` | ตรวจ GLB+manifest บอส (DES-010 §3.1/§3.4) | NODE (`--experimental-strip-types`) | 2026-11-28 |
| serve | `tools/qa/serve.mjs` | static server + gzip `<dir> <port>` | NODE | 2026-11-19 |
| clip-seeds, combo-cadence, combo-compare, combo-golden, dodge-cd-compare, dodge-cd-sameseed, ruleset-golden, seyrin-cloth | `tools/qa/*.ts` | เทียบ ruleset/บอท/โกลเดนด้วย sim ล้วน `npx vite-node` | SIM | 2026-11-20…28 |
| `npm test` (vitest), `npm run typecheck` | `tests/**` ≈ 50 ไฟล์ | เทสต์ตรวจรวม `seyrinInspect.test.ts`, `bossInspect.test.ts`, `skinBounds.test.ts` ทำหน้าที่ตรวจ asset | NODE | 718/718 ที่ `bc4e606` (`QUEUE.md`) |
| make-artifact / make-spike-artifact | `tools/publish/` | แพ็ก dist เป็น Artifact claude.ai | NODE | 2026-11-19…20 |
| after-compact.cjs, setup-windows.ps1 | `tools/hooks/`, `tools/setup/` | hook หลังบีบอัด, ตั้งเครื่อง Windows | NODE / PS | 2026-11-20…21 |
| seyrinInbox.ts | `tools/dev/seyrinInbox.ts` | ปลั๊กอิน vite dev ส่งไฟล์ Seyrin ส่วนตัวจาก inbox (`vite.config.ts:9`) เฉพาะเครื่องนี้/LAN | vite dev | 2026-11-28 |

**A1.4 Blender / art (`tools/blender/**`, `tools/art/**`)**
| เครื่องมือ | path | ทำอะไร | พึ่ง |
|---|---|---|---|
| build_kit.py, verify_kit.py, kit_stats.py | `tools/blender/` | สร้าง/ตรวจ `synes_kit.glb` (ADR-003) | BL (สร้างด้วย 4.5.3) |
| build_env_library.py + `env_library_manifest.json`, render_env_gallery.py | `tools/blender/` | สร้างคลัง env (AUD-1: procedural ล้วน) + เรนเดอร์แกลเลอรี | BL |
| render_chars.py, render_preview.py | `tools/blender/` | เรนเดอร์ตัวละคร/พรีวิว | BL |
| boss_crab/ (12 ไฟล์: build, verify, audit_v03, pack, check, compare_*, make_sheets, tint, patch) | `tools/blender/boss_crab/` | สายผลิต+ตรวจบอสปู v03 | BL + NODE (`check_crab.mjs`, `audit_v03.mjs`, `pack_crab.mjs`) |
| hero002/, seyrin/ | `tools/blender/hero002|seyrin/` | สาย build/pack/check/verify ฮีโร่ 002 และ Seyrin preview (`audit_pose_edges.py`, `verify_render_preview.py`) | BL + NODE |
| slice_hud.py, ui_set_a1_prepare.mjs, ui_set_a1_sheet.mjs | `tools/art/` | หั่น HUD sheet, เตรียม PNG ชุด A1, contact sheet ตรวจรับ | PY / NODE |
| ใช้ได้บนเครื่องนี้ไหม | – | Blender 5.3 + MCP มี แต่สคริปต์เก่าผูกกับ 4.5.3 → **ยังไม่ทราบ** ว่า API ที่ใช้ยังตรง | – |

**A1.5 หน้า HTML เสริม (ไม่ใช่เกม)**
| หน้า | path | ใช้ทำอะไร | พึ่ง |
|---|---|---|---|
| VFX research | `tools/exp/vfx-research/index.html` (+`fx.js`) | ดูเอฟเฟกต์ `fx=slash|bless|bloom` `style=1|2|3` `layer=` `t=` `clean=1` (README) | `serve.mjs` + three จาก node_modules; style 2/3 ต้องมีโฟลเดอร์ Kenney Particle Pack นอก repo |
| PVFX sheet | `pvfx.html`/`pvfx.js`, `sheet.html` | วาง sprite sheet / contact sheet texture | ต้องมีไฟล์ภายนอก |
| capture | `capture.mjs`, `sheet-shot.mjs`, `color-check.mjs` | ถ่ายภาพ/คลิปจากหน้าข้างบน, นับพิกเซลสีส้ม/แดงต้องห้าม | PW |
| Camera compare | `docs/qa/cam-high-2026-12-01/compare.html` (`?pair=N`) | หน้าเทียบสองภาพคู่ (กล้องต่ำ/สูง) hardcode รายการคู่ภาพ (`:22-`) | static |
| Tone gallery | `docs/art/tones/gallery.html` | แกลเลอรี 10 โทน | static |
| Engine spike | `spike/three/index.html`, `spike/playcanvas/index.html`, `qa:spike`, `spike:build` | เทียบเอนจิน (ADR-001) | `vite.spike.config.ts` |

**A1.6 สกิล/เอกสารที่ทำหน้าที่เป็นเครื่องมือ**
- `.claude/skills/synes-playtest/SKILL.md` — ขั้นตอนเพลย์เทสต์ด้วย agent (ใช้ `playtest-harness.mjs`); ข้อจำกัดในไฟล์: เกมหยุดระหว่าง turn ง่ายกว่าเล่นจริง ไม่ใช่เครื่องจริง
- `.claude/skills/synes-pm/SKILL.md` — routine ของ PM · สกิลภายนอก (Apache-2.0) `camera-systems`, `input-systems`, `game-ui-ux`, `game-ai` เป็น markdown ล้วน (`docs/SKILLS.md:§1-2`)
- `docs/SKILLS.md` (83 บรรทัด) ลงทะเบียนสกิล · **ไม่มีสกิลของ "วิธีถ่ายภาพก่อน/หลัง"** หรือ "วิธีรัน QA บนเครื่อง Windows นี้" แม้ L-027 เป็นเรื่องที่ต้องรู้ทุกครั้ง

### A2. ตารางพารามิเตอร์ URL และ window hooks

ruleset ของ main: ค่าเริ่มต้น client = `roam-1` (`shared/sim/ruleset.ts` `CLIENT_DEFAULT_ROAM`; `?roam=0` = `combat-2`); `ninja-roam-1` (+`?stage=2..5`) เปิดได้เฉพาะ **dev server** บนเครื่องนี้ (หรือ LAN ถ้า `SYNES_SEYRIN_LAN=1`) หรือ build `SYNES_SEYRIN_PUBLIC=1` (`main.ts:36-42`, `gate.ts:22-24`) · แฟล็ก `#debug`/`#offline` ใช้เป็น hash ได้ (`main.ts:46`)

**ระดับเกม/ruleset**
| พารามิเตอร์ | file:line | ผล | ruleset |
|---|---|---|---|
| `?ruleset=ninja-roam-1` | `seyrin/gate.ts:23`, `main.ts:41` | เปิดกติกานินจา (dev เท่านั้น) | ninja |
| `?stage=2|3|4|5` | `main.ts:42` | เลือกด่านนินจา 2–5 (graybox) | ninja |
| `?combo=A|B|C|1` | `shared/sim/ruleset.ts:46` | เลือก ruleset path-only; `1`=combat-1 | combo-* / combat-1 |
| `?roam=0` | `ruleset.ts:49` | กลับ combat-2 (path-only) | combat-2 |
| `?start=boss` | `shared/sim/variant.ts:43` (START_VALUES `:8`) | เริ่มที่ห้องบอส | ทุก ruleset (ตาม variant) |
| `?dodgecd=0.55|0.87|17|26` | `variant.ts:43` | คูลดาวน์หลบ (ticks) | ทุก |
| `?seed=N` | `main.ts:223` | seed คงที่ (ใช้คู่ `?offline`) | ทุก |
| `?offline` / `#offline` | `net.ts:10`, `main.ts:46` | ไม่ต่อ server | ทุก |
| `?ult=0` | `main.ts:43` | ปิดอัลติฟรี | ninja |
| `?hero=hero002` | `gate.ts:29` | เลือกฮีโร่ 002 (dev, ไม่ใช่ public build) | ninja |
| `?player=<ชื่อ KayKit>` | `exp/kaykit.ts:338` | เลือกตัวละคร (ADVENTURERS) | ninja (ตรวจ `main.ts:195`) |
| `?party=0..3` | `main.ts:195` | จำนวนปาร์ตี้ KayKit (ค่าเริ่มต้น 2) | ninja |
| `?dense=N` | `main.ts:232` | จำนวนมอนหนาแน่น (เริ่มต้น 2 ใน ninja) | ninja |
| `?monlib=0`, `?kkmon=0` | `main.ts:235` | ใช้โมเดลมอนเดิม / ปิด KayKit มอน | ninja |
| `?boss=old` | `boss/profile.ts:8` | บอสเป็น Prismback แทนปู (before/after) | ninja stage |
| `?bot[=N]`, `?botskills` | `main.ts:202,245` | บอทเล่น (+ใช้สกิลช่อง 2–3) | ทุก |
| `?autostart` | `main.ts:202` | เริ่มเกมทันที | ทุก |
| `?qafreeze` | `main.ts:93` | หยุด sim, ก้าวผ่าน `__synesQA.stepTicks` | ทุก |
| `?nokit` / `?placeholder` | `main.ts:129,160` | ไม่โหลด kit GLB / ใช้ตัวสำรอง | ทุก / ninja |

**ระดับภาพ / กล้อง / env (before-after)**
| พารามิเตอร์ | file:line | ผล |
|---|---|---|
| `?q=low|medium|high` | `render/quality.ts:28` | บังคับ tier (ค่า pref มี `savePref` `quality.ts:20`, UI เลือกที่ `main.ts:366`) |
| `?debug` / `#debug` | `main.ts:217,294-296` | overlay fps/tier/px/calls/tris |
| `?nopull` | `render/view.ts:122` | กล้องก่อน pull-back |
| `?cam=high` | `view.ts:126` | กล้องสูง (แนวนอน; ค่าเริ่มต้นยังเป็นกล้องต่ำ) |
| `?vfx=cur|A|B|0` | `render/vfxstyle.ts:13`, `view.ts:68` | แบบ VFX สกิล / ปิด |
| `?vfx3d=0` | `main.ts:198` | ปิด layered VFX (REQ-016) |
| `?nfx=0` | `main.ts:197` | ปิด VFX+เสียงนินจา |
| `?hud=1` | `main.ts:153` | ปุ่ม DES-002 เดิม (ก่อน-หลังกับ hud2) |
| `?arena=A|B|0` | `render/arenaDeco.ts:23` | look ลานบอส (0/base = ก่อน stage1) |
| `?spire=A|B|0` | `render/arena.ts:14` | หอคริสตัล |
| `?opening=A|B|0` | `render/opening.ts:76` | look ฉากเปิด |
| `?env=0|off|old`, `?wind=0` | `render/envArt.ts:29,31` | env เดิม / ปิดลม |
| `?envlib=1` | `main.ts:133` | โหลดคลัง `env_library_v01.glb` (ไฟล์นี้ยังไม่อนุมัติขึ้น repo สาธารณะ ตาม HANDOFF) |
| `?atmos=0` | `view.ts:85` | ปิดบรรยากาศ |
| `?envfade=0`, `?envpre=0`, `?worn=0`, `?envdetail=0`, `?envgrass=0`, `?glow=0`, `?rays=0` | `view.ts:92,184,191,321,466,330,331` | ปิดทีละชิ้นส่วน env/หญ้า/แสงฟุ้ง/ลำแสง |
| `?tone=<id>` | `main.ts:81` | เลือกโทน |
| `?study=<town|shop|trail|mystery|combat|clearing>&tone=` | `main.ts:140,143`, `study.ts:12` | โหมดแสดงฉากโทน (ตั้ง `__studyReady`) |
| `?seyrin=preview` | `gate.ts:5`, `main.ts:146` | **หน้าดูท่า P1** (dev + loopback เท่านั้น, ต้องเลือกไฟล์ glb+manifest) `?q=low` `previewMode.ts:57` |
| `?floatdebug` | `ui/hud.ts:53` | ดีบัก floaters ดาเมจ |

**window hooks**
| hook | file:line | มีอะไร |
|---|---|---|
| `window.__synesQA` | `main.ts:95-` | `freeze/unfreeze`, `log`, `stepTicks(n,draw)`, `floatSample/Advance/Record/Attempts/PerfReset/Clear/Live/PaintState/Blockers/Trace*/Box`, `floaters()` |
| `window.__synes` | `main.ts:249` | `world, view, perf, log, state, adaptive` (ผ่านนี้สคริปต์ QA teleport ผู้เล่นและอ่าน `renderer.info`) |
| `window.__synesPerf`, `__synesKit` | `main.ts:403-404` | ตัวเลขโหลด, kit โหลดแล้วไหม |
| `window.__SYNES_KIT_URL` | `main.ts:129` | override URL ของ kit |
| `window.__ninjaFx` | `seyrin/ninjaFx.ts:83` | `snapshot()`, `calls()` (draw calls เปิด/ปิด batch) |
| `window.__layeredFx` | `exp/vfxLayered.ts:471` | `snapshot()`, `calls()`, `set(bool)` |
| `window.__studyReady` | `study.ts:41` | สัญญาณพร้อมของโหมด study |

หมายเหตุ: ผมอ่านเฉพาะบรรทัดที่ grep ได้ การครอบคลุมว่า "ruleset ไหนใช้ได้จริง" ของพารามิเตอร์ ninja บางตัว (`party`, `nfx`, `vfx3d`, `dense`, `kkmon`, `monlib`) อนุมานจากว่าอยู่ในบล็อก `seyrin`/ninja ของ `main.ts:190-235` ยังไม่ได้อ่านบล็อกทั้งหมด

### A3. จัดหมวดความสามารถ 9 อย่าง

| ความสามารถ | สถานะ | หลักฐาน |
|---|---|---|
| Combat Sandbox | **PARTIAL** | มี `?bot`, `?dense=N`, `?start=boss`, `?dodgecd`, `?seed`, freeze+`stepTicks`, teleport ผ่าน `__synes.world.player` (`stage1-shots.mjs:63`), `tests/ninjaLab.ts` (โลกควบคุมเอง tick-exact เฉพาะในเทสต์) · **ไม่มี** UI สปอว์นมอน/เลือกศัตรู/ปรับค่าในเกม |
| Animation Preview | **PARTIAL** | `?seyrin=preview` (`gate.ts:5`, `previewMode.ts`) ดูคลิป+รายงานตรวจ+scale/yaw ของ **ไฟล์ Seyrin เท่านั้น** บน dev loopback · `crab-pose.mjs` เทียบท่าปู · คลิป KayKit ยังไม่มีตัวดู (CX-3 BLOCKED, `QUEUE.md`) · `?hero=hero002` สลับตัวทดลอง |
| VFX Preview | **EXISTS** (แต่แยกกัน 2 ที่) | หน้าวิจัย `tools/exp/vfx-research/` (+capture/color-check) · ในเกม `?vfx=`, `?vfx3d=0`, `__layeredFx`, `__ninjaFx` · `exp/vfx-layered` merge แล้ว (`git rev-list main..exp/vfx-layered` = 0) · ข้อจำกัด: หน้าวิจัยต้องมี texture Kenney ภายนอก repo; ไม่มีหน้าเดียวที่เล่นสกิลทั้งชุดแบบ loop |
| Asset Browser | **PARTIAL / ใกล้ MISSING** | `glb-check.mjs` (CLI), `sheet.html` (contact sheet texture), `render_env_gallery.py`, `make_sheets.py`, `ui_set_a1_sheet.mjs`, ทะเบียนตัวหนังสือ `docs/ASSETS.md` · **ไม่มีตัวเปิดดูโมเดล glb แบบหมุนได้** ยกเว้น preview ของ Seyrin |
| Environment Preview | **PARTIAL** | แฟล็ก `?env/?envlib/?spire/?arena/?opening/?stage`, `roam-shots.mjs` (แผนที่มุมสูง + จุดคงที่) · หน้าเดินดูด่านอิสระ `src/walk/*` อยู่ที่ `lane/stage1-v05-walk` (ยังไม่ merge; HANDOFF:659 "ถูกแทนด้วยทุ่งเดินอิสระ") |
| Boss Test Arena | **EXISTS** | `?start=boss` (`variant.ts:43`), `?stage=5` ปู, `?boss=old`, `arena-probe`, `boss-inspect.ts`, ชุด `crab-*` 7 ไฟล์ |
| Before/After Comparison | **EXISTS แต่ DUPLICATE/กระจาย** | สวิตช์ก่อน-หลังในเกม ≥ 9 ตัว (`?nopull ?arena=0 ?opening=0 ?vfx=cur ?hud=1 ?boss=old ?env=0 ?monlib=0 ?vfx3d=0`) + สคริปต์ถ่าย 8+ ตัว + `pixeldiff.mjs` + `compare.html` hardcode · ต้อง Playwright ทุกตัว |
| Performance Profiler | **EXISTS (PC/SwiftShader เท่านั้น)** | overlay `?debug` (`main.ts:294`), `bench.mjs`, `perf-field`, `dmg-perf`, `crab-perf`, `docs/qa/mobile-perf-2026-11-25.md` · **FPS เครื่องจริงยังไม่ทราบ** (PROJECT_SYNES ข้อ 4) |
| Real-time Visual Settings | **PARTIAL** | tier ปรับสดได้ผ่านตัวเลือกคุณภาพ (`main.ts:366`, `quality.ts:20`) + `AdaptiveResolution` (`quality.ts:36-`) · สวิตช์ env เป็น URL ต้องรีโหลด · **ไม่มี** แผงปรับสี/แสง/ฟอกสด · `hud-fixes-shots --css` ฉีด CSS เทียบค่าได้แต่เฉพาะสคริปต์ |

### A4. ซ้ำซ้อน / ค้างใน branch / ควรรวมหรือเลิก

**ซ้ำซ้อนใน main (วัดจาก grep):**
- `chromium.launch` อยู่ใน **56 ไฟล์**; ฮาร์ดโค้ด path Edge **24 ไฟล์**; สร้าง HTTP server ของตัวเอง `createServer` **20 ไฟล์**; ใช้ `stepTicks` **25 ไฟล์**; ใช้ `autostart` **41 ไฟล์**; ffmpeg **12 ไฟล์** (`grep -l` ใน `tools/qa/*.mjs` + `tools/exp/vfx-research/*.mjs`)
- รูปแบบ "serve dist → เปิด `?offline&seed=1&q=tier&autostart&qafreeze` → `stepTicks` → ถ่าย → เขียน report.json" ซ้ำใน `stage1-shots`, `atmos-shots`, `hud-fixes-shots`, `vfx-shots`, `roam-shots`, `perf-field`, `baseline`, `dmg-numbers`, `auto-shots`, `camera-pullback`, `arena-probe`, `tele-roi` (ดูหัวไฟล์ที่ระบุ "same technique as clip.mjs" / "same as atmos-shots")
- ขนาดตัวอย่าง: `stage1-shots` 238 บรรทัด, `hud-fixes-shots` 273, `vfx-shots` 210, `baseline` 143, `perf-field` 130, `atmos-shots` 125, `roam-shots` 70
- `hud-shots.mjs` (DES-002) ถูกแทนด้วย `hud-fixes-shots.mjs` ในเชิงหน้าที่ (ทั้งคู่ถ่าย HUD 844×390 ก่อน/หลัง) → เป็นผู้ต้องสงสัยเลิก (ยังไม่ได้เทียบโค้ดเต็ม)
- `shot.mjs` + `tone-studies.mjs` + `spike-bench.mjs` + `make-spike-artifact.mjs` อายุ 2026-11-19/20 ผูกกับเฟสแรก/ spike เอนจิน (ADR-001 ตัดสินแล้ว) → อาจเข้าคลัง (ยังไม่ทราบว่ายังมีใครเรียก)

**ค้างใน branch ที่ยังไม่ merge (`git rev-list --count main..<branch>`):**
| branch | นำ main | เครื่องมือในนั้น | ข้อเสนอ |
|---|---|---|---|
| `lane/codex-c4` | 2 | `tools/qa/hud-gate.mjs` (164), `hud-gate-measure.mjs` (129), `hud-gate-helpers.mjs` — เกต HUD ของ R5 pilot (`--baseline-dist`, ผ่าน/ไม่ผ่านด้วย exit code) | HANDOFF:659 ระบุ "เครื่องมือตรวจ HUD ยังไม่เคยรัน, ค่าเริ่มต้นชี้ `envlib=1`, ต้องใช้ Playwright" · ซ้ำกับ `hud-fixes-shots.mjs` ส่วนวัด overlap/tele · **ควรหยิบแนวคิด "เกตผ่าน/ไม่ผ่านด้วยเกณฑ์ตัวเลข" มารวม แล้วเลิกสาย** (การลบ branch ต้องถามเจ้าของ CLAUDE.md ข้อ 6) |
| `lane/stage1-v05-walk` | 5 | หน้าเดินดู `src/walk/*` (bench, bots, level, walkMap, ~1,676 บรรทัดเพิ่ม), `tools/qa/walk-bench-e2e.mjs`, `walk-probe.mjs`, `walk-serve.mjs` | HANDOFF:659 "พักไว้ ถูกแทนด้วยทุ่งเดินอิสระ มี GLB ที่ยังไม่อนุมัติ" · ส่วน `walk-serve.mjs` (202 บรรทัด) อาจเป็นต้นแบบ server เฉพาะกิจ (ยังไม่ได้อ่านเนื้อใน) |
| `lane/codex-c2` | 2 | `tools/qa/level-leak.mjs` | HANDOFF:655 "ซ้ำซ้อน: main แก้ leak แล้วใน `5ab6ff6`" → เลิกได้ (ต้องถามเจ้าของ) |
| `lane/codex-r5` / `art/env-r5-pilot` | 2 | (ไม่มีเครื่องมือเพิ่ม มี `cameraField.ts`, `envPilot.ts`) | – |
| `exp/vfx-layered`, `exp/dense-monsters`, `lane/free-roam`, `lane/prismatic-graphics`, `claude/seyrin-engine-0af27e`, `art/env-polish`, `art/env-r4-local` | 0 | merge เข้า main แล้ว (`git branch --merged main`) | เครื่องมือของพวกนี้ (เช่น `vfx-layered.mjs`) อยู่ใน main แล้ว |

(คำสั่ง: `git branch --merged main`, `git rev-list --count main..<b>`, `git diff --stat --diff-filter=A main...<b> -- tools src`; ไม่ได้ checkout)

**หลักฐานว่างาน/ปัญหาเดิมเกิดซ้ำจริง**
- "ไม่มี Playwright บนเครื่องนี้" ถูกบันทึกซ้ำใน HANDOFF **อย่างน้อย 5 ครั้ง**: บรรทัด 549, 570, 610, 643, 711 ("lifecycle QA: ไม่ได้รัน ไม่มี Playwright") และ `docs/night-2026-12-02/12-cx1-partial.md:11-12`, `QUEUE.md` (CX-1 BLOCKED) · วิธีแก้ L-027 มีแล้วแต่ไม่ได้ทำให้เป็นขั้นตอนเรียกใช้ได้
- ตารางของ HANDOFF:659 บอกว่า `hud-gate` ถูกเขียนแต่ "ยังไม่เคยรัน" = ลงแรงเขียนเครื่องมือที่ใช้ไม่ได้ เพราะ environment
- รอบ perf/ภาพก่อน-หลังต่อ lane เกิดต่อเนื่อง: `docs/qa/` มีโฟลเดอร์ผลก่อน-หลัง ≥ 25 ชุด (`ls docs/qa`) เช่น `atmos`, `hud-fixes-v01`, `tele-color-v01`, `vfx-layered-v01`, `cam-high-2026-12-01`, `aud1-...`

---

## ส่วน B · ข้อเสนอ (ไม่เกิน 3 ชิ้น)

เกณฑ์เลือก: ลดเวลา/งานซ้ำที่มีหลักฐาน · ไม่แตะสิ่งที่ผู้เล่นเห็น · ไม่สร้าง "Developer Studio" ทั้งก้อน · งานที่ผมไม่เสนอและเหตุผล อยู่ท้ายส่วนนี้

บริบทงานข้างหน้า (จาก `QUEUE.md`): L1 (rendering `?look=v2`), L2 (asset catalog), L3 (combat/rig), VFX library, boss — ทุกตัวต้องการ "ภาพก่อน/หลังที่ tick เดียวกัน + draw calls" และตัวตรวจ asset

### ข้อเสนอ 1 · ตัวเปิดเครื่องมือ QA ที่ทำให้ Playwright+Edge+node ใช้ได้ในคำสั่งเดียว (`tools/qa/run.cmd`/`run.mjs`) · ขนาด **S**
- **ปัญหา:** ทุกรอบต้องค้นวิธีรันบนเครื่องนี้ใหม่ (node ไม่อยู่ใน PATH, Playwright ไม่อยู่ใน repo, Edge path ฮาร์ดโค้ด 24 ไฟล์, พอร์ต 8080 อาจชน) · ผลคือ lifecycle ที่กฎ CLAUDE.md ข้อ 2 บังคับ "ไม่ได้รัน" ซ้ำ 5 ครั้ง (HANDOFF:549,570,610,643,711) และ `hud-gate` ไม่เคยรัน
- **ต่อยอดจาก:** L-027 (NODE_PATH ของ Codex runtime), `webgl2-probe.mjs` (มี `--exe --channel` และ exit code ชัดเจน), `lifecycle.mjs:6-8` (Edge fallback), `SYNES_BROWSER`
- **สิ่งที่ทำ:** สคริปต์เดียวที่ (1) ตั้ง PATH ของ node portable (2) ตั้ง NODE_PATH ตาม L-027 ถ้าไฟล์มีอยู่ (3) ตั้ง `SYNES_BROWSER` เป็น Edge (4) รัน `webgl2-probe` ก่อนเสมอ แล้วส่งต่อให้สคริปต์ที่ระบุ · เพิ่มสกิล `.claude/skills/synes-qa-env/` สั้น ๆ หรือหัวข้อใน `docs/SKILLS.md`
- **ไม่เปลี่ยนสิ่งที่ผู้เล่นเห็น:** ใช่ (อยู่ใน `tools/` ล้วน ไม่แตะ `src/`)
- **ต้องขออนุญาต:** ไม่ต้องติดตั้งอะไร ถ้ายืนยันได้ว่า `playwright` อยู่ใน runtime ของ Codex (**ยังไม่ทราบ**) · ถ้าไม่มี → ต้องถามเจ้าของก่อนติดตั้ง (devDependency หรือ global) ตาม CLAUDE.md ข้อ 6 · ถ้าจะเปลี่ยน `package.json` ก็ต้องรายงาน

### ข้อเสนอ 2 · ไลบรารีกลาง `tools/qa/lib/` + รันเนอร์ก่อน/หลังหนึ่งตัวที่ไม่เขียน boilerplate ใหม่ทุก lane (`tools/qa/ba.mjs`) · ขนาด **M**
- **ปัญหา:** สคริปต์ถ่ายภาพ 12+ ตัวคัดลอกแกนเดียวกัน (launch + Edge path + serve dist + `?offline&seed&q&autostart&qafreeze` + `stepTicks` + teleport + report.json) แล้วแก้เล็กน้อยต่อ lane · หลักฐาน: grep ตัวเลขใน A4; หัวไฟล์ระบุ "same technique as clip.mjs" และ "same as atmos-shots/vfx-calls"
- **ต่อยอดจาก:** `stage1-shots.mjs` (มี `--tag --only --base --qs --jpeg` ครบ จึงเกือบเป็นรันเนอร์ทั่วไปแล้ว: `:2-3`), `pixeldiff.mjs`, `clip.mjs`
- **สิ่งที่ทำ:** แยก helper (`launch()`, `serveDist()`, `openGame({qs,tier,seed})`, `step(n)`, `teleport(x,z)`, `shot(name)`, `calls()`) แล้วสร้างรันเนอร์ที่รับ "รายการฉาก (tick/ตำแหน่ง)" เป็น JSON + ชุดค่า `--qs` ก่อน/หลัง (เช่น `look=v2` กับ ไม่มี) + เรียก pixeldiff + รวมเป็นแผ่น compare ไฟล์เดียว (แทน `compare.html` ที่ hardcode) · **ไม่ลบสคริปต์เก่า** ย้ายทีละตัวเมื่อจำเป็น
- **ไม่เปลี่ยนสิ่งที่ผู้เล่นเห็น:** ใช่ (ใช้แฟล็กที่มีอยู่แล้ว; ถ้า L1 ต้องมี `?look=v2` นั่นคือโค้ดเกมของ L1 ไม่ใช่เครื่องมือ)
- **ต้องขออนุญาต:** ไม่ต้องติดตั้งอะไรเพิ่มนอกจากข้อ 1 · แต่ต้อง **ทำหลัง** ข้อ 1 เพราะไม่มี Playwright ก็ทดสอบรันเนอร์ไม่ได้ · ตัวเลข FPS ยังใช้ไม่ได้ (SwiftShader) จึงรายงานเฉพาะ draw calls/tris/ภาพ

### ข้อเสนอ 3 · ตัวตรวจ asset ก่อนเข้า inbox ที่ไม่พึ่งเบราว์เซอร์: ยกระดับ `glb-check.mjs` ให้เป็นด่านเดียวของ L2/L3 (`tools/qa/asset-gate.mjs`) · ขนาด **S**
- **ปัญหา:** L2 (asset catalog + license) และ L3 (rig compatibility) ต้องตรวจ GLB จำนวนมากทีละไฟล์ด้วยมือ/เอกสาร · เครื่องนี้ไม่ต้องใช้ Playwright เลยเพราะ `glb-check.mjs` อ่านไบนารีตรง ๆ (`:2`) และบอกว่าเกมไม่มี Draco/meshopt/KTX2 (`:5`) ซึ่งเป็นข้อจำกัดที่ L2/L3 พลาดบ่อย
- **ต่อยอดจาก:** `glb-check.mjs` (`--expect --max-tris --max-tex --max-bytes --max-parts --json`), `boss-inspect.ts`, `tests/seyrinInspect.test.ts`, `docs/ASSETS.md`
- **สิ่งที่ทำ:** เพิ่มโหมดรับทั้งโฟลเดอร์ → ตารางเดียว (ไฟล์, tris, ขนาด, texture, ชื่อ clip/สกิน/กระดูก, extension ที่ต้องใช้ decoder, ตรงกับแถวใน ASSETS.md หรือไม่) เป็นข้อมูลให้ทีม A/PM เติมตาม DES · ไม่ตัดสินสวย/ไม่สวย
- **ไม่เปลี่ยนสิ่งที่ผู้เล่นเห็น:** ใช่
- **ต้องขออนุญาต:** ไม่ต้อง (อ่านอย่างเดียว) แต่ต้องมี node ใน PATH (ใช้ข้อ 1) · ถ้าจะเพิ่ม dependency (เช่นตัวอ่าน glTF) ต้องอ่านโค้ด/license ตาม CLAUDE.md ข้อ 3 — ข้อเสนอนี้ **ไม่ต้องเพิ่ม** เพราะเครื่องมือเดิมไม่มี dependency

### สิ่งที่ตั้งใจ **ไม่เสนอ** (เพราะไม่มีหลักฐานงานซ้ำ หรือเกินขอบเขต)
- Animation Preview ทั่วไป / Asset Browser แบบหมุนดูโมเดล / Environment Preview ใหม่ / Combat Sandbox UI / แผงปรับภาพสด: ไม่พบรายงานว่าคอขวดเกิดจากการขาดสิ่งเหล่านี้ · `?seyrin=preview` และแฟล็กที่มีอยู่ครอบคลุมงานจริงถึงตอนนี้ · ถ้า L3 ต้องดูคลิป KayKit (CX-3) นั่นเป็นงานของ Codex ที่ BLOCKED ไม่ใช่เครื่องมือของ Claude ตอนนี้
- สร้างหน้า "Developer Studio" รวม: ขัด "ห้ามสร้างระบบทั้งหมดล่วงหน้า" (PROJECT_SYNES ข้อ 1) และรันบนมือถือไม่ได้
- Profiler เครื่องจริง: ต้องใช้โทรศัพท์จริง `?debug` เพียงพอสำหรับอ่านค่า; ยังไม่มีผู้เล่นรายงาน FPS (เจ้าของ)

---

## ส่วน C · สิ่งที่ยังไม่ทราบ
1. มี `playwright` อยู่ใน `…/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules` จริงหรือไม่ และเวอร์ชันเท่าไร (เห็นเพียงว่าโฟลเดอร์มี ผม `ls` ได้ 10 รายการแรก)
2. สคริปต์ `tools/qa/*.mjs` ตัวไหนยังรันผ่านจริงบน `093e39f` (ไม่ได้รันสักตัว; "ล่าสุด" ที่ให้ไว้คือวัน commit)
3. ffmpeg อยู่ที่ไหนบนเครื่องนี้ (ไม่อยู่ใน PATH)
4. สคริปต์ Blender ใน `tools/blender/**` เข้ากับ Blender 5.3 หรือไม่ (เขียนไว้สำหรับ 4.5.3)
5. เนื้อใน `lane/stage1-v05-walk` `walk-serve.mjs` และ `lane/codex-c4` `hud-gate*.mjs` ว่ามีส่วนที่ควรนำมาใช้ได้ (ผมอ่านเฉพาะหัวไฟล์/ขนาด)
6. พารามิเตอร์ ninja บางตัว (`party`, `nfx`, `vfx3d`, `dense`, `kkmon`, `monlib`) ทำงานทุกด่านนินจาหรือเฉพาะ `ninja-roam-1` ด่านแรก (อ่านเฉพาะบรรทัดที่ grep)
7. โฟลเดอร์ `public/assets` มีไฟล์ใดบ้างและ `glb-check` ผ่านทั้งหมดหรือไม่ (ไม่ได้รัน)
8. FPS บนเครื่องจริง Android/iPhone: ยังไม่ได้ทดสอบ (ตามที่ PROJECT_SYNES ข้อ 4 ระบุ)
9. ไม่ได้อ่าน `docs/qa/` ทุกโฟลเดอร์ว่าใช้เครื่องมือตัวไหนบ้าง จึงประเมินความถี่ใช้งานจากวันที่ commit ไม่ใช่จำนวนครั้งที่รัน
