# AGENT_REGISTRY — REBORN routing
Status: DRAFT (PROPOSED)
Owner agent: hr-agent-manager ใต้ producer-pm
Date: 2026-12-11
Sources: [ทะเบียนเดิม](../team/AGENT_REGISTRY.md), [ownership](../OWNERSHIP.md), [repo Claude roles](../../.claude/agents/), [repo Codex roles](../../.codex/agents/), [Team A §5](REVIEW-teamA-REBORN-001.md), [report §15/16/18](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1

PROPOSED: ทะเบียนนี้เป็น router ของบทบาท; roster และ model policy เดิมอ่านจาก sources ไม่คัดลอกทั้งชุด งาน active อ่าน [Task Registry](TASK_REGISTRY.md)

| บทบาท | Authority / งาน REBORN | หลักฐาน / สถานะ |
|---|---|---|
| Owner | อนุมัติขั้นสุดท้าย/asset/ขอบเขต OAR | VERIFIED: OAR 5 approved ตามบรีฟ; อื่นอ่าน [board กลาง](README.md) |
| ทีม A / ChatGPT | Design Authority, turnaround, visual review | Team A decision (REBORN-REVIEW-001); C1–C6 ส่งแล้ว |
| producer-pm / Claude | รับงาน/ประสาน/ตรวจรับ/คุม quota | VERIFIED: report §15 ใช้ Opus 5.5 xhigh |
| doc-keeper / Codex | ร่าง migration / ADR links | VERIFIED: R3-K01 กำหนด gpt-6.1-sol medium |
| tech-architect / Codex | TDD adapter/schema/replay | VERIFIED: R3-T01 กำหนด gpt-6.2-astra high |
| render-engineer / Codex | renderer spike | VERIFIED: R3-S01 กำหนด gpt-6.1-sol high; dependencies ยังรอ |
| concept-prompt-artist / Codex | Hero Pilot | VERIFIED: R3-C01 กำหนด gpt-6.1-sol high; รอ turnaround |
| QA / asset-inspector | ตรวจข้ามผู้ผลิตตาม task | PROPOSED: ไม่แต่งตั้งหรือเปิด agent ในงาน K01 |

## Governance / availability
- Team A decision (REBORN-REVIEW-001): คง agent เดิม; ห้าม Codex แตก subagent โดยไม่ได้รับอนุมัติ; งาน R3 นี้ทำทีละงาน
- Team A decision (REBORN-REVIEW-001): ตรวจทะเบียนกับไฟล์จริง; ไม่ให้ Astra ตรวจรายงานทั้งฉบับซ้ำ ให้ตรวจ Critical Findings ที่ยังเปิดเท่านั้น
- VERIFIED: owner อนุมัติ OAR 6 (ก) แก้ทะเบียนให้ตรงไฟล์ และ OAR 7 commit/push เอกสาร REBORN เมื่อ 2026-12-11 ([สถานะกลาง](README.md)) · OAR 6 (ข)–(ง) ยังไม่อนุมัติ
- Owner Approval Required — OAR 6: character-sprite-artist, การเปลี่ยนหน้าที่/สำเนา role; user role files เป็น local adapter ไม่ใส่ absolute paths ลง repo
- PROPOSED: mapping ต่อ role ใช้ `role ID | source revision | runtime model | effort | task override | capability | availability | verified date`; availability ปัจจุบัน UNVERIFIED
- VERIFIED (report/ทะเบียน): temporary allocation Codex 75% / Claude 25% จน Claude quota reset หรือเจ้าของสั่งใหม่; ห้ามสร้างงานเพื่อใช้ quota
- PROPOSED: ไม่ใช้ roster เพื่ออนุมานสิทธิ์ design, install, publish หรือ agent spawn; ตรวจ task contract และ OAR ทุกครั้ง
