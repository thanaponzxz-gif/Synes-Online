# KNOWLEDGE_BASE — REBORN source router
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper + tech-scout
Date: 2026-12-11
Sources: [playbook](../knowledge/AI_DEVELOPMENT_PLAYBOOK.md), [tools](../knowledge/TOOL_REGISTRY.md), [experiments](../knowledge/EXPERIMENT_RESULTS.md), [lessons](../knowledge/LESSONS_LEARNED.md), [report §13](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1

PROPOSED: router นี้ชี้แหล่งเดิมและขอบเขตการใช้ ไม่สร้างสำเนา knowledge/tool registry; ตรวจวันที่และ generation ก่อนนำไปใช้

| Class | แหล่งเดิม | Applicability / dependency / risk |
|---|---|---|
| REUSE | [AI development playbook](../knowledge/AI_DEVELOPMENT_PLAYBOOK.md) | evidence-first / experiment cycle; owner task scope มาก่อน; อย่าโหลดทั้งคลังทุกงาน |
| ADAPT | [Tool Registry](../knowledge/TOOL_REGISTRY.md) | ตรวจ runtime/สิทธิ์/engine ปัจจุบัน; headless/parallel advice เก่าอาจขัดข้อกำหนด R3 |
| ADAPT | [Experiment Results](../knowledge/EXPERIMENT_RESULTS.md) | ผลเดิมเป็น Gen-1; ต้องมี build/device/generation ก่อนสรุปใช้กับ REBORN |
| REUSE + ADAPT | [Lessons Learned เดิม](../knowledge/LESSONS_LEARNED.md) | หลัก evidence/quota/security ใช้ต่อ; ตัวเลข/3D technique ต้องตรวจ applicability |
| ARCHIVE | [DES-022](../design/DES-022-prismatic-fantasy-v2.md), [asset contract](../art/ASSET_CONTRACT.md) | ประวัติ Gen-1 ภาพ/3D budget; ไม่ใช่ active art rule ของ REBORN |
| ADAPT | [QA issues](../qa/KNOWN_ISSUES.md), [HUD QA](../qa/hud02/README.md) | เชื่อมบั๊ก/วิธีตรวจ; ไม่โอนผล PASS ไป renderer ใหม่ |
| REUSE + ADAPT | [ADR log](../DECISIONS.md) | อ่าน ADR-002/replay เป็นข้อจำกัดหลัก; renderer/asset/camera ผ่าน [Decision Log](DECISION_LOG.md) |

## Evidence card สำหรับความรู้ใหม่
PROPOSED: `ID | generation | claim/status | source/revision | observed date | applicability | dependencies | risk | next recheck | owner`
PROPOSED: เก็บผลทดลองใหม่เป็นหลักฐานแยก แล้วลิงก์เข้า card; ไม่เปลี่ยนผลเดิมเป็นผลใหม่หรือกล่าวว่า PASS จากการอ่าน
Team A decision (REBORN-REVIEW-001): ไม่สั่ง Astra ตรวจรายงานซ้ำทั้งฉบับ; ติดตามเฉพาะ Critical Findings ที่ยังเปิดจาก J6 ผ่าน [report §17](REBORN-001-002-REPORT.md)
NOT TESTED: ไม่มีการตรวจ runtime/tool availability, engine spike หรืออุปกรณ์ใน K01

## External Research References
| ID | Claim / status | Source / observed | Applicability | Risk / next recheck / owner |
|---|---|---|---|---|
| RB-EXT-001 | **Lantern Hearth: ผลิต Sprite จำนวนมากด้วย AI และ Codex** · ทุกตัวเลขเป็น **External Reference / Unverified**: งบ ~300,000 บาท (ภาพ ~80%), ~3 เดือน, 3 เครื่อง, ~3,000 ภาพ/วัน, 26 คลาส × 2 เพศ, 8 ทิศ, 6–8 เฟรม/ท่า/ทิศ, ~20,000 ภาพต่อชุด, มอน ~1,200, ไอคอน >15,000, รวม 100,000–200,000 ภาพ | ผู้พัฒนาเล่าในกลุ่ม Thai Game Developers Corner · เจ้าของส่งให้ 2026-12-12 · ค้นเว็บแล้วไม่พบแหล่งยืนยัน | ใช้ตั้งคำถามเรื่องกำลังผลิตและต้นทุน ไม่ใช้เป็นเป้าหมายหรือหลักฐาน · รายละเอียดและเลขคำนวณ: [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md) | ไม่ทราบ workflow จริง **ห้ามสรุปว่า Codex เจนทุกภาพโดยตรง** · ตรวจซ้ำเมื่อได้คำตอบจากผู้พัฒนา · PM |
| RB-INT-001 | **กำลังผลิตที่วัดได้ของเราเอง (MEASURED):** 34 ครั้งสร้างภาพ ใช้ 57 นาที และโควตา Codex รายสัปดาห์ +7 จุด (แพ็กเกจ Plus, เลขปัดเศษ) | งาน art-1 ถึง art-5 วันที่ 2026-12-12 | ประมาณ ~490 ครั้ง/สัปดาห์ถ้าไม่ใช้ทำงานอื่นเลย | วัดเพิ่มทุก batch · PM |
