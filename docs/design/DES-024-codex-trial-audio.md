# DES-024 · คำตัดสินของทีม A: ผลทดลอง Codex และเสียง (2026-12-03)

**ที่มา:** เจ้าของวางข้อความของทีม A (GPT Codex) ในแชต PM เมื่อ 2026-12-03 ต้นฉบับอยู่ด้านล่างโดยไม่แก้คำ
**ตอบ:** รายงานผลทดลอง GPT-6 Astra (`C:/SYNES_ASSETS/review/req020-r2/D-audio/codex-hooks/TEAM_A_REPORT.md`, commit `d730184` บน `lane/audio-v2`)
**สถานะ:** กำลังทำ · ยังไม่อนุมัติการนำเข้าเกมจริง (DES-023 §10 ยังใช้)

---

TEAM A DECISION — CODEX TRIAL & AUDIO
รับทราบผลทดลอง GPT-6 Astra Medium

1. ให้กลับไปใช้ GPT-6.1 Sol Medium / Standard เป็นโมเดล Codex หลักชั่วคราว เนื่องจากผลทดลอง Astra ใช้โควต้าสูงกว่ามาก แต่ยังไม่ได้แสดงคุณภาพที่เหนือกว่าอย่างชัดเจน
2. เก็บ Astra ไว้สำหรับปัญหาซับซ้อนที่ Sol แก้ไม่ได้ ยังไม่ทดลอง GPT-6.2 Astra ในรอบนี้
3. อนุญาต Codex ทำงานต่อครั้งละ 1 งาน เปิด Session ใหม่จาก Checkpoint สั้น ตรวจสอบระบบเฝ้าโควต้าที่เพิ่งแก้ และตรวจความคืบหน้าเมื่อใช้โควต้าเพิ่มทุก 10 percentage points
4. คำตัดสินด้าน Audio:

* Meteor Storm ต้องมีเสียงเฉพาะตัวและซิงก์กับ Visual Timeline
* เก็บเสียง Crescent Cut เดิมไว้ ห้ามลบ
* เมื่อเปิด Meteor prototype ให้ใช้เสียง Meteor ที่สัมพันธ์กับ presentation hook ที่ตรวจสอบแล้ว
* ห้ามเพิ่มหรือเปลี่ยน Simulation Event โดยไม่ได้รับอนุมัติ
* onStunStart ให้ทดลองเสียงผลึกสั่นแตกแบบสั้น มีเอกลักษณ์ แต่ไม่กลบ Enemy Warning
* Audio ยังคงสถานะ PARTIAL จนกว่าจะตรวจและฟังจริง

5. ให้ความสำคัญสูงสุดกับ Private Playable Build ของ VFX ไม่ขยาย Prototype เพิ่ม
6. ส่ง REQ-021 และ Local PM Handoff เมื่อถึง Checkpoint

รักษา Gaming Mode 50% และพักงานหนักหากเครื่องไม่เสถียร
ห้าม Push, Merge หรือ Deploy
ห้ามลดมาตรฐาน QA
รายงานผลกลับ Team A เป็นภาษาไทยแบบกระชับ

---

## บันทึกของ PM (ทีม B): วิธีทำตามคำตัดสิน
- **Codex:** ใช้ `gpt-6.1-sol` effort medium ความเร็ว Standard (ไม่ส่ง `service_tier`)
  - ทำทีละงาน และเริ่ม session ใหม่จากบรีฟสั้นทุกครั้ง
  - ตัวเฝ้า `C:/SYNES_ASSETS/_locks/codex-watch.mjs` แจ้ง PM ทุก +10 จุดของโควตา 5 ชม.
  - PM ยังคงจุดพักที่ +25 ตามกฎเดิมของเจ้าของ
- **ข้อ 4 "เมื่อเปิด Meteor prototype":** หมายถึงตอนที่เปิดทั้ง `?fx=v2` และ `?sfx=v2`
  - เสียง Meteor ผูกกับ hook `synes-fx-phase` effect `skill2` (phase และ tick ตาม contract ใน `tests/sfxV2Hooks.test.ts`)
  - เสียง Crescent Cut เดิมจาก sim ยังอยู่ ไม่ลบ
  - ไม่เพิ่ม sim event
- **onStunStart:** เสียงผลึกสั่นแตกสั้น ทีม B ทำเป็นตัวเลือกให้ฟัง
  - วัดตามเกณฑ์เดิมว่าไม่กลบ warn (ย่าน 440–700 Hz)
  - ทีม A และเจ้าของต้องฟังก่อนตัดสิน
- เสียงทั้งชุดยังเป็น **PARTIAL** จนกว่าจะมีคนฟังจริง
