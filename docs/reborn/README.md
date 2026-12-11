# REBORN Master Context — router
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper + producer-pm
Date: 2026-12-11
Sources: [Team A REVIEW](REVIEW-teamA-REBORN-001.md), [PM report §13/15/18](REBORN-001-002-REPORT.md), [Gen-1 context](../PROJECT_SYNES.md)
Generation: REBORN · Revision: R3-K01 draft 1 · Applicability: proposed migration

VERIFIED: source worktree HEAD `51d180f` จาก read-only git log; entry/ADR/report/REVIEW ที่ใช้ไม่มีรายการเปลี่ยนแปลงจาก targeted git status ณ ตรวจ; ไม่ใช่ REBORN deployed build

**VERIFIED:** Owner approved **OAR 5** (rules/documents and ADR-030+) on 2026-12-11 ตามบรีฟ R3-K01; การอนุมัตินี้ไม่ใช่อนุมัติ OAR อื่นหรือรับรองร่างทุกบรรทัด
**PROPOSED:** PM ตรวจร่างก่อนคัดลอกเข้าตำแหน่ง `docs/reborn/`; ลิงก์เก่าอ้างตำแหน่งปลายทางใน repo ไม่ใช่สำเนาใน `out/`
**VERIFIED:** Gen-1 (3D) อยู่เป็นประวัติที่เดิม ไม่มีการลบกฎหรือแก้ ADR เก่า; ไม่ใช้ผล QA เก่ารับรอง REBORN
**UNVERIFIED:** Backup Gate ของ R3-P01 ยังไม่มีหลักฐานในชุดข้อมูลที่งานนี้อ่าน; ร่างภายนอก repo ตามบรีฟ ไม่ประกาศว่า migration เข้า repo ผ่านแล้ว

## อ่านตามลำดับ
PROPOSED: README → Constitution → Current Status → Task Registry → เอกสารเฉพาะงาน → Handoff

| ลำดับ | ไฟล์ | สถานะ / หน้าที่ |
|---|---|---|
| 1 | [PROJECT_CONSTITUTION](PROJECT_CONSTITUTION.md) | DRAFT (PROPOSED) · กฎและขอบเขต generation |
| 2 | [CURRENT_STATUS](CURRENT_STATUS.md) | DRAFT (PROPOSED) · snapshot / สิ่งที่ยังไม่ยืนยัน |
| 3 | [TASK_REGISTRY](TASK_REGISTRY.md) | DRAFT (PROPOSED) · R3 task contracts |
| 4 | [MASTER_GDD](MASTER_GDD.md) | DRAFT (PROPOSED) · backlog / slices |
| 5 | [ART_BIBLE](ART_BIBLE.md) | DRAFT (PROPOSED) · มติ Team A v1 และ C1–C6 |
| 6 | [TECHNICAL_DESIGN](TECHNICAL_DESIGN.md) | DRAFT (PROPOSED) · stub; owned by R3-T01 |
| 7 | [AGENT_REGISTRY](AGENT_REGISTRY.md) | DRAFT (PROPOSED) · authority / role routing |
| 8 | [MASTER_ROADMAP](MASTER_ROADMAP.md) | DRAFT (PROPOSED) · phase gates |
| 9 | [DECISION_LOG](DECISION_LOG.md) | ADR-030–033 **ACCEPTED** 2026-12-11 |
| 10 | [ASSET_REGISTRY](ASSET_REGISTRY.md) | DRAFT (PROPOSED) · IDs / provenance schema |
| 11 | [KNOWLEDGE_BASE](KNOWLEDGE_BASE.md) | DRAFT (PROPOSED) · legacy source router |
| 12 | [QA_STANDARDS](QA_STANDARDS.md) | DRAFT (PROPOSED) · evidence / device gates |
| 13 | [HANDOFF](HANDOFF.md) | DRAFT (PROPOSED) · session handoff |
| 14 | [LESSONS_LEARNED](LESSONS_LEARNED.md) | DRAFT (PROPOSED) · new lessons / legacy links |

## Owner decisions — รายการกลาง (อัปเดตโดย PM 2026-12-11)
VERIFIED: เจ้าของตอบ "อนุมัติตามข้อเสนอ" ต่อ [Owner Approval Board ใน report §18](REBORN-001-002-REPORT.md) เมื่อ 2026-12-11 · อนุมัติเท่ากับคอลัมน์ "ข้อเสนอ PM" ตามขอบเขตที่เขียนไว้ ไม่กว้างกว่านั้น

| OAR | เรื่อง | สถานะ |
|---|---|---|
| 2 | Legacy backup | **อนุมัติ (ก)+(ข)** และทำเสร็จแล้ว · Backup Gate: **PASS** restore แยก (refs 186/186, worktree 46/46) · QA ของ Codex: PASS WITH NOTES · สำรอง `tools/qa/out` เพิ่ม 42/42 · (ค) push lane ยังรอเจ้าของดู manifest |
| 3 | ติดตั้ง PixiJS เฉพาะ spike | **อนุมัติ** หลัง R3-T01 เสร็จ ในพื้นที่ spike เท่านั้น |
| 4 | เครื่องร้อน/ไฟดับ | **ยืนยันแล้ว 2026-12-11** (เจ้าของ: "แก้แล้ว เสถียร") · Blender, render และ benchmark ทำได้ แต่ต้องผ่าน heavylock ทีละงาน |
| 5 | REBORN rules/docs + ADR-030+ | **อนุมัติ** |
| 6 | Agent changes | **อนุมัติแค่ (ก)** แก้ทะเบียนให้ตรงไฟล์ (ทำแล้ว) · (ข)–(ง) รอผล pilot |
| 7 | Commit / push เอกสาร REBORN | **อนุมัติ** (เอาพาธเครื่องและภาพอ้างอิงออกก่อน) |
| 8 | Paid tools | HOLD |
| 9 | Final engine | HOLD จนมีผล spike |
| 10 | Reserved Visual Language เฉพาะ REBORN | **อนุมัติ** ([ADR-031](DECISION_LOG.md)) พร้อมเงื่อนไขว่าวงเตือนต้องผ่านการตรวจทั้งภาพสีและภาพขาวดำ · Gen-1 ใช้กฎสีเดิม |
| 11 | New repository | HOLD (ใช้โฟลเดอร์ `reborn/` บน branch `reborn/main`) |
| 12 | Pilot และการผลิต | **อนุมัติเฉพาะ** spike R3-S01 บน sample 16×16 ม. และ Hero Pilot R3-C01 Gate 1 หลังได้ turnaround · Codex 5 ชม. รวม ≤ 50 · ไม่รวมแอนิเมชันจำนวนมากหรือแผนที่เต็ม |

Team A decision (REBORN-REVIEW-001): C1–C6 และ Art Bible v1 ส่งแล้ว; visual turnaround ยังรอทีม A; engine ขั้นสุดท้ายและรายละเอียด gameplay ที่ยังว่างต้องกลับทีม A

## ใบขอออกแบบ REBORN
- [REQ-R001](REQ-R001-genre-reference-features.md): ระบบ/UX จากเกมอ้างอิงแนวเดียวกันที่เจ้าของส่งมา 2026-12-11 · ANSWERED → DES-R001
- [DES-R001](DES-R001-teamA-progression-equipment.md): มติทีม A ต่อ REQ-R001 · APPROVED FOR ROADMAP (backlog R5–R17) · ไม่ใช่ production
- [REQ-R002](REQ-R002-boss-spawn-and-rewards.md): ระบบบอสสนาม/บอสใหญ่ (เวลาเกิด, รางวัล, วาร์ป) จากภาพอ้างอิงของเจ้าของ 2026-12-12 · OPEN รอทีม A
- [REQ-R003](REQ-R003-hero-turnaround-spec.md): สเปกไฟล์ turnaround ของ RB-HERO-001 ที่ pipeline ต้องใช้ (ปลดล็อก R3-C01) · OPEN รอทีม A
