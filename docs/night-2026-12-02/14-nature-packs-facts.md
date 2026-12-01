# N-15 · ชุด asset ธรรมชาติ 2 ชุด · ข้อเท็จจริงที่ PM ตรวจเอง · 2026-12-02

> ไฟล์นี้มีเฉพาะข้อเท็จจริงที่วัดจากไฟล์จริง ไม่มีการตัดสินสไตล์ (ทีม A ตัดสิน, ADR-007)
> ทุกชิ้นสถานะ **T2 (คลังนอก repo, ยังไม่ APPROVED, ยังไม่มีชิ้นใดในเกม)**

## 1. ไฟล์และ license
| | Ultimate Stylized Nature (May 2022) = **USN** | Stylized Nature MegaKit [Standard] = **MK** |
|---|---|---|
| ผู้ทำ | Quaternius | Quaternius |
| zip | `C:/SYNES_ASSETS/Ultimate Stylized Nature - May 2022.zip` (สำเนาจาก Downloads) | `C:/SYNES_ASSETS/Stylized Nature MegaKit[Standard].zip` |
| ขนาด | 414,149,018 B | 104,088,529 B |
| SHA256 | `a2e03d9251564df6a54cd04a1352ee5b9de3eedef582b2ddee3005da3522a4cc` | `298f6732b872e4cf7b30e6e7abf9641c7f6dc6b326df37ac089533ed7e3d58c9` |
| สำเนาใน Downloads | SHA เท่ากัน | SHA เท่ากัน (ไฟล์เดียวกับที่มีในคลังอยู่แล้ว: เจ้าของโหลดซ้ำ ไม่ใช่ของใหม่) |
| license ใน zip | `License.txt`: CC0 1.0 · **หัวไฟล์เขียน "Ultimate Platformer Pack by @Quaternius"** (ชื่อแพ็กไม่ตรง เหมือนกรณี monlib) | `License_Standard.txt`: CC0 1.0 · ระบุว่าเป็นรุ่นฟรี 68 จาก 116 โมเดล |
| ไฟล์ | 369: FBX 63, OBJ 63, `.blend` 64, glTF 36, PNG 36, JPG 7 | 454: FBX 68 + FBX (Unity) 68, glTF 68, OBJ 68, PNG 40, JPG 4 |
| แตกไฟล์ตรวจที่ | `C:/SYNES_ASSETS/_work/usn_eval_2026-12-02/src` | `C:/SYNES_ASSETS/_work/megakit_eval_2026-12-02/src` |
| ยังไม่ทราบ | "Quaternius Asset License (QAL)" ที่ TERRAVIA จดไว้ มีผลกับสองชุดนี้หรือไม่ (ยังไม่มีใครเปิดหน้าเว็บตรวจ, ADR-015) | เหมือนกัน |

## 2. รายการโมเดล
**USN (63):** BirchTree 1–5 · MapleTree 1–5 · NormalTree 1–5 · PalmTree 1–5 · PineTree 1–5 · DeadTree 1–10 · Bush ×6 · Flower ×7 · Grass ×3 · Plant ×3 · Petals 1–4 · Rock 1–5
- **27 ชิ้นไม่มี glTF** (มีแต่ FBX/OBJ/.blend): NormalTree 1–5, PalmTree 1–5, PineTree 1–5, Petals 1–4, Plant ×3, Rock 1–5

**MK (68, มี glTF ครบ):** CommonTree 1–5 · Pine 1–5 · TwistedTree 1–5 · DeadTree 1–5 · Bush_Common (+Flowers) · Clover 1–2 · Fern_1 · Flower_3/4 (Single, Group) · Grass_Common/Wispy (Short, Tall) · Mushroom ×2 · Plant_1/7 (+Big) · Petal 1–5 · Pebble Round 1–5, Square 1–6 · RockPath ×10 · Rock_Medium 1–3

## 3. ความซ้ำ
- ไฟล์ที่เหมือนกันทุก byte (CRC + ขนาด) ระหว่าง USN กับ MK, Kenney Nature Kit, KayKit ทุก zip: **0 ไฟล์**
- ชื่อโมเดลซ้ำกันแต่ไฟล์ต่างกัน: กับ MK 6 ชื่อ (`DeadTree_1..5`, `Plant_1`) · กับ Kenney 1 ชื่อ (`grass_large`)
- ประเภทที่ซ้ำกันเชิงหน้าที่ (ไม่ใช่ไฟล์): ต้นสน, ต้นไม้ตาย, พุ่ม, หญ้า, ดอก, กลีบ, หิน มีทั้งสองชุด · มีเฉพาะ USN: เบิร์ช, เมเปิล, ปาล์ม · มีเฉพาะ MK: ต้นบิด (Twisted), เห็ด, โคลเวอร์, เฟิร์น, ก้อนกรวด, แผ่นทางเดินหิน
- คลัง lab นอก repo `C:/SYNES_ASSETS/SYNES_OUTPUT/library` (v01) และ `library_v02_synes` (v02) **แปลงจาก MK + Kenney ไปแล้ว** (ต้นไม้ Quaternius 12 ชิ้นใน v01, 9 ชิ้นใน v02) · เอกสารส่งต่อ `synes-handoff-3A.md` จดว่าต้นไม้ใบเป็น "แผ่นขาวเหลี่ยม" และ 1,386–2,448 tris เกินงบ scatter 350

## 4. เรขาคณิต (วัดจาก glTF ด้วยสคริปต์ PM · ผล Blender ของ Codex อยู่ที่ `out/` ของแต่ละชุด)
| ประเภท | USN tris | MK tris |
|---|---|---|
| ต้นไม้ใบ | Birch 3,562–7,660 · Maple 1,256–6,678 | CommonTree 3,182–6,265 · TwistedTree 9,134–10,104 |
| ต้นสน | (ไม่มี glTF) | Pine 1,646–4,964 |
| ต้นไม้ตาย | 824–5,344 | 5,648–6,557 |
| พุ่ม | 190–478 | 900–1,368 |
| ดอก/พืชเล็ก | 34–620 | 48–1,690 |
| หญ้า | 58–516 | 155–622 |
| หิน | (ไม่มี glTF) | Rock_Medium 244–522 · Pebble 48–136 · RockPath 559–3,500 |
| เห็ด | ไม่มี | 880–3,216 |
| รวมทั้งชุด | 36 ชิ้นที่มี glTF (ดู `out/geometry.json`) | 148,947 tris (68 ชิ้น) |

เทียบของในเกมวันนี้ (`public/assets/models/synes_kit.glb`, 646,964 B, 39 mesh, 17,137 tris, **ไม่มี texture เลย**): `tree_round` 304 · `tree_round_b` 328 · `tree_pine` 124 · `bush` 144 · `rock_a` 125 · `rock_b` 117 · `flower_patch` 146 · `mushroom_glow` 138 tris

## 5. Material / texture
| | USN | MK |
|---|---|---|
| material ต่อต้นไม้ | 2 (เปลือก + ใบ) | 2 (เปลือก + ใบ) |
| โหมด alpha ของใบ | **BLEND** | **MASK** (cutout) |
| double sided | ทุก material | ทุก material |
| normal map | เปลือกเท่านั้น | เปลือกเท่านั้น |
| vertex color | ไม่มี | มีในต้นไม้ พุ่ม หญ้า ดอก พืช (ไม่มีในหิน เห็ด กลีบ) |
| texture เปลือก | 2048², PNG 9–23 MB ต่อไฟล์ (โฟลเดอร์ glTF มี JPG 0.3–1.0 MB แต่ normal ยังเป็น PNG 9–22 MB) | 2048², PNG 3.9–5.7 MB ต่อไฟล์ |
| texture ใบ/ดอก/หญ้า | 1024² | ใบไม้ทั่วไป 1024² · ใบสน `Leaf_Pine`, `Leaf_Pine_C` 2048² · `Leaves.png` 2048² (2.6 MB) · หญ้า 512² · ดอก 1008×981 |
| texture หิน | 2048² | `Rocks_Diffuse` 2048² 2.5 MB · `PathRocks` 1024² |
| ขนาด texture รวมโฟลเดอร์ glTF | ดู `out/README.md` (Codex) | 37.1 MiB = 38.95 MB (PNG 20 ไฟล์) |

## 6. ตัววาดของเกมวันนี้ (อ่านจากโค้ด)
- `src/render/models.ts:57-70` `lambertize()`: เปลี่ยนทุก material เป็น `MeshLambertMaterial` โดยคัดลอกเฉพาะ `color` กับ `emissive` และตั้ง `flatShading: true` → **`map`, `normalMap`, `alphaTest`/`transparent`, `side`, `vertexColors` ไม่ถูกส่งต่อ** ถ้านำโมเดลสองชุดนี้เข้าผ่านทางนี้ ใบไม้จะเป็นแผ่นทึบสีเดียว (ตรงกับที่ `synes-handoff-3A.md` จดว่า "แผ่นขาวเหลี่ยม")
- `bakeKit()` (`models.ts:89, 96-97`) รวม draw call เฉพาะ node ที่ชื่อลงท้าย `_geo` หรือ `_geo_N` และเป็น Lambert ที่ไม่มี `map`, ไม่โปร่ง, `side` ด้านเดียว → material ที่มี texture/cutout/สองด้าน จะไม่ถูกรวม (draw call เพิ่มตามจำนวน material × ชิ้น ถ้าไม่ทำ instancing/atlas)
- ระยะมองเห็น: `camera.far = fog.far + 2` (`src/render/view.ts:226`, ทุ่ง 62 ม.)
- baseline draw calls (CX-1, SwiftShader, low/med/high): เริ่ม 106/107/168 · ทุ่ง 105/105/167 · บอส 80/82/169 (ค่าที่ PM วัดก่อนหน้าและใช้ใน N-13 คือ 105/106/166: ต่างกัน 1 call ยังไม่ทราบสาเหตุ)
- ADR-003 เดิม: โมเดลต้นฉบับจากสคริปต์ Blender ไม่มี asset ภายนอก · ADR-018: ชั้น T1–T4 ของ asset CC0 · ADR-006: ทุกชิ้นต้องผ่าน inbox → ตรวจ → เจ้าของอนุมัติ

## 7. ภาพอ้างอิง
- **"Master Visual Reference Pack" ของทีม A: ไม่พบไฟล์** ใน Downloads, `C:/SYNES_ASSETS`, Documents, Desktop และ `docs/` ของ repo
- ที่มีอยู่: `docs/team/visual-target-2026-12-02/clean-01…05*.jpg` + `current-default-cam-mage.jpg` (ภาพเกมปัจจุบัน) · `Downloads/Synes Online_ Crystalwind Forest Map.png` (ยังไม่ทราบว่าเป็นส่วนของ pack หรือไม่)
- contact sheet: `C:/SYNES_ASSETS/_work/usn_eval_2026-12-02/out/` และ `…/megakit_eval_2026-12-02/out/` (Codex + Blender)

## 8. ยังไม่ได้ทดสอบ
- ยังไม่มีชิ้นใดถูกโหลดในเกมจริง (ไม่มีตัวเลข FPS, draw call, หน่วยความจำ จากเกม) · Android / iPhone / PC: **ยังไม่ได้ทดสอบ**
- ยังไม่ได้เปิดไฟล์ `.blend` ของ USN (ไม่ทราบ shader/การใช้ `Leaves_BW.png`)
