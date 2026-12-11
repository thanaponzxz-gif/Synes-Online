# DECISION_LOG — proposed ADR-030+
Status: ADR-030–033 ACCEPTED 2026-12-11 (PM update after owner approval)
Owner agent: doc-keeper; producer-pm รับรอง; owner อนุมัติ
Date: 2026-12-11
Sources: [ADR เดิม](../DECISIONS.md), [Team A](REVIEW-teamA-REBORN-001.md), [report §13/18](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1

VERIFIED: อ่านหัวข้อ `## ADR-*` ใน `docs/DECISIONS.md` เมื่อ 2026-12-11 ได้ ADR-001–029; **ADR-029 เป็นเลขสุดท้ายใน log เดิม** ไม่พบ ADR-030 ในไฟล์นั้น
VERIFIED: ใน `docs/reborn/` ต้นทางมี report และ REVIEW เท่านั้น ณ ตรวจครั้งนี้; ADR ต่อไปเป็นข้อเสนอ ยังไม่ใช่ accepted ADR
VERIFIED: **Owner approved OAR 5** ตามบรีฟ R3-K01 (2026-12-11): ใช้เลข ADR-030+; ไม่เท่ากับอนุมัติเนื้อหา ADR-031 หรือ engine
PROPOSED: PM ตรวจเลขอีกครั้งก่อนคัดลอก/รับเข้า repo เพื่อกันชนงานอื่น; ไม่ renumber หรือ rewrite ประวัติเดิม

## ADR-030 — REBORN pivot + scope
Status: **ACCEPTED** 2026-12-11 (owner REBORN-001/002 + OAR 5) · Generation: REBORN · Owner agent: doc-keeper + producer-pm
- PROPOSED: กำหนด generation ใหม่ full 2D/2D-first MMORPG; [Constitution](PROJECT_CONSTITUTION.md) และ [GDD](MASTER_GDD.md) เป็น context ใหม่ที่รอตรวจ
- VERIFIED: OAR 5 อนุมัติ rules/docs/เลข ADR ตามบรีฟ; authority ของ owner และทีม A คงเดิม
- Team A decision (REBORN-REVIEW-001): [REVIEW §2/3/6](REVIEW-teamA-REBORN-001.md) ให้คง sim/replay และทำ sample ก่อนขยาย
- Related: [ADR-001/002/007/020/029 เดิม](../DECISIONS.md); เปลี่ยนขอบเขตการอ้างกฎ 3D เฉพาะ generation ใหม่ ไม่แก้ข้อความเก่า
- OAR 9 final engine ยัง **HOLD**; OAR 12 อนุมัติเฉพาะ spike 16×16 ม. + Hero Pilot Gate 1 (2026-12-11); ไม่มี engine ถูกเลือกโดย ADR นี้

## ADR-031 — Reserved Visual Language (C1)
Status: **ACCEPTED เฉพาะ REBORN** 2026-12-11 (Team A C1 + owner OAR 10) · Generation: REBORN · Owner agent: concept-prompt-artist + lighting-color-artist
- Team A decision (REBORN-REVIEW-001): [C1](ART_BIBLE.md#c1-ไฟและวงเตือน) คงไฟส้ม/แดง/เหลือง/ทอง; แยก telegraph ด้วยรูปทรง เส้นขอบ ลาย จังหวะ ชั้นภาพ
- Team A decision (REBORN-REVIEW-001): telegraph เหนือ World VFX, ไม่ถูก mask/grade, ตรวจภาพสีและขาวดำ
- **Owner approved OAR 10 (2026-12-11)** เฉพาะ REBORN โดยมีเงื่อนไขว่าวงเตือนต้องผ่านการตรวจทั้งภาพสีและภาพขาวดำ · Gen-1 คงกฎสีเดิม
- Related: [Gen-1 reserved colors / ADR-005](../DECISIONS.md), [context §2](../PROJECT_SYNES.md); เสนอ supersession เฉพาะ REBORN หลัง owner อนุมัติ; Gen-1 คงเดิม
- NOT TESTED: ยังไม่มีหลักฐาน motion/color/grayscale QA ของ REBORN

## ADR-032 — camera C6
Status: **ACCEPTED** 2026-12-11 (Team A C6 · เป็นค่าตั้งต้นทดลอง) · Generation: REBORN · Owner agent: camera-feel-designer + tech-architect
- Team A decision (REBORN-REVIEW-001): [C6](ART_BIBLE.md#c6-กล้อง): q=0.65, v=0.76, Fixed, Wide 1.0×/Close 1.5×, Foot anchor, Danger-fit, Portrait adaptive framing เป็นค่าทดลอง
- Team A decision (REBORN-REVIEW-001): ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ภาพ
- Related: [REVIEW §1/2](REVIEW-teamA-REBORN-001.md), [ADR-002 เดิม](../DECISIONS.md), [TDD owner](TECHNICAL_DESIGN.md)
- PROPOSED: รอ R3-T01 วาง adapter; NOT TESTED: framing/occlusion/device QA; ค่าทดลองไม่ใช่ค่าที่ผ่าน gate แล้ว

## ADR-033 — Golden Scene sample 16×16 ม. first
Status: **ACCEPTED** 2026-12-11 (Team A REVIEW §6) · Generation: REBORN · Owner agent: producer-pm + level-designer
- Team A decision (REBORN-REVIEW-001): [REVIEW §6](REVIEW-teamA-REBORN-001.md) เริ่ม sample 16×16 ม. ก่อน 48×40 ม.; scope ตาม [Roadmap](MASTER_ROADMAP.md)
- Team A decision (REBORN-REVIEW-001): ตรวจต้นแบบก่อนขยาย; ห้ามเพิ่มเมือง/คลาสใหม่/MMORPG ทั้งหมดก่อน Gate
- Related: [report §12/15](REBORN-001-002-REPORT.md), [legacy proof scope ADR-020](../DECISIONS.md)
- Owner: OAR 3 และ OAR 12 (เฉพาะ spike + Pilot Gate 1) อนุมัติ 2026-12-11 · **OAR 4 ยืนยันแล้ว** (เจ้าของ 2026-12-11: "แก้แล้ว เสถียร") · Backup Gate **PASS** 2026-12-11 · ไม่ครอบคลุม full map/mass animation ([Task Registry](TASK_REGISTRY.md))
- NOT TESTED: sample, Golden Scene, Visual Gate และ Performance Gate
