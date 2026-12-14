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

## บทเรียน 2026-12-12 (MEASURED จากงานจริง)
| ID | สาเหตุ / สิ่งที่พบ | สิ่งที่ทำต่อไป |
|---|---|---|
| RB-L005 | ภาพ AI แต่ละมุมดูเป็นตัวเดียวกัน แต่ลายหมวก ความยาวตัว ตะเกียง และข้างของพลาสเตอร์ยังเพี้ยน (art-2, art-3) · ครบ 8 ทิศแล้วความสูงหัวคลาดสูงสุด 7.6% (art-5) | ใช้เป็น reference ได้ ไม่ใช้เป็นเฟรมแอนิเมชันโดยตรง · วัดสัดส่วนทุกทิศก่อนรับเป็น master (เกณฑ์เสนอ ±2%) |
| RB-L006 | sandbox ของ Codex เขียนไฟล์ล็อกเครื่องไม่ได้ | Codex รันได้แค่ tsc/vitest เบา ๆ · PM รัน build ผ่าน heavylock |
| RB-L007 | ตัวคุมคิวอ่านเปอร์เซ็นต์โควตาเก่าหลังรีเซ็ต และเข้าใจผิดว่าโควตาหมดเมื่อ log มีข้อความของสคริปต์เอง | เทียบเวลา `resets_at` ก่อนเชื่อเลข · จับข้อความ error เฉพาะบรรทัดจริง |
| RB-L008 | Pixi init บน WebGL context ที่หายแล้ววนไม่จบ ทำให้หน้าค้าง | ตรวจ `isContextLost()` ก่อนสร้าง renderer และไม่ทำ context หายตอน dispose |
| RB-L012 | ชุด AI ในสนามซ้อมคืน 12-13 แสดงฮีโร่สูงแค่ 63% ของที่ควรและเบลอ เพราะตัวแพ็กย่อ 256/1024 แต่บอกความสูง 256 ทั้งที่หมวกถึงพื้นคือ 700 px · เจ้าของตอบ "ยังก่อน" หลังเห็นชุดนี้ | วัดความสูงหมวกถึงเท้าจากภาพจริงทุกชุดก่อนให้เจ้าของลอง (`size.mjs`) ไม่เชื่อค่าในไฟล์ |
| RB-L011 | คลิปเทียบสามวิธีชุดแรกไม่ยุติธรรม: รองเท้า M1 หายเพราะค่า NaN และภาพ M3 ถูกย่อจากภาพที่ผิดปกติภาพเดียว ทำให้สรุปผิดว่า AI ผ่าน 0/36 | ให้ QA อิสระตรวจตัวเปรียบเทียบก่อนส่งเจ้าของ · ตรวจ NaN และใช้ค่ากลางของทั้งชุด ไม่ใช้ภาพเดียว |
| RB-L010 | ท่า Gen-1 แข็งเพราะสะโพกไม่ถ่ายน้ำหนักข้าง, เท้าไถล, ตัดช่วงเตรียม/ตามแรง, ผ้าและหมวกแข็ง · event ตรง tick ไม่ได้แปลว่าท่าดี | ตรวจ "คลิป + ตัวที่ scale แล้ว + clock ที่เล่นจริง + ความเร็วจริง" พร้อมกัน และให้ทีม A ให้คะแนนจากภาพเคลื่อนไหว (ADR-036) |
| RB-L009 | เจ้าของต้องถือแพ็กไปมาให้ทีม A | PM ส่งงานให้ทีม A ผ่าน Codex เอง ถามเจ้าของเฉพาะเรื่องที่ต้องเป็นเจ้าของ |
