# REBORN-REVIEW-001: ผลตรวจของทีม A ต่อ REBORN-001/002 (2026-12-11)

> สำเนาคำตัดสินของทีม A ที่เจ้าของส่งเข้ามาในแชต PM เมื่อ 2026-12-11 เก็บไว้เป็นแหล่งอ้างอิงด้านดีไซน์ (ADR-007)
> **มติของทีม A ไม่ใช่การอนุมัติของเจ้าของ** สิ่งที่เจ้าของยังต้องอนุมัติอยู่ใน Owner Approval Board ของ `REBORN-001-002-REPORT.md` §18

**ผลตรวจรับ:** **CONDITIONAL PASS** สำหรับงานวิจัยและการวางแผน
- ไม่ใช่การอนุมัติ Production
- ไม่ใช่ Performance Gate

## 1. มติด้านดีไซน์ C1–C6

### C1 ไฟและวงเตือน
- คงเวทไฟสีส้ม แดง เหลือง และทอง ตามภาพอ้างอิง
- REBORN เปลี่ยนจาก Reserved Color เป็น **Reserved Visual Language** โดยวงเตือนต้องต่างจากเวทไฟด้วย:
  - รูปทรง
  - เส้นขอบ
  - ลวดลาย
  - จังหวะ
  - ลำดับชั้นภาพ
- Telegraph อยู่เหนือ World VFX และไม่ถูก mask หรือ day/night grading
- ต้องตรวจทั้งภาพสีปกติและภาพขาวดำ
- **รอเจ้าของอนุมัติการเปลี่ยนกฎสี**

### C2 Hero Pilot `RB-HERO-001` "Ignis Wayfarer"
- Class: Flame Mage
- รูปร่าง: Chibi 3 หัว
- ผมขาวเงิน
- ผ้าพันคอแดงเลือดหมู
- ชุดกรมท่าเข้มขลิบทอง
- คทาแกนผลึกสีอำพัน
- กล้อง fixed 3/4
- เริ่ม 4 ทิศ แล้วค่อยประเมิน 8 ทิศ
- เทียบ Pipeline A กับ C ตาม J3
- KayKit Mage ใช้เป็นตัวอย่างทางเทคนิคได้เท่านั้น ห้ามถือเป็นดีไซน์ฮีโร่
- ทีม A ตรวจ turnaround และภาพต้นแบบก่อนผลิตแอนิเมชันจำนวนมาก

### C3 มอนต้นฉบับ
| ID | ชื่อ | บทบาท |
|---|---|---|
| RB-M01 | Lumen Seed | มอนทั่วไป |
| RB-M02 | Thorn Knot | มอนทั่วไป |
| RB-M03 | Mossback | มอนทั่วไป |
| RB-E01 | Lumen Warden | หัวหน้าฝูง |

- รับแนวรูปร่างต้นฉบับจาก J4
- ห้ามคัดลอกหน้าตาหรือ asset ของ Ragnarok Online
- หัวหน้าฝูง 1 ตัว + ลูกน้อง 2 ตัว
- มอนธรรมดายังไม่เพิ่มสกิลใหม่ใน Pilot

### C4 ความอ่านง่ายของ VFX
- อนุมัติหลักการ Layer 0–6 ตาม J4
- alpha 0.25 เป็นค่าเริ่มทดลองของชั้นตกแต่งที่ซ้อนตัวละคร
- วงเตือนต้องไม่หายแม้แต่เฟรมเดียว
- เริ่มทดสอบจาก Basic Fire Bolt และ Meteor Storm

### C5 ตัวตนของโลก
- คงเอกลักษณ์ Lumen (แสงที่มีเสียง)
- ขยาย palette ให้รองรับธาตุ Fire, Ice, Lightning, Nature, Shadow และ Holy
- ไฟเป็นธาตุหนึ่ง ไม่ใช่เอกลักษณ์ทั้งหมดของโลก

### C6 กล้อง
ค่าตั้งต้นทดลอง:
- q = 0.65, v = 0.76
- Fixed
- Wide 1.0× / Close 1.5×
- Foot anchor
- Danger-fit
- Portrait adaptive framing

**ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ปัญหาการแสดงผล**

## 2. Technical Direction
- PixiJS เป็นตัวเต็งอันดับ 1, Three.js 2D เป็นตัวเทียบ, Phaser เป็นทางสำรองตามเงื่อนไขของ J2
- อนุมัติแผนทดลองในเชิงดีไซน์ แต่:
  - **ไม่อนุมัติการติดตั้งแพ็กเกจแทนเจ้าของ**
  - ยังไม่เลือก engine ขั้นสุดท้าย
- คง sim 30 Hz และกติกาเดิม
- server เป็น ADAPT
- รักษา replay compatibility ของ Gen-1

## 3. Art Bible v1: "SYNES — Living Illustrated Fantasy"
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

ห้ามใช้ภาพ concept ทั้งภาพแทนแผนที่ และต้องรองรับ collision, depth sorting, occlusion และ navigation

## 4. Legacy Protection: PRIORITY ZERO
ความเสี่ยงที่พบ:
- local-only 84 commit
- detached 1
- worktree 78 ชุด (ค้าง 45)
- stash 1
- Kernel-Power 41 ล่าสุดเมื่อ 2026-12-11 16:01

ข้อกำหนด:
- ห้ามลบ, reset, clean หรือเขียนทับงานเดิม
- สนับสนุนแผนสำรอง §5.2 เมื่อเจ้าของอนุมัติแล้ว ให้สำรองทั้งหมดนี้:
  - refs
  - stash
  - สภาพบนดิสก์
  - index
  - ไฟล์ untracked
  - ignored production assets
- ต้องทดลอง restore ในพื้นที่แยกจริง
- แก้เกณฑ์รับของ R3-P01 ให้ตรงกับ §5.2 ทั้งหมด (bundle เปิดได้และ checksum ตรงอย่างเดียวไม่พอ)
- push, tag, backup ref และการเปลี่ยน repo ต้องอยู่ในขอบเขตที่เจ้าของอนุมัติแยกชัดเจน

## 5. AI HR และการคุมโควตา
- คง agent เดิมไว้ก่อน
- ห้าม Codex แตก subagent โดยไม่ได้รับอนุมัติ
- ไม่ต้องให้ Astra ตรวจรายงานทั้งฉบับซ้ำ ให้ตรวจเฉพาะ Critical Findings ที่ยังไม่ปิดจาก J6
- ตรวจความต่างระหว่าง Agent Registry กับไฟล์จริง
- แก้ข้อเสนอที่ล้าสมัยเรื่อง Fable และระดับ effort ตามนโยบายเจ้าของล่าสุด
- คงสัดส่วน Codex 75% / Claude 25% จนถึงรีเซ็ตโควตา Claude
- ห้ามสร้างงานเพื่อใช้โควตา

## 6. Golden Scene
- รับแผน 48×40 ม. ในเชิงแนวทาง แต่**เริ่มจาก sample 16×16 ม. เท่านั้น**
- Phase แรกครอบคลุม:
  - Hero 1 ตัว
  - modular kit ขนาดเล็ก
  - depth sorting
  - occlusion
  - navigation
  - basic combat
  - Fire VFX
  - กล้อง
  - Mobile HUD
- ขยายเป็น 48×40 ม. เมื่อผ่านการตรวจต้นแบบ
- ห้ามเพิ่มเมือง, คลาสใหม่ หรือระบบ MMORPG ทั้งหมดก่อนผ่าน Gate

## 7. QA Corrections
- J6 ให้ผล NOT READY กับรายงานฉบับก่อนแก้
- ยังไม่มี Independent QA รอบตรวจซ้ำ ให้ตรวจเฉพาะ Critical Findings ที่มีผลต่อการเริ่มงาน ด้วยโมเดลที่ประหยัดกว่าถ้าเหมาะสม
- PC / Android / iPhone ยังเป็น NOT TESTED ห้ามเปลี่ยนเป็น PASS จากการอ่านโค้ดหรือผล SwiftShader

## 8. Owner Approval Board
ให้ PM ทำเป็นตารางสั้นให้เจ้าของตัดสินครั้งเดียว:

| OAR | เรื่อง | สถานะที่ทีม A ระบุ |
|---|---|---|
| 2 | Legacy backup | – |
| 3 | PixiJS installation | – |
| 4 | Hardware thermal stability | – |
| 5 | REBORN rules and documents | – |
| 6 | Agent changes | – |
| 7 | Commit permission | – |
| 8 | Paid tools | HOLD |
| 9 | Final engine selection | HOLD |
| 10 | Reserved visual language | – |
| 11 | New repository | HOLD |
| 12 | Pilot and production authorization | – |

ห้ามตีความ Team A Design Approval ว่าเป็น Owner Approval

## 9. Execution Order
| Task | ผู้ทำ | เงื่อนไข / สถานะ |
|---|---|---|
| R3-A01 | ทีม A | มติส่งแล้ว ยังรอ visual turnaround |
| R3-P01 | PM | สำรองงานและ verified restore หลังเจ้าของอนุมัติ |
| R3-K01 | Codex Sol Medium | Knowledge Migration หลัง Backup Gate และ OAR 5 |
| R3-T01 | Codex Astra High | Architecture TDD หลัง Backup Gate |
| R3-S01 | Codex Sol High | spike PixiJS เทียบ Three.js หลังครบเงื่อนไข |
| R3-C01 | Technical Art | Hero Pilot หลัง turnaround และเจ้าของอนุมัติ |

- ห้ามรัน Blender หรือ benchmark หนักจนกว่าจะยืนยันว่าเครื่องเสถียร
- รายงานทุกงานต้องมี Task ID, Agent, Model, Effort, NEW SESSION/CONTINUE, Dependencies, Acceptance Criteria และ Quota Budget
- คำตอบนี้อย่างเดียวยังไม่อนุญาตให้ commit, push, merge หรือ deploy
