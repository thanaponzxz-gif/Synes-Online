# QA: ด่าน 2 หิมะ · S6 คุกน้ำแข็ง + มอนเพิ่ม (2026-12-04, สาย frost-s6)

**เครื่อง:** PC ของเจ้าของ · Edge/Chromium + SwiftShader (GPU ซอฟต์แวร์) · 844×390 · **ไม่ใช่มือถือ** · Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ
**บิลด์:** "after" = `C:/SYNES_ASSETS/playable/daily-2026-12-04-frost-s6` (จาก `4ca842c`, `perf/built-from.txt`) · "main" = บิลด์ของ `main` `39b3355` ด้วยคำสั่งเดียวกัน (`SYNES_SEYRIN_PUBLIC=1`, `SYNES_SEYRIN_DIR=…/public-build-source`)
**สคริปต์:** `tools/qa/frost-s6-shots.mjs` (ภาพ S6 + มอน, และโหมด `same` เทียบพิกเซลด่านอื่น) · `tools/qa/perf-stage1.mjs` + `tools/qa/tri-breakdown.mjs` กับ `PERF_Q='&stage=2'`

## ภาพ (Low + Medium)
| ไฟล์ | อะไร |
|---|---|
| `s6a-leap-*` | ผู้เล่นอยู่ใกล้: บอสกระโดดถอยก่อน (ยังไม่มีวงเตือน) |
| `s6b-walls-*` | กำแพงขึ้นรอบผู้เล่น วงแดงข้างใน ช่องออก 2 ช่องมีผลึก lumen + เครื่องหมายบนพื้น |
| `s6c-warning-*` | วงเตือน 70% |
| `s6d-burst-*` | ระเบิดคลื่นเย็น (ผู้เล่น QA ยืนนิ่งจึงโดน 26) · เศษกำแพงตกลงพื้น |
| `s6e-cover-*` | หลังระเบิด บอสยิง S2 · ผู้เล่น QA ยืนหลังเศษกำแพง (มองจากบอส) |
| `s6f-lance-blocked-*` | หอกที่พุ่งหาผู้เล่นหยุดที่เศษกำแพง ไม่โดน |
| `s6g-exit-*` | อีกคุกหนึ่ง (บอสอยู่ไกล ไม่กระโดด) ผู้เล่น QA ยืนในช่องออก = นอกวงแดง |
| `m1`…`m5` | มอนบนทะเลสาบ: 5 กลุ่ม 5 ชนิด (ดู `looks` ใน `report.json`) |

## ตัวเลข
**มอน (มุมกล้องเดียวกัน, เฟรมเดียวกัน):** draw calls เท่าเดิมทั้ง 10 ภาพ · triangles เท่าเดิมหรือลดลง (Low m4 68.0k → 63.5k, Medium m4 141.0k → 132.0k) · `perf/monsters-main-report.json` เทียบ `report.json`
**S6:** ตอนกำแพงขึ้น +2 draw calls (วงเตือน 1 + batch ผลึกของไฮมาร์ 1, Low 36 → 38, Medium 68 → 70) · ผลึก 48 ชิ้น (เพดาน Low 56, ไม่มีชิ้นที่ถูกตัด) · Medium ตอนระเบิดมีเส้นพื้น 32 สามเหลี่ยม
**เล่นทั้งด่านแบบเวลาจริงด้วยบอท (150 วิ, ชนะทั้ง 4 รอบ, error 0):**

| | main Low | after Low | main Medium | after Medium |
|---|---|---|---|---|
| draw calls (มัธยฐาน / สูงสุด) | 38 / 63 | 36 / 64 | 70 / 104 | 69 / 104 |
| triangles สูงสุด | 91.0k | 89.2k | 186.5k | 182.7k |
| geometries / textures / programs ที่เพิ่มระหว่างรัน | 44 / 6 / 17 | 44 / 6 / 17 | 45 / 21 / 18 | 45 / 21 / 18 |

(ตัวเลขเวลาเฟรมของ SwiftShader ไม่ใช่ของมือถือ จึงไม่ใช้ · ช่วง ~17 วินาทีท้ายของ after Medium รันพร้อมงานหนักของสายอื่น เพราะ lock หมดอายุระหว่างรอคิว: นับจำนวนได้ แต่เวลาไม่ควรใช้)
**tri-breakdown (`perf/tri-*.json`):** camp / meadow / clearing / arena draw calls เท่ากันทุกมุม ทั้ง Low และ Medium · triangles เท่ากันหรือลดลง

## ด่านอื่นไม่เปลี่ยน (โหมด `same`)
ด่าน 1 และ `?stage=windleaf` 6 มุม × Low/Medium: เทียบเฉพาะภาพ 3D (canvas), seed `Math.random` ของ renderer และหยุด frame loop ของเกมหลังเริ่มเล่น · ตัวควบคุม main กับ main (`perf/same-control.json`) และ main กับ after (`same/same.json`)
