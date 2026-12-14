# ART_BIBLE v1 — SYNES — Living Illustrated Fantasy
Status: DRAFT (PROPOSED)
Owner agent: concept-prompt-artist + lighting-color-artist; ทีม A เป็น Design Authority
Date: 2026-12-11
Sources: [Team A REVIEW §1/3/6](REVIEW-teamA-REBORN-001.md), [report §4.3/11](REBORN-001-002-REPORT.md), [Gen-1 art reference](../design/DES-022-prismatic-fantasy-v2.md), [Gen-1 contract](../art/ASSET_CONTRACT.md)
Generation: REBORN · Revision: R3-K01 draft 1 · Legacy links เป็นประวัติ ไม่ใช่เกณฑ์ภาพใหม่

## Art Bible v1
Team A decision (REBORN-REVIEW-001):
- Full 2D Hand-painted
- HD Anime Chibi
- Fixed Top-down 3/4
- Layered Modular Environment
- Painted Shadows + Actor Contact Shadows
- Rich Environment Detail
- Original Monsters
- Modern Anime VFX
- Mobile-first
- Day/Night Atmosphere

Team A decision (REBORN-REVIEW-001): ห้ามใช้ภาพ concept ทั้งภาพแทนแผนที่ และต้องรองรับ collision, depth sorting, occlusion และ navigation

## C1 ไฟและวงเตือน
Team A decision (REBORN-REVIEW-001):
- คงเวทไฟสีส้ม แดง เหลือง และทอง ตามภาพอ้างอิง
- REBORN เปลี่ยนจาก Reserved Color เป็น **Reserved Visual Language** โดยวงเตือนต้องต่างจากเวทไฟด้วยรูปทรง เส้นขอบ ลวดลาย จังหวะ และลำดับชั้นภาพ
- Telegraph อยู่เหนือ World VFX และไม่ถูก mask หรือ day/night grading
- ต้องตรวจทั้งภาพสีปกติและภาพขาวดำ
- **Owner approved OAR 10 (2026-12-11)** เฉพาะ REBORN ([ADR-031](DECISION_LOG.md)); Gen-1 คงกฎเดิม

## C2 Hero Pilot RB-HERO-001 “Ignis Wayfarer”
**หน้าตา ชุด สี และสัดส่วนด้านล่างถูกแทนที่แล้ว (เจ้าของ 2026-12-12): ใช้ [DES-R005](DES-R005-hero-flame-nomad.md) "03 Flame Nomad"** · ข้อความเดิมเก็บเป็นประวัติ
Team A decision (REBORN-REVIEW-001):
- Class: Flame Mage; รูปร่าง Chibi 3 หัว
- ผมขาวเงิน; ผ้าพันคอแดงเลือดหมู; ชุดกรมท่าเข้มขลิบทอง; คทาแกนผลึกสีอำพัน
- กล้อง fixed 3/4; เริ่ม 4 ทิศ แล้วค่อยประเมิน 8 ทิศ
- เทียบ Pipeline A กับ C ตาม J3 (ดู [report §9.1](REBORN-001-002-REPORT.md))
- KayKit Mage ใช้เป็นตัวอย่างทางเทคนิคได้เท่านั้น ห้ามถือเป็นดีไซน์ฮีโร่
- ทีม A ตรวจ turnaround และภาพต้นแบบก่อนผลิตแอนิเมชันจำนวนมาก
- **Animation Quality First ([ADR-036](DECISION_LOG.md)):** ท่าของ Gen-1 ไม่ใช่มาตรฐาน · ทีม A ต้องอนุมัติคุณภาพท่าก่อน Mass Production

## C3 มอนต้นฉบับ
Team A decision (REBORN-REVIEW-001):
| ID | ชื่อ | บทบาท |
|---|---|---|
| RB-M01 | Lumen Seed | มอนทั่วไป |
| RB-M02 | Thorn Knot | มอนทั่วไป |
| RB-M03 | Mossback | มอนทั่วไป |
| RB-E01 | Lumen Warden | หัวหน้าฝูง |

- รับแนวรูปร่างต้นฉบับจาก J4 ตาม REVIEW; ห้ามคัดลอกหน้าตาหรือ asset ของ Ragnarok Online
- หัวหน้าฝูง 1 ตัว + ลูกน้อง 2 ตัว; มอนธรรมดายังไม่เพิ่มสกิลใหม่ใน Pilot

## C4 ความอ่านง่ายของ VFX
Team A decision (REBORN-REVIEW-001):
- อนุมัติหลักการ Layer 0–6 ตาม J4 ตามที่ REVIEW ระบุ
- alpha 0.25 เป็นค่าเริ่มทดลองของชั้นตกแต่งที่ซ้อนตัวละคร
- วงเตือนต้องไม่หายแม้แต่เฟรมเดียว
- เริ่มทดสอบจาก Basic Fire Bolt และ Meteor Storm

- Team A decision (DES-R002, 2026-12-12): มาตรฐาน VFX ทั้งชุดอยู่ที่ [VFX_STANDARD](VFX_STANDARD.md) (Prismatic Painted VFX Standard v1.0) · alpha 0.25 นับเป็น alpha สะสมบน actor

## C5 ตัวตนของโลก
Team A decision (REBORN-REVIEW-001):
- คงเอกลักษณ์ Lumen (แสงที่มีเสียง)
- ขยาย palette ให้รองรับธาตุ Fire, Ice, Lightning, Nature, Shadow และ Holy
- ไฟเป็นธาตุหนึ่ง ไม่ใช่เอกลักษณ์ทั้งหมดของโลก

- Team A decision (DES-R002 TA4, 2026-12-12): Master Element Palette (Shadow/Main/Highlight/Core) ของ 8 ธาตุอยู่ที่ [VFX_STANDARD A6](VFX_STANDARD.md) · เป็นฐานการผลิต Pilot ไม่ห้ามสีอื่น

## C6 กล้อง
Team A decision (REBORN-REVIEW-001): ค่าตั้งต้นทดลอง
- q = 0.65, v = 0.76
- Fixed; Wide 1.0× / Close 1.5×
- Foot anchor; Danger-fit; Portrait adaptive framing
- **ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ปัญหาการแสดงผล**

## กฎการผลิต Sprite ตัวละคร (คำสั่งเจ้าของ 2026-12-12)
- **ห้ามใช้ภาพ concept ที่สัดส่วนไม่คงที่เป็น production sprite โดยตรง** · ต้องมี Master Character Reference และสัดส่วนที่ล็อกและอนุมัติก่อน
- แยกตัวละคร, อาวุธ, VFX และเงาพื้นตามความเหมาะสม · ห้ามพลิกภาพซ้าย–ขวาเมื่อชุดหรือของที่ถือไม่สมมาตร
- ข้อเสนอเต็ม (Research Candidate): [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md)

## ขอบเขตการนำไปใช้
VERIFIED: REVIEW เป็น CONDITIONAL PASS ด้านวิจัย/วางแผน ไม่ใช่ Production Approval หรือ Performance Gate
Team A decision (REBORN-REVIEW-001): sample 16×16 ม. ก่อน 48×40 ม.; รอ visual turnaround; ไม่เพิ่มเมือง คลาสใหม่ หรือระบบ MMORPG ทั้งหมดก่อน Gate
PROPOSED: ไม่เติม palette hex, outline px, shadow alpha หรือ design ใหม่จากข้อเสนอเก่าที่ทีม A ยังไม่ได้ตัดสิน; ไม่เก็บ reference images ใน repo
