# LESSONS_LEARNED — REBORN
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper; ผู้ทำ/QA เสนอหลักฐาน
Date: 2026-12-11
Sources: [legacy lessons](../knowledge/LESSONS_LEARNED.md), [legacy handoff](../HANDOFF.md), [HUD QA](../qa/hud02/README.md), [report §13/15/17](REBORN-001-002-REPORT.md), [Team A](REVIEW-teamA-REBORN-001.md)
Generation: REBORN · Revision: R3-K01 draft 1

PROPOSED: ไม่คัดลอกหรือเขียนบทเรียนเก่าใหม่; อ่าน [Lessons Learned เดิม](../knowledge/LESSONS_LEARNED.md) ผ่านลิงก์ตามความเกี่ยวข้อง

| Proposed ID | Cause / lesson ใหม่ของ migration | Action / applicability / evidence |
|---|---|---|
| RB-L001 | Approval ของเอกสารอาจถูกเข้าใจว่าอนุมัติ design change/production | PROPOSED: ผูก OAR ต่อ scope; OAR 5 แยก OAR 10/12; ใช้กับ REBORN ตาม [report §18](REBORN-001-002-REPORT.md) และบรีฟ K01 |
| RB-L002 | คำว่า sample/Golden Scene อาจทำให้ผลิตเต็มก่อนพิสูจน์ | PROPOSED: ลง 16×16-first ใน roadmap/tasks/ADR; ใช้กับ REBORN ตาม [Team A §6](REVIEW-teamA-REBORN-001.md) |
| RB-L003 | Relative links ใน staging ไม่มี legacy files ข้างเคียง | PROPOSED: ตรวจที่ตำแหน่ง repo ปลายทางโดย overlay ไฟล์ร่าง; ไม่คัด legacy มาแก้ลิงก์; ใช้กับ migration draft |
| RB-L004 | หมายเลข ADR ที่ว่างในงานหนึ่งอาจชนระหว่างรอตรวจ | PROPOSED: ตรวจ log ปัจจุบันก่อน PM รับเข้า; คง DRAFT และไม่แก้ ADR เก่า; ใช้กับ cross-generation log |

## Legacy applicability router
| Class | Source | Dependency / risk |
|---|---|---|
| REUSE | [lessons เดิม](../knowledge/LESSONS_LEARNED.md) / หมวด workflow, security, QA | ตรวจวันที่/หลักฐาน; ไม่อนุมานว่า software/device วันนี้เหมือนเดิม |
| ADAPT | [HUD QA](../qa/hud02/README.md), [handoff](../HANDOFF.md) | renderer/input ใหม่ต้องตรวจจริง; ผลเดิมเป็น historical evidence |
| ARCHIVE | [legacy design](../design/README.md) / tuning และ pipeline เฉพาะ 3D | อ่านเหตุผลเดิมผ่านลิงก์; อย่าใช้เป็นเกณฑ์ภาพ/ค่าประสิทธิภาพ REBORN อัตโนมัติ |

PROPOSED: lesson ใหม่ต้องมี `ID | cause | action | evidence | generation | applicability | owner | observed date`; IDs ข้างต้นเป็นข้อเสนอ ไม่ใช้เลข L เดิมซ้ำ
NOT TESTED: ไม่มีบทเรียนเชิง runtime/performance ใหม่จาก K01; ไม่เขียนว่าเครื่องหรือเกมผ่านจากการตรวจเอกสาร
