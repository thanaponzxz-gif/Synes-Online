# QA อิสระ W2-G BossFX · รอบ 2 · 3f9d005

**Overall: FAIL · ข้อเสนอ integration: HOLD**

ผู้ตรวจ Codex · 2026-12-02 · branch `lane/boss-fx-v2` · commit `3f9d005cfcadbfa5ddcfe93400dbb953431e89d5` · ตรวจเฉพาะสี่ข้อที่มอบหมาย ไม่ใช่การตรวจรับเกณฑ์รอบแรกทั้งหมด

## ข้อเท็จจริง

| ข้อ | ผล | หลักฐานย่อ |
|---|---|---|
| 1 ส่วนต่างทั้งเฟรม | **PASS ตามงบส่วนเพิ่ม** | ทุกช่วง/ทุก tier สูงสุด +3 calls; Medium ≤ +6 และ +3 รวม Rendering V2 ที่จัดสรร +2 = +5 จาก shared +8 |
| 2 สีสงวน | **FAIL** | Low มี 7 pixel-samples ใหม่ นอก warning mask ใน 3 เฟรม; Medium/High 0 จากการเทียบในเฟรมเดียวกัน |
| 3 บอสหายที่ 0.45 s | **PASS** | ทุก tier เปิด/ปิด flag: root ยัง visible ที่ 0.449 s และ hidden ที่ 0.450 s |
| 4 regression | **REVIEW: ผลที่รันผ่านทั้งหมด แต่ย้าย raw ไม่สำเร็จ** | exclude docs 735/735, plain พร้อม raw 1,455/1,455, typecheck ผ่าน, lifecycle 20/20; plain หลังย้าย raw ยังไม่ได้รัน |

### วิธีตรวจและขอบเขต

ใช้ `docs/qa/w2-g-bossfx-qa/harness.mjs` ของ QA รอบแรกที่เก็บอยู่เดิม เพิ่ม instrumentation เฉพาะสำเนาชั่วคราว: counters ทุก tick, ตำแหน่ง pixel, clock/visibility และตัวอย่างชัยชนะรอบ 0.45 s ไม่แก้ `src/`, `tests/`, `tools/` หรือ harness เดิม Seed=11, viewport=844×390, DPR=1, qafreeze, `boss=old`, flag on/off แยกรันด้วย sim ticks ตรงกัน; HP/teleport/kill injection เหมือนรอบแรก

PC: ทดสอบด้วย headless Edge + ANGLE SwiftShader และ Playwright ที่ติดตั้งอยู่แล้ว ผลนี้ไม่วัด FPS/GPU จริง · Android: **ยังไม่ได้ทดสอบ** · iPhone/Safari: **ยังไม่ได้ทดสอบ** ไม่ตั้ง `SYNES_SEYRIN_DIR` ไม่ใช้ Blender ไม่ติดตั้งเครื่องมือ

Dev ใช้พอร์ต 5406; production build สร้างใน temporary directory แล้วรัน `server/index.ts` บน 8080 ซึ่งเริ่มสำเร็จ ไม่มี port collision ตรวจ lifecycle กับ built server หลังจบส่ง Ctrl-C ให้เฉพาะสอง session ที่ QA เริ่ม และตรวจ `netstat -ano` แล้วไม่เหลือ listener 5406/8080 Browser contexts ของ harness/lifecycle ปิดครบ

### 1. ต้นทุนทั้งเฟรม: on ลบ off ณ tick/เวลาเดียวกัน

ไม่ใช้การซ่อนสาม mesh แทน whole-frame delta เก็บ intro 57, stun 69, phase 42 tick ต่อ tier; victory 78 render steps ตั้งแต่ 0–2.5 s รวมจุดตรวจ 0, .05, .3, .449, .45, .450001, .466667, .6, .9, 1.3, 2.5 s และ telegraph P1/P2 ที่ ~50% warning ไม่มี synthetic overlap ในตาราง เพราะไม่มีคู่ flag-off จริง

ค่าด้านล่างเป็น max ของ **ส่วนต่างรายคู่** ไม่ใช่เอา peak ของสองรันมาลบกัน; max calls กับ max tris อาจอยู่คนละเฟรม คู่ dense samples มีจำนวนและ world ticks ตรงกันทุก tier

| tier | ช่วง | Δ calls max | Δ tris max |
|---|---|---:|---:|
| low | intro | +3 | +430 |
| low | stun | +3 | +316 |
| low | phase | +3 | +394 |
| low | telegraph P1 | +0 | +0 |
| low | telegraph P2 | +0 | +0 |
| low | victory | +3 | +508 |
| medium | intro | +3 | +1,006 |
| medium | stun | +3 | +726 |
| medium | phase | +3 | +866 |
| medium | telegraph P1 | +1 | +288 |
| medium | telegraph P2 | +1 | +288 |
| medium | victory | +3 | +1,388 |
| high | intro | +3 | +1,006 |
| high | stun | +3 | +726 |
| high | phase | +3 | +866 |
| high | telegraph P1 | +1 | +288 |
| high | telegraph P2 | +1 | +288 |
| high | victory | +3 | +1,388 |

ที่จุดภาพนิ่ง victory ทำซ้ำ +3/+3/+3 calls และ +486/+1,306/+1,306 tris ได้ตามผู้ผลิต แต่ sampling ถี่พบ tris สูงกว่า: Low +508 เช่น 1.0333 s; Medium/High +1,388 เช่น 2.1333 s ตัวเลขผู้ผลิตจึงเป็น max ของจุดที่ถ่าย ไม่ใช่ max ตลอดช่วง 0–2.5 s ยังต่ำกว่างบส่วนเพิ่ม Medium +60k tris ที่ใช้อ้างในรอบแรกมาก และไม่มีการเพิ่มเพดาน

เพดานเดิมยังคง Low ≤56 / Medium ≤60 ตาม ART_INTEGRATION_READINESS §7; peak ในเส้นทางบอสที่วัด off→on คือ 63→65 / 64→67 / 104→107 calls ข้อ 1 ผ่านเฉพาะงบส่วนเพิ่มที่เจ้าของระบุ **ไม่ใช่การรับรองว่า absolute frame budget ผ่าน** KPI-001/ข้อจำกัด baseline ที่เกินยังอยู่ ไม่ยกเพดานและไม่ใช้ inherited issue ลบความรับผิดชอบต่อส่วนเพิ่ม

### 2. สีสงวนบน framebuffer สุดท้าย

กฎ: hue ±15° รอบ #FF7A1A (25.6769°) / #FF3355 (350°), S≥0.6, V≥0.5 บน sRGB readback ไม่ใช้สี material ต้นทาง Telegraph mask มาจากเรนเดอร์ warning meshes จริงบนพื้นดำ ตัดเฉพาะ pixel ที่มีค่า RGB ไม่เป็นศูนย์ ไม่ใช้กรอบสี่เหลี่ยม ไม่รวม HUD/DOM

เทียบ A กับ Z ในเฟรมเดียวกัน: เรียก `qaFlagOff` ที่อ่าน source ตรวจแล้วเพื่อคืน meshes/sky/hemi/fog/backdrop/halo/emissive เป็นค่าของ View ชั่วคราว **inherited** = เข้า band ทั้ง A และ Z; **new** = เข้าเฉพาะ A; **removed** = เข้าเฉพาะ Z รายละเอียด on/off/removed และจำนวนจาก flag-off แยกรันอยู่ใน [round2.json](round2.json) ไม่เอาจำนวนรวม on ลบ off มาใช้แทน new

ลำดับ intro=3/9/17/26/39/57 ticks, stun=2/6/15/27/45/69 ticks, phase=1/5/11/18/27/42 ticks; victory ใช้ 11 เวลาตามข้อ 1 ตัวเลขทุกช่องเป็น per-frame ตามลำดับดังกล่าว

| tier | ช่วง | inherited นอก mask (px) | new นอก mask (px) |
|---|---|---|---|
| low | intro | 613/24/32/32/44/46 | 4/0/0/0/0/0 |
| low | stun | 91/90/89/89/89/89 | 0/0/0/0/0/0 |
| low | phase | 92/91/92/92/92/88 | 0/0/0/2/0/0 |
| low | telegraph P1 | 7 | 0 |
| low | telegraph P2 | 13 | 0 |
| low | victory | 405/2124/57/61/58/58/49/56/30/19/10 | 0/1/0/0/0/0/0/0/0/0/0 |
| medium | intro | 613/18/34/32/50/53 | 0/0/0/0/0/0 |
| medium | stun | 104/103/102/102/102/102 | 0/0/0/0/0/0 |
| medium | phase | 104/103/104/104/104/102 | 0/0/0/0/0/0 |
| medium | telegraph P1 | 12 | 0 |
| medium | telegraph P2 | 27 | 0 |
| medium | victory | 442/2229/47/56/53/53/52/57/31/18/8 | 0/0/0/0/0/0/0/0/0/0/0 |
| high | intro | 617/19/32/31/44/50 | 0/0/0/0/0/0 |
| high | stun | 104/102/102/103/103/103 | 0/0/0/0/0/0 |
| high | phase | 107/108/108/107/107/105 | 0/0/0/0/0/0 |
| high | telegraph P1 | 10 | 0 |
| high | telegraph P2 | 30 | 0 |
| high | victory | 456/2020/60/56/54/54/47/52/30/21/9 | 0/0/0/0/0/0/0/0/0/0/0 |

**รายชื่อพิกเซลใหม่ทั้งหมดในเฟรมเดียวกัน (พิกัด canvas เริ่มมุมซ้ายบน):**

| tier/ช่วง | ตำแหน่ง (x,y) | RGB off → on | ตำแหน่งในภาพ |
|---|---|---|---|
| Low intro tick3 (~0.10 s) | (200,226), (201,226), (202,226), (202,225) | (133,99,27) → (134,99,27) ทุกจุด | ฉากซ้ายใกล้ฐานโคม; ไม่ใช่ silhouette ผู้เล่น |
| Low phase tick18 (~0.60 s) | (794,214) | (120,64,16) → (142,82,50) | ลำต้นไม้ฝั่งขวา |
| Low phase tick18 (~0.60 s) | (795,214) | (120,64,16) → (141,81,48) | ลำต้นไม้ฝั่งขวาติดจุดก่อนหน้า |
| Low victory 0.05 s | (480,211) | (197,79,94) → (198,79,94) | บริเวณวง/เอฟเฟกต์สีชมพูเดิมด้านขวาผลึกกลาง; ไม่อยู่ใน warning mask |

4+2+1 = **7 pixel-samples**; ไม่ใช่พื้นที่ใหม่ที่คงอยู่พร้อมกัน 7 px เฟรมเดียว RGB ฝั่ง Z ของทั้งเจ็ดจุดตรงกับ flag-off แยกรันจริงด้วย จึงไม่ใช่แค่ข้อสรุปจาก helper Medium/High ไม่พบ new ในจุดภาพที่ตรวจ ทั้งนี้ไม่ใช่การสแกน HSV ทุก tick ตลอด timeline

Telegraph P2 นอก mask on/off ในรอบนี้เป็น **13/13, 27/27, 30/30**; ผู้ผลิตรายงาน 14/14, 28/28, 31/31 จึงทำซ้ำ count เป๊ะไม่ได้ แต่ new=0 และ on/off เท่ากันทุก tier เหมือนกัน

**ข้อจำกัดการเทียบคนละรัน:** เพิ่มการเทียบ PNG จริง on/off ทุกเฟรมที่ไม่มี telegraph mask พบ High victory 0.30 s มี 13 ตำแหน่งที่เข้า HSV เฉพาะภาพ on ขณะที่การตัด module ออกในเฟรมเดียวกันให้ new=0/inherited=60 ตำแหน่งคือ (333,196), (334,196), (489,206), (490,206), (441,224), (442,224), (454,237), (435,252), (436,252), (437,252), (434,253), (435,253), (436,253) เก็บ RGB ทั้งหมดใน JSON ตำแหน่งอนุภาคเดิมระหว่างสองรันยังไม่ identical จึงแยก 13 จุดนี้เป็น **cross-run REVIEW** ไม่อ้างว่า module สร้างสีใหม่ทั้งหมด

Z กับ off แยกรันมีจำนวนต่างกันที่ victory .30 s ของ Medium 99 vs83 และ High 90 vs88; inherited/new ในตารางใช้การเทียบในเฟรมเดียวกันเพื่อแยกสีที่เพิ่มโดย module ส่วนการเทียบ PNG แยกรันไม่มี new เพิ่มใน Medium และมี 13 จุดดังกล่าวใน High การที่สีเดิมเปลี่ยนตำแหน่งยังไม่พิสูจน์ causal identity ของทุก pixel ผล zero-new จึงรับรองเฉพาะการเทียบในเฟรมเดียวกันและจุดภาพที่ตรวจ

ตามกฎไม่มี tolerance จำนวน pixel สำหรับสีสงวน แม้บางจุดต่างเพียง 1 ระดับ RGB ก็ยังข้าม threshold จริง **Low จึง FAIL ไม่ยกเว้นเป็น PASS/REVIEW เพียงเพราะมีน้อย** จุดฉาก/วงสีเดิมที่ inherited ยังไม่ใช่ข้อผิดใหม่ทั้งหมดของ W2-G

### 3. อายุการแสดงโมเดลบอส

อ่าน `view.actorDeathT(boss.id)` และ `view.actorNode(boss.id).parent.visible` จากฉากที่ render จริง ไม่อนุมานจาก calls อย่างเดียว ทุก tier/ทั้งสอง flag: deathT=.449 → visible=true; deathT=.450 → visible=false; หลังจากนั้นจน 2.5 s ยัง false แสง shard ที่เหลือไม่ได้ทำให้ boss root กลับมา visible ข้ออ้าง hide ที่ .45 s ทำซ้ำได้

### 4. Regression และ raw preservation

- `npm test -- --exclude "docs/**"`: exit0, **41 files / 735 tests ผ่าน**
- `npm run typecheck`: exit0
- production build: ผ่าน; มี Vite chunk-size warning เดิม ไม่ใช่ test failure
- `node tools/qa/lifecycle.mjs http://127.0.0.1:8080`: exit0, **20/20 ผ่าน** ใช้ flag-off ตามผู้ผลิต ไม่ใช่ lifecycle เปิด BossFX ครบ 20 กรณี
- `npm test` โดย raw ยังอยู่: exit0, **81 files / 1,455 tests ผ่าน** รวมสำเนา baseline ใน raw จึงไม่ใช่ 1,455 test ของ source ปัจจุบันทั้งหมด ข้ออ้างว่า plain ต้อง exclude จึงจะผ่าน **ไม่เกิดขึ้นในรอบนี้**
- การย้าย raw ทั้งไป temporary directory และไปพื้นที่ชั่วคราวใต้ node_modules ถูก `Move-Item: Access to the path ...raw is denied` ไม่มีการลบ/แก้ ACL/ขอสิทธิ์เพิ่ม จึง **ยังไม่ได้รัน plain ในสภาพ raw ย้ายออกแล้ว** และไม่อ้างว่าผ่านเงื่อนไขนั้น
- raw คงอยู่ที่เดิมทั้ง **2,198 files**; ตรวจชื่อ/ขนาด/SHA256 ก่อนและหลังตรงกันทั้งหมด ไม่มีสิ่งที่ต้องย้ายคืนเพราะไม่มีการย้ายสำเร็จ ไฟล์รายงานรอบแรกและหลักฐานเดิมไม่ถูกเขียนทับ

### หลักฐานและการปิดงาน

สรุป per-frame/dense maxima, pixel coordinates/RGB และ SHA256 ของ stats/log/harness อยู่ใน [round2.json](round2.json) หลักฐานชั่วคราวที่เก็บไว้โดยไม่ลบอยู่ `%USERPROFILE%/AppData/Local/Temp/synes-bossfx-round2-3f9d005/`: audit/*.json + *-canvas.png, harness.mjs, prepare.cjs, crossrun.cjs, crossrun.json, test-exclude.txt, test-plain-with-raw.txt, typecheck.txt, build.txt, lifecycle.txt, raw-before.txt, raw-integrity.json ไม่เขียน user path จริงลงรายงาน

เพิ่มเฉพาะ `round2.md` และ `round2.json` ในโฟลเดอร์ QA; ไฟล์ untracked `commit-message.txt` มีอยู่ก่อนรอบนี้ ไม่แก้ source/tests/tools ไม่ commit/push/merge/deploy ไม่หยุด process ของผู้อื่น

## ข้อเสนอ

**HOLD integration** ให้ PM ส่ง Low reserved-colour pixels ที่ระบุพิกัดกลับผู้ผลิต/ทีม A และจัดการข้อจำกัดการย้าย raw เพื่อปิดขั้นตรวจที่ค้างก่อนรับงาน ความคืบหน้าเรื่อง calls และเวลาซ่อนบอสผ่านแล้ว ไม่ต้องขยายขอบเขตตรวจออกไปจากสี่ข้อนี้

## สิ่งที่ยังไม่ทราบ / บทเรียน

Android/iPhone จริง, Safari, FPS/GPU/thermal และ Rendering V2 รวมจริง: **ยังไม่ได้ทดสอบ**; ไม่ตรวจซ้ำ identity/layout/flicker/provenance/restart นอกสี่ข้อที่มอบหมาย บทเรียน: max ของภาพนิ่งไม่เท่ากับ max ตลอด timeline และผล plain test ต้องรายงานจำนวน suite ที่ raw ทำให้ถูกเก็บเพิ่ม ไม่อนุมานว่าการเก็บซ้ำจะทำให้ test fail เสมอ
