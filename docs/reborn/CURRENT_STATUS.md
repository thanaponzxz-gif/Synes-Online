# CURRENT_STATUS — REBORN snapshot
Status: DRAFT (PROPOSED)
Owner agent: producer-pm
Date: 2026-12-11
Sources: [Team A REVIEW](REVIEW-teamA-REBORN-001.md), [report §15/17/18](REBORN-001-002-REPORT.md), [legacy status](../PROJECT_SYNES.md), [legacy handoff](../HANDOFF.md)
Generation: REBORN · Revision: R3-K01 draft 1 · snapshot ใช้เฉพาะหลักฐานที่อ่าน ไม่ใช่ live release status

| เรื่อง | Evidence / status |
|---|---|
| Owner approval | ดู [README](README.md): OAR 2(ก)(ข)/3/4/5/6(ก)/10/12 ตามขอบเขตเดิม; OAR 13 อนุมัตินโยบาย AI เฉพาะ VFX pilot ไม่ขอซ้ำ; OWNER-start implementation/asset จริงรายชิ้น/engine ยังรอ · HOLD 8/9/11 · ห้าม commit/push/merge/deploy งานนี้ |
| Design | Team A decision (REBORN-REVIEW-001): C1–C6 + Art Bible v1 ส่งแล้ว; research/planning CONDITIONAL PASS |
| Hero turnaround | **ดีไซน์ล็อกแล้ว** [DES-R005](DES-R005-hero-flame-nomad.md) (เจ้าของ 2026-12-12) · ภาพต้นฉบับมี 5 มุม · กำลังทำ sprite 4 ทิศ · ยังไม่มี asset APPROVED |
| Sprite Factory | **Research Candidate** RC-001 [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md) · Pilot **G0–G1 อนุมัติแล้ว** 2026-12-12 **G0 ผ่าน** (เจ้าของรับ Master Reference) · **G1 ปรับตาม ADR-036 (Animation Quality First):** ตรวจท่าเดิม → สเปกท่าทีม A → เทียบ 3 วิธี Idle/Walk/Cast · โมเดล 3D จากเจ้าของมาแล้ว · มีต้นแบบท่าเดิน/ยืน/ร่ายบนโมเดลจริงแล้ว (ร่างแรก, CPU) เทียบครบสามวิธีแล้ว ทีม A ให้ M2 61.6 / M3 62.4 (เกณฑ์ 85) แนะนำฮีโร่ = 2+3, อื่น ๆ = M2 [DES-R008](DES-R008-teamA-animation-route.md) · **เจ้าของเลือก 2+3 สำหรับฮีโร่** · **ยังไม่มี rig จริง** · G2 ยังไม่อนุมัติ |
| DES-R001 | Team A **APPROVED FOR ROADMAP** (2026-12-12): progression, อุปกรณ์ 12 ช่อง, แฟชั่น, ธาตุ 8, feedback, controls · backlog R5–R17 · ไม่ใช่ production ([DES-R001](DES-R001-teamA-progression-equipment.md)) |
| Migration | **DONE** K01 นำเข้า repo `9199c36` (+ แก้สถานะ `5335c69`) |
| Backup Gate | **PASS** 2026-12-11: restore แยกได้จริง refs 186/186, worktree 46/46, vault ตรง · QA Codex Sol low: PASS WITH NOTES · สำรอง `tools/qa/out` เพิ่ม 42/42 (หลักฐานอยู่ในชุดสำรองส่วนตัว) |
| TDD | **ACCEPTED by PM**; [คำตอบทีม A](TDD-teamA-open-questions-001.md) §7 ข้อ 1–3 ส่งแล้ว: hero floor 64 CSS px, warning language, sample 1,800 tick/Tiled JSON; ยังต้องตรวจภาพ/importer จริง; OAR 9 HOLD |
| VFX | [DES-R003](DES-R003-teamA-vfx-system.md) Team A APPROVED WITH REVISIONS; revisions applied ใน PLAN/SPEC/STANDARD/REGISTRY/TDD/QA; [brief 001/002 ส่งแล้ว](BRIEF-RB-VFX-001-002.md); OWNER start of implementation pending, artwork/asset รายชิ้นยังรอ |
| Field bosses | REQ-R002 ANSWERED → [DES-R004](DES-R004-teamA-field-bosses.md), DESIGN APPROVED FOR ROADMAP เท่านั้น ไม่เพิ่มบอสใน Golden Scene |
| Engine | Team A decision (REBORN-REVIEW-001): PixiJS ตัวเต็ง, Three 2D ตัวเทียบ, Phaser สำรอง; Owner Approval Required — OAR 9 HOLD |
| C1 rule change | **Owner approved OAR 10 (2026-12-11)** เฉพาะ REBORN ([ADR-031](DECISION_LOG.md)) |
| Pilot | **Owner approved OAR 12 (2026-12-11)** เฉพาะ spike 16×16 ม. + Hero Pilot Gate 1 หลังได้ turnaround · ยังไม่รวม production · **OAR 4 ยืนยันแล้ว** (เจ้าของ 2026-12-11: "แก้แล้ว เสถียร") |
| Devices | production pilot PC/iPhone/Android NOT TESTED; iPhone สองรอบ≈80 วินาทีเป็น discovery; PC browser ในแอปจำกัดเฟรม Android ยังไม่ได้ทดสอบ; ไม่มี device PASS/engine winner; gate PC≥60/มือถือ≥30 ทุก tier 30 นาที |
| Independent QA | v-fix2 instrumentation ยังรอ QA อิสระก่อนรับ; Q1 หลังทุก T/ขั้น pilot คนละผู้ผลิต; งานเอกสารรอบนี้เป็นการตรวจของผู้แก้ ไม่ใช่ independent runtime QA |

## Git / release identity ต้องแยก
| ช่อง | สถานะของ snapshot นี้ |
|---|---|
| Working source | VERIFIED: อ่านไฟล์บนดิสก์ใน PM worktree; อาจมีการแก้ local ไม่ใช่ committed revision |
| Source worktree HEAD | snapshot เดิม `51d180f` ไม่ใช่คำยืนยัน HEAD ปัจจุบัน; มี uncommitted PM work และ docs revisions รอบ DES-R003 เก็บไว้; PM ตรวจ revision ตอนรับเข้า |
| Source research base | VERIFIED (report/J5 evidence): `2f13e86` เป็นฐานวิจัยเดิม ไม่ใช่คำยืนยัน HEAD วันนี้ |
| K01 owned outputs | DONE: นำเข้า `docs/reborn/` แล้ว |
| Lane / deployed build | UNVERIFIED: ไม่มี REBORN build/deployment evidence ในงานนี้ |

PROPOSED: pending owner decisions อยู่ [README](README.md) ที่เดียว; task state/criteria อยู่ [Task Registry](TASK_REGISTRY.md)
PROPOSED: next action คือ PM ตรวจ docs revisions/QA อิสระ v-fix2 และรอ OWNER-start; คิว implementation ตาม DES-R003 R08 ใน [TASK_REGISTRY](TASK_REGISTRY.md); R3-C01 รอ turnaround images; ทำทีละงานไม่เปิด sub-agent
VERIFIED: ผลตรวจ K01 เดิม (164 links) เป็นประวัติ ไม่ใช่ผลรับ revisions รอบนี้หรือ independent QA; ไม่มี runtime/device gate จากงานเอกสาร
