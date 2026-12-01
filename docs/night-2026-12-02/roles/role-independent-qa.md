# QA อิสระ · ตรวจซ้ำการประเมิน USN + MegaKit (CC0) · 2026-12-02

> ผู้ตรวจ: Independent QA (ไม่ได้ทำงานชิ้นใดที่ตรวจ) · อ่านอย่างเดียว ใช้ python `-I` อ่าน zip ในหน่วยความจำ ไม่แตก/ไม่ดาวน์โหลด/ไม่รัน Blender/เกม/เบราว์เซอร์
> ผลทดสอบในเกม: **ไม่มี** · Android / iPhone / PC = **ยังไม่ได้ทดสอบ**
> role ที่เห็นใน `roles/` ตอนตรวจ: environment-artist, hr-agent, performance-engineer, rendering-engineer (4 ไฟล์) · ยังไม่เห็นไฟล์ role อื่น

## ข้อเท็จจริง (ตรวจเองจากไฟล์)

### A. zip และ license
- ขนาด/SHA256 ตรงกับไฟล์ 14 ทั้งสองชุด: USN 414,149,018 B `a2e03d92...a4cc` · MK 104,088,529 B `298f6732...58c9` → **CONFIRMED**
- USN `License.txt`: หัวไฟล์ "Ultimate Platformer Pack by @Quaternius" แล้วตามด้วย "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication" → ชื่อแพ็กไม่ตรงจริง **CONFIRMED**
- MK `License_Standard.txt`: "standard FREE version ... (68/116)" + CC0 1.0 + "Models by @Quaternius" → **CONFIRMED**
- จำนวนไฟล์ USN 369: FBX 63, OBJ 63 (+MTL 63), .blend 64, glTF 36 (+bin 36), PNG 36 (Textures 21 + glTF 15), JPG 7 (glTF 6 + ราก 1), txt 1 → **CONFIRMED**
- MK 454: FBX 136 (68 + Unity 68), glTF 68 (+bin 68), OBJ 68, PNG 40 (Textures 20 + glTF 20), JPG 4, ini 1, txt 1 → **CONFIRMED**
- USN 27 ชิ้นไม่มี glTF: NormalTree 1–5, PalmTree 1–5, PineTree 1–5, Petals 1–4, Plant_1, Plant_2, Plant_Flowers, Rock 1–5 = 27 → **CONFIRMED** (ตรงกับ `geometry.json: missing_gltf`)

### B. Triangles (นับจาก accessor ของ glTF เอง แล้วเทียบ geometry.json ของ Codex)
- USN 36/36 และ MK 68/68 ตรงกับ Codex ทุกชิ้น ยกเว้น **BirchTree_1: glTF 4,596 vs Codex (FBX) 4,598** (ต่าง 2 tris) · MK รวม 148,947 → **CONFIRMED** · USN รวม glTF 87,720
- ช่วงต่อหมวดในไฟล์ 14 §4 ตรวจแล้วตรงทุกบรรทัด (Birch 3,562–7,660 · Maple 1,256–6,678 · DeadTree USN 824–5,344 · พุ่ม USN 190–478 · ดอก USN 34–620 · หญ้า USN 58–516 · Common 3,182–6,265 · Twisted 9,134–10,104 · Pine 1,646–4,964 · DeadTree MK 5,648–6,557 · พุ่ม MK 900–1,368 · หญ้า MK 155–622 · Pebble 48–136 · Rock_Medium 244–522 · RockPath 559–3,500 · เห็ด 880–3,216)
- ตัวอย่างที่ role อ้าง: NormalTree_5 2,182 · PineTree_5 838 · Rock_1 228 · Rock_2 202 · Plant_2 160 · Pebble_Round_2 114 · Rock_Medium_1/2 342/244 · RockPath_Square_Small_2 559 · Fern 288 · Palm 264–472 · NormalTree_1–3 8,520/8,084/7,096 → ทั้งหมดตรง (ของ USN ที่ไม่มี glTF มาจาก Codex FBX ซึ่งพึ่งรายงาน Codex)

### C. Material / texture
- alphaMode: USN ใบ Birch/Maple/Bush/Flowers = **BLEND**, เปลือก/หญ้า = OPAQUE · MK ใบ/เปลือก NormalTree/Pine/Twisted leaves/Flowers = **MASK** (cutoff 0.2), Grass/Mushrooms/Rocks/PathRocks/Bark_Twisted/Dead = OPAQUE · MK ไม่มี BLEND · ทุก material doubleSided → **CONFIRMED**
- **ข้อควรระวัง:** "ใบ MK = MASK" จริง แต่ "เปลือกของ NormalTree/Pine MK" ก็เป็น MASK ด้วย (ไม่ผิด แต่ facts พูดเฉพาะใบ)
- normal map เฉพาะเปลือก (USN: Birch/Maple/Normal; MK: NormalTree/Dead/Twisted) → **CONFIRMED** · vertex color USN ไม่มีเลข, MK มีในต้นไม้/พุ่ม/หญ้า/ดอก/พืช ยกเว้น **Plant_7_Big ไม่มี** (facts เขียนรวมว่า "พืช" มี → เกือบถูก)
- ขนาด texture อ่านจาก PNG header: USN Bark/Normal 2048² (PNG 8.9–23.1 MB), Leaves/Flowers/Grass 1024², Leaves_BW 1000², Rocks 2048² · MK Bark 2048², `Leaves.png` 2048² 2.59 MB, **`Leaf_Pine(_C).png` 2048²**, Leaves_NormalTree/Twisted/GiantPine 1024², Grass 512², Flowers 1008×981, Rocks 2048², PathRocks 1024², Mushrooms 1024² → ตรงกับ facts §5 และ perf/Codex
- **ไม่ครบใน facts §5:** MK "ใบ 1024²" ละ `Leaf_Pine_C` 2048² (ใบสนจริงที่ glTF ใช้) · perf ระบุถูก, env-artist F3 ("ใบ/ดอก 1024²") ไม่ถูกสำหรับสน MK
- "โฟลเดอร์ glTF MK ~37 MB (PNG 20)": จริง 38.95 MB (ทศนิยม) = 37.1 MiB → ตรงถ้าเป็น MiB; facts ไม่ระบุหน่วย · USN glTF: JPG 6 ไฟล์ 0.33–1.02 MB ✓, normal PNG 8.9–22.7 MB ✓

### D. Thumbnail และ contact sheet
- thumbs: USN 63, MK 68, ชื่อตรงกับ `geometry.json` ครบ 1:1 · ไฟล์เล็กสุด ~92 KB (USN), ~93 KB (MK) ไม่มีไฟล์ว่าง → **CONFIRMED**
- ดูเอง 6 ภาพ (Rock_3, Grass_Small, PalmTree_2 ของ USN; Rock_Medium_2, Grass_Common_Tall, CommonTree_3 ของ MK): ทุกภาพมี texture, มีกล่องอ้างอิง, ไม่ว่าง · `Rock_Medium_2` ส่วนของกล่องอ้างอิงถูกตัดขอบภาพด้านขวา (เล็กน้อย)
- contact sheet ที่เปิดดู: `usn_01`, `usn_02`, `megakit_03` (3 จาก 5 แผ่น; **ไม่ได้เปิด `megakit_01/02`**) · USN 8 คอลัมน์ 32+31 = 63 ✓ · MK_03 มี 4 ชิ้น (TwistedTree_2–5) สอดคล้อง 32+32+4 = 68 · ในแผ่นที่เปิด: ทุกชิ้นปรากฏครั้งเดียว ชื่อ + tris อ่านออก กล่องอ้างอิง 0.45×0.30×1.70 ม. อยู่ทุกช่อง (ขนาดกล่องต่างกันตามช่องเพราะ framing ต่าง; Codex เขียนไว้แล้วว่าห้ามเทียบ pixel ข้ามช่อง)
- ไม่พบโมเดลเรนเดอร์เป็นขาว/เทาไร้ texture ในแผ่นที่เปิด · Codex **เปิดเผย** ว่า texture ในภาพตรวจผูกเองในฉากชั่วคราว (USN report บรรทัด 28: `Rock`→`Rocks.png` ผูกมือ, Grass_Large ผูกจาก glTF; MK report บรรทัด 181) และ "ไม่ยืนยันว่าเหมือน .blend ต้นฉบับ"
- **หินของ USN เรนเดอร์ดำเกือบสนิท** ทั้ง 5 ชิ้นต่างจาก Rock_Medium ของ MK ที่เทาอมเขียว ซึ่ง USN Rocks เป็นกรณีผูกมือ → ความมืดนี้ **อาจเป็นผลของการผูก/แสงใน Blender ไม่ใช่สีจริงของ asset** (ยืนยันไม่ได้)

### E. โค้ดที่ facts อ้าง (`src/render/*.ts`)
- `lambertize()` อยู่บรรทัด 57–71 ตรง "~57-70" · สร้าง `MeshLambertMaterial({color, emissive, emissiveIntensity, flatShading:true})` จริง ไม่ส่ง `map/normalMap/alphaTest/transparent/side/vertexColors` → **CONFIRMED**
- `bakeKit` เงื่อนไข: `models.ts:96-97` ตรงเกือบทั้งหมด (ไม่รวม mat.map, ไม่โปร่ง, opacity 1, side===0) แต่ **facts ละเงื่อนไขที่หนึ่ง `BAKED_NAME = /_geo(_\d+)?$/` (บรรทัด 89, 96)**: ชื่อโหนดของสองชุด (เช่น `CommonTree_1`) ไม่ตรง จึงไม่เข้า bake อยู่แล้วโดยไม่ต้องดู material (rendering role ระบุถูก) · `deleteAttribute` ทิ้ง attribute นอกจาก position/normal อยู่ที่ **119** ตรง → **CONFIRMED + ต้องเติมเงื่อนไขชื่อ**
- `camera.far = fog.far + 2` อยู่ `view.ts:226` ตรง (ทุ่ง 62 ม. ไม่ได้ตรวจตัวเลข 62)
- ตรวจจุดอื่นที่ rendering role อ้าง: `models.ts:66, 79, 119, 324` ✓ · `view.ts:137 (NeutralToneMapping)` ✓ · `view.ts:446 setColorAt/instanceTint` ✓ · `fx.ts:86` (depthTest:false, fog:false, toneMapped:false) ✓ · `main.ts:296 #debug` ✓ · `quality.ts:45` (fps<45 ลด ratio) ✓ · `view.ts:176 exposure ×0.95` ไม่ได้ตรวจ
- `glTF` ที่ rendering role เปิด 3 ไฟล์ (Birch_1, CommonTree_1, Grass_Common_Short) ตรวจซ้ำ: ไม่มี `baseColorFactor` ✓, Birch ใบ BLEND ✓, MK MASK 0.2 + COLOR_0 ✓, 1 node/ไฟล์ ✓

### F. งบ/ตัวเลขใน repo ที่ role อ้าง
- `visual-target.md:113`: ต้นไม้ ≤700 · พุ่ม/หิน ≤250 · ดอก/หินแผ่น ≤120 ✓ · `DECISIONS.md:250` มีข้อความ "ห้ามเพิ่มเพดานเพื่อให้ผ่าน" ✓ · draw calls: มี **สองชุดตัวเลข** `105/106/166` (PM baseline เดิม, ADR-019) กับ `105/105/167` (CX-1 field low/med/high) · ทั้งคู่จริงในคนละไฟล์ (cx1 README บรรทัด 98 เทียบทั้งสอง) · facts ใช้ชุดหลัง ไม่ผิด แต่ perf role ใช้ทั้งสองชุดในคนละส่วนโดยไม่บอกเหตุ
- ไม่ได้เปิด `ART_INTEGRATION_READINESS.md:94-95` (SCATTER_CAPS/library) และ `synes-handoff-3A.md` เอง → NOT VERIFIABLE ในรอบนี้

## ความเห็นและข้อเสนอ

### ตารางตรวจ claim
| claim | ผล |
|---|---|
| SHA256 + ขนาด zip สองชุด | CONFIRMED |
| license USN หัว "Ultimate Platformer Pack" / MK 68 of 116 | CONFIRMED |
| จำนวนไฟล์ตามนามสกุลสองชุด | CONFIRMED |
| 27 ชิ้น USN ไม่มี glTF (รายชื่อ) | CONFIRMED |
| tris ช่วงต่อหมวดใน facts §4 | CONFIRMED (BirchTree_1 glTF 4,596 vs FBX 4,598) |
| tris ≥8 ชิ้นต่อชุด เทียบ facts + Codex | CONFIRMED (ตรวจทุก glTF 36+68) |
| ใบ USN = BLEND, ใบ MK = MASK | CONFIRMED |
| ขนาด texture 5+ ไฟล์ต่อชุด | CONFIRMED (MK ใบสน 2048² ขาดจาก facts) |
| MK glTF texture รวม ~37 MB | CONFIRMED เป็น MiB (38.95 MB ทศนิยม) |
| thumbs 63 + 68 ไม่ว่าง | CONFIRMED (ดู 6 ภาพ) |
| `lambertize()` ทิ้ง map/alpha/side/vertexColors | CONFIRMED |
| `bakeKit` เงื่อนไข ~96-97, ~119 | CONFIRMED แต่ facts **ขาดเงื่อนไขชื่อ `_geo`** |
| `camera.far` view.ts ~226 | CONFIRMED |
| perf: Pebble MK ≤120 "~9/11" | **WRONG → 7/11** (≤120: Round_2 114, Square 104, 78 และอีก 4 ชิ้นของ Square; Round 1,3,4,5 = 136/128/126/124 เกิน) |
| perf: ดอก/พืชเล็ก MK ≤120 "2/11 (Plant_7 48, Plant_1 120)" | **WRONG → 3/11** (Plant_7_Big 112 ด้วย) |
| env-artist F3 "ใบ/ดอก 1024²" | WRONG บางส่วน: MK `Leaves.png` และ `Leaf_Pine_C` 2048² |
| env-artist "หินสีเกือบดำ (USN Rock_1/2)" | NOT VERIFIABLE เป็นสีของ asset (ภาพตรวจผูก texture มือ + แสง Blender) |
| env-artist ขนาดจริง (Fern 9.0×8.5, Clover สูง 1.14, Flower_3_Single สูง 2.07, Pine_5 สูง 8.7, Rock_Medium_2 กว้าง 3.05) | CONFIRMED |
| rendering: ตรวจ glTF 3 ไฟล์, attribute/alpha, บรรทัดโค้ดที่อ้าง | CONFIRMED |
| bin KB perf (MK Common+Twisted 5,413; USN Birch+Maple 1,993; MK Pine 1,226) | CONFIRMED |

### ตรวจรายบทบาท
**ขัดกับไฟล์:** perf (2 ตัวเลขข้างบน) · env-artist F3 (1024² ของใบ) · env-artist F2 ไม่ใส่งบ visual-target (700/250/120) ซึ่งเป็นชุดใหม่สุดตาม perf (ใส่เฉพาะ scatter/library) → ผลเทียบ "เกิน/ผ่าน" ต่างกันตามชุดงบ (เช่นต้นไม้ทุกตัวเกิน 350 แต่บางตัวผ่าน 1,500)
**ตัวเลขที่เป็นการประมาณ:** perf GPU MiB (w×h×4×1.33), scenario N=30/M=40, draw call (a)(b)(c) ติดป้าย "ประมาณการ" ครบ · rendering ติดป้าย [ประมาณการ] ครบ · ไม่พบตัวเลขประมาณที่ปลอมเป็นวัดจริง ยกเว้นเครื่องหมาย "~" ที่ perf ใช้กับ Pebble ซึ่งคลาดจริง (7 ไม่ใช่ 9) · env-artist บอกชัดว่าสีมาจากภาพ ไม่ได้วัด hue
**role ตัดสินสไตล์หรืออนุมัติ asset (ต้องห้าม ADR-007):** ไม่พบการอนุมัติ asset ชิ้นใด · env-artist ระบุ "เสนอให้ทีม A พิจารณา" ทุกแถว ✓ · จุดที่เฉียด: (1) env-artist "ไม่ส่งให้ทีม A" กลุ่ม Maple/Twisted/Dead/Palm/Laetiporus ด้วยเหตุผลสี (ใกล้สีสงวน) และ "ไม่มีในเอกสาร biome" → เป็นการคัดทิ้งตามเกณฑ์สไตล์ก่อนถึงทีม A, ควรส่งครบพร้อมธง · (2) ธงสี "ใกล้ #FF3355" ไม่ได้วัด (บอกเองว่ายังไม่ได้วัด) · (3) hr-agent เสนอย่อ CX-4 เป็น "นำเข้า+ปรับ" แต่ผูกกับคำตอบทีม A ก่อน ✓ ไม่ใช่การตัดสิน
**ปรับเพดาน/งบให้ผ่าน:** ไม่พบ · perf ยกเพดานจาก repo ตามเดิมและยกข้อห้ามของ ADR-019 · ตัวเลข texture ≤64 MB ระบุว่า "ข้อเสนอเริ่มต้น ยังไม่ล็อก" ✓ · env-artist "เพดาน 1024 px เป็นเพียงค่าเสนอ" ✓
**PASS ที่อ้างโดยไม่ได้ทดสอบ (Android/iPhone/PC):** ไม่พบ · ทั้ง 4 role เขียน "ยังไม่ได้ทดสอบ" ชัดเจน
**ข้ออ้างเชิงอนุมาน:** rendering "แผ่นขาวเหลี่ยม อธิบายได้ตรง" เป็นการอนุมานจาก `baseColorFactor` ขาว + โค้ด (ถูกทางแต่ไม่ได้ทดลองจริง) · hr-agent ข้ออ้าง "Kenney มีเต็นท์/กองไฟ/ขอนไม้" ไม่ได้ตรวจในรอบนี้

### ข้อเสนอ: สิ่งที่ PM ต้องแก้ก่อนส่งเจ้าของ/ทีม A
1. perf role: แก้ Pebble MK ≤120 เป็น **7/11** และพืชเล็ก MK ≤120 เป็น **3/11** (ลบ "~")
2. ไฟล์ 14 §6: เติมว่า `bakeKit` ต้อง **ชื่อโหนดตรง `/_geo(_\d+)?$/`** (บรรทัด 89/96) ด้วย ไม่ใช่แค่ material · ระบุเลขบรรทัดเป็น 57–71, 96–97, 119, 324
3. ไฟล์ 14 §5: เติม `Leaf_Pine_C.png` 2048² (ใบสน MK) และเขียนหน่วย MB/MiB ให้ชัด (37 MiB = 38.95 MB)
4. ไฟล์ 14 §4/ตาราง: ระบุว่า BirchTree_1 FBX 4,598 vs glTF 4,596 (ถ้าอ้าง tris ชิ้นเดียวต้องบอกแหล่ง) และว่า tris ของ USN 27 ชิ้นที่ไม่มี glTF มาจากการนำเข้า FBX ของ Codex (ไม่ใช่การนับ glTF)
5. env-artist role: แก้ F3 ข้อ texture ใบ, ใส่งบ visual-target 700/250/120 ในตาราง F2 หรือบอกเหตุที่ไม่ใช้, **ส่งรายการ "ไม่ส่ง" ให้ทีม A ครบพร้อมธง** แทนตัดทิ้งเอง, แท็กความเห็นเรื่อง "หิน USN เกือบดำ" ว่าอาจเกิดจากการผูก texture/แสงในภาพตรวจ
6. รายงานสรุปที่ส่งต่อ: ระบุว่าภาพ contact sheet ผูก texture ด้วยมือในฉากชั่วคราว (ตาม Codex) → ไม่ใช่ภาพที่เกมจะแสดง · ระบุว่า draw call baseline มี 2 ชุด (105/105/167 CX-1 · 105/106/166 PM เดิม) ใช้ชุดไหนเพราะอะไร
7. ใช้ถ้อยคำ "ตรวจจาก glTF/Codex รายงาน ไม่ได้ทดสอบในเกม" ต่อไป · ห้ามให้ role ใดตัดทิ้งชิ้นด้วยเหตุสี/สไตล์

### คำตัดสินรวม: **PASS WITH NOTES**
ตัวเลขหลัก (hash, license, จำนวนไฟล์, tris, alphaMode, ขนาด texture, โค้ด) ตรงกับไฟล์จริง ผิดเล็กน้อยที่ perf role 2 จุด และข้อมูลไม่ครบ 3 จุดใน facts/env-artist ตามข้อ 1–6 ไม่พบการอนุมัติ asset ไม่พบการยกเพดาน ไม่พบ PASS ที่ไม่ได้ทดสอบ แก้ข้อ 1–6 แล้วเชื่อถือได้เป็นข้อมูลส่งทีม A

## ยังไม่ทราบ / ไม่ได้ตรวจ
- **ไม่ได้ตรวจ:** แผ่น `megakit_contact_sheet_01/02` (เปิดแค่ 03 + usn_01/02) และภาพ thumb อื่นนอก 6 ภาพ · ว่า "ทุกโมเดลปรากฏครั้งเดียว" ในแผ่นที่ไม่ได้เปิด (ยืนยันจากรูปแบบ 8 คอลัมน์ + ตัวเลข 32/32/4 เท่านั้น)
- ไม่ได้เปิด FBX/.blend, `Leaves_BW.png` และ shader ต้นฉบับ · ไม่ได้รัน Blender ซ้ำ จึงยืนยัน tris ของ USN 27 ชิ้น (FBX) กับขนาด/bounding box ของ Codex ไม่ได้
- ไม่ได้ตรวจ `ART_INTEGRATION_READINESS.md:94-95`, `synes-handoff-3A.md`, `02-l2-asset-catalog.md`, DES-022, คำกล่าวเรื่อง Kenney/KayKit, `view.ts:176`, ค่า 62 ม. ของทุ่ง
- ไม่ได้ตรวจความซ้ำ (CRC) ข้ามกับ Kenney/KayKit ที่ facts §3 อ้างว่า 0 ไฟล์ · ไม่ได้ตรวจ Downloads copy SHA
- ไม่ได้ตรวจสีพิกเซลของ texture กับสีสงวน · QAL ของ Quaternius ยังไม่ปิด (ADR-015)
- ไม่มีการทดสอบในเกมเลย: FPS / draw call / หน่วยความจำจริง · **Android / iPhone / PC = ยังไม่ได้ทดสอบ**
