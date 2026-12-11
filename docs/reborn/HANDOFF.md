# HANDOFF — R3-K01 draft migration
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper; task owner ส่งข้อมูลให้ producer-pm
Date: 2026-12-11
Sources: [legacy handoff](../HANDOFF.md), [ownership](../OWNERSHIP.md), [report §15](REBORN-001-002-REPORT.md), [Team A](REVIEW-teamA-REBORN-001.md)
Generation: REBORN · Revision: R3-K01 draft 1

| Field | Session handoff |
|---|---|
| Task / scope | VERIFIED: R3-K01 draft-only; อ่าน sources และ role briefs แบบ plain text; ทำคนเดียว |
| Outputs | PROPOSED: README + 14 docs; entry edits แยกส่ง PM ใน job output; ไม่มีการแก้ repo/history |
| Authority | VERIFIED: OAR 5 approved 2026-12-11 ตามบรีฟ; Team A decision (REBORN-REVIEW-001): C1–C6 / Art Bible v1 |
| Source identity | VERIFIED: source worktree HEAD `51d180f`; targeted git status ของ sources ไม่มีรายการเปลี่ยนแปลง; lane/deployed identity ยัง UNVERIFIED; PM ตรวจ revision อีกครั้งก่อนรับเข้า |
| Checks | VERIFIED: ผู้ผลิตตรวจ relative link targets 164 จุดแบบ overlay, exact old blocks 4 จุด, headers/line limits และสแกนพาธเครื่อง/ข้อมูลส่วนตัว ไม่พบปัญหาในการตรวจนี้; ไม่ใช่ independent QA |
| Runtime | NOT TESTED: build/test/server/render/Blender/benchmark และ PC/Android/iPhone |
| Pending owner decisions | อ่าน [รายการกลาง README](README.md): อนุมัติแล้ว OAR 2(ก)(ข)/3/5/6(ก)/7/10/12 · ยังไม่ยืนยัน OAR 4 · HOLD 8/9/11 |
| Blocker | OAR 4 (เครื่องเสถียร) ยังไม่ยืนยัน · Team A turnaround ยังรอ · TDD เป็นของ R3-T01 (คิวหลัง 02:45) |
| Owner actions | PROPOSED: พิจารณา OAR ที่เปิดตาม board ของ PM; ไม่ต้องอนุมัติ OAR 5 ซ้ำ |
| Rules | PROPOSED: ไม่คัด legacy, ไม่แก้ประวัติ, ไม่ย้ายภาพอ้างอิง/public personal data, ไม่เลือก engine เอง |
| Next step / model | PROPOSED: PM ตรวจร่างและ Backup Gate; independent document QA: Codex gpt-6.1-sol low; TDD: gpt-6.2-astra high หลัง dependency พร้อม |

PROPOSED: task status และ acceptance ใช้ [Task Registry](TASK_REGISTRY.md); current blockers ใช้ [Current Status](CURRENT_STATUS.md); ไม่ทำสำเนารายการ OAR ใน handoff ทุกครั้ง
PROPOSED: handoff ถัดไปเพิ่ม entry สั้นพร้อม `task | commit/build | changed files | evidence | unresolved | next owner/model`; ไม่เขียนทับผลหรือบทเรียน Gen-1
