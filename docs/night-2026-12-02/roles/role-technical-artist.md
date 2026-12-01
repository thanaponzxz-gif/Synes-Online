# ความเห็น Technical Artist (ทีม B) · ชุดธรรมชาติ USN + MegaKit · 2026-12-02

> ความเห็นอิสระของบทบาท Technical Artist ไม่ใช่มติทีม ไม่ตัดสินหน้าตา (ทีม A, ADR-007) ไม่มีชิ้นใดเข้าเกม
> แหล่ง: `14-nature-packs-facts.md`, `nature-packs/usn_blender_report.md`, `megakit_blender_report.md`, `geometry.json` ทั้งสองชุด,
> `ASSET_PIPELINE.md`, `ASSETS.md`, ADR-006/018, `docs/art/ASSET_CONTRACT.md`, `ART_INTEGRATION_READINESS.md`, `02-l2-asset-catalog.md`,
> `SYNES_OUTPUT/library_v02_synes/` (handoff-3A + `asset_manifest_v02.json` + `_build_stats.json`), `tools/blender/`
> ป้าย: **[วัด]** = ตัวเลขจากรายงาน Blender/JSON · **[ประมาณ]** = ความเห็นของบทบาทนี้ ไม่ได้วัด
> Android / iPhone / PC: **ยังไม่ได้ทดสอบ** (ไม่มีชิ้นใดถูกโหลดในเกม ไม่มีตัวเลข FPS/draw call/หน่วยความจำ)

## ข้อเท็จจริง

### 1. ตารางเทคนิครายหมวด [วัด]
tris รวมรายหมวดจัดกลุ่มเองจาก `geometry.json` (USN 63 ชิ้น 135,482 tris · MK 68 ชิ้น 148,947 tris)

| หมวด | ชุด | ชิ้น | tris ต่ำ–สูง | mat | UV | vcol | normal map | alpha | origin ที่ฐาน | อื่น ๆ |
|---|---|---:|---|---:|---|---|---|---|---|---|
| ต้นไม้ใบ (Birch/Maple/Normal) | USN | 15 | 1,256–8,520 | 2 | **tile ทุกชิ้น** (เปลือก V −5.3…8.0) | ไม่มี | เปลือก 2048² | ใบ BLEND | Maple 4/5 ใช่ · อื่นไม่ | NormalTree 1–5 ไม่มี glTF · BirchTree_1 FBX 4,598 vs glTF 4,596 |
| ต้นไม้ใบ (Common/Twisted) | MK | 10 | 3,182–10,104 | 2 | **tile** (V ถึง 15.5) | มี | เปลือก 2048² | MASK 0.2 | ไม่ (ΔZ −0.20…−0.24 ม.) | Twisted สูง 15.7–18.9 ม., Common 7.0–9.4 ม. |
| ต้นสน | USN | 5 | 838–2,716 | 2 | tile (V −6.6…7.7) | ไม่มี | 2048² | (ไม่มี glTF) | 1/5 | **FBX เท่านั้น** texture ไม่ถูกอ้างใน glTF ใดเลย |
| ต้นสน | MK | 5 | 1,646–4,964 | 2 | tile (V ถึง 11.1) | มี | 2048² | MASK 0.2 | ไม่ (−0.235) | `Leaf_Pine_C.png` 2048² |
| ต้นปาล์ม | USN | 5 | 264–472 | 2 | tile (V −1.7…2.5) | ไม่มี | ลำต้น 2048² | (ไม่มี glTF) | ไม่ (−0.04…+0.01) | FBX เท่านั้น |
| ต้นไม้ตาย | USN | 10 | 824–5,344 | 1–2 | tile | ไม่มี | 2048² | OPAQUE | 5/10 | ชื่อซ้ำ MK `DeadTree_1..5` แต่คนละไฟล์ |
| ต้นไม้ตาย | MK | 5 | 5,648–6,557 | 1 | tile (V ถึง 18.3) | มี | 2048² | OPAQUE | ไม่ (−0.336) | สูง 9.5–16.4 ม. |
| พุ่ม | USN | 6 | 190–478 | 1–2 | 0–1 (บางชิ้น −0.0106) | ไม่มี | ไม่มี | BLEND | ไม่ | **rotation ไม่ apply ทั้ง 6** · loose vert 1 จุดใน 4 ชิ้น |
| พุ่ม | MK | 2 | 900–1,368 | 2 | 0–1 | มี | ไม่มี | MASK 0.2 | ไม่ (−0.235) | |
| ดอก (+Plant_Flowers) | USN | 8 | 34–620 | 2 | ส่วนใหญ่ 0–1 (เกินขอบ ≤1.02) | ไม่มี | ไม่มี | BLEND | ไม่ | **scale 0.75 ไม่ apply** 3 ชิ้น · Plant_Flowers ไม่มี glTF/rotation ค้าง |
| ดอก | MK | 4 | 285–1,690 | 2 | 0–1 (Flower_4 ถึง 1.03) | มี | ไม่มี | MASK 0.2 | ไม่ | `Flowers.png` 1008×981 (ไม่ใช่ power-of-2) |
| พืช/เฟิร์น/โคลเวอร์ | USN | 2 | 160–420 | 1 | 0–1 | ไม่มี | ไม่มี | BLEND | ไม่ | ไม่มี glTF · rotation ค้าง |
| พืช/เฟิร์น/โคลเวอร์ | MK | 7 | 48–615 | 1 | 0–1 | มี | ไม่มี | MASK 0.2 | ไม่ | `Leaves.png` 2048² · Fern_1 กว้าง 9.0 ม. |
| หญ้า | USN | 3 | 58–516 | 0–1 | 0–1 | ไม่มี | ไม่มี | OPAQUE(glTF) | ไม่ | **`Grass_Large.fbx` 0 material 0 UV** (glTF มี UV) |
| หญ้า | MK | 4 | 155–622 | 1 | 0–1 (แถบแคบ) | มี | ไม่มี | MASK 0.2 | ไม่ | `Grass.png` 512² |
| กลีบ | USN / MK | 4 / 5 | 6–90 / 13–30 | 2 / 1 | ~0–1 | ไม่มี | ไม่มี | BLEND / MASK | USN ไม่ (Petals_1 −0.278) · MK **4/5** | USN ไม่มี glTF + rotation ค้าง |
| หิน | USN | 5 | 202–712 | 1 | **0–1** | ไม่มี | ไม่มี | (ไม่มี glTF) | ไม่ (−0.10…−0.21) | **non-manifold 0** (ปิดสนิท) · FBX เท่านั้น · `Rocks.png` 2048² |
| หิน Rock_Medium | MK | 3 | 244–522 | 1 | **0–1** | ไม่มี | ไม่มี | OPAQUE | ไม่ (−0.05…−0.32) | กว้าง 3.0–3.5 ม. · `Rocks_Diffuse` 2048² |
| ก้อนกรวด Pebble | MK | 11 | 48–136 | 1 | **0–1** | ไม่มี | ไม่มี | OPAQUE | ไม่ (−0.002…−0.010) | `PathRocks_Diffuse` 1024² |
| แผ่นทางเดิน RockPath | MK | 10 | 559–3,500 | 1 | 0–1 | ไม่มี | ไม่มี | OPAQUE | ไม่ (≈ −0.01) | |
| เห็ด | MK | 2 | 880–3,216 | 1 | 0–1 | ไม่มี | ไม่มี | OPAQUE | ไม่ | `Mushrooms.png` ไม่มี alpha |

ทั้งสองชุด: **double-sided ทุก material** · custom split normals ทุกชิ้น · zero-area faces 0 · ไม่มี armature/animation
non-manifold: USN 57/63, MK 48/68 (รายงานนับรวม boundary ของแผ่นใบ ไม่ใช่ตำหนิทั้งหมด) · loose verts: USN 4, MK 0
FBX↔glTF: USN ตรง 35/36, **ไม่มี glTF 27 ชิ้น** · MK ตรง 68/68 · texture เปลือก USN PNG 9–23 MB/ไฟล์ (normal ยังเป็น PNG ในโฟลเดอร์ glTF)
ไฟล์ texture ที่ไม่ถูกอ้าง: USN `MapleTree_Leaves_BW.png` + texture ของ Normal/Palm/Pine/Rock (เพราะไม่มี glTF) · MK `Leaf_Pine`, `Leaves_GiantPine_C`, `Leaves_NormalTree`, `Leaves_TwistedTree`, `Rocks_Desert_Diffuse`

### 2. ข้อจำกัดของเกมวันนี้ [วัด/อ่านจากโค้ดและเอกสาร]
- `src/render/models.ts` `lambertize()` คัดลอกแค่ `color`/`emissive` → `map`, `normalMap`, `alphaTest`, `side`, `vertexColors` หาย · `bakeKit()` รวม draw call เฉพาะ mesh ไม่มี map ไม่โปร่ง ด้านเดียว
- `ASSET_CONTRACT.md`: ไม่ใช้ texture, ไฟล์ kit ≤60k tris ≤1.2 MB ไม่ใช้ Draco/meshopt · `verify_kit.py` `SCATTER_CAPS`: tree ≤350, bush/rock/flower/mushroom ≤150
- `build_env_library.py` ใช้ tree 1500, bush/rock 400, grass/flower 120 → **งบสองชุดไม่ตรงกัน** (READINESS G4, รอ PM + ทีม A) · ยังไม่มีเพดาน texture บนมือถือ (`glb-check --max-tex 1024` เป็นแค่ค่าเสนอ)
- ของในเกมวันนี้: `tree_round` 304, `tree_pine` 124, `bush` 144, `rock_a` 125, `flower_patch` 146, `mushroom_glow` 138 tris (ไม่มี texture)

### 3. สิ่งที่ lab v02 ทำไปแล้วกับ MK + Kenney และสิ่งที่พลาด [วัด จาก manifest/handoff]
- 71 GLB (MK: ต้นไม้ 9, ดอก 6, พืช 4, หญ้า 4, กรวด 4, หิน 3, พุ่ม 1, เห็ด 1) · GLB รวม 3,851,012 B + atlas 417,528 B · `status: LAB ONLY`
- ขั้นที่ทำ: scale ×0.5, origin ฐานกลาง y-up, **เปลี่ยนสี texture เป็น palette ramp** แล้วรวมเป็น atlas 2 แผ่น (cutout 1024², opaque 1024×512),
  **เปลือกแทนด้วย vertex colour + เส้นใน shader** (UV tile เก็บไว้ที่ TEXCOORD_1), สร้าง normal ใหม่, bake AO ลง COLOR_0, ตัดการ์ดใบ (CommonTree_1: 960→455 การ์ด ขยาย ×1.348, 6,265→1,468 tris)
- ที่พลาด: (ก) ใบไม้ในเกมเป็น "แผ่นขาวเหลี่ยม" ตรงกับที่ `lambertize()` ทิ้ง `map` และ `alphaTest` · (ข) ต้นไม้ 1,386–2,448 tris ยังเกิน scatter 350 เพราะใช้งบ 1,500 ของ lab
  (ค) การเปลี่ยนสี/เปลือก/ขนาดเป็นการตัดสินหน้าตาที่ไม่มี DES ของทีม A รองรับ · (ง) ไม่มีในตาราง ADR-018 และไม่มี SHA รายไฟล์ใน L2 catalog

### 4. เครื่องมือใน repo ที่ใช้ซ้ำได้ [วัด: มีไฟล์]
- `tools/blender/build_env_library.py`: import gltf/glb/**fbx**/obj → join → bake transform → scale ตาม `target_height_m` → origin ฐาน → สี palette ลง COLOR_0 → decimate COLLAPSE (weld ก่อน) → ตรวจสีสงวน (`is_reserved`, `image_reserved_fraction`) → GLB + SHA · ใช้ manifest `env_library_manifest.json`
- `tools/qa/glb-check.mjs` (`--max-tris --max-tex --max-bytes --expect`), `tools/blender/verify_kit.py`, `kit_stats.py`, `render_preview.py`
- สคริปต์ audit ของ Codex ใน `_work/*/out/` (`audit_model.py`, `make_sheets.ps1`) ใช้ทำภาพก่อน/หลังได้ · ตัวอย่าง pipeline import→pack→verify: `tools/blender/boss_crab/`, `hero002/`, `seyrin/`

## ความเห็นและข้อเสนอ

### 5. ขั้นแปลงต่อหมวด (S ≈ ทำด้วยสคริปต์ที่มีอยู่ · M ≈ ต้องเพิ่มโค้ด/ตรวจรายชิ้น · L ≈ งานใหม่หรือหลายรอบ) [ประมาณ]
| ขั้น | ต้นไม้ (ทุกแบบ) | พุ่ม/ดอก/พืช/หญ้า/กลีบ | หิน/กรวด/RockPath | เห็ด | เปลี่ยนหน้าตา → ต้องมี DES ทีม A |
|---|---|---|---|---|---|
| a. เลือกต้นทาง (glTF; USN 27 ชิ้นใช้ FBX) | S/M | M (USN ส่วนใหญ่ FBX) | S MK / M USN | S | ไม่ |
| b. apply rotation/scale | S | S (USN พุ่ม/กลีบ/พืช, ดอก 0.75) | S | S | ไม่ |
| c. origin ฐานกลาง | S | S | S | S | ไม่ |
| d. weld + ลบ loose verts | S | S (USN 4 จุด) | S | S | ไม่ |
| e. ขนาดในหน่วยเกม (ฮีโร่ 1.854 หน่วย; lab ใช้ ×0.5) | S ทางเทคนิค | S | S | S | **ใช่** (ขนาด = การตัดสินใจภาพ) |
| f. ลด tris ให้ถึงงบ | **L** (เช่น 6,265→≤350 ต้องตัดการ์ด/สร้างใหม่) | M (MK 155–1,690 เทียบเพดาน 120–150) | S กรวด (48–136 ผ่าน 150) · M Rock_Medium/RockPath | M (880–3,216) | **ใช่** (ทรง/ความหนาใบ) |
| g. ทางวัสดุ: vertex-colour bake (เครื่องมือมี) หรือ texture atlas (ต้องแก้ renderer) | L: เปลือก tile **รวม atlas ไม่ได้** ต้อง bake ลง 0–1 หรือ vcol | M | S (UV 0–1 อยู่แล้ว) | S | **ใช่ ทั้งสองทาง** |
| h. alpha: BLEND→MASK (USN), ค่า cutoff, single-side สำหรับลำต้น/หิน | M | M | S (ทึบ, ด้านเดียวได้ → เข้า `bakeKit`) | S | ใช่ (ขอบใบ) · ด้านเดียวของหินไม่เปลี่ยนภาพ [ประมาณ] |
| i. normal map 2048²: ทิ้งหรือย่อ | S | — | — | — | ใช่ |
| j. ย่อ texture ≤1024, PNG→JPG/อัด (ถ้าเลือกทาง texture) | S | S | S | S | เล็กน้อย ให้ทีม A รับรอง |
| k. แก้ `Grass_Large` (ใช้ glTF UV หรือไม่ใช้ชิ้นนี้) | — | S | — | — | ไม่ |
| l. ตรวจสีสงวน #FF7A1A/#FF3355 บน texture (MK ยังไม่ตรวจ) | S | S | S | S | ไม่ |
| m. export GLB, ชื่อ `env_<ชื่อ>_v01` (ไม่ใช่ `syn_*` ของ lab) | S | S | S | S | ไม่ |
| n. SHA + แถว `ASSETS.md` + `ASSET_LIBRARY_STATUS` + ใบสั่งงาน | S | S | S | S | ไม่ |
| o. `glb-check`, ภาพก่อน/หลัง, ภาพเทียบในเกม (มติ ข-2) | M | M | M | M | ไม่ (เป็นหลักฐานให้ตัดสิน) |
ข้อสำคัญ: **ขั้น g ทางใดก็ตามเป็นการเลือกหน้าตา** ทาง texture ยังต้องมีงานโค้ด `lambertize()`/`bakeKit()` (ส่งผลกับสิ่งที่ผู้เล่นเห็น จึงต้องผ่าน REQ→DES ก่อน) ส่วนทาง vertex colour ทิ้งลายเปลือก/ใบทั้งหมด

### 6. งานโมเดลที่เลี่ยงได้เทียบกับสร้างจากสคริปต์ [นับจากรายการ ไม่ประเมินชั่วโมง]
- สองชุดครอบคลุม **12 ประเภทพืช/หิน** ไม่นับแยกเบอร์: ต้นไม้ใบ, สน, ปาล์ม (USN เท่านั้น), ต้นไม้ตาย, ต้นบิด (MK), พุ่ม, ดอก, พืช/เฟิร์น/โคลเวอร์, หญ้า, กลีบ, หิน, กรวด+ทางเดินหิน, เห็ด (MK) → รวม 131 ชิ้นต้นทาง
- ใน `synes_kit.glb` มีจากสคริปต์อยู่แล้ว 6 ประเภทที่ทับกัน (ต้นไม้กลม, สน, พุ่ม, หิน, ดอก, เห็ด) · **ประเภทใหม่ที่ไม่ต้องปั้นจากศูนย์: ต้นไม้ตาย, ปาล์ม, ต้นบิด, หญ้าเป็นชิ้น, กลีบ, กรวด/ทางเดินหิน, เฟิร์น/โคลเวอร์** และความหลากหลายของเบอร์ (5 เบอร์ต่อแบบ)
- สิ่งที่เลี่ยงได้คือ "ปั้นทรง" ไม่ใช่ "แปลง": ขั้น e–h ยังต้องทำทุกชิ้น และต้นไม้ต้องลด tris 10–30 เท่าถ้าใช้เพดาน 350 [คำนวณจากตัวเลขวัด] ซึ่งเกือบเท่าการสร้างใหม่
- **งานที่เหลือแม้รับทั้งสองชุด** (`02-l2-asset-catalog.md` §ช่องว่าง): คริสตัล (ไม่มีจากแพ็กภายนอกเลย), ธงบนเสา/ปักพื้น (DES-022 §3 ให้เป็นต้นฉบับ), ตะเกียงตั้งพื้นกลางแจ้ง, อาคารภายนอก, shader/แอนิเมชันน้ำ, พื้น/terrain texture, VFX ไฟ · เต็นท์/สะพานไม่ใช่ช่องว่าง (มีใน Kenney)

### 7. ความเสี่ยง
- **license:** `License.txt` ของ USN หัวไฟล์ "Ultimate Platformer Pack" (ชื่อไม่ตรง เหมือน monlib) · QAL ยังไม่มีใครตรวจ (ADR-015) และ repo เป็น **Public** · ถ้า QAL มีผล กระทบทั้ง USN และ MK รวมถึงผล lab v02
- **ขนาด:** zip USN 414 MB, PNG เปลือก 9–23 MB, normal 2048² ทั้งสองชุด → ห้ามคัดลอกต้นทางเข้า repo (ADR-018 T1: ไฟล์ดิบไม่ขึ้น repo สาธารณะ)
- **BLEND ใบ USN:** โปร่งแบบ blend ต้องเรียงลำดับ ซ้อนกันหลายแผ่นมักเห็นผิดลำดับ และเพิ่มต้นทุน overdraw บนมือถือ [ประมาณ ยังไม่วัด]
- **double-sided ทุก material:** หลุดจาก `bakeKit()` → draw call ต่อชิ้นต่อ material (baseline ทุ่ง 105/105/167) · ด้านเดียวทำได้เฉพาะของทึบ
- **UV tile ของเปลือก:** รวม atlas ไม่ได้ ถ้าไม่ bake ใหม่ · lab แก้ด้วย vcol + shader streak ซึ่งเป็นการตัดสินภาพ
- **ขนาดจริงต่างกันมาก:** MK Twisted 15.7–18.9 ม., Fern 9 ม. vs USN ต้นไม้ 2.4–7.6 ม. → ตัวคูณเดียวใช้ทั้งสองชุดไม่ได้
- **USN 27 ชิ้นต้องผ่าน FBX importer:** alpha/material ใน FBX ไม่ได้บันทึกไว้ (รายงานบอกว่าค่าที่เห็นเป็นค่า default ของ importer) · ยังไม่ได้เปิด .blend
- **non-manifold/boundary** ของการ์ดใบทำให้ decimate แบบ COLLAPSE ฉีกการ์ด (`build_env_library.py` มีคอมเมนต์เรื่องนี้) · ต้องตัดทั้งการ์ดแบบ lab
- **ชื่อซ้ำ:** `DeadTree_1..5`, `Plant_1` (USN/MK), `grass_large` (Kenney) → ต้องตั้งชื่อใหม่ใน `env_*_v01` เพื่อไม่ชนกัน
- **lab v02 ซ้ำซ้อน:** ถ้าเริ่มใหม่โดยไม่ตัดสินเรื่องงบ/วัสดุก่อน จะพลาดแบบเดิม (แผ่นขาว + เกินงบ)

### 8. ลำดับทดลองที่เสนอ (ข้อเสนอให้ PM/ทีม A · ต้องได้ OA-1 + ADR-006 ใบสั่งงาน→inbox→ตรวจ→เจ้าของอนุมัติ ก่อน)
1. **นำร่อง: MK Pebble (11 ชิ้น) + Rock_Medium (3 ชิ้น)** เหตุผล [วัด]: มี glTF ตรง FBX, 1 material ทึบ, UV 0–1, ไม่มี alpha/normal map/vertex colour, scale 1 rotation ≈0, กรวด 48–136 tris ผ่านเพดาน 150 อยู่แล้ว
   งานแปลงส่วนใหญ่เป็น S (origin, ขนาด, ด้านเดียว, ย่อ texture หรือ bake สี) และทดสอบได้ว่าทั้ง pipeline (build_env_library → glb-check → ภาพในเกม → ASSETS) ใช้ได้โดยไม่ต้องแตะ renderer ถ้าทีม A เลือกทาง vertex colour
   ทางเลือกสำรอง: USN Rock 1–5 (ปิดสนิท NM 0) แต่ต้องผ่าน FBX
2. หญ้า/ดอก/พืช MK (มี vertex colour, MASK อยู่แล้ว) — หลังทีม A ตัดสินทางวัสดุใบ (g) และเพดาน G4
3. ต้นไม้ — สุดท้าย ปัญหาทุกข้อซ้อนกัน (tris, tile, alpha, ขนาด, renderer) · ควรรอ DES ทีม A เรื่องงบและวัสดุใบก่อน
ขั้นถัดไป: ใบขอออกแบบ (REQ) ให้ทีม A ตัดสินงบ tris/texture และทางวัสดุ → Opus · แปลงตามสเปกด้วยสคริปต์ที่มี → Sonnet

## ยังไม่ทราบ
- QAL มีผลกับสองชุดนี้หรือไม่ · หัว license USN เป็นไฟล์ของชุดนี้จริงหรือไม่
- เพดาน tris/texture ทางการ (350 vs 1,500) และทางวัสดุ (vcol vs texture) ที่ทีม A จะเลือก
- ผลจริงบนมือถือของ cutout/blend + double-sided (FPS, overdraw, หน่วยความจำ texture) · Android / iPhone / PC: **ยังไม่ได้ทดสอบ**
- shader/การใช้ `*_BW.png` ใน .blend ของ USN (ยังไม่เปิด) · alpha ต้นฉบับใน FBX
- self-intersection, UV overlap, texel density, ทิศ normal (รายงาน Codex ไม่ได้ตรวจ) · สีส้ม/แดงสงวนใน texture ของ USN/MK (ยังไม่ตรวจ)
- ผล lab v02 ใช้ซ้ำได้แค่ไหน (ผลิตก่อนมี DES และไม่ได้อยู่ในตาราง ADR-018)
