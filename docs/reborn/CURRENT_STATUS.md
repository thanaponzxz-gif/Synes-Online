# CURRENT_STATUS — REBORN snapshot
Status: DRAFT (PROPOSED)
Owner agent: producer-pm
Date: 2026-12-11
Sources: [Team A REVIEW](REVIEW-teamA-REBORN-001.md), [report §15/17/18](REBORN-001-002-REPORT.md), [legacy status](../PROJECT_SYNES.md), [legacy handoff](../HANDOFF.md)
Generation: REBORN · Revision: R3-K01 draft 1 · snapshot ใช้เฉพาะหลักฐานที่อ่าน ไม่ใช่ live release status

| เรื่อง | Evidence / status |
|---|---|
| Owner approval | ดู [รายการกลาง README](README.md): อนุมัติ OAR 2(ก)(ข)/3/4/5/6(ก)/7/10/12 · HOLD 8/9/11 |
| Design | Team A decision (REBORN-REVIEW-001): C1–C6 + Art Bible v1 ส่งแล้ว; research/planning CONDITIONAL PASS |
| Hero turnaround | Team A: ยังรอ turnaround ของ RB-HERO-001 · DES-R001 ระบุว่าทีม A จะเริ่มออกแบบตัวละคร 2D, ระบบเปลี่ยนชุด, หน้าต่างอุปกรณ์ และ sprite sheet ต้นแบบ |
| DES-R001 | Team A **APPROVED FOR ROADMAP** (2026-12-12): progression, อุปกรณ์ 12 ช่อง, แฟชั่น, ธาตุ 8, feedback, controls · backlog R5–R17 · ไม่ใช่ production ([DES-R001](DES-R001-teamA-progression-equipment.md)) |
| Migration | **DONE** K01 นำเข้า repo `9199c36` (+ แก้สถานะ `5335c69`) |
| Backup Gate | **PASS** 2026-12-11: restore แยกได้จริง refs 186/186, worktree 46/46, vault ตรง · QA Codex Sol low: PASS WITH NOTES · สำรอง `tools/qa/out` เพิ่ม 42/42 (หลักฐานอยู่ในชุดสำรองส่วนตัว) |
| TDD | **ACCEPTED by PM** 2026-12-12 ([TECHNICAL_DESIGN.md](TECHNICAL_DESIGN.md)) · คำถาม §7 (ขนาดฮีโร่แนวตั้ง, ภาษาภาพวงเตือน, จุดจบ sample, เลือก Tiled/LDtk, OAR 9) รอทีม A/เจ้าของ |
| Engine | Team A decision (REBORN-REVIEW-001): PixiJS ตัวเต็ง, Three 2D ตัวเทียบ, Phaser สำรอง; Owner Approval Required — OAR 9 HOLD |
| C1 rule change | **Owner approved OAR 10 (2026-12-11)** เฉพาะ REBORN ([ADR-031](DECISION_LOG.md)) |
| Pilot | **Owner approved OAR 12 (2026-12-11)** เฉพาะ spike 16×16 ม. + Hero Pilot Gate 1 หลังได้ turnaround · ยังไม่รวม production · **OAR 4 ยืนยันแล้ว** (เจ้าของ 2026-12-11: "แก้แล้ว เสถียร") |
| Devices | NOT TESTED: REBORN PC / Android / iPhone; Gen-1/SwiftShader ไม่ใช่หลักฐานแทน |
| Independent QA | VERIFIED (document evidence): report §17 มีการตรวจรายงาน; ไม่ใช่ independent QA ของชุดร่าง K01 นี้ |

## Git / release identity ต้องแยก
| ช่อง | สถานะของ snapshot นี้ |
|---|---|
| Working source | VERIFIED: อ่านไฟล์บนดิสก์ใน PM worktree; อาจมีการแก้ local ไม่ใช่ committed revision |
| Source worktree HEAD | VERIFIED: `51d180f` จาก read-only git log; targeted git status ของ entry/ADR/report/REVIEW ไม่มีรายการเปลี่ยนแปลง; PM ตรวจ revision อีกครั้งตอนรับเข้า |
| Source research base | VERIFIED (report/J5 evidence): `2f13e86` เป็นฐานวิจัยเดิม ไม่ใช่คำยืนยัน HEAD วันนี้ |
| K01 owned outputs | DONE: นำเข้า `docs/reborn/` แล้ว |
| Lane / deployed build | UNVERIFIED: ไม่มี REBORN build/deployment evidence ในงานนี้ |

PROPOSED: pending owner decisions อยู่ [README](README.md) ที่เดียว; task state/criteria อยู่ [Task Registry](TASK_REGISTRY.md)
PROPOSED: next action คือ PM ตรวจ sources/Backup Gate และส่ง independent document QA (gpt-6.1-sol low); จากนั้นดำเนิน T01 ตาม dependency ไม่เปิด subagent ใน K01
VERIFIED: ผู้ผลิตตรวจ document links 164 จุดแบบ overlay (draft + repo destination), exact old blocks 4 จุด และ header/line limits; ไม่พบข้อผิดพลาดจากการตรวจนี้ ไม่ใช่ independent QA
