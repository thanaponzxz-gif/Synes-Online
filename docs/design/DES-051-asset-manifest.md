# Asset Manifest · DES-051 / Ancient Root Reborn

## สถานะไฟล์จริง (ทีม A สั่ง 2026-12-08, เจ้าของส่งต่อ)
| ช่วง | สถานะ | หลักฐาน / กติกา |
|---|---|---|
| **01–05** (C01 วงแหวนหินแตก, C02 ผลึกม่วง, C03 ซุ้มโบราณ, C04 ป้ายเควส, C05 ตรากิลด์) | **มีไฟล์ 3D จริงให้ตรวจ** (5 GLB 31–46 MB ใน `C:/SYNES_ASSETS/incoming/โมเดลเมืองหลัก ไว้ใช้ได้/` นอก repo) · ผลตรวจ Blender: **รอบ 2 เสร็จ 2026-12-08** (`C:/SYNES_ASSETS/_work/main-city-10/inspect/REPORT.md`: ปิดสนิท/หันหน้าถูกทั้ง 5, ไม่มีสีแดงเตือน, C02 เป็นจานต้องสร้างใหม่, C03 ช่องเปิดแต่แคบ ~2.7 ม.) · คำตอบทีม A: `DES-051-r2-teamA-answers.md` | เข้าเกมได้เฉพาะสำเนาที่แก้ตามผลตรวจและผ่านงบมือถือ · ไม่เอาไฟล์ต้นฉบับขนาด 30–46 MB เข้า repo |
| **06–10** = แถวโมดูลในภาพ 03 (เจ้าของยืนยัน 2026-12-08): 06 กำแพง (Wall module), 07 เสา (Pillar), 08 แผ่นพื้น (Floor tile), 09 บันได (Stairs), 10 ทางลาด (Ramp) · โมดูลถัดไปในแถวเดียวกัน (สะพาน, ระเบียง, หลังคาสีฟ้าอมเขียว) ใช้กติกาเดียวกัน | **มีแค่ภาพอ้างอิง ยังไม่มีไฟล์ 3D** | **ห้ามนำเข้า golden area หรือ repo โดยอาศัยภาพอย่างเดียว** · เปลี่ยนสถานะเป็น "มีไฟล์ 3D แล้ว" เมื่อเห็นไฟล์จริงเท่านั้น (บันทึกชื่อไฟล์ + SHA256) · ระหว่างนี้ golden area ใช้ตัวแทน graybox |

> ภาพ `03-asset-plan` มีเลขกำกับแค่ 01–05 · เจ้าของยืนยัน 2026-12-08 ว่า 06–10 คือแถวโมดูล (Build Modularly) ตามลำดับในภาพ

ทีม A · 2026-12-08 · แผนจัดหา ไม่ใช่ผลตรวจ/อนุมัติ asset เข้าเกม

จำนวนคือ **instances รวมต่อขอบเขต** (Golden / MVP city ทั้งผัง) ไม่ใช่จำนวนไฟล์ unique และไม่ใช่จำนวนที่โหลดพร้อมกัน เมืองแบ่งโซนตาม DES-051; P0=จำเป็นต่อ golden, P1=เติม golden หลังวัด, P2=เมืองภายหลัง รายการ P2 ไม่ใช่งานรอบทีม B นี้

แหล่ง O=`C:/SYNES_ASSETS/incoming/โมเดลเมืองหลัก ไว้ใช้ได้/`; L=`C:/SYNES_ASSETS/ASSET_LIBRARY/` อ้างรายแพ็กตาม `docs/ASSETS.md` และ `docs/art/ASSET_LIBRARY_STATUS.md` ไม่อ้างว่าแต่ละ prefab มีแล้วจนเลือกไฟล์จริง แพ็ก Quaternius/Kenney/KayKit ไม่ใช่ asset ทุกชิ้นที่อนุมัติใช้ใน public แล้ว ต้องลงทะเบียนไฟล์/hash/license และผ่าน QA/เจ้าของตาม ADR-018

| ID | Name / ชื่อ | Category | Source / ที่มา | Licence / สิทธิ์ | Golden / City | Priority | Owner |
|---|---|---|---|---|---:|---|---|
| C01 | Broken Portal Ring / วงแหวนหินแตก | MODIFY | O: `เสาหินกลาง.glb` | เจ้าของ: ภาพ GPT→owner-generated; provenance ไม่ติดป้าย CC0 | 1 / 1 | P0 | Codex tech-art ตรวจ; Claude via Blender MCP ปรับ |
| C02 | Violet Crystal / ผลึกม่วง | MODIFY | O: `เพชรกลาง แบนรอทำให้กลม.glb` | เจ้าของ / provenance เช่น C01 | 1 / 1 | P0 FIX ความแบน | Codex tech-art ตรวจ; Claude via Blender MCP ปรับ |
| C03 | Ancient Arch / ซุ้มเมือง | MODIFY | O: `เสาโค้งเมืองหลัก.glb` | เจ้าของ / provenance เช่น C01 | 1 / 4 | P0 | Codex tech-art ตรวจ; Claude via Blender MCP ปรับ |
| C04 | Quest Stele / ป้ายเควสต์ | MODIFY | O: `ป้ายเควส.glb` | เจ้าของ / provenance เช่น C01 | 1 / 1 | P0 | Codex tech-art ตรวจ; Claude via Blender MCP ปรับ |
| C05 | Guild Emblem / ตราต้นไม้ทอง | MODIFY | O: `รูปปั้นกลมทอง.glb` | เจ้าของ / provenance เช่น C01 | 1 / 1 | P0 | Codex tech-art ตรวจ; Claude via Blender MCP ปรับ |
| M01 | Floor tile / พื้น 4×4 ม. | BLENDER modular | แบบต้นฉบับจากภาพ 03; mesh ใช้ซ้ำ/merge ตามโซน | โปรเจกต์ Synes | 90 / 400 | P0 | Claude via Blender MCP |
| M02 | Wall / ผนังและราว 4 ม. | BLENDER modular | แบบต้นฉบับงาช้าง+ขอบทอง; 2 variants ใช้ atlas ร่วม | โปรเจกต์ Synes | 18 / 100 | P0 | Claude via Blender MCP |
| M03 | Pillar / เสา 0.5×0.5×3 ม. | BLENDER modular | แบบต้นฉบับ ไม่ตัดจาก C03 ถ้า texture หนัก | โปรเจกต์ Synes | 8 / 40 | P0 | Claude via Blender MCP |
| M04 | Stairs / บันได 4×4 สูง 1 ม. | BLENDER modular | แบบต้นฉบับ; golden เป็นฉาก terrace | โปรเจกต์ Synes | 1 / 4 | P1 | Claude via Blender MCP |
| M05 | Ramp / ทางลาด 4×8 สูง 1 ม. | BLENDER modular | แบบต้นฉบับ; golden เป็นตัวอย่างคู่บันได | โปรเจกต์ Synes | 1 / 4 | P1 | Claude via Blender MCP |
| M06 | Bridge segment / สะพาน 6×4 ม. | BLENDER modular | แบบต้นฉบับ; city 3 ชิ้นต่อสะพานกลางยาว 12 ม. | โปรเจกต์ Synes | 1 ฉากขอบ / 3 | P1 / P2 เดินได้ | Claude via Blender MCP |
| M07 | Roof / หลังคา teal 4×4 ม. | BLENDER modular | แบบต้นฉบับ; golden 2 facade ×2 ชิ้น | โปรเจกต์ Synes | 4 / 24 | P0 | Claude via Blender MCP |
| M08 | Crystal plinth / แท่นต่ำ Ø8 ม. | BLENDER modular | แบบต้นฉบับ; ไม่ซ้อนแท่นถ้ามีติดมากับ C01 | โปรเจกต์ Synes | 1 / 1 | P0 | Claude via Blender MCP |
| R01 | City tree / ต้นไม้และรากใหญ่ | MODIFY | L: KayKit Forest Nature; ตรวจ Quaternius nature เป็นทางสำรอง | CC0 รายแพ็ก; ระบุไฟล์จริงก่อนใช้ | 2 / 8 | P0 | Codex tech-art เลือก; Claude via Blender MCP รวมราก/ปรับ |
| R02 | Rock / หินขอบซาก | REUSE | L: KayKit Forest Nature / Kenney Nature | CC0 รายแพ็ก | 6 / 24 | P0 | Codex tech-art |
| R03 | Shrub / พุ่มใบไม้ | REUSE | L: KayKit Forest Nature / Kenney Nature | CC0 รายแพ็ก | 12 / 48 | P0 | Codex tech-art |
| R04 | Planter + blossom / กระถางดอกชมพู | MODIFY | กระถางทรงง่ายต้นฉบับ + foliage จาก R03 ย้อม blossom | โปรเจกต์+CC0 ต้นทาง | 12 / 40 | P0 | Codex tech-art เลือก; Claude via Blender MCP ปรับ |
| R05 | Stall / แผงตลาด 3×2 ม. | BLENDER modular | แผงต้นฉบับจาก box/เสา/ผ้า; ก่อนผลิตค้นคลัง Kenney/Quaternius หากตรงใช้แทน | โปรเจกต์; หากแทนด้วยคลังต้อง CC0 ที่ยืนยัน | 4 / 8 | P0 | Claude via Blender MCP |
| R06 | Crate / barrel / ลังและถัง | REUSE | L: KayKit Dungeon; เลือก prefab ที่ตรวจว่ามีจริง | CC0 รายแพ็ก | 8 / 24 | P0 | Codex tech-art |
| R07 | Lantern / โคมครีม | MODIFY | L: KayKit Dungeon ถ้ามีชิ้นตรง; fallback โคมต้นฉบับทรงง่าย | CC0 ต้นทาง หรือโปรเจกต์ | 6 / 20 | P0 | Codex tech-art เลือก; Claude via Blender MCP ปรับ |
| R08 | Bench / ม้านั่ง | BLENDER modular | แผ่นไม้+ขารับต้นฉบับ | โปรเจกต์ Synes | 2 / 8 | P1 | Claude via Blender MCP |
| R09 | Service tools / ทั่งและเครื่องมือ | REUSE | L: KayKit RPG Tools Bits / Fantasy Weapons Bits เลือกเฉพาะพร็อพทั่วไป | CC0 รายแพ็ก; ไม่ถือว่าอาวุธ hero อนุมัติ | 0 / 6 | P2 | Codex tech-art |
| R10 | NPC stand-in / คนเมืองนิ่ง | REUSE | ตัวแทนดั้งเดิม Synes ที่ใช้อยู่; Adventurers เป็นตัวเลือก CC0 หลังตรวจสไตล์เท่านั้น | โปรเจกต์ หรือ CC0 ตามไฟล์ที่เลือก | 1 / 9 | P0 หนึ่งพ่อค้า | code จัดวาง; Codex tech-art เลือก |
| R11 | Training dummy / หุ่นพร็อพ | BLENDER modular | ไม้ทรงง่ายต้นฉบับ ไม่มี hitbox ต่อสู้ | โปรเจกต์ Synes | 0 / 2 | P2 | Claude via Blender MCP |
| E01 | Crystal swirl / sparkle / glow | ENGINE VFX | code + Kenney Particle atlas เดิมที่ยืนยันสิทธิ์ | code โปรเจกต์; atlas CC0 ตามทะเบียน | 1 ชุด / 1 ชุด | P0 | code |
| E02 | Canal / waterfall card / น้ำ | ENGINE VFX | mesh ผิวน้ำ+UV code; การ์ด procedural ต้นฉบับ | โปรเจกต์ Synes | 0 / 1 คลอง+2 น้ำตก | P2 | code |
| E03 | Signs / interaction / ป้ายและจุดบริการ | ENGINE VFX | UI/ข้อความต้นฉบับ: ร้าน ป้ายข้อมูล คลัง ประตู | โปรเจกต์ Synes | 3 จุด / 8 จุด | P0 | code |
| E04 | Occlusion fade / ฉากบังจาง | ENGINE VFX | render/material logic บน mesh เดิม ไม่เพิ่ม pass | โปรเจกต์ Synes | 1 ระบบ / 1 ระบบ | P0 | code |

E03 golden คือร้าน, ป้ายข้อมูล C04 และป้ายปิดทาง/บอกทิศทาง; ไม่เปิดคลัง/ประตูจริงใน golden จำนวน floor เป็นจองประมาณการปรับด้วยการปูตาม walkable union ไม่ปูเต็มสี่เหลี่ยมและไม่ทำ collider แยกทุก tile ใช้ shared geometry/material; การผลิตชุด modular ไม่ใช่ generate ทีละชิ้น

## งานแก้โมเดลเจ้าของ
ทั้ง 5 ไฟล์ขนาดต้นทาง 31–46 MB **ยังไม่มีผลตรวจจริง** MODIFY หมายถึงคิวเตรียม ไม่ได้ตัดสินว่า geometry ทุกชิ้นเสีย รอ inspector ของทีม B ให้ PASS/FIX/REGENERATE พร้อม scale, tris, materials, textures และ hash ไม่เปิด/ตรวจซ้ำในงานนี้

- C01: target 7×7 ม. ลดวัสดุ/texture ตรวจช่องเปิดและสี baked; ไม่รวม swirl ใน geometry
- C02: target สูง 2.8 ม., ความกว้าง/ลึกประมาณ 1.4 ม. ปั้นให้เป็นผลึกหลายหน้าแบบมีปริมาตร ไม่บังคับทรงกลมผิวเรียบ และไม่เพียง extrude แผ่นจนดูผิด silhouette ตรวจจากหน้า/ข้าง/หลังก่อน decimate
- C03: ปรับช่องเปิดสุทธิ 6 ม. และ collider เฉพาะเสาข้าง; แยกส่วนที่ต้อง fade
- C04: แผ่นป้ายว่าง ไม่มีตัวอักษร baked ให้ code วางข้อความ/interaction
- C05: ลดลายละเอียดจิ๋ว รักษารูปต้นไม้ทอง หลีกเลี่ยง specular สว่างเต็มแผ่น

**งบผลิตเสนอ:** ทั้งห้ารวม ≤60k rendered tris และ ≤10 calls ใน golden; texture ใช้ร่วมเมื่อทำได้ เป้าหมายแต่ละชิ้น ≤2 materials, texture สูงสุด 1024 ต่อด้านบน Low แปลง/บีบอัดเฉพาะวิธีที่ loader ปัจจุบันรองรับ ไม่สมมติว่ามี decoder ใหม่ ผลรวมฉากต้องผ่าน DES-051 แม้รายชิ้นผ่าน ข้อมูลสิทธิ์บันทึก “ภาพ GPT โดยเจ้าของ → โมเดลเจนโดยเจ้าของ” พร้อมวันที่ ชื่อเครื่องมือ/เว็บถ้าทราบ และ prompt ถ้ามี ไม่อ้างว่า owner-generated = CC0

Codex tech-art รับหน้าที่คัดรายการ/provenance/ตรวจตัวเลข; งาน decimate, round crystal, UV/bake, สร้าง modular และ render ตรวจ ทำโดย **Claude via Blender MCP เท่านั้น** ตาม ADR-029 ทีละงานบนสำเนา ไม่ใช้ headless และไม่บันทึกทับไฟล์เจ้าของ การนำเข้า/QA/อนุมัติจริงอยู่กับทีม B/เจ้าของตาม pipeline

## คิว GENERATE แบบมีเงื่อนไข — ไม่ใช้โควตาล่วงหน้า
เจ้าของเจนได้สูงสุด **5 โมเดล/วัน** รอบนี้กำหนดจำนวน GENERATE ที่สั่งทันที = **0**: ทั้งห้ามีแล้วและชิ้นทั่วไปใช้คลัง/modular ก่อน คิวด้านล่างเปิดเฉพาะเมื่อภาพจากกล้องจริงของ golden แสดง gap และการแก้ผ่าน MCP/คลังไม่คุ้ม แต่ละรายการแทนรายการเดิม ไม่เพิ่ม instance ซ้ำ ไม่เสนออาคารเขตอื่นเพราะยังไม่มีภาพ golden พิสูจน์ gap

| ลำดับ / ID | Name | Category | Source / Licence | Golden / City | Priority / เงื่อนไข | Owner |
|---|---|---|---|---:|---|---|
| 1 / G01 | Replacement volumetric crystal | GENERATE | ภาพ GPT→เจ้าของเจน; บันทึก provenance/ข้อกำหนดเว็บ ไม่ระบุ CC0 เอง | 1 แทน C02 / 1 | P0 เฉพาะ C02 ได้ REGENERATE หรือแก้แล้วยังแบนใน S1/S4 | owner-generate |
| 2 / G02 | Rooted city tree | GENERATE | ภาพ GPT→เจ้าของเจน; provenance เช่น G01 | 1 แทนหนึ่ง R01 / 2 | P1 เฉพาะ S1/S3 ขาด silhouette รากประคองซาก แม้ปรับของคลังแล้ว | owner-generate |

ใช้สูงสุด 2/5 slots ในวันที่เปิดทั้งสองเงื่อนไข ที่เหลือไม่เติมให้ครบโควตา ถ้าไฟล์เจ้าของชิ้นอื่นได้ REGENERATE ให้ส่งเหตุผลกลับทีม A จัดคิวแทน ไม่เปิดคิวเพิ่มโดยไม่มี gap

**GPT image prompt G01 (ภาพต้นแบบสำหรับโมเดลแทน C02):**
“Original Synes Online Ancient Root Reborn prop concept, a single fully volumetric violet prismatic crystal with a broad readable silhouette from front and side, pointed faceted top and bottom, approximately 2.8 metres tall and 1.4 metres wide and deep. Soft lavender #A78BFA and restrained lumen teal #5CF2E6, matte faceted surfaces with subtle luminous core. Match an ivory ancient ruin city reclaimed by living roots, elegant simple stylized game forms. Crystal only, no pedestal, no ring, no floating debris. Neutral light gray background, orthographic front three-quarter view plus small side and rear views of the same object, even neutral lighting, clear proportions. Rig-free static prop, no characters, no text, no logos, no baked swirl, sparkles or glow halo; effects will be engine VFX. No orange or red, especially no #FF7A1A or #FF3355. No named-game reference.”

**GPT image prompt G02 (ภาพต้นแบบทดแทน R01):**
“Original Synes Online Ancient Root Reborn city tree prop, one ancient living tree approximately 9 metres tall with a sculptural twisting trunk and exposed roots gently supporting a few ivory ruin stones with sparse pale gold trim. Airy asymmetrical canopy in soft sage green, small blossom pink #FF9EC7 accents, readable chunky stylized shapes, roots contained in a 6 metre footprint. Canopy kept high with a clear lower viewing gap for a small game hero. Match ivory ruins, teal roofs and lavender evening atmosphere without depicting a town. Isolated complete object on neutral light gray background, front three-quarter view and small side silhouette, neutral lighting, no ground scenery. Rig-free static environment prop, no people, no text, no logos, no particle effects, no orange or red, especially no #FF7A1A or #FF3355. No named-game reference.”

PC / iPhone / Android: **NOT TESTED — ยังไม่ได้ทดสอบ**; manifest นี้ไม่รับรองสิทธิ์เว็บ generator หรือผลตรวจโมเดลแทนทีม B
