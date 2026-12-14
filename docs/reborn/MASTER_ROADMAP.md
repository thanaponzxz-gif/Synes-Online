# MASTER_ROADMAP — REBORN
Status: DRAFT (PROPOSED)
Owner agent: producer-pm
Date: 2026-12-11
Sources: [report §13.2/15](REBORN-001-002-REPORT.md), [Team A §6/9](REVIEW-teamA-REBORN-001.md), [legacy backlog](../PROJECT_SYNES.md), [design index](../design/README.md), [legacy handoff](../HANDOFF.md)
Generation: REBORN · Revision: R3-K01 draft 1

PROPOSED: ลำดับจาก report; ไม่ข้าม gate และไม่ถือว่า phase ผ่านจากการมีเอกสาร

| Phase | Scope | Exit / dependency | สถานะ |
|---|---|---|---|
| R0 | Legacy backup + design baseline | R3-P01 restore จริงครบ manifest; C1–C6 | **ผ่าน** 2026-12-11: C1–C6 ส่งแล้ว และ Backup Gate PASS |
| R1 | Constitution/Art Bible/turnaround/TDD | OAR 5; Team A รับภาพ turnaround; TDD รับรอง | OAR 5 อนุมัติ · K01 **DONE** (`9199c36`) · T01 อยู่ในคิว · turnaround รอทีม A |
| R2 | sample 16×16 ม. renderer spike; Hero A vs C Gate 1 | OAR 3/4/12; T01; device evidence; Team A เลือกสาย | OAR 3, OAR 4 และ OAR 12 อนุมัติแล้ว · รอ T01 และ turnaround |
| R3 | Golden Scene: **sample 16×16 ม. ก่อน** ([ADR-033](DECISION_LOG.md)) แล้วขยาย 48×40 ม. | Team A ตรวจต้นแบบก่อนขยาย; production authorization; playable และ replay ตรง server | Priority · NOT TESTED |
| R4 | Visual + Performance Gates | ทีม A ตรวจภาพ; 30 นาที PC/iPhone/Android แยก | NOT TESTED |
| R5–R17 | Approved Design Backlog จาก [DES-R001](DES-R001-teamA-progression-equipment.md): R5 Layered Character Sprite · R6 Equipment · R7 Base/Job · R8 Skill Tree + Class Advancement · R9 Element Resonance · R10 Loot + Monster DB · R11 Cosmetic + Collection · R12 World Map + Minimap · R13 Town + NPC · R14 Field Boss + Dungeon · R15 Multiplayer Infra · R16 Party + Social · R17 Closed Alpha | ทั้งสอง Gate (R4) ผ่าน · แต่ละเฟสต้องมี DES/สูตรของทีม A และ owner อนุมัติ production | Team A APPROVED FOR ROADMAP (2026-12-12) · **ไม่ใช่คำสั่งเริ่มผลิต** |

Team A decision (REBORN-REVIEW-001): sample แรกมี hero 1, modular kit เล็ก, depth sorting, occlusion, navigation, basic combat, Fire VFX, camera และ Mobile HUD
Team A decision (REBORN-REVIEW-001): ห้ามเพิ่มเมือง คลาสใหม่ หรือระบบ MMORPG ทั้งหมดก่อน Gate
VERIFIED: PixiJS เป็นตัวเต็ง, Three.js 2D ตัวเทียบ, Phaser ทางสำรอง; ยังไม่ใช่ engine decision; OAR 9 HOLD

PROPOSED: เส้นทาง R3-A01 turnaround + R3-P01 → K01/T01 หลัง Backup Gate → S01/C01 ตาม dependency รายงาน; Codex ทำทีละงาน ไม่แตก subagent
PROPOSED: คุมงานหนักด้วย hardware confirmation และ heavylock ทีละงาน; ห้ามเริ่ม Blender/benchmark จาก roadmap นี้
PROPOSED: งบและเกณฑ์รับอ่าน [Task Registry](TASK_REGISTRY.md); รายการ OAR อ่าน [router](README.md) ที่เดียว

## Future candidates (ไม่อยู่ในคิวและไม่แทรกงานปัจจุบัน)
| ID | เรื่อง | เข้าคิวได้เมื่อ |
|---|---|---|
| RC-001 | Sprite Factory [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md): G0 ล็อกสัดส่วน → G1 เทียบ AI วาดตรงกับ 3D เรนเดอร์ → G2 ฮีโร่ 8 ทิศ 4 ท่า · เกี่ยวกับ R2 (Hero A/C Gate 1) และ R5 (Layered Character Sprite) | เจ้าของอนุมัติ OAR 14 · ขยายไปตัวอื่นได้หลัง G2 ผ่าน |

เควส/ดรอป/ตีบวก/ตลาด: เจ้าของอนุมัติแนวทาง 2026-12-13 ([DES-R009](DES-R009-teamA-quest-loot-market.md), ADR-038) · กระจายลงเฟสเดิมตามตารางใน DES ไม่แทรกก่อน Golden Scene Gate
