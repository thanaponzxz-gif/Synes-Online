# N-03 · L3 Combat Preparation + Rig Compatibility + Universal Rig Feasibility

- **ผู้ทำ:** subagent Technical Animator / Gameplay Engineer (Claude Fable 5.2) · อ่านอย่างเดียว · 2026-12-02 (กะกลางคืน)
- **ฐาน:** worktree `pm-main` ที่ `main` = `093e39f` · ไม่ได้แก้โค้ด ไม่ได้รัน Blender, build, dev server หรือ `npm test`
- **วิธีตรวจไฟล์โมเดล:** อ่าน JSON chunk + accessor ของ GLB ด้วย node (สคริปต์ชั่วคราวใน scratchpad `n03/`) และ `sha256sum`
- **ขอบเขตที่ไม่ทำ:** ไม่เสนอแก้ sim, hitbox, damage, server authority หรือ timing (11/12/18 tick, hit 5/5/9) · ไม่อนุมัติ rig แทนเจ้าของ · ไม่ตัดสินดีไซน์ท่า/VFX แทนทีม A
- **สถานะทดสอบ:** PC / Android / iPhone = **ยังไม่ได้ทดสอบ** ทั้งหมด (งานนี้อ่านโค้ดและไฟล์เท่านั้น)

> เส้นอ้างอิง: path สัมพัทธ์จาก root ของ repo · `ไฟล์:บรรทัด` ตรวจที่ `093e39f`

---

## 0. สรุปสิ่งที่พบซึ่งเปลี่ยนภาพรวม (อ่านก่อน)

1. **พบไฟล์ต้นทางแล้ว ขัดกับชุดงาน PM ข้อ 0** (`docs/team/2026-12-02-des022-pm-pack.md:20` เขียนว่า "ไม่พบไฟล์ raw และไม่พบ `.blend`")
   - อยู่ที่ `.claude/worktrees/free-roam/assets/_inbox/` (worktree ของ branch `lane/free-roam`, ถูก `.gitignore:15` ซ่อน)
   - raw hy3d SHA256 ตรงกับ manifest ทุกตัวอักษร · มี `.blend` master และ `.blend1` ด้วย (ตารางข้อ B.2)
2. **rig และ 6 คลิปของไฟล์ตัวเลือกสร้างจากสคริปต์ ไม่ได้คีย์ด้วยมือใน `.blend`**
   - `tools/blender/seyrin/build_preview.py` (อยู่ใน git, commit `3733649`) สร้าง armature 45 กระดูกจากพิกัดในโค้ด (`:174-220`) และ bake คลิปทุก tick (`:446-500`) แล้ว export (`:522-532`)
   - ผล: "ต้นทาง rig ที่ตรวจได้" มี 3 ชั้น คือ raw GLB + สคริปต์ + `.blend` master ไม่ได้มีแค่ GLB ตัวเลือก
3. **`docs/art/ASSET_CONTRACT.md` ไม่มีข้อ "≤2 MiB, joints ≤48"** ไฟล์นั้นเป็นสัญญาของ `synes_kit.glb` (≤60k tris, ≤1.2 MB, ไม่ใช้ texture: `docs/art/ASSET_CONTRACT.md:9-10`)
   - ตัวเลข ≤2 MiB / joints ≤48 มาจาก DES-007 §7 (`docs/design/DES-007-hero-ninja.md:197-198`) และ `src/seyrin/spec.ts:76-79`
4. **ขนาดประกายตีโดนในโค้ดไม่ใช่ค่าที่ DES-022 §11 ข้อ 5 อ้าง**
   - DES-022 เขียน "0.16/0.10 ม." (`docs/design/DES-022-prismatic-fantasy-v2.md:135`) ตาม DES-007 §8.4.5
   - โค้ดใช้ 0.24/0.14 ม. 4 tick และ 0.32/0.18 ม. 5 tick (`src/seyrin/ninjaFxCore.ts:64`) ตามคำตอบรอบ 2 ของทีม A (`docs/design/DES-007-vfx-sizes-answers.md:109-110`)
   - ฉบับแก้ DES-007 ต้องอ้างค่าฐานให้ตรงกับที่ใช้จริง ไม่เช่นนั้นตัวคูณ 1.0/1.2/1.5 จะคูณผิดฐาน
5. **ไฟล์ 20 คลิปเสี่ยงเกิน 2 MiB เล็กน้อย** ถ้า export ด้วยการตั้งค่าเดิม (ประมาณการ ไม่ใช่ผลวัด: ข้อ B.4)

---

# ส่วน A · L3 Combat Preparation

## A.1 ข้อเท็จจริง: สถานะระบบเซย์รินทีละหัวข้อ

| หัวข้อ | มีอะไร / ทำงานอย่างไร | อ้างอิง | ช่องว่างเทียบ DES-022 §4 |
|---|---|---|---|
| **Rig** | 45 joints (27 ตัว + 18 ผ้า), skin เดียว, ดาบเป็น rigid mesh ใต้ `socket_weapon_r` · สัญญาชื่อกระดูก/socket/anchor อยู่ในโค้ด | `src/seyrin/spec.ts:49-55,63-73` · ตัวตรวจ `src/seyrin/inspect.ts:262-287` | ไฟล์ยังเป็น "ตัวเลือก" (DES-022 §5) รอ OA-3 + RIG-0 |
| **Animation (คลิปที่มี)** | ไฟล์มี 6 คลิป: `idle` 48, `run` 10, `attack_01` 11, `attack_03` 18, `skill_shadow_thread` 18, `dodge_f` 9 tick (วัดจากไฟล์ ตรง manifest) | `src/seyrin/spec.ts:19-26` | ขาด 14 จาก 20 คลิปของ DES-007 §8.2 (`spec.ts:29-43`) |
| **ท่าแทน** | คลิปที่ขาดยืมคลิปที่มี ที่ "สัดส่วนเวลาเดียวกัน": `attack_02→attack_01`, `ready→idle`, `walk→run`, `dodge_b/l/r→dodge_f`, `skill_echo_needle→attack_01`, `skill_resonant_knot→attack_03`, `ult_lumen_loom→attack_03`, `potion/down/respawn/victory→idle`, `hit_add→ไม่มี` | `src/seyrin/standIns.ts:10-16,28` | DES-022 ต้องการ "3 คลิปที่ต่างกันชัด": ตอนนี้จังหวะ 1 กับ 2 เป็นท่าเดียวกัน |
| **Animation mapping** | แผนท่าเลือกจาก state ของ sim เท่านั้น: คอมโบ = `attack_0{step+1}`, หลบ = `dodgeClip()` 4 ทิศ, สกิล = `SKILL_CLIP` (วงพายุใช้คลิปเข็ม) · แยกท่อนบน/ขา · additive `hit_add` · ยกสะโพก attack_03 | `src/seyrin/animPlan.ts:82-84,157-159,247-266` · ตัวเล่น `src/seyrin/mixerDriver.ts:10-14,27-35,39-47` | พร้อมรับคลิปใหม่โดยไม่ต้องแก้ ถ้าชื่อคลิปตาม `spec.ts` |
| **Combo timing** | sim: `steps: end 11/12/18, hit 5/5/9` · ภาพ: action ที่รับ tick s แสดง clip tick k ที่ t = s+k (seek ไม่ให้ mixer เดินเวลาเอง) · fade เข้า 1.5 tick, chain 1 tick, หลบ 1 tick, กลับ 2.4 tick | `shared/data/tuning.ts:92` · `src/seyrin/animPlan.ts:6-7,18,111` · `mixerDriver.ts:71` · เทสต์ `tests/seyrinAnim.test.ts:66,73` | ตรงกับที่ DES-022 ให้คงไว้ |
| **Hit events** | `action-start` (id, kind, step, startTick) · `attack-pulse` (actionId, kind, pulseIndex, tick) · `hit` (sourceActionId, sourceActionKind, pulseIndex, counterApplied, targetStunnedAtHit) · `action-cancel` | `shared/sim/ninjaWorld.ts:191,198,326,386-387` | ครบสำหรับแยกจังหวะ 1/2/3 ฝั่งภาพโดยไม่แตะ sim (หา step จาก `action-start`: `src/seyrin/ninjaFx.ts:101`) |
| **Weapon trails** | เก็บตำแหน่ง `socket_blade_base/tip` ทุกเฟรมเฉพาะช่วง clip tick 3–5 / 3–5 / 6–9 · หายใน 3 tick · alpha 0.70 Medium / 0.55 Low · แถบเดียวสี lumen โคน→ปลาย · สูงสุด 48 จุด | `src/seyrin/ninjaFxCore.ts:34,130,189-192,226-258` · socket `src/seyrin/ninjaHero.ts:65-66` · สไตล์ `src/exp/kaykitFx.ts:31` | DES-022 ต้องการ "หลายชั้น": ตอนนี้ชั้นเดียว ไม่มีแกนสว่าง · ค่าชั้น/สี/กว้าง/อายุ รอทีม A (§11 ข้อ 5) |
| **Impact effects** | ประกาย 2 เส้นขนาน + เศษ ≤3 ชิ้น (Medium) · เล็ก (คอมโบ 1–2) 0.24/0.14 ม. 4 tick · ใหญ่ (คอมโบ 3, สกิล melee, อัลติ) 0.32/0.18 ม. 5 tick · จุดพร้อมกัน 6 / Low 3 · เกิดจาก event `hit` เท่านั้น | `src/seyrin/ninjaFxCore.ts:60-67,149-158` | คอมโบ 1 กับ 2 ใช้กลุ่มเดียวกัน (`:158`) ขัดกับ 1.0/1.2/1.5 (ข้อขัด C2) |
| **Sound events** | ruleset นินจา **ไม่ส่ง event `swing`** (ยืนยันข้อ A.2) · เสียงตีโดนใช้ `sfx.hit(crit)` เสียงเดียวทุกจังหวะ · เสียงเฉพาะนินจา: เข็ม, mark ถูกกิน, perfect, อัลติ 3 โน้ต | `src/main.ts:310-311` · `src/audio.ts:28-29` · `src/seyrin/ninjaSfx.ts:11-20` | ไม่มีเสียงฟิ้ว · เสียงปะทะไม่แยกจังหวะ |
| **Camera feedback** | impulse แนวนอนล้วน 90 ms, คีย์คงที่, เว้น 6 tick · คอมโบ 1/2 = 0, คอมโบ 3 = 1.0 px, perfect 0.8, ผู้เล่นโดน/เสาแตก 1.5, เพดาน 1.5 · Low และ reduced-motion = 0 · ใช้ `camera.setViewOffset` | `src/seyrin/camImpulse.ts:9,11,14-23,29-35` · `src/seyrin/ninjaFx.ts:103,110` · `src/render/view.ts:869-872` | DES-022: 0.5/0.75/1.5 (ข้อขัด C1) · ข้อสังเกต: 1.5 px ของจังหวะ 3 จะเท่ากับค่า "ผู้เล่นโดน" และเท่าเพดาน (`camImpulse.ts:9`) |
| **Skill effects** | 2 batch: `ninja-fx` (640 tris, renderOrder 5) วาดเข็ม/mark/เส้นเงา/ปม/ร่องหลบ · `layered-fx` (4,000 tris, renderOrder 4) วาดชั้นเสริมของปม วงพายุ และเส้นเงา · เปิดเป็นค่าเริ่ม (`?vfx3d=0` ปิด) | `src/seyrin/ninjaFx.ts:25,29-32` · `src/exp/vfxLayered.ts:1-16,46,63` · `src/main.ts:197-198` | "วงเวทใหญ่บนพื้นใช้กับสกิลและอัลติ" มีอยู่แล้วใน `layered-fx` · ค่าทั้งหมดเป็นค่าชั่วคราวของทีม B (`vfxLayered.ts:5`) |
| **Ultimate effects** | `ninja-fx`: ริบบิ้น violet + คม lumen ต่อ pulse 9/15/21 จาง 8 tick · `layered-fx`: "Astral Bloom" (sigil พื้น, วงคลื่น, กลีบผลึก, ลำแสง pulse สุดท้าย) · เสียง 3 โน้ต · กล้อง 1.0 px ต่อ pulse ที่โดน | `src/seyrin/ninjaFxCore.ts:68` · `src/exp/vfxLayered.ts:7` · `src/seyrin/ninjaSfx.ts:9,17` · `camImpulse.ts:20` | ท่าอัลติยังเป็นท่าแทน `attack_03` 1 วงฟันต่อ 3 pulse (ข้อ A.3) |
| **Cloth compatibility** | ตัวคำนวณผ้ามีครบ (475 บรรทัด, 6 โซ่ 18 กระดูก, ค่า k/c/กรวยตาม DES-007 §5.2) และมีเทสต์ แต่ **ไม่มีไฟล์ไหนใน `src/` เรียกใช้** · ตัวเล่นท่าไม่เขียนกระดูกผ้า | `src/seyrin/cloth.ts:28-40,96` · `src/seyrin/ninjaHero.ts:6,51` · `src/seyrin/mixerDriver.ts:3,11` · เทสต์ `tests/seyrinCloth.test.ts`, `tests/seyrinDriver.test.ts:40` | ตรงกับ DES-022 "แยกงานผ้าออกจากคอมโบ" |

## A.2 ข้อเท็จจริง: ruleset นินจาไม่ส่ง event `swing` (ยืนยันจากโค้ด)

- event `swing` ถูก push ที่เดียวทั้ง `shared/`: `shared/sim/world.ts:281` (เส้นทางตีของ Wayfarer)
- `NinjaWorld.step()` เขียนทับทั้งฟังก์ชันและไม่เรียก `super.step()` (`shared/sim/ninjaWorld.ts:79-116`) จึงไม่ผ่านบรรทัด 281
- รายการ event ที่ `ninjaWorld.ts` push เอง (ค้น `t: '` ทั้งไฟล์ 22 จุด) ไม่มี `swing`
- ฝั่ง client: `case 'swing': sfx.swing(e.step)` (`src/main.ts:310`) จึงไม่ถูกเรียกใน ruleset นี้
- **สิ่งที่ใช้แทนได้โดยไม่แตะ sim:** `action-start` ที่ `kind === 'attack'` มี `step` และ `startTick` อยู่แล้ว (`ninjaWorld.ts:191`) และ `ninjaFx.ts:101` อ่านอยู่แล้ว
  - ชุดงาน PM ข้อ C5 เสนออ่านจาก `swingT` (`des022-pm-pack.md:34`) · `action-start` ตรงกว่าเพราะเป็น event ครั้งเดียวต่อจังหวะ และตรงหลัก "หนึ่ง event = หนึ่งเสียง" ของ `ninjaSfx.ts:2`

## A.3 ข้อเท็จจริง: ผลของท่าแทนต่อจังหวะภาพ (คำนวณจาก `standIns.ts:28`)

ท่าแทนเล่นที่ "สัดส่วนเวลาเดียวกัน" ของคลิป ท่ากระทบจึงไม่ลงตรง tick ที่ sim ตีโดน:

| ท่าที่ sim เล่น | คลิปที่แสดง | tick ที่ sim ตีโดน | clip tick ของคลิปแทนที่แสดง ณ ตอนนั้น | ท่ากระทบของคลิปแทน |
|---|---|---|---|---|
| คอมโบ 2 (12 tick) | `attack_01` (11) | 5 | 5/12×11 = 4.58 | 5–6 (เร็วไป 0.42 tick) |
| เข็มสะท้อน/วงพายุ (18) | `attack_01` (11) | ปล่อย 5 | 3.06 | 5–6 (ยังไม่ถึง) |
| ปมคมสะท้อน (24) | `attack_03` (18) | 14 | 10.5 | 9–10 (เลยไป 0.5 tick) |
| อัลติ (33) | `attack_03` (18) | 9 / 15 / 21 | 4.9 / 8.2 / 11.5 | 9–10 (วงฟันเดียวต่อ 3 pulse) |

- คอมโบ 1 และ 3 ใช้คลิปจริง จึงลง tick ตรง
- เรื่องนี้หายเองเมื่อคลิปจริงมา ไม่ต้องแก้โค้ด (`standIns.ts:26-35`: ไฟล์ครบ 20 คลิปแล้วไม่มีการแทน)

## A.4 ข้อเท็จจริง: ตัวตรวจจะปฏิเสธไฟล์คอมโบถ้าไม่มี stage ใหม่

- `clip-allowlist` เป็นระดับ **block**: รายชื่อคลิปใน GLB และใน manifest ต้องเท่ากับ `STAGE_CLIPS[stage]` พอดี (`src/seyrin/inspect.ts:204-207`)
- stage มี 2 ค่า: `preview` = 6 คลิป, `full` = 20 คลิป (`src/seyrin/spec.ts:6,45`)
- ไฟล์ "6 คลิปเดิม + `attack_02`" (7 คลิป) จึงไม่ผ่านทั้งสอง stage → งาน L3-prep (stage ใหม่) เป็นเงื่อนไขจริงก่อนส่งคลิปชุด 1
- `clip-contract` (block, `inspect.ts:208-209`) ตรวจ ticks, loop, markers, poseHolds, yLift เทียบ `spec.ts` · `clip-length` (block, `:210`) ตรวจความยาวจริง = ticks/30 คลาดได้ 0.002 วินาที (`:200`)
- `root-motion` (check, `:288-300`) ตรวจว่า track ของ `root` ไม่เปลี่ยนค่า

## A.5 ข้อเท็จจริง: ผลกระทบข้ามตัวละคร (ข้อขัด C7)

- trail, ประกาย และสไตล์ทุกตัวอ่านจาก `core.look = lookOf(hero?.look?.())` (`src/seyrin/ninjaFx.ts:66`) และตาราง `LOOKS` (`src/exp/kaykitFx.ts:29-71`)
- ค่ากลางใน `FX` (`ninjaFxCore.ts:31-69`) ใช้ร่วมกันทุกตัว · ค่าต่อ look (สี, ช่วงอาวุธ, rim, 2 เส้น, ข้ามจังหวะ) แยกตามตัว
- ผล: ถ้า `?feel=1` แก้ค่าใน `FX.trail` หรือ `FX.spark` ตัว KayKit 6 ตัวเปลี่ยนตาม · ถ้าต้องการเฉพาะเซย์รินต้องทำเป็นค่าใน `LOOKS.seyrin` หรือเงื่อนไข look · ทีม A เป็นผู้เลือกขอบเขต (DES-022 §11 ข้อ 11)

## A.6 ข้อเสนอ: Animation Production Pipeline เดียว (รวม CX-2 กับ CX-5)

หลัก: **1 rig = 1 ไฟล์ master = 1 เซสชัน Codex = 1 คิวคลิป** ไม่มี "งาน CX-2" กับ "งาน CX-5" แยกกันอีก ให้เรียกเป็นชุด (batch) ของสายเดียว

| ขั้น | งาน | ผู้ทำ | gate ก่อนเข้า | ผลที่ต้องได้ | จุดกันงานซ้ำ |
|---|---|---|---|---|---|
| P0 | ยืนยันต้นทาง rig | **เจ้าของ** (OA-3) | รายงานนี้ข้อ B | ข้อความยืนยันว่าใช้ชุดไหน: (ก) raw + `build_preview.py` (ข) `.blend` master (ค) GLB ตัวเลือก | บันทึก SHA256 ของชุดที่เลือกใน ADR-019 ครั้งเดียว ทุก prompt อ้าง SHA นี้ |
| P1 | RIG-0 ตรวจ rig (ข้อ B.5) | Codex 6.1+ | P0 | รายงานผ่าน/ไม่ผ่าน + SHA ก่อน/หลัง | ไม่ผ่าน = หยุดทั้งสาย ไม่มีใครคีย์ท่า |
| P2 | L3-prep: stage ใหม่ใน `spec.ts` + เทสต์ tick + เครื่องมือถ่ายภาพ | Claude Sonnet (สาย `lane/feel-prep`) | ทำคู่กับ P1 ได้ (ผู้เล่นไม่เห็นผล) | PM แจ้งชื่อ stage และรายชื่อคลิปของชุด 1 | รายชื่อคลิปของแต่ละชุดอยู่ที่เดียวคือ `spec.ts` |
| P3 | ฉบับแก้ DES-007 (ท่า 3 จังหวะ, trail, ความแรง, กล้อง, ค้างท่า) | ทีม A → เจ้าของ (OA-6) | – | DES ที่อนุมัติแล้ว | ผู้คีย์ท่าและผู้ทำ VFX อ่านฉบับเดียวกัน |
| P4 | ชุด 1: `attack_01/02/03` | Codex 6.1+ (เซสชันเดียวของ rig) | P1 + P2 + P3 | GLB + manifest + provenance + ภาพ tick 0, hit−2, hit, hit+1, end−1 เข้า `assets/_inbox/` | ล็อก rig: แถวใน `AGENT_REGISTRY.md` ระบุ "ผู้ถือ rig hero001" ได้ทีละ 1 เซสชัน |
| P5 | ตรวจรับชุด 1 | Claude (นำเข้า + `inspect.ts`) → QA อิสระ → ทีม A ให้คะแนน | P4 | ผ่านตัวตรวจ, ภาพ hit ตรง tick, คะแนน ≥80 (เกณฑ์รอทีม A) | คลิปที่ผ่านแล้ว "แช่แข็ง": ชุดถัดไปต้องคัดลอก keyframe เดิมไม่แก้ |
| P6 | L3 ฝั่งโค้ด `?feel=1` (trail, ประกาย, กล้อง, เสียง) | Claude Sonnet (สาย `lane/feel-v2`) | P5 + OA-5 + OA-6 | flag ปิด = ภาพเดิม, +0 draw call | ไม่แตะไฟล์ rig · อ่าน socket เดิม |
| P7 | ชุด 2: อีก 11 คลิป (ready, walk, dodge_b/l/r, 2 สกิล, อัลติ, potion, hit_add, down, respawn, victory) | Codex 6.1+ เซสชันเดิม | QA ของ P6 ผ่าน | ไฟล์ stage `full` 20 คลิป | ใช้ master เดียวกับ P4 · ห้ามเปิดเซสชันที่สองบน rig นี้ |
| P8 | CLOTH-1 (โซ่ผ้า + เปิด solver) | Codex 6.1+ + Claude | ดีไซน์ผ้าเพิ่มจากทีม A · หลัง P7 | rest ของโซ่ที่ผ่านกรอบ 0.35 ม. | แก้ rest ของกระดูกผ้าเท่านั้น · คลิปตัวไม่ถูกแตะ (ไม่มี track บนกระดูกผ้า: ข้อ B.3) |

**กติกากันงานซ้ำ (เสนอให้ PM ใส่ใน prompt ของสายนี้):**
1. คีย์ท่าได้ที่เดียวคือ master ของ rig ที่เจ้าของยืนยัน · ทุกชุดส่ง **ไฟล์เดียวที่รวมคลิปทั้งหมดถึงตอนนั้น**
2. ทุกชุดต้องพิสูจน์ว่าคลิปเก่าไม่เปลี่ยน: เทียบ keyframe ของคลิปที่ไม่ได้อยู่ในชุดกับไฟล์ก่อนหน้า (คลาด ≤1e-5)
3. provenance ระบุวิธีทำท่าของแต่ละคลิป: "สคริปต์" หรือ "คีย์มือใน .blend" (ดูข้อ A.7 ข้อ 1)
4. ถ้าต้องแก้ rest pose, ชื่อ หรือ parent ของกระดูกตัว = งาน rig ใหม่ ต้องกลับไป P0 ไม่ทำในชุดคลิป
5. `git check-ignore -v` ทุกไฟล์ก่อนวาง (repo เป็น Public: `.gitignore:15` ซ่อนเฉพาะชื่อที่มี `hero…001`)

## A.7 ข้อเสนอ: งานเตรียมฝั่งทีม B ที่ไม่เปลี่ยนภาพและไม่รอทีม A

1. **ถามวิธีผลิตท่าให้ชัดก่อน P4** · prompt CX-5 เขียน "คีย์ด้วยมือตาม DES" (`docs/team/2026-12-02-visual-target.md:141`) แต่ 6 คลิปเดิมสร้างจากสคริปต์ (FK ท่อนบน + แก้ขาแบบ analytic, `build_preview.py:391-416`) · ทางที่ทำซ้ำและตรวจได้ง่ายกว่าคือเพิ่มคลิปในสคริปต์เดิม · ให้ PM/Codex เลือกทางเดียว ไม่ผสม
2. จุดต่อเสียงต่อจังหวะ: ใช้ `action-start` (`ninjaWorld.ts:191`) สำหรับเสียงฟิ้ว และ `hit` + step จากแผนที่ `steps` (`ninjaFx.ts:101`) สำหรับเสียงปะทะ · ค่าเสียงรอทีม A + OA-5
3. จุดต่อความแรงภาพ: `big` ตัดสินที่ `ninjaFxCore.ts:158` เป็น 2 กลุ่ม · ถ้าฉบับแก้ต้องการ 3 ระดับ ต้องเปลี่ยนเป็นตัวคูณต่อ step · ยังไม่ทำจนมีค่า
4. จุดต่อกล้อง: `impulseOf` (`camImpulse.ts:21`) คืน 0 สำหรับ step 0/1 · ค่าใหม่รอ OA-6 · เสนอให้ทีม A ตอบด้วยว่าจังหวะ 3 = 1.5 px จะเท่ากับสัญญาณ "ผู้เล่นโดน" หรือไม่ (ข้อเท็จจริงใน A.1)
5. เทสต์ที่ควรมีก่อนรับคลิปชุด 1 (อยู่ในขอบเขต L3-prep): ทุกคลิปของ stage ใหม่ผ่าน `clip-contract`; `tests/seyrinStandIns.test.ts` ยังผ่านเมื่อ `attack_02` มีจริง

## A.8 ยังไม่ทราบ (ส่วน A)

- จำนวนสามเหลี่ยมสูงสุดที่ `ninja-fx` ใช้จริงในเฟรมหนักสุดเทียบเพดาน 640 (`ninjaFx.ts:25`) · trail หลายชั้นต้องรู้ค่านี้ก่อน · วัดได้ด้วย `__ninjaFx.snapshot().tris` ในเกม (ยังไม่ได้วัด)
- trail เก็บจุดต่อ "เฟรมที่วาด" (`ninjaFxCore.ts:189-192`) จำนวนจุดจึงขึ้นกับ FPS · ที่ 30 FPS ช่วง 3–5 tick ได้ราว 3 จุด · ความเรียบของเส้นบนมือถือจริง: ยังไม่ทราบ
- ค่าทุกข้อของ DES-022 §11 ข้อ 5, 6, 7, 11 และฉบับแก้ DES-007
- FPS / ความหน่วงเสียงบน Android และ iPhone

---

# ส่วน B · Rig Compatibility Report

## B.1 ข้อเท็จจริง: ไฟล์ตัวเลือก `char_hero001_ninja_preview_v01.glb`

- **SHA256 ที่คำนวณเอง:** `7be14ba3796989024858ff245f875c43106deba47bce8fb0da7c84989514e25d` **ตรงกับค่าที่กำหนด** ทั้ง 2 สำเนา
  - `C:/SYNES_ASSETS/seyrin/public-build-source/char_hero001_ninja_preview_v01.glb`
  - `.claude/worktrees/free-roam/assets/_inbox/char_hero001_ninja_preview_v01.glb`
- **ขนาด:** 1,827,456 byte (87.1% ของ 2 MiB) · generator `Khronos glTF Blender I/O v5.3.43` · ไม่มี extension · ไม่มีไฟล์ภายนอก
- **ส่วนประกอบของขนาด (วัดจาก accessor):** texture 1,186,495 (base color PNG 1,019,678 + ORM 166,817) · mesh 490,048 · JSON 114,908 · คลิป 6 ตัว 33,092 · inverse bind 2,880
- **mesh:** 2 primitive, 1 material (`seyrin_p1_atlas`, OPAQUE, single sided)
  - `seyrin_body`: skinned, 10,681 จุดยอด (หลังแยก UV/normal), 9,196 สามเหลี่ยม, กล่อง x ±0.580, y 0–1.500, z −0.523–0.199 ม.
  - `seyrin_katana_mesh`: rigid, 216 จุดยอด, 120 สามเหลี่ยม · รวม 9,316 (เพดาน 10,000: `spec.ts:77`)
- **skin:** 1 ตัว (`seyrin_armature`) 45 joints · JOINTS_0 = UINT8, WEIGHTS_0 = UINT8 normalized · inverse bind ทุกตัว det = 1 (ไม่มี scale)
- **คลิป 6 ตัว:** แต่ละคลิป 81 channel = กระดูกตัว 27 ตัว × (translation, rotation, scale) · interpolation STEP/LINEAR
  - **ไม่มีคลิปไหนมี track บนกระดูกผ้า 18 ตัว, socket, anchor หรือ `weapon_katana`**
  - `root.translation` = (0,0,0) ทุกคลิป (2 คีย์) · `pelvis.translation` x และ z คงที่ทุกคลิป เปลี่ยนแค่ y: idle 0.677–0.683, run 0.650–0.672, attack_01 0.662–0.680, attack_03 0.680–0.800 (= ยก 0.12 ม.), dodge_f 0.610–0.680, shadow_thread 0.625–0.680

## B.2 ข้อเท็จจริง: ผลค้นหาไฟล์ต้นทาง

ค้นใน `C:/SYNES_ASSETS`, `%USERPROFILE%\Documents`, `Desktop`, `Downloads` ด้วยชื่อ `*hero001*`, `*hy3d*`, `*ninja*`, `*seyrin*` และ `*.blend*` ทั้งหมด

| ไฟล์ | พบที่ | ขนาด | SHA256 | หมายเหตุ |
|---|---|---|---|---|
| `char_hero001_ninja_hy3d_raw_v01.glb` | `.claude/worktrees/free-roam/assets/_inbox/` | 39,991,184 | `8f124ca0b523f98e52c910455c2736cc5400da242e2d84b190dc05b9b77bed17` | **พบ · ตรงกับ `source.sha256` ใน manifest ทั้งค่า** |
| `char_hero001_ninja_p1_work_v01.blend` | ที่เดียวกัน | 694,114 | `f8dd7d663a36e6a82bb31b0af26879be671b6a73cf6cef0cb7d3455e1050f9ca` | **พบ** · เอกสารของ Codex เรียกว่า "ไฟล์ master ส่วนตัว" (`…preview_v01.md:78`) · ยังไม่ได้เปิดดูข้างใน |
| `char_hero001_ninja_p1_work_v01.blend1` | ที่เดียวกัน | 39,314,137 | `98ff5152cca9867c7c8f9e5b78c15fa8388cbd8efcc279196760b132ef6fda70` | ไฟล์สำรองอัตโนมัติของ Blender (บันทึกก่อนหน้า 9 นาที) |
| `char_hero001_ninja_preview_v01.manifest.json` | ทั้ง 2 ที่ | 6,004 | `1cd1f1f6618a68d52dcfa5e691343d2d02ae8a0fbfe87495f95570ec07907fa6` | เหมือนกันทั้ง 2 สำเนา |
| `tex_hero001_ninja_basecolor_v01.png` / `…orm_v01.png` | `free-roam/assets/_inbox/` | 1,019,678 / 166,817 | `6a0b5c47…03cf9c` / `ba2c4ce8…5df2f2` | ขนาดตรงกับ image ที่ฝังใน GLB |
| สคริปต์สร้าง `build_preview.py` + `pack_preview.mjs` + `check_preview.mjs` + `verify_render_preview.py` + `inspect_source.py` + `audit_pose_edges.py` | `tools/blender/seyrin/` (**อยู่ใน git**, commit `3733649`) | – | – | อ่าน raw จาก `assets/_inbox/` ของ checkout ที่รัน (`build_preview.py:18-22`) |
| รายงานประกอบ: `.inspect.json`, `.production.json`, `.posecheck.json`, `.skin-audit.json`, `.md`, `…source_inspect_v01.json`, `…hy3d_raw_v01_review.md` | `free-roam/assets/_inbox/` | – | – | `production.json`: `sourceSha256` = 8f124ca0…, `outputSha256` = 7be14ba3…, `uniformSourceScale` 1.3555 |

- **ไม่พบ** สำเนาของ raw หรือ `.blend` ใน `C:/SYNES_ASSETS` (มีแค่ GLB + manifest ใน `seyrin/public-build-source/`), `Desktop`, `Downloads` หรือ worktree อื่น
- `.blend` อื่นที่พบไม่เกี่ยวกับ Hero 001: `blender-forest-sample/**` (ฉาก), `char_hero002_t0_work_v01.blend`, `mon_boss_crab_work_v01–v03.blend`, `Desktop/Vinson_Trail_3D/**`, `Desktop/Untitled.blend`, `Desktop/เรเวน Blender\`.blend`, `SYNES_OUTPUT/_recovery/quit_blend_2026-11-23_1959.blend`
- **ความเสี่ยง:** ไฟล์ต้นทางอยู่ใน worktree ของ git ที่ถูก ignore · คำสั่งล้าง worktree หรือ `git clean -fdx` จะลบทิ้ง · มีสำเนาเดียว (คิวกะนี้ระบุว่า worktree `free-roam` ไม่อยู่ในรายการที่มีงานค้าง จึงเสี่ยงถูกเก็บกวาด)

## B.3 ข้อเท็จจริง: กระดูก (อ่านจากไฟล์จริง เรียงตามลำดับ joint ใน skin)

**45 joints** · parent อยู่ในวงเล็บ · ตำแหน่ง bind ในโลก (ม.) จาก inverse bind matrix

| # | กระดูก (parent) | bind x, y, z | # | กระดูก (parent) | bind x, y, z |
|---|---|---|---|---|---|
| 0 | `root` (seyrin_armature) | 0, 0, 0 | 23 | `neck` (chest) | 0, 0.985, −0.04 |
| 1 | `pelvis` (root) | 0, 0.68, −0.04 | 24 | `head` (neck) | 0, 1.035, −0.04 |
| 2–4 | `sash_l_01..03` (pelvis → โซ่) | 0.075, 0.72, 0.10 → 0.10, 0.54, 0.15 | 25–28 | `scarf_l_01..04` (chest → โซ่) | 0.16, 0.94, −0.17 → 0.48, 0.48, −0.39 |
| 5–7 | `sash_r_01..03` | สะท้อนซ้าย | 29–32 | `scarf_r_01..04` | สะท้อนซ้าย |
| 8 | `spine_01` (pelvis) | 0, 0.76, −0.04 | 33–34 | `tassel_l_01..02` (pelvis → โซ่) | 0.11, 0.70, 0.15 → 0.12, 0.61, 0.17 |
| 9 | `spine_02` (spine_01) | 0, 0.83, −0.04 | 35–36 | `tassel_r_01..02` | สะท้อนซ้าย |
| 10 | `chest` (spine_02) | 0, 0.89, −0.04 | 37 | `thigh_l` (pelvis) | 0.12, 0.64, −0.04 |
| 11 | `clavicle_l` (chest) | 0.025, 0.905, −0.04 | 38 | `shin_l` (thigh_l) | 0.135, 0.30, −0.035 |
| 12 | `upperarm_l` (clavicle_l) | 0.185, 0.90, −0.02 | 39 | `foot_l` (shin_l) | 0.135, 0.075, −0.005 |
| 13 | `forearm_l` (upperarm_l) | 0.29, 0.74, 0.015 | 40 | `toe_l` (foot_l) | 0.135, 0.047, 0.11 |
| 14 | `hand_l` (forearm_l) | 0.382, 0.60, 0.04 | 41–44 | `thigh_r`, `shin_r`, `foot_r`, `toe_r` | สะท้อนซ้าย |
| 15 | `grip_l` (hand_l) | 0.416, 0.555, 0.05 | | | |
| 16 | `thumb_l` (hand_l) | 0.39, 0.59, 0.067 | | | |
| 17–22 | `clavicle_r` … `thumb_r` | สะท้อนซ้าย | | | |

- รายชื่อ 45 ตัวตรงกับ `BONES` ใน `src/seyrin/spec.ts:49-55` ครบ ไม่มีเกิน ไม่มีขาด
- **node ที่ไม่ใช่ joint (16 ตัว):** `seyrin_armature`, `seyrin_body`, `weapon_katana` (ใต้ `socket_weapon_r`), socket 7 ตัว (`socket_weapon_r`←hand_r, `socket_throw_l`←hand_l, `socket_blade_base`/`socket_blade_tip`←weapon_katana, `socket_fx_chest`/`socket_sheath`←chest, `socket_fx_ground`←root), anchor 6 ตัว (`anchor_scarf_l/r`←chest, `anchor_sash_l/r` และ `anchor_tassel_l/r`←pelvis) · ตรงกับ `spec.ts:65-73`
- `socket_blade_tip` อยู่ที่ z −0.65 ม. จาก `socket_blade_base` (ความยาวใบดาบที่ trail ใช้)
- **ท่า rest:** แขนเป็น A-pose ชี้ลง (ต้นแขน 0.185,0.90 → ศอก 0.29,0.74) · หน้าไป +Z · พื้น y = 0 · สูง 1.50 ม.
- **โซ่ผ้า:** ปลาย `scarf_*_04` อยู่ห่างแนวกลาง 0.48–0.53 ม. (manifest: `pointsBlender` x สูงสุด 0.53) เกินกรอบ 0.35 ม. ของ DES-007 §5.3 · manifest เขียนเองว่า "P1 static rest, Q4 not accepted; do not enable full solver with these flared source rest chains"

## B.4 ข้อเท็จจริง + ประมาณการ: งบขนาดไฟล์เมื่อครบ 20 คลิป

- ที่ว่างถึงเพดาน 2 MiB: 2,097,152 − 1,827,456 = **269,696 byte**
- ต้นทุนต่อคลิปตอนนี้ (วัด): JSON ราว 16.7 KB ต่อคลิป (animation ~11.1 KB + accessor/bufferView ~5.6 KB) + ข้อมูลคีย์ราว 290 byte ต่อ tick
- อีก 14 คลิป = 262 tick → **ประมาณ 234 KB (JSON) + 76 KB (คีย์) ≈ 310 KB > ที่ว่าง 270 KB** (เกินราว 2%)
- **นี่คือประมาณการเชิงเส้น ไม่ใช่ผลวัด** · `bytes-budget` เป็นระดับ check ไม่ใช่ block (`inspect.ts:224`) จึงไม่ถูกปฏิเสธ แต่จะถูกรายงานว่าไม่ผ่าน
- ทางลดที่ไม่เปลี่ยนภาพ: 54 จาก 81 channel ต่อคลิปเป็น translation/scale ของกระดูกที่ค่าคงที่ (มีแค่ pelvis ที่ translation เปลี่ยน) · ตัดได้ตอน export/pack · ต้องยืนยันว่า `inspect.ts` และ `mixerDriver.ts` ไม่พึ่ง channel เหล่านั้น (จากการอ่านโค้ด: ไม่พึ่ง แต่ยังไม่ได้ทดลอง)

## B.5 ข้อเสนอ: รายการที่ RIG-0 ต้องตรวจ

**ก. ยืนยันตัวตนไฟล์ (ก่อนเปิด Blender)**
1. SHA256 ของ GLB ตัวเลือก = `7be14ba3…14e25d` · raw = `8f124ca0…bed17` · `.blend` master = `f8dd7d66…f9ca` · บันทึกทั้ง 3 ค่า
2. สำเนาไฟล์ต้นทางทั้งชุดออกจาก worktree `free-roam` ไปที่เก็บนอก repo ก่อน (เสนอ `C:/SYNES_ASSETS/seyrin/source/`) แล้วเทียบ SHA หลังคัดลอก · **ต้องให้ PM/เจ้าของสั่ง: งานนี้ไม่ได้คัดลอกเอง**

**ข. เลือกเส้นทางตรวจตามคำตอบ OA-3**
3. เส้นทางสคริปต์: รัน `build_preview.py` → `pack_preview.mjs` จาก raw เดิม แล้วเทียบผลกับ GLB ตัวเลือก (ข้อ ค) · ถ้า SHA ไม่ตรงให้เทียบเชิงตัวเลข (สคริปต์บันทึก `elapsedSeconds` ใน production.json ไม่ใช่ใน GLB แต่ความ deterministic ของ export ยังไม่เคยพิสูจน์)
4. เส้นทาง `.blend`: เปิด master แบบ `--background --factory-startup` ตรวจว่ามี armature `seyrin_45_rig` 45 กระดูก, action 6 ตัว, ไม่มี controller/IK ค้าง แล้ว export ด้วยพารามิเตอร์เดียวกับ `build_preview.py:522-532`
5. เส้นทาง GLB round-trip (ตามชุดงาน PM ข้อ 6): import GLB เข้า Blender 5.3 แล้ว export โดยไม่แก้

**ค. สิ่งที่ต้องเท่าเดิม (คลาด ≤1e-5) ทุกเส้นทาง**
6. ชื่อกระดูก 45 ตัว และ parent ของทุกตัว (ตารางข้อ B.3) · **เทียบด้วยชื่อ ไม่ใช่ด้วย index** (ลำดับ joint ใน skin อาจเปลี่ยนเมื่อ export ใหม่: ดูข้อ C.1 ข้อ 2)
7. rest transform (T/R/S) ของ joint ทุกตัว และ inverse bind matrix จับคู่ตามชื่อ · det = 1
8. จำนวนจุดยอด 10,681 + 216, สามเหลี่ยม 9,196 + 120, attribute ครบ · น้ำหนัก skin ต่อจุดยอด (หลังแปลง index → ชื่อ) รวม = 255, อิทธิพล ≤4
9. node ที่ไม่ใช่ joint 16 ตัว: ชื่อ, parent, T/R, scale = 1 (เฉพาะ `socket_blade_base/tip` กระทบ trail โดยตรง)
10. คลิป 6 ตัว: ความยาว 48/10/11/18/18/9 tick, key ที่ tick สุดท้าย, 81 channel บนกระดูกตัว 27 ตัว, **ไม่มี track บนกระดูกผ้า socket anchor หรืออาวุธ**, `root` คงที่, ค่า keyframe เท่าเดิม
11. ท่าค้าง: attack_01 tick 5→6, attack_03 tick 9→10 เมทริกซ์เท่ากัน · ยก pelvis attack_03 = 0 / 0.12 / 0 ม. ที่ tick 3 / 6 / 9 (`posecheck.json`)
12. material 1 ตัว OPAQUE single sided, texture 1024² + 512², ไม่มี extension, ไม่มี URI ภายนอก, ขนาด ≤2 MiB

**ง. ผ่านเครื่องมือของเกม**
13. `src/seyrin/inspect.ts` รับไฟล์ (stage `preview`) โดยไม่มีข้อ block และข้อ check ไม่แย่ลงกว่าเดิม · `tests/seyrinInspect.test.ts`, `tests/seyrinLoader.test.ts`, `tests/seyrinAnim.test.ts`, `tests/seyrinDriver.test.ts` ผ่าน
14. ภาพเทียบในเกมที่ tick hit ของ attack_01 และ attack_03 มุมกล้องเดิม ก่อน/หลัง round-trip

**จ. ข้อจำกัดที่รู้อยู่แล้วของไฟล์นี้ (ต้องบันทึก ไม่ใช่เหตุให้ RIG-0 ตก แต่กระทบคุณภาพท่าใหม่)** จาก `…preview_v01.md:83-86` ของ Codex
15. น้ำหนัก skin มาจาก region/envelope อัตโนมัติ (`build_preview.py:226-253`) ไม่ได้ทำมือ · ขอบใต้แขนยืด ~3.51 เท่าในท่ายกของ attack_03 · ท่าคอมโบใหม่ที่ยกแขนสูงจะเห็นจุดนี้
16. ปลายเท้าต่ำกว่าพื้น 1–3 มม. บาง sample · ผ้ากางออกข้าง ~0.58 ม. (mesh) ไม่ผ่านกรอบผ้า
17. มือเป็นแบบกำ (`grip`, `thumb` ข้างละ 1 ตัว) ไม่มีนิ้ว · ท่าที่ต้องเปลี่ยนการจับดาบทำไม่ได้บน rig นี้

## B.6 ข้อเสนอ: ทางเลือกให้เจ้าของตอบ OA-3 (ไม่ได้ตัดสินแทน)

| ทางเลือก | ผลดี | ผลเสีย |
|---|---|---|
| (ก) raw + `build_preview.py` เป็นต้นทาง | ทำซ้ำได้จากโค้ดใน git · ทุกคลิปมีที่มาเป็นบรรทัดโค้ด · เพิ่มคลิป = เพิ่มโค้ด | ท่าที่ละเอียด (anticipation/follow-through) ปรับผ่านโค้ดช้ากว่าคีย์มือ · ยังไม่เคยพิสูจน์ว่ารันซ้ำได้ไฟล์เดิม |
| (ข) `.blend` master เป็นต้นทาง | คีย์มือได้ · เสี่ยง round-trip น้อยกว่า GLB (ตรงกับชุดงาน PM ข้อ 6 เงื่อนไข 2) | ไฟล์เดียวไม่มีประวัติ · ต้องเก็บ SHA ทุกชุด · ยังไม่ได้เปิดตรวจว่าข้างในครบ |
| (ค) GLB ตัวเลือกเป็นต้นทาง (ข้อเสนอเดิมของ PM) | ตรงกับสิ่งที่เกมโหลดอยู่ | เสีย non-deform data · round-trip เสี่ยงเรื่องลำดับ joint และ bone roll |

เหตุผลเดิมของ PM ที่เลือก (ค) คือ "ไม่พบ raw หรือ `.blend`" (`des022-pm-pack.md:142`) ซึ่งตอนนี้ไม่จริงแล้ว จึงควรเสนอ OA-3 ใหม่พร้อม 3 ทางเลือกนี้

## B.7 ยังไม่ทราบ (ส่วน B)

- ข้างใน `.blend` master (694 KB) มี mesh/texture ครบหรือ link ออกไปไฟล์อื่น: ยังไม่ได้เปิด (ห้ามรัน Blender ในงานนี้)
- `build_preview.py` รันซ้ำแล้วได้ SHA เดิมหรือไม่
- GLB round-trip ผ่าน Blender 5.3 จะรักษา inverse bind และลำดับ joint หรือไม่
- เจ้าของหรือ Codex มีสำเนาต้นทางที่อื่น (เครื่องอื่น, cloud) หรือไม่

---

# ส่วน C · Universal Character Rig Feasibility

## C.1 ข้อเท็จจริง: Hero 001 เทียบ KayKit Rig_Medium

ไฟล์ที่อ่าน: `public/assets/models/kaykit/adv/*.glb` (6), `skel/Skeleton_Warrior.glb`, `anim/Rig_Medium_*.glb` (7)

| เรื่อง | Hero 001 (เซย์ริน) | KayKit Rig_Medium |
|---|---|---|
| จำนวน joint | 45 (ตัว 27 + ผ้า 18) | 23 |
| ลำตัว | `root → pelvis → spine_01 → spine_02 → chest → neck → head` (7) | `root → hips → spine → chest → head` (5, ไม่มี neck) |
| แขนต่อข้าง | `clavicle → upperarm → forearm → hand → {grip, thumb}` (6) | `upperarm → lowerarm → wrist → hand → handslot` (5, ไม่มี clavicle, ไม่มีนิ้ว) |
| ขาต่อข้าง | `thigh → shin → foot → toe` (4) | `upperleg → lowerleg → foot → toes` (4) |
| ชื่อ | `_l` / `_r`, ขีดล่าง | `.l` / `.r` (three.js ตัดจุดออกเป็น `upperarml`: `src/exp/kaykit.ts:243`) |
| จุดติดอาวุธ | `socket_weapon_r` เป็น **node ธรรมดา** ใต้ `hand_r` (ไม่อยู่ใน skin) · ดาบฝังในไฟล์ตัวละคร | `handslot.r` / `handslot.l` เป็น **joint ใน skin** · อาวุธเป็นไฟล์แยก ติดตอนโหลด (`kaykit.ts:164-176`) |
| กระดูกผ้า | 18 ตัว 6 โซ่ + anchor 6 node | ไม่มี (ผ้าคลุม `*_Cape` เป็น mesh ที่ skin กับกระดูกตัว) |
| ท่า rest ของแขน | A-pose ชี้ลงราว 57° จากแนวนอน | T-pose แนวนอน (ไหล่ → มือ y = 1.107 เท่ากันตลอด) |
| หน้า / แกน | +Z, +Y up, พื้น y = 0 | +Z, +Y up, พื้น y = 0 |
| ความสูง mesh | 1.50 ม. | อัศวิน: หัว 2.28 ม. (หมวก 2.40, กระบังหน้า 2.54) · เกมย่อด้วย `height / m.height` (`kaykit.ts:268`) |
| สะโพก (ข้อต่อขา) สูง | 0.64 ม. = **43%** ของความสูง | 0.519 ม. = **23%** ของ 2.28 |
| ข้อต่อหัว สูง | 1.035 ม. = 69% (หัวราว 30% ของตัว) | 1.241 ม. = 54% (หัวราว 47% ของตัว: chibi) |
| ความยาวท่อน | ต้นแขน 0.195, ปลายแขน 0.169, ต้นขา 0.340, แข้ง 0.227, เท้า 0.118 | ต้นแขน 0.242, ปลายแขน 0.260, ต้นขา 0.227, แข้ง 0.149, เท้า 0.166 |
| อัตราต้นขา:แข้ง | 1.50 | 1.52 |
| อัตราแขน:ขา (ท่อนรวม) | 0.364 : 0.567 = 0.64 | 0.502 : 0.376 = 1.33 |
| skin weights | UINT8 normalized, ≤4 อิทธิพล | FLOAT |
| mesh | 1 skinned + 1 rigid, 1 material, texture 1024² + 512² | 7–10 skinned mesh ต่อตัว, 1–2 material, texture เล็ก (12–17 KB) |
| ขนาดไฟล์ | 1.83 MB (ตัว + 6 คลิป) | ตัวละคร 0.27–0.48 MB · ไฟล์ท่า 7 ไฟล์รวม 6.03 MB (แต่ละไฟล์ฝัง mesh หุ่น 388,596 byte) |
| คลิป | 6 (สัญญา 20) · 30 fps · ยาวตรง tick ของ sim | 110 รายการใน 7 ไฟล์ (รวม `T-Pose` ซ้ำ 7 ครั้ง = ชื่อไม่ซ้ำ 104) · ไม่ตรง tick ของ sim |

ข้อสังเกตจากไฟล์:
1. กระดูก KayKit ทุกไฟล์ (ตัวละคร 6, โครงกระดูก, ไฟล์ท่า) มี **ชื่อและ parent ชุดเดียวกัน** (เทียบรายการ `ชื่อ<parent` แบบเรียงแล้วได้ hash เดียวกัน)
2. แต่ **ลำดับ joint ใน skin ต่างกันทุกไฟล์** (เช่น อัศวินเรียง spine ก่อนขา, นักเวทเรียงขาขวาก่อน) · ในเกมไม่เป็นปัญหาเพราะ three.js ผูก track ด้วยชื่อ · เครื่องมือที่เทียบด้วย index จะผิด
3. เอกสารเขียน "109 คลิป" (`docs/ASSETS.md:14`) · นับจากไฟล์ได้ 110 รายการ (15+11+13+22+20+14+15) · ต่างกัน 1 ควรตรวจซ้ำ
4. เอกสาร PM ที่ว่า "23 กระดูกเหมือนกันทุกตัว" ถูกต้องในแง่ชื่อและ parent

## C.2 ข้อเท็จจริง: นโยบาย root motion

| | Hero 001 | KayKit |
|---|---|---|
| สัญญา | root translation = 0 ทุกคลิป, pelvis เลื่อนแนวราบ ≤0.06 ม. (DES-007 §8.4.2, `DES-007-hero-ninja.md:292`) · ตัวตรวจ `inspect.ts:288-300` | ไม่มีสัญญา (ชุดสำเร็จรูป) |
| ที่วัดได้ | `root` = 0 ทุกคลิป · `pelvis` x,z คงที่ทุกคลิป | `root.translation` ขยับในท่าหลบ: Dodge_Forward z 0→0.25, Dodge_Backward z 0→−0.65, Dodge_Left/Right x 0→±0.5 ม. · `hips` ขยับแนวราบในท่าตี: Slice_Diagonal z −0.26…0.18, Jump_Chop z −0.06…0.58 และ y ถึง 0.97 |
| ที่เกมทำ | ตัวเล่นไม่เขียน `root` เลย (`mixerDriver.ts:3,11`) | ตรึง `hips.position` x,z ของท่าหลบ 4 ท่า (`kaykit.ts:141-150`) · ท่าตีเล่นแค่ท่อนบน จึงไม่ใช้ track ของ hips |

- **ข้อสังเกตที่ควรตรวจในเกม (ยังไม่ยืนยัน):** `prepClips` ตรึงเฉพาะ `hips.position` แต่ track `root.position` ของท่าหลบยังอยู่ในกลุ่มขา (`LOWER_TRACK` รวม `root`: `kaykit.ts:243`) · ถ้า track นี้ถูกเล่นจริง ตัว KayKit จะเลื่อนเพิ่มจากตำแหน่ง sim ระหว่างหลบ (สูงสุด 0.65 ม. ก่อนคูณสเกล) ซึ่งไม่ตรง DES-021 §4.1 "หลบแบบอยู่กับที่" · งานนี้ไม่ได้เปิดเกมดู จึงรายงานเป็นข้อสงสัย ไม่ใช่บั๊กที่ยืนยันแล้ว

## C.3 ข้อเท็จจริง: ขีดจำกัดขนาดและสัญญา

- **Hero 001:** ≤2 MiB, joints ≤48, tris ≤10,000, material ≤2, primitive ≤2 (`src/seyrin/spec.ts:76-79` จาก DES-007 §7) · ตอนนี้ 45 joints: **เหลือ 3 joints** ก่อนถึงเพดาน
- **`docs/art/ASSET_CONTRACT.md`** ครอบคลุมเฉพาะ `synes_kit.glb` (ไม่มี skin, ไม่มี texture) · ไม่มีสัญญากลางสำหรับตัวละครมี skin
- **KayKit:** ไม่ผ่านตัวตรวจของ Hero 001 และไม่ได้ถูกตรวจด้วยตัวตรวจใด (โหลดตรงด้วย `GLTFLoader`: `kaykit.ts:138`) · 7–10 mesh ต่อตัว = draw call ต่อตัวมากกว่าเซย์ริน (เกมรวม mesh บางส่วน: import `mergeGeometries` ที่ `kaykit.ts:10` ยังไม่ได้ตรวจรายละเอียด)
- ถ้า rig กลางต้องมีทั้ง clavicle/neck/นิ้วมือ + ผ้า 18 + handslot จะเกิน 48 joints (27 + 18 + handslot 2 = 47 แล้ว ยังไม่รวมกระดูกเพิ่มของตัวอื่น เช่น ผ้าคลุม หาง ปีก)

## C.4 ข้อเสนอ: แยก Shared Animation Library กับ Character-specific

การแบ่งนี้เป็นโครงเชิงเทคนิค · ความรู้สึกของท่าและการอนุมัติใช้ท่าใดกับตัวใดเป็นของทีม A (ADR-007)

| กลุ่ม | ช่อง (ชื่อตาม `spec.ts`) | แชร์ได้เพราะ | ข้อจำกัด |
|---|---|---|---|
| **Shared** | `idle`, `ready`, `walk`, `run`, `dodge_f/b/l/r`, `hit_add`, `victory`, `down`, `respawn` (12 ช่อง) | ไม่มี marker ที่ sim ใช้ตัดสิน (`spec.ts:20-21,31-34,39-42`) · เวลาเป็นเวลาภาพ (DES-007 §8.2 `:237`) · sim เป็นผู้ขยับตัว | `walk`/`run` ต้องตรง cadence (24 / 10 tick, เท้าสลับ 0/12 และ 0/5) · `dodge` ต้อง 9 tick และ root = 0 · `ready` ขึ้นกับอาวุธที่ถือ (นักเวทถือไม้เท้าสองมือ: DES-021 §10 "ยังไม่ได้ทำ") |
| **Character-specific** | `attack_01/02/03`, `skill_echo_needle`, `skill_shadow_thread`, `skill_resonant_knot`, `ult_lumen_loom`, (`potion` ก้ำกึ่ง) + ท่าเอกลักษณ์ | มี marker hit/emit ที่ต้องลง tick ของ sim (`spec.ts:22-24,33,35-38`) · ขึ้นกับอาวุธ สัดส่วน และตัวตนของตัวละคร | ตารางต่อตัวมีอยู่แล้ว 2 แบบ: คลิปของเซย์ริน และ `KIT` ของ KayKit (`kaykit.ts:61`) ที่ยึดท่ากระทบกับ tick |

**สิ่งที่มีอยู่แล้วและใช้เป็นฐานได้:**
- "ชื่อช่องกลาง" มีแล้วโดยพฤตินัย: `HeroAnimator` ออกแผนเป็นชื่อคลิปของเซย์ริน 20 ช่อง และ KayKit แปลงช่องเดียวกันเป็นคลิปของตัวเอง (`HERO_MAP` `kaykit.ts:34-40`, `toBlend` `:314`)
- คือ **แชร์ "แผนท่า" (state → ช่อง → เวลา) ได้แล้วทั้ง 7 ตัว โดยไม่ต้องแชร์ rig**
- สิ่งที่ยังไม่แชร์คือ "ข้อมูลคีย์เฟรม" ระหว่างเซย์รินกับ KayKit

## C.5 ข้อเสนอ: เทียบ 3 ทางเลือก

| | A · rig ปัจจุบันแยกแต่ละตัว | B · rig กลางสำหรับ humanoid | C · retargeting pipeline ระหว่างหลาย rig |
|---|---|---|---|
| คืออะไร | เซย์ริน 45 กระดูก, KayKit 23 กระดูก ตามเดิม · แชร์แค่แผนท่า (ชั้น `animPlan`) | กำหนดโครงกระดูกเดียว แล้ว rig/skin ตัวละครทุกตัวใหม่ลงโครงนั้น | คง rig เดิม · แปลงคลิปข้าม rig แบบ offline ใน Blender (แมปชื่อ + แก้ rest pose + แก้เท้า) แล้วส่งเป็นคลิปของ rig ปลายทาง |
| ผลดี | ไม่มีงานเพิ่ม · ไม่เสี่ยงกับของที่ผ่านตัวตรวจแล้ว · L3 เริ่มได้ทันทีที่ gate ครบ | คลิปเดียวใช้ได้ทุกตัว · ไฟล์ท่าโหลดครั้งเดียว · ตัวละครใหม่ได้ท่าพื้นฐานทันที | ไม่แตะ rig ที่ใช้อยู่ · ได้ท่าพื้นฐาน CC0 จำนวนมากมาเติม 12 ช่อง Shared · ทำทีละคลิปและวัดผลได้ |
| ผลเสีย | ท่าพื้นฐานต้องทำซ้ำต่อ rig (เซย์รินยังขาด 14 คลิป) · ตัวละครต้นฉบับตัวถัดไปต้องเริ่มจากศูนย์ | ต้อง rig + skin ใหม่ทั้งเซย์ริน (น้ำหนักเดิมเป็น envelope อัตโนมัติ) และตัดสินว่า KayKit 10 ตัวย้ายหรือไม่ · สัดส่วนต่างกันมาก (ขา 43% เทียบ 23%, A-pose เทียบ T-pose) คลิปเดียวกันให้ผลไม่เหมือนกันอยู่ดีถ้าไม่ retarget · เกินเพดาน 48 joints ง่าย | คุณภาพขึ้นกับการแก้เท้าไถลและแขนทะลุตัว · chibi → สัดส่วนปกติ ต้องแก้มือ/ดาบด้วยมือ · ท่า KayKit ไม่มี clavicle/neck/นิ้ว จึงได้ท่าที่ "แข็ง" กว่าท่าคีย์ตรง |
| ต้นทุน | **S** (ไม่มีงานเพิ่มจากแผนเดิม) | **L** (rig ใหม่ + ตรวจ 6 คลิปเดิมใหม่ + แก้ `spec.ts`/`inspect.ts`/`mixerDriver.ts`/`cloth.ts`/`kaykit.ts` + เทสต์) | **M** ต่อชุดแรก (สร้างตัวแมป + นำร่อง 2–3 คลิป) แล้ว **S** ต่อคลิปถัดไป |
| ความเสี่ยง | ต่ำ · เสี่ยงเดียวคืองานคลิปซ้ำซ้อนถ้าไม่ล็อก rig (กันด้วยข้อ A.6) | สูง: ทำให้ L3 ช้าไปทั้งสาย · ขัด DES-022 §5 ("ห้ามเปลี่ยนชื่อ ลำดับ หรือ rest pose ของกระดูก" ในงานคอมโบ) · เสี่ยงทำลายสัญญา socket/anchor | กลาง: ผลอาจไม่ผ่านเกณฑ์ความรู้สึกของทีม A แล้วต้องคีย์เองอยู่ดี (เสียแค่งานนำร่อง) |
| ผลต่อเกมเดิม | ไม่มี | ทุกตัวละครเปลี่ยนไฟล์ · ต้อง regression ภาพทั้ง 7 ตัว · golden replay ไม่กระทบ (ไม่แตะ `shared/`) | ไม่มีจนกว่าจะนำคลิปเข้า · คลิปที่นำเข้าต้องผ่าน `inspect.ts` เหมือนคลิปคีย์เอง |
| license | เดิม | โครงกระดูกเป็นของโปรเจคได้ · ถ้ายืมโครง Rig_Medium (CC0) ทำได้ตาม license แต่ตัวตนตัวละครต้องต้นฉบับ (PROJECT_SYNES ข้อ 1) | **ADR-018: ท่า CC0 ที่ retarget ลง rig ของตัวละครต้นฉบับ = สูงสุด T2** (`docs/DECISIONS.md:215`) ต้องมี rig ต้นฉบับที่ตรวจได้ก่อน + ทีม A ตัดสินความรู้สึก + QA อิสระ + เจ้าของ APPROVED ทีละชิ้น + SHA256 ของ zip และไฟล์ต้นทาง + แถวใน `docs/ASSETS.md` · DES-007 §3.4 กำหนด "ท่าเป็นต้นฉบับ" สำหรับเซย์ริน (`DES-007-hero-ninja.md:93`) ทีม A ต้องตัดสินว่าท่าพื้นฐาน CC0 ที่ retarget เข้าข่ายนี้หรือไม่ |

## C.6 คำแนะนำ (1 ทาง)

**แนะนำ: ทาง A สำหรับงาน L3 ทั้งหมด และเตรียมทาง C เป็นงานนำร่องแยก เฉพาะช่อง Shared หลัง RIG-0 ผ่าน · ไม่ทำทาง B**

> **ยังไม่อนุมัติให้เปลี่ยน rig ของตัวละครจริง** คำแนะนำนี้เป็นข้อเสนอทางเทคนิคของ subagent · การยืนยัน rig เป็นของเจ้าของ (OA-3) · ความรู้สึกของท่าเป็นของทีม A (ADR-007) · ไม่มีขั้นใดในข้อเสนอนี้ที่แก้ชื่อ ลำดับ parent หรือ rest pose ของกระดูกเซย์รินหรือ KayKit

เหตุผล:
1. **สิ่งที่ rig กลางจะให้ มีอยู่แล้วในชั้นที่ถูกกว่า:** ทั้ง 7 ตัวใช้แผนท่าเดียวกันผ่านชื่อช่อง 20 ช่อง (ข้อ C.4) และ KayKit 10 ตัวใช้ Rig_Medium ร่วมกันอยู่แล้ว · ตัวที่ "ไม่เข้าพวก" มีตัวเดียวคือเซย์ริน
2. **สัดส่วนต่างกันเกินกว่าจะแชร์คีย์เฟรมตรง ๆ:** ขา 43% เทียบ 23% ของความสูง, อัตราแขน:ขา 0.64 เทียบ 1.33, A-pose เทียบ T-pose · ต่อให้ชื่อกระดูกเหมือนกันก็ต้อง retarget · ทาง B จึงจ่ายต้นทุน L แล้วยังต้องทำงานของทาง C อยู่ดี
3. **เซย์รินมีข้อผูกพันที่ rig กลางรองรับยาก:** ผ้า 18 กระดูก + anchor 6 + socket 7 + เพดาน 48 joints (เหลือ 3) + สัญญาใน `spec.ts`/`inspect.ts` และเทสต์ที่ผูกกับชื่อกระดูก (`tests/seyrinDriver.test.ts:40`)
4. **ลำดับความเสี่ยงของ DES-022:** งานคอมโบต้องการ rig ที่นิ่ง (§5 ข้อ 5 "ไม่ทำท่าซ้ำซ้อน") · การเปลี่ยน rig ตอนนี้ทำให้คลิปชุด 1 ต้องทำใหม่
5. **ทาง C ตอบโจทย์ช่องที่ขาดจริง:** เซย์รินขาด `ready`, `walk`, `dodge_b/l/r`, `hit_add`, `down`, `respawn`, `victory` ซึ่งอยู่ในกลุ่ม Shared ทั้งหมด · KayKit มีคลิปตรงช่อง (`Idle_B`, `Walking_A`, `Dodge_*`, `Hit_A`, `Death_A`, `Spawn_*`, `Cheering`) · ถ้านำร่องผ่าน งานชุด 2 (11 คลิป) จะเหลือคีย์เองแค่ท่าเฉพาะตัว 3–4 คลิป

**ขอบเขตงานนำร่องทาง C ที่เสนอ (ยังไม่เริ่ม ต้องมี gate):**
- gate: RIG-0 ผ่าน + OA-3 + ทีม A ตอบว่าท่าพื้นฐาน CC0 ที่ retarget ใช้กับเซย์รินได้หรือไม่ (ข้อ C.5 แถว license)
- ทำ 2 คลิปก่อน: `walk` (จาก `Walking_A` 32 tick → 24 tick) และ `dodge_b` (จาก `Dodge_Backward` 12 tick → 9 tick, ตัด root/hips แนวราบ)
- ผู้ทำ: Codex 6.1+ เซสชันผู้ถือ rig (ไม่เปิดเซสชันใหม่: ข้อ A.6) · ทำนอก repo · ส่งเป็นคลิปของ rig เซย์รินที่ผ่าน `inspect.ts`
- เกณฑ์รับ: root = 0, pelvis แนวราบ ≤0.06 ม., เท้าไม่ไถลเกินเกณฑ์ที่ทีม A กำหนด, ไม่มี track บนกระดูกผ้า, ทีม A ให้คะแนนเทียบกับคลิปคีย์เอง 1 คลิป
- ไม่ผ่าน = กลับไปคีย์เองตามแผนชุด 2 เดิม เสียแค่งานนำร่อง

## C.7 ยังไม่ทราบ (ส่วน C)

- คุณภาพจริงของท่า KayKit หลัง retarget ลงสัดส่วนของเซย์ริน: ยังไม่เคยมีใครลอง
- ทีม A จะถือว่าท่าพื้นฐาน CC0 ที่ retarget ขัดกับ "ท่าเป็นต้นฉบับ" ของ DES-007 §3.4 หรือไม่
- แผนตัวละครต้นฉบับตัวถัดไป (Hero 002 เป็นงานทดลอง VRM แยก profile: `spec.ts:57-61`) จะมีกี่ตัวและสัดส่วนแบบใด · ถ้ามีหลายตัวสัดส่วนเดียวกับเซย์ริน ค่าของ rig กลาง "สำหรับตัวต้นฉบับ" จะสูงขึ้นและควรประเมินใหม่
- draw call ต่อตัวของ KayKit หลังรวม mesh ในเกม และ FPS บนมือถือเมื่อมี 3 ตัวพร้อมกัน
- ท่าหลบของ KayKit เลื่อนเกินตำแหน่ง sim จริงหรือไม่ (ข้อ C.2)

---

## ภาคผนวก · วิธีทำซ้ำ

- สคริปต์อ่าน GLB (ชั่วคราว ไม่อยู่ใน repo): `%USERPROFILE%\AppData\Local\Temp\claude\0e27f6357491675f\75a206c0-d838-44f3-8a23-bfbcfd2121a6\scratchpad\n03\glb.mjs` (โหมด `full`, `short`, `roottracks`), `size.mjs`, `json.mjs`
- คำสั่ง: `node glb.mjs <ไฟล์.glb> full` · SHA: `sha256sum <ไฟล์>`
- ไม่ได้รัน: `npm test`, typecheck, lifecycle, Blender, build, dev server

## ขั้นถัดไปควรใช้โมเดลไหน (CLAUDE.md ข้อ 5.2)

- PM ตรวจซ้ำข้อ 0 และเสนอ OA-3 ใหม่: Opus
- สำเนาไฟล์ต้นทางออกจาก worktree + บันทึก SHA: Sonnet (หลังเจ้าของ/PM สั่ง)
- L3-prep (stage ใหม่ + เทสต์): Sonnet
- RIG-0 และคลิป: Codex 6.1+ (ADR-013)
