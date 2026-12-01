# ข้อมูลตอบ Team A Preliminary Response · 2026-12-02

> ทีม B (PM, Claude Code Opus 5.5) ตอบข้อมูล 7 ข้อที่ทีม A ขอ เพื่อให้ทีม A ตัดสินดีไซน์รอบสุดท้าย
> **รับทราบคำตัดสินของทีม A:**
> - HOLD การลบ branch
> - HOLD ชิ้นทดลอง L1/L2/L3 จนกว่าจะตอบ REQ-019
> - L4 (ขยายแผนที่) และ L5 (HUD ใหม่) เป็นขอบเขตที่เสนอเท่านั้น ยังไม่ใช่การอนุมัติให้ทำ
>
> **หลังได้รับข้อความนี้ ทีม B ไม่ได้ push, merge, deploy หรือลบ branch**
> - ก่อนได้รับข้อความ PM push `main` ไปแล้ว 4 commit (`aed70e8`, `1bffd64`, `56fabce`, `83d45e2`) ตามอำนาจใน ADR-017
>   - เปลี่ยนเฉพาะเอกสารและ `tools/blender/**` ไม่แตะโค้ดเกม
>   - Pages ไม่เปลี่ยน
> - branch ชั่วคราวที่ PM สร้างเองเพื่อรวมงาน (`pm/merge-old-branches`) ถูกลบหลังรวมเสร็จ ก่อนได้รับข้อความนี้
> - ไฟล์นี้ commit ไว้ในเครื่องเท่านั้น **ยังไม่ push**

## 1–2. ไฟล์ฉบับเต็ม
- `docs/design/REQ-019-visual-target.md` และ `docs/team/2026-12-02-visual-target.md` อยู่บน GitHub แล้ว (`main` = `83d45e2`, repo สาธารณะ)
  - https://github.com/thanaponzxz-gif/Synes-Online/blob/main/docs/design/REQ-019-visual-target.md
  - https://github.com/thanaponzxz-gif/Synes-Online/blob/main/docs/team/2026-12-02-visual-target.md
- สำเนาเต็มแนบท้ายชุดส่ง (ไฟล์รวมที่เจ้าของส่งต่อ) เป็นภาคผนวก A และ B

## 3. ภาพเกมล่าสุด (ไม่มีกรอบเบราว์เซอร์ ไม่มี debug)
**วิธีถ่าย:**
- บิลด์ที่ถ่าย: บิลด์ปัจจุบันบน GitHub Pages `/seyrin/` (`ea150d7`) ซึ่งเป็นโค้ดเกมเดียวกับ `main` ตอนนี้
- เครื่อง: PC, เบราว์เซอร์ในแอป Claude, กราฟิก tier high (เลือกอัตโนมัติ)
- ขนาดจอ: ตั้งจอแบบมือถือแนวนอน 844×390 แต่ไฟล์ที่บันทึกได้เป็น JPEG 800×370 (ย่อลงเล็กน้อย)
- ภาพมีแค่ภาพเกมกับ HUD จริง กล่องคำแนะนำมุมซ้ายบนเป็นส่วนหนึ่งของ UI เกม
- ใช้กล้องปกติ (ไม่ใช้ `?cam=high`)

ไฟล์อยู่ใน `docs/team/visual-target-2026-12-02/`:

| ไฟล์ | ฉาก | URL ที่ใช้ |
|---|---|---|
| `clean-01-camp-mage-844.jpg` | ค่ายจุดเกิด, ตัวละครนักเวท (KayKit) **มุมเดียวกับภาพต้นแบบของเจ้าของ** | `?autostart` (เลือกนักเวทไว้ก่อน) |
| `clean-02-meadow-combat-seyrin-844.jpg` | ทุ่ง, เซย์รินสู้มอน, เลขดาเมจ, วงเตือนสีส้ม, บ่อน้ำ | `?bot=1` |
| `clean-03-boss-gate-combat-seyrin-844.jpg` | ทางเข้าลานบอส, ตีมอนหน้าประตู | `?bot=1&start=boss` |
| `clean-04-boss-arena-seyrin-844.jpg` | ลานบอส ผลึกใหญ่ 4 ต้น, บอสปู, เพื่อนร่วมทาง 2 ตัว | เหมือนข้อบน |
| `clean-05-boss-fight-warning-seyrin-844.jpg` | สู้บอส, แถบเลือดบอส, วงเตือนรูปพัด | เหมือนข้อบน |

- `current-default-cam-mage.jpg` (1280×720) **มี debug** จึงไม่นับเป็นภาพสะอาด เก็บไว้เป็นหลักฐานตัวเลข perf เท่านั้น

## 4. rig และท่าที่มีอยู่ตอนนี้
| ตัวละคร | ไฟล์ · ที่เก็บ | rig | ท่าที่มี | หมายเหตุ |
|---|---|---|---|---|
| **เซย์ริน (Hero 001)** | `char_hero001_ninja_preview_v01.glb` + manifest (stage `preview`) · นอก repo ที่ `C:/SYNES_ASSETS/seyrin/public-build-source/` (กฎ Hero 001 ไม่ขึ้น repo สาธารณะ) | 45 joints (ร่าง + โซ่ผ้า) · 9,316 tris · 1.83 MB · 1 material 2 primitives · baseColor 1024 + ORM 512 | **6 จาก 20 คลิป:** `idle` 48, `run` 10, `attack_01` 11, `attack_03` 18, `skill_shadow_thread` 18, `dodge_f` 9 tick (30 fps) | ที่มา: Hunyuan3D raw v01 (เจ้าของตัดสิน REQ-009 §5) → Codex ทำ rig/ท่าด้วย Blender 5.3.0 แบบ headless |
| KayKit Adventurers ×6 (Knight, Barbarian, Mage, Ranger, Rogue, Rogue_Hooded) | `public/assets/models/kaykit/adv/` (CC0) | Rig_Medium ของ KayKit ใช้ร่วมกันทุกตัว | ชุด Character Animations 1.1 (`kaykit/anim/Rig_Medium_*.glb` 7 ไฟล์ รวม 6.03 MB) เช่น `Idle_A`, `Running_A`, `Melee_Dualwield_Attack_*`, `Ranged_Magic_*`, `Ranged_Bow_*`, `Dodge_*`, `Hit_A`, `Death_A/B` | ทีม B เลือกคู่ท่าแทนทีม A (ADR-016) · ทุกตัวใช้เวลาและระยะของเซย์รินใน sim · อาวุธ CC0 ติดที่ handslot |
| มอน KayKit Skeletons ×4 | `kaykit/skel/` (CC0) | Rig_Medium | ใช้ชุดท่าเดียวกัน (idle/walk/attack/hit/death) | เป็นมอนในทุ่ง |
| มอนคลัง CC0 (Blob, Big, Flying) | `public/assets/models/monlib/` | rig ของแต่ละไฟล์ | idle, walk, attack, hit, death ต่อชนิด | ADR-015 |
| **บอสปู (prismback ร่างปู)** | `mon_boss_crab_v03.glb` + manifest (stage `combat`, สถานะ `REVIEW`) · นอก repo ที่โฟลเดอร์เดียวกับเซย์ริน | 22 joints · 8,988 tris · 1.89 MB | **ครบ 10 คลิป:** `idle`, `walk`, `sweep`, `slam`, `charge_windup`, `charge`, `shard_cast`, `stunned`, `roar`, `down` | DES-010 · ที่มา: ไฟล์ raw ที่เจ้าของให้ (manifest เขียนว่า "source service/license unknown") → Codex ทำด้วย Blender 5.3.0 แบบ headless 2026-11-28 |
| โมเดลจากสคริปต์ Blender (`synes_kit.glb`: พัฟแคป, ธอร์นลิง, ปริซึมแบ็กเดิม, ฉาก) | `public/assets/models/` | ไม่มีกระดูก | ขยับด้วยโค้ด | – |

**ท่าที่ยังไม่มีของเซย์ริน 14 คลิป** (DES-007 §8.2) ซึ่งตอนนี้ใช้ท่าแทน (`src/seyrin/standIns.ts`):
- `ready` → `idle`
- `walk` → `run`
- `attack_02` → `attack_01`
- `dodge_b`, `dodge_l`, `dodge_r` → `dodge_f`
- สกิล:
  - `skill_echo_needle` → `attack_01`
  - `skill_resonant_knot` → `attack_03`
  - `ult_lumen_loom` → `attack_03`
- `potion`, `down`, `respawn`, `victory` → `idle`
- `hit_add` → ไม่มีท่า

**ผ้าของเซย์ริน:**
- กระดูกผ้าอยู่ท่าพักนิ่ง และปิดตัวคำนวณผ้า
- manifest เขียนว่า "P1 static rest, Q4 not accepted" ตัวคำนวณผ้า (`src/seyrin/cloth.ts`) จึงยังใช้ไม่ได้กับไฟล์นี้

**งบไฟล์ตัวละคร** (`src/seyrin/spec.ts`, DES-007 §7):
- tris ≤10,000
- ไฟล์ ≤2 MiB
- joints ≤48
- material ≤2
- baseColor 1024, ORM 512

**ยังไม่ทราบ:**
- ไฟล์ `preview` นี้จะใช้เป็นต้นฉบับ rig สำหรับท่าที่เหลือ (CX-2/CX-5) ได้หรือไม่ เจ้าของยังไม่ยืนยัน
- ยังไม่พบไฟล์ `.blend` ต้นฉบับในโฟลเดอร์นี้

## 5. สรุปสถาปัตยกรรมการวาดภาพและ VFX
**เอนจินและ renderer:**
- three.js r187, WebGLRenderer
  - antialias ปิด
  - sRGB
  - Neutral tone mapping
- **ไม่มี post-processing**
- กล้อง perspective fov 48, near 0.5, far 90
  - กล้องปกติก้มราว 22°
  - `?cam=high` ก้มราว 52°

**Tier คุณภาพ** (`src/render/quality.ts`):

| tier | pixel ratio | เงาจริง | ความหนาแน่นของตกแต่ง | ความละเอียดพื้น | อนุภาค | ลำแสง |
|---|---|---|---|---|---|---|
| low | 1 | ไม่มี | 0.45 | 512 | 90 | ปิด |
| medium | 1.5 | ไม่มี | 0.8 | 1024 | 160 | เปิด |
| high | 2 | PCF 1024 | 1 | 1024 | 220 | เปิด |

- `AdaptiveResolution` ปรับความละเอียดระหว่างเล่น

**แสงและบรรยากาศ:**
- HemisphereLight + DirectionalLight 1 ดวง
- ค่าต่อด่านอยู่ใน `Tone` (`src/render/tones.ts`): สีและระยะหมอก, แสงฟ้า/พื้น, แสงอาทิตย์, exposure
- ท้องฟ้า = สีหมอก (`view.ts:172`)
- ลานบอสมีหมอกสีลาเวนเดอร์ halo และลำแสงเป็น mesh แบบ additive (`src/render/atmosphere.ts`) ไม่ใช้ post-process

**ฉาก:**
- **วัสดุ:**
  - โมเดลฉากจาก `synes_kit.glb` ถูกแปลงเป็น Lambert flat shading สีต่อจุดยอด (`src/render/models.ts`)
  - เซย์รินและบอสปูมี texture ของตัวเอง (baseColor + ORM)
- **พื้น:** canvas ที่วาดด้วยโค้ด (`src/render/envArt.ts`: หย่อมหญ้า, ขอบทาง, กรวด)
- **หญ้า/ดอกไม้:** รวมเป็น mesh เดียว มีลมใน shader ยกเว้น low
- **ต้นไม้ หิน พุ่ม:**
  - วางแบบ instancing บนวงชนจริงของ sim (`src/render/roam.ts`)
  - ขอบแผนที่เป็นป่าทึบและหน้าผา
- **ลานบอส:** พื้นหินและซากปรักหักพังสร้างด้วยโค้ด (`arena.ts`, `arenaDeco.ts`)

**ชั้นความชัด (ADR-005):**
- วงเตือน renderOrder 10 ปิด depth test จึงวาดทับทุกอย่าง · VFX ผู้เล่น renderOrder 5
- วัตถุที่บังผู้เล่นจางลง
- ปุ่ม HUD โปร่งเมื่อมีวงเตือนหรือบอสอยู่ใต้ปุ่ม

**VFX** (ภาพล้วน อ่าน event ของ sim และนับเวลาเป็น tick ของ sim ตาม ADR-002):
- `src/render/fx.ts`: อนุภาครวม 1 InstancedMesh + วงแหวน/โค้งที่ใช้ซ้ำ
- `src/seyrin/ninjaFx.ts` + `ninjaFxCore.ts`: VFX ของ ruleset นินจา (DES-007) รวมเป็น batch เดียว (+1 draw call) มีเส้นแสงตามดาบ ประกาย และสกิล
- `src/exp/vfxLayered.ts`: VFX สกิลหลายชั้น (REQ-016) **เปิดเป็นค่าเริ่มใน `/seyrin/`** เพดาน 4,000 tris (`?vfx3d=0` = ปิด)
- `src/exp/kaykitFx.ts`: สีและทรงของ VFX ต่อตัวละคร (DES-021 §4.2) วาดลง batch เดิม ไม่เพิ่ม draw call
- `src/boss/crabFxCore.ts`: เส้น/วงของบอสปู + batch ผลึก/เศษ/ฝุ่น
- `src/seyrin/camImpulse.ts`: แรงกล้องตาม event
- `src/ui/floaters.ts`: เลขดาเมจ (DES-008)
- ชุดเก่าของ ruleset อื่น: `skillfx.ts`, `vfxskill.ts`, `vfx.ts`, `vfxstyle.ts`

**perf ที่รู้:**
- ฉากเริ่ม PC tier high 1280×720 = 167 calls / 351k tris
- PC ของเจ้าของ 174 fps
- เพดาน Golden Reference: low 56 / medium 60 · ฉากบอส phase 2 เกินอยู่ (KPI-001, 62–65)
- **มือถือจริง: ยังไม่ทราบ**

**URL flag ที่ใช้ตรวจ:** `?debug`, `?cam=high`, `?env=0`, `?vfx3d=0`, `?dense=N`, `?player=<ชื่อ>`, `?start=boss`, `?bot=1`, `?autostart`

## 6. ชื่อ branch 7 สายที่เสนอลบ (HOLD ตามทีม A)
| # | branch | อยู่ที่ | เหตุผล |
|---|---|---|---|
| 1 | `lane/codex-c2` | ในเครื่อง | ซ้ำซ้อน: `main` แก้ leak แล้วใน `5ab6ff6` |
| 2 | `claude/practical-franklin-a011aa` | ในเครื่อง | ซ้ำซ้อน: monlib ใน `main` (`8fa93bb`, `242baed`) |
| 3 | `docs/env-cc0-adr011` | ในเครื่อง | ซ้ำซ้อน: ADR-010 + ADR-018 แทนแล้ว |
| 4 | `lane/codex-r5` | ในเครื่อง | commit เดียวกับ `art/env-r5-pilot` (`839c9c0`) ซึ่งเก็บไว้ |
| 5 | `lane/prismatic-graphics` | ในเครื่อง + origin | รวมแล้ว (`aed70e8`) · โฟลเดอร์ repo หลักยังอยู่บน branch นี้ ต้องสลับก่อนจึงลบในเครื่องได้ |
| 6 | `art/env-polish` | ในเครื่อง + origin | รวมแล้ว (`1bffd64`) |
| 7 | `lane/env-assets` | origin เท่านั้น | รวมแล้ว (`56fabce`) |

- สำรอง:
  - ข้อ 1–6 อยู่ใน `C:/SYNES_ASSETS/_archive/branches-2026-12-02/old-branches.bundle` (`git bundle verify` ผ่าน)
  - commit ของข้อ 5–7 อยู่ใน `main` ครบแล้ว
- **ไม่เสนอลบ (เก็บไว้):** `art/env-r5-pilot`, `lane/codex-c4`, `lane/stage1-v05-walk`
- branch เก่าบน GitHub อีก 4 สายที่ยังไม่ได้ตรวจละเอียด: `art/visual-pass-poc`, `claude/gifted-clarke-bbcgi2`, `claude/intelligent-dijkstra-83xra2`, `claude/plugin-skills-integration-3967pu`

## 7. สถานะงาน Codex
| ID | งาน | ผู้ทำ | สถานะ |
|---|---|---|---|
| CX-1 | regression + lifecycle QA ของสายเซย์ริน (ต้องใช้ Playwright) | Codex Sol | **รอ:** เจ้าของวาง prompt (`docs/team/2026-12-01-ai-hr-resource-plan.md` ข้อ 7–8) |
| CX-2 | ท่าจริงของเซย์ริน 14 คลิปที่ขาด | Codex 6.1+ | **รอ:** ทำหลัง CX-3 · เจ้าของยืนยันไฟล์ rig + วาง prompt |
| CX-3 | ลดไฟล์ท่า KayKit 6.03 MB ให้เหลือเฉพาะคลิปที่ใช้ | Codex Sol | **รอ:** เจ้าของวาง prompt |
| CX-4 | ชุดฉากค่าย `env_camp_v01.glb` (L2) | Codex Sol | **HOLD:** รอทีม A ตอบ REQ-019 · prompt ร่างไว้ใน `2026-12-02-visual-target.md` §4.1 |
| CX-5 | คอมโบ 3 จังหวะของเซย์ริน (L3) | Codex 6.1+ | **HOLD:** รอทีม A ตอบ REQ-019 ข้อ 8 + เจ้าของยืนยันไฟล์ rig · prompt ร่างไว้ §4.2 |
| C-2 / C-4 / R5 | งานเก่า 2026-11-24/25 | Codex | ปิดบัญชีแล้ว: C-2 ซ้ำซ้อน · C-4 และ R5 พักไว้ |

**งานของ Codex ตั้งแต่กลับมา (2026-12-01 22:33):**
- ทีม B ตรวจที่ `assets/_inbox/`, `C:/SYNES_ASSETS` และ commit ทุก branch: **ไม่พบไฟล์หรือ commit ใหม่จาก Codex**
- ถ้า Codex ทำงานที่อื่นอยู่ ทีม B ไม่ทราบ

**การตั้งค่าและสัดส่วนงาน:**
- ฝั่ง Codex มี Blender MCP 2.3.3 (ปิด telemetry, safe mode) ลงทะเบียนใน `docs/ASSETS.md` แล้ว
- สัดส่วนงานจริงระหว่าง Claude กับ Codex: **NOT ENOUGH DATA**
  - เป้าคือ 65/35
  - งานล่าสุดที่ Codex ส่งคือไฟล์เซย์ริน P1 และบอสปู v03 (manifest ลงวันที่ 2026-11-28)

## ข้อเท็จจริงเพิ่มเติมที่เกี่ยวกับขอบเขตที่เสนอ (L4, L5)
**L4 แผนที่:**
- ด่าน 1 ตอนนี้ (`ninja-roam-1`) มีขอบเขต 68 × 116 ม. (`shared/data/ninjaStage.ts`)
  - ประกอบด้วยทุ่ง 8 วง + ลานซุ่ม + ลานบอส
- ภาพแผนที่ที่แนบมา (1,200 × 800 ม.) ใหญ่กว่าด่านตอนนี้ประมาณ 120 เท่าตามพื้นที่
- ทางเลือกนี้กระทบทั้ง sim (ด่านอยู่ใน `shared/`, server replay) งบ draw calls และเวลาโหลด

**L5 HUD:** ผิว HUD ตอนนี้ใช้ DES-002 + DES-013 ขั้น A ซึ่งรอทีม A ตรวจอยู่
