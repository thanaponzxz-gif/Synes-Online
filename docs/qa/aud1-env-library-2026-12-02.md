# AUD-1 · ตรวจที่มา `env_library_v01.glb` · 2026-12-02

- **ผู้ตรวจ:** subagent Claude Sonnet 5.5 (อ่านอย่างเดียว ตาม P-AUD-1 ใน `docs/team/2026-12-02-des022-pm-pack.md` ข้อ 12) → PM (Opus 5.5) ตรวจซ้ำทุกข้อหลักและตรวจสคริปต์สร้างไฟล์เพิ่ม
- **ไม่ได้แก้ asset, ไม่ดาวน์โหลด, ไม่แตก zip, ไม่ได้รันสคริปต์ Blender ซ้ำ**
- **คำถาม:** ไฟล์บน `art/env-r5-pilot` (`839c9c0`) สร้างจาก procedural ทั้งหมด หรือมีชิ้นจาก Quaternius Stylized Nature MegaKit
  - ที่ต้องถาม: `docs/art/ASSET_LIBRARY_STATUS.md` เขียนว่า MegaKit "อยู่ใน pilot R5 (`839c9c0`)" แต่ commit เขียนว่า procedural

## 1. ข้อเท็จจริง
| เรื่อง | ผล | ตรวจโดย |
|---|---|---|
| commit `839c9c0` (2026-11-24) | ข้อความ: "env_library_v01.glb (8 procedural Blender nodes, no external assets)" | subagent + PM |
| ไฟล์ใน commit | 361,000 byte · SHA256 `876f1aad5f0d4926f6e7d6b3d5717b91bbf548eb0a776cf64579edca39a3d3fb` ตรงกับแถว ASSETS.md ของ branch นั้น | subagent + PM |
| JSON ใน GLB | generator `Khronos glTF Blender I/O v5.3.43` · images 0 · textures 0 · ไม่มี extension · material เดียว `syn_env` (สีจุดยอด) | subagent + PM |
| node 8 ตัว | `rock_a_mossmass`, `rock_b_tallcracked`, `rock_c_roadside`, `rune_stone`, `tree_conifer`, `tree_secondary`, `tree_signature`, `tree_signature_focal` (104–1,376 tris ต่อชิ้น) | subagent + PM |
| MegaKit zip | 459 ไฟล์ · ชื่อชุด: Bush, Clover, CommonTree, DeadTree, Fern, Flower, Grass, Mushroom, Pebble, Petal, Pine, Plant, Rock, RockPath, TwistedTree · ใช้ texture PNG 4–5 MB · **ไม่มีชื่อใดตรงกับ 8 node** | subagent + PM (อ่านรายชื่อ ไม่แตก) |
| `tools/blender/env_library_manifest.json` + `build_env_library.py` (ใน `main`) | เป็นของสาย env-assets (`e91279b`) ใช้ `import_scene.gltf/fbx` ชี้ไฟล์ MegaKit (`CommonTree_1.gltf` ฯลฯ) **ไม่ใช่เครื่องมือที่สร้างไฟล์นี้** | subagent |
| สคริปต์ที่สร้างไฟล์ | `C:/SYNES_ASSETS/SYNES_OUTPUT/r5/pilot_fix1/blender/build_env_r5.py` (254 บรรทัด, SHA256 ขึ้นต้น `62b186e6`) + `r5lib.py` (289 บรรทัด, `5f96ebc8`) · GLB ข้างสคริปต์ในโฟลเดอร์เดียวกันมี SHA256 `876f1aad…` **ตรงกับไฟล์ใน commit** | PM |
| เนื้อสคริปต์ | หัวไฟล์: "Everything is authored here (procedural Blender/bmesh geometry). No external asset, no texture." · import แค่ `sys, json, math, os, bpy, bmesh, random, mathutils` · ไม่มี `import_scene`, `.gltf`, `.fbx`, `.zip`, `wm.append` หรือ `bpy.data.libraries` · ใช้ `export_scene.gltf` อย่างเดียว · สีเป็นค่าในสคริปต์ หัวไฟล์ระบุว่าไม่ใช้ส้ม #FF7A1A / แดง #FF3355 (ยังไม่ได้ตรวจสีจุดยอดในไฟล์จริง) | PM |
| ฉบับก่อนหน้า | `r5/pilot/` (SHA ขึ้นต้น `57620fcf`) และ `r4/` (`c38dfa49`) เป็นไฟล์คนละรุ่น ไม่ใช่ไฟล์ใน commit | PM |

## 2. ข้อสรุป
- **ที่มา: procedural ทั้งหมด** สร้างโดยสคริปต์ Blender ของโปรเจคเอง ไม่มีชิ้นจาก MegaKit หรือแพ็กอื่น
  - ความมั่นใจ: **สูง** (สคริปต์ที่ได้ไฟล์ hash เดียวกันไม่มีทางนำเข้าไฟล์ภายนอก + ชื่อ/texture ไม่ตรง)
  - ข้อจำกัด: ไม่ได้รันสคริปต์ซ้ำเพื่อเทียบ hash (สคริปต์ใช้ `random` และต้องใช้ Blender 5.3)
- **`docs/art/ASSET_LIBRARY_STATUS.md` แถว MegaKit เขียนผิด** แก้แล้วในรอบนี้: MegaKit ไม่ได้อยู่ใน pilot R5
- **ระดับ ADR-018:** ไม่เข้าข่าย ADR-018 เพราะไม่ใช่ asset ที่ดาวน์โหลดมา
  - เป็นงานต้นฉบับของโปรเจค (กลุ่มเดียวกับ `synes_kit.glb` ที่สร้างจากสคริปต์) สถานะ **placeholder ยังไม่ APPROVED**
  - QA ภาพรอบ 5 ของ pilot นี้ FAIL (รอทีม A ให้ทรง)
  - PM แก้ความเห็นของ subagent: subagent เสนอ "T1" แต่ระดับ T1–T4 ใช้กับ asset ที่ดาวน์โหลด จึงไม่ใช้กับไฟล์นี้

## 3. ผลต่องานอื่น
- **CX-4 (DES-022 §3):** ข้อ "ที่มาที่ขัดกันของ `env_library_v01.glb`" **ปิดแล้วด้านที่มา** ไม่ติด license ภายนอก
  - การจะใช้ไฟล์นี้หรือทรงของมันใน CX-4 ยังเป็นเรื่องดีไซน์ของทีม A (DES-022 §11 ข้อ 4) และต้องให้เจ้าของ APPROVED
- **OA-11 (ขึ้นไฟล์สู่ repo สาธารณะ):** ไม่มีข้อติดด้าน license แล้ว เหลือการตัดสินของเจ้าของ
  - ถ้าอนุมัติ ข้อเสนอคือ commit `build_env_r5.py` + `r5lib.py` เข้า `tools/blender/` ด้วยเพื่อให้สร้างซ้ำได้ (เป็นงานโค้ดเครื่องมือ ต้องให้เจ้าของอนุญาต push ตาม ADR-019)
- **`docs/ASSETS.md`:** บันทึกผลไว้ใต้ตาราง (ไฟล์ยังไม่อยู่ใน build ของ `main` จึงยังไม่เพิ่มแถวในตารางหลัก)

## 4. สิ่งที่ยังไม่ทราบ
- ถ้ารันสคริปต์ซ้ำจะได้ hash เดิมหรือไม่
- ใครเป็นผู้เขียน `r5lib.py` ฉบับแรก (โฟลเดอร์เป็นงาน Local Art 2026-11-24 ตาม HANDOFF ของ branch นั้น)
- ทีม A จะใช้ทรงจาก pilot นี้ต่อใน CX-4 หรือไม่
