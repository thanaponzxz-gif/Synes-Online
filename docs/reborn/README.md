# REBORN Master Context — router
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper + producer-pm
Date: 2026-12-11
Sources: [Team A REVIEW](REVIEW-teamA-REBORN-001.md), [PM report §13/15/18](REBORN-001-002-REPORT.md), [Gen-1 context](../PROJECT_SYNES.md)
Generation: REBORN · Revision: R3-K01 draft 1 · Applicability: proposed migration

(snapshot 2026-12-11 ตอนร่าง K01) VERIFIED: source worktree HEAD `51d180f` จาก read-only git log; entry/ADR/report/REVIEW ที่ใช้ไม่มีรายการเปลี่ยนแปลงจาก targeted git status ณ ตรวจ; ไม่ใช่ REBORN deployed build

**VERIFIED:** Owner approved **OAR 5** (rules/documents and ADR-030+) on 2026-12-11 ตามบรีฟ R3-K01; การอนุมัตินี้ไม่ใช่อนุมัติ OAR อื่นหรือรับรองร่างทุกบรรทัด
**PROPOSED:** PM ตรวจร่างก่อนคัดลอกเข้าตำแหน่ง `docs/reborn/`; ลิงก์เก่าอ้างตำแหน่งปลายทางใน repo ไม่ใช่สำเนาใน `out/`
**VERIFIED:** Gen-1 (3D) อยู่เป็นประวัติที่เดิม ไม่มีการลบกฎหรือแก้ ADR เก่า; ไม่ใช้ผล QA เก่ารับรอง REBORN
**อัปเดต:** Backup Gate **PASS** และ migration เข้า repo เสร็จแล้ว ดู [CURRENT_STATUS](CURRENT_STATUS.md)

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
| 9 | [DECISION_LOG](DECISION_LOG.md) | ADR-030–035 ตามขอบเขต; ADR-034 revised by DES-R003 ไม่เพิ่ม ADR |
| 10 | [ASSET_REGISTRY](ASSET_REGISTRY.md) | DRAFT (PROPOSED) · IDs / provenance schema |
| 11 | [KNOWLEDGE_BASE](KNOWLEDGE_BASE.md) | DRAFT (PROPOSED) · legacy source router |
| 12 | [QA_STANDARDS](QA_STANDARDS.md) | DRAFT (PROPOSED) · evidence / device gates |
| 13 | [HANDOFF](HANDOFF.md) | DRAFT (PROPOSED) · session handoff |
| 14 | [LESSONS_LEARNED](LESSONS_LEARNED.md) | DRAFT (PROPOSED) · new lessons / legacy links |
| 15 | [VFX_STANDARD](VFX_STANDARD.md) | Team A APPROVED WITH REVISIONS (DES-R003 แก้ DES-R002/ADR-034); revisions applied · งบ provisional |
| 16 | [VFX_SYSTEM_PLAN](VFX_SYSTEM_PLAN.md) | Team A APPROVED WITH REVISIONS (DES-R003), revisions applied; OWNER start of implementation pending |
| 17 | [VFX_ASSET_SPEC](VFX_ASSET_SPEC.md) | Team A APPROVED WITH REVISIONS (DES-R003), revisions applied; OWNER start of implementation pending |
| 18 | [DES-R003](DES-R003-teamA-vfx-system.md) | มติ VFX R01–R16 และคำตอบ 1–7; ไม่ใช่อนุมัติเริ่ม implementation |
| 19 | [BRIEF-RB-VFX-001/002](BRIEF-RB-VFX-001-002.md) | brief Fire Bolt/Meteor ส่งแล้ว; artwork/asset approval ยังรอ |
| 20 | [DES-R004](DES-R004-teamA-field-bosses.md) | REQ-R002 ANSWERED · DESIGN APPROVED FOR ROADMAP เท่านั้น ไม่เพิ่มบอสใน Golden Scene |
| 21 | [TDD-teamA-open-questions-001](TDD-teamA-open-questions-001.md) | TDD §7 ข้อ 1–3 ANSWERED; OAR 9 engine HOLD |
| 22 | [BRIEF-RB-HERO-001](BRIEF-RB-HERO-001-turnaround.md) | หน้าตาถูกแทนด้วย DES-R005 · ใช้เฉพาะข้อกำหนดไฟล์ |
| 23 | [DES-R005](DES-R005-hero-flame-nomad.md) | 🔒 ฮีโร่ Flame Nomad 03 เจ้าของเลือก 2026-12-12 |
| 24 | [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md) | **Research Candidate** (RC-001) · โรงงานผลิต Sprite + แผน Pilot · ยังไม่อนุมัติ |

## Owner decisions — รายการกลาง (อัปเดตโดย PM 2026-12-11)
VERIFIED: เจ้าของตอบ "อนุมัติตามข้อเสนอ" ต่อ [Owner Approval Board ใน report §18](REBORN-001-002-REPORT.md) เมื่อ 2026-12-11 · อนุมัติเท่ากับคอลัมน์ "ข้อเสนอ PM" ตามขอบเขตที่เขียนไว้ ไม่กว้างกว่านั้น

| OAR | เรื่อง | สถานะ |
|---|---|---|
| 2 | Legacy backup | **อนุมัติ (ก)+(ข)** และทำเสร็จแล้ว · Backup Gate: **PASS** restore แยก (refs 186/186, worktree 46/46) · QA ของ Codex: PASS WITH NOTES · สำรอง `tools/qa/out` เพิ่ม 42/42 · (ค) push lane ยังรอเจ้าของดู manifest |
| 3 | ติดตั้ง PixiJS เฉพาะ spike | **อนุมัติ** หลัง R3-T01 เสร็จ ในพื้นที่ spike เท่านั้น |
| 4 | เครื่องร้อน/ไฟดับ | **ยืนยันแล้ว 2026-12-11** (เจ้าของ: "แก้แล้ว เสถียร") · Blender, render และ benchmark ทำได้ แต่ต้องผ่าน heavylock ทีละงาน |
| 5 | REBORN rules/docs + ADR-030+ | **อนุมัติ** |
| 6 | Agent changes | **อนุมัติแค่ (ก)** แก้ทะเบียนให้ตรงไฟล์ (ทำแล้ว) · (ข)–(ง) รอผล pilot |
| 7 | Commit / push เอกสาร REBORN | บันทึก OAR เดิมถูกจำกัดด้วยคำสั่งเจ้าของปัจจุบัน: ห้าม commit/push/merge/deploy งานนี้; git read-only |
| 8 | Paid tools | HOLD |
| 9 | Final engine | HOLD จนมีผล spike |
| 10 | Reserved Visual Language เฉพาะ REBORN | **อนุมัติ** ([ADR-031](DECISION_LOG.md)) พร้อมเงื่อนไขว่าวงเตือนต้องผ่านการตรวจทั้งภาพสีและภาพขาวดำ · Gen-1 ใช้กฎสีเดิม |
| 11 | New repository | HOLD (ใช้โฟลเดอร์ `reborn/` บน branch `reborn/main`) |
| 12 | Pilot และการผลิต | **อนุมัติเฉพาะ** spike R3-S01 บน sample 16×16 ม. และ Hero Pilot R3-C01 Gate 1 หลังได้ turnaround · Codex 5 ชม. รวม ≤ 50 · ไม่รวมแอนิเมชันจำนวนมากหรือแผนที่เต็ม |
| 13 | AI-generated VFX เป็น production asset ของ REBORN ([ADR-035](DECISION_LOG.md)) | **อนุมัติเฉพาะ Pilot RB-VFX-001/002** (เจ้าของ 2026-12-12) · asset จริงยังต้อง APPROVED รายชิ้น · สกิลอื่นขอใหม่หลัง Pilot Gate |
| 14 | Sprite Pilot: Flame Nomad G0–G1 (RC-001, [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md)) | **อนุมัติ G0–G1 เท่านั้น** (เจ้าของ 2026-12-12) · G0 ล็อกสัดส่วน + G1 เทียบสองวิธี 8 เฟรม × 2 ทิศ · G2 ขออนุมัติแยกหลังเห็นผล G1 |

Team A decision: C1–C6, Art Bible v1, VFX briefs และ hero design brief ส่งแล้ว; turnaround images ยังรอ; OWNER-start implementation/asset รายชิ้น/engine ยังรอ; ไม่มี device PASS

## ใบขอออกแบบ REBORN
- [REQ-R001](REQ-R001-genre-reference-features.md): ระบบ/UX จากเกมอ้างอิงแนวเดียวกันที่เจ้าของส่งมา 2026-12-11 · ANSWERED → DES-R001
- [DES-R001](DES-R001-teamA-progression-equipment.md): มติทีม A ต่อ REQ-R001 · APPROVED FOR ROADMAP (backlog R5–R17) · ไม่ใช่ production
- [REQ-R002](REQ-R002-boss-spawn-and-rewards.md): ANSWERED → [DES-R004](DES-R004-teamA-field-bosses.md), roadmap only ไม่อนุมัติ production/เพิ่มบอสใน Golden Scene
- [DES-R002](DES-R002-teamA-vfx-standard.md): มติ Master 2D VFX Standard → [VFX_STANDARD](VFX_STANDARD.md); DES-R003 แทนเฉพาะ TA8 Fire Bolt components และ QA12 FPS gate พร้อม revisions อื่นในเอกสารใช้งาน
- [REQ-R003](REQ-R003-hero-turnaround-spec.md): ANSWERED → [DES-R005](DES-R005-hero-flame-nomad.md) (เจ้าของเลือกดีไซน์ 2026-12-12) · ไฟล์ 4 ทิศกำลังทำ
