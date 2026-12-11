# PROJECT_CONSTITUTION — REBORN
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper + producer-pm; owner รับรอง
Date: 2026-12-11
Sources: [entry Claude](../../CLAUDE.md), [entry agents](../../AGENTS.md), [Gen-1 context](../PROJECT_SYNES.md), [ADR เดิม](../DECISIONS.md), [Team A](REVIEW-teamA-REBORN-001.md), [report §13/18](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1 · Related: [router](README.md)

## ขอบเขตและ authority
- VERIFIED: **OAR 5 owner approved 2026-12-11** ตามบรีฟ: สร้างชุดเอกสาร/ปรับ entry และใช้ ADR-030+; ชุดนี้ยังเป็นร่างให้ PM ตรวจ
- PROPOSED: REBORN เป็น generation ใหม่ full 2D / 2D-first hybrid MMORPG บน mobile browser; เก็บ Gen-1 (3D) และ replay เดิมเป็นประวัติ
- Team A decision (REBORN-REVIEW-001): Living Illustrated Fantasy และ [Art Bible v1/C1–C6](ART_BIBLE.md) เป็น design input; ทีม B ผลิตตามบรีฟและส่งผลกลับตรวจ
- PROPOSED: Owner อนุมัติขั้นสุดท้าย; มติทีม A ไม่ใช่ owner approval; design ที่ขาดหรือเปลี่ยนระหว่างทำ = Team A decision
- PROPOSED: แยกจาก TERRAVIA; สร้าง identity/ตัวละคร/มอน/ภาพต้นฉบับ ไม่คัดลอกเกมอื่น; ตรวจข้อกำหนดเดิมผ่านลิงก์ sources

## สิ่งที่ใช้ต่อ / สิ่งที่ต้องแยก generation
| Class | ใช้กับ REBORN | หลักฐาน / dependency / risk |
|---|---|---|
| REUSE | deterministic sim / authority boundary | [ADR เดิม: ADR-002](../DECISIONS.md); Team A คง 30 Hz; renderer ห้ามรั่วเข้า sim |
| ADAPT | server / map / ruleset integration | [report §7](REBORN-001-002-REPORT.md); รอ R3-T01; ห้ามถือ server พร้อม MMO แล้ว |
| ADAPT | asset intake / license / approval | [pipeline เดิม](../ASSET_PIPELINE.md); ต้องเพิ่ม sprite metadata; สิทธิ์ใช้เกมไม่เท่ากับแจก raw |
| ARCHIVE | กฎภาพ/engine/ค่าจูนเฉพาะ Gen-1 (3D) | [Gen-1 context](../PROJECT_SYNES.md), [ADR เดิม](../DECISIONS.md); อ้างเพื่อเทียบ ไม่คัดหรือย้ายประวัติ |

Team A decision (REBORN-REVIEW-001): ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ภาพ; คง replay compatibility ของ Gen-1
PROPOSED: ใช้ข้อกำหนด sim/security เดิมผ่าน [ADR-002 และ shared rules](../DECISIONS.md) และ [entry](../../CLAUDE.md); TDD ต้องแสดง boundary และการรักษา replay ก่อนลงโค้ด

## สีและ gate
- Team A decision (REBORN-REVIEW-001): C1 เสนอ Reserved Visual Language; **Owner approved OAR 10 (2026-12-11)** แทนกฎสีเฉพาะ REBORN ([ADR-031](DECISION_LOG.md)); Gen-1 ใช้กฎสีเดิม
- Team A decision (REBORN-REVIEW-001): เริ่ม sample **16×16 ม.** ก่อน; ขยาย 48×40 ม. หลังตรวจต้นแบบ; เมือง/คลาสใหม่/MMORPG ทั้งหมดรอ Visual และ Performance Gate
- VERIFIED: OAR 5 ไม่ครอบคลุม install, pilot production, paid tools, commit/push/merge/deploy หรือ final engine; ดู [รายการกลาง](README.md)
- PROPOSED: ไม่มี personal data, secret, absolute local paths หรือ reference images ใน public repo; asset ภายนอกอ้าง `<asset-store>/...` พร้อม ID/hash
- PROPOSED: รักษางานเก่าก่อนดำเนิน migration; PM ต้องยืนยัน Backup Gate จาก restore จริง ไม่ใช้เพียง checksum

## การบันทึกและการทำงาน
- PROPOSED: แยก VERIFIED / PROPOSED / UNVERIFIED / BLOCKED / NOT TESTED; legacy ใช้ REUSE / ADAPT / REBUILD / ARCHIVE พร้อมลิงก์และ dependency/risk
- PROPOSED: ตัดสินใหม่ลง [Decision Log](DECISION_LOG.md); ไม่แก้ ADR เก่าให้ดูเสมือนอนุมัติใหม่
- VERIFIED: งาน R3 Codex ทำทีละงานและห้ามแตก subagent ตามบรีฟ/รายงาน; quota budget ไม่ใช่ยอดโควตาคงเหลือ
- PROPOSED: โหลด context ผ่าน router แล้วอ่านเฉพาะงาน; สถานะอยู่ [Current Status](CURRENT_STATUS.md), สัญญางานอยู่ [Task Registry](TASK_REGISTRY.md)
