# Track F: ต้นแบบเสียง SFX v2 (ตัวเลือกให้ทีม A ตรวจ)

> ดีไซน์เสียงเป็นเรื่องของทีม A (ADR-007) ทุกอย่างในนี้คือ **ตัวเลือก** ไม่ใช่ดีไซน์สุดท้าย
> สร้างด้วย WebAudio ล้วน (oscillator, noise กรอง, FM, envelope, reverb จาก impulse ที่สร้างเอง) **ไม่มีไฟล์เสียงใด ๆ** ไม่ใช้ Kenney/Ovani/Vefects

## ทำอะไรไปแล้ว
- `src/exp/sfxV2Plan.ts` แผนเสียงแบบข้อมูลล้วน (pure, เทสต์ได้) แบ่งเฟสตาม VFX: anticipation → buildup → release → peak → impact → sustain → dissipation
- `src/exp/sfxV2.ts` เครื่องเล่น: bus ของ v2 (compressor + tanh clip) ต่อเข้า master เดิม (0.5), เพดาน 24 voice (เกินจะตัด voice ความสำคัญต่ำก่อนและ `console.warn`), `duck()` ลดเสียง v2 ชั่วคราวเมื่อบอสขึ้นวงเตือน
- `src/exp/sfxLab.ts` แล็บฟังเสียง + ปุ่ม timeline Meteor Storm
- `src/exp/sfxV2Analyze.ts` ตัววัดระดับ/WAV/FFT สำหรับหลักฐาน
- hook ใน `src/main.ts` (ทำงานเมื่อ `?sfx=v2` เท่านั้น; ปิดแฟลกแล้วเรียก `sfx.*` เดิมทุกอย่าง)
- เทสต์ `tests/sfxV2.test.ts` (12 เทสต์), สคริปต์หลักฐาน `tools/qa/sfxV2Render.mjs`, `tools/qa/sfxV2Live.mjs`

## วิธีเปิด
- แล็บฟังเสียง: `http://localhost:<port>/?sfxlab=1` (กดปุ่มใดก็ได้ครั้งแรกเพื่อปลดล็อกเสียง) มีปุ่ม "เทียบของเดิม" (warn / hit / perfect / skill เดิม)
- เล่นเกมด้วยเสียง v2: `?sfx=v2` (เช่น `?sfx=v2&start=boss&bot=1&botskills=1` เพื่อดูสกิลทั้ง 3)
- Meteor Storm เรียกจากโค้ดได้: `v2.meteor({ impacts: [1.0, 1.3, ...], variant: 'A'|'B'|'C', tail: 1.4 })` เวลา impact เป็นวินาทีนับจากเริ่ม sequence (impact แรกคือจุดจบของ buildup) จึงซิงก์กับภาพทั้ง 3 แบบของ lane P-AB ได้ทุกจำนวนครั้ง · ในแล็บใช้ช่อง impacts/เริ่ม/ช่วง
- สร้างหลักฐานใหม่: เปิด dev server แล้ว `node tools/qa/sfxV2Render.mjs http://127.0.0.1:5304` (ใช้ Playwright + Edge ตาม `tools/qa/pw.mjs`)
- ผูกกับเกม: swing/hit(คริ)/dodge/perfect/skill-start/skill-hit(สกิล 1-3)/tap ใช้ v2; **warn, hurt, roar, stun, gate, heal, victory, defeat ยังเป็นของเดิม** · อัลติเมตและ Meteor ยังไม่มี event ใน sim จึงฟังได้ในแล็บเท่านั้น

## ตารางเสียง (render offline บน PC แบบ headless: mono 22.05 kHz, master 0.5; peak เป็น dBFS หลัง master)
| เสียง | เฟสที่ใช้ | ความยาว (s) | peak dBFS | voice พร้อมกันสูงสุด | สถานะ |
|---|---|---|---|---|---|
| atk1 ตี 1 | anticipation › release › impact | 0.26 | -25.6 | 3 | PASS (ฟังแล้วยัง: NOT TESTED) |
| atk2 ตี 2 | anticipation › release › impact | 0.34 | -24.3 | 4 | PASS (เสียงยัง: NOT TESTED) |
| atk3 ตี 3 จบคอมโบ (หนักกว่า: thump + quint) | + sustain, peak | 0.66 | -18.6 | 7 | REVIEW (ดังกว่า warn) |
| crit1 / crit3 (ชั้น shimmer) | + peak, sustain | 0.58 / 0.66 | -22.3 / -18.2 | 7 / 11 | REVIEW |
| dodge (whoosh โปร่ง) | release › peak | 0.24 | -28.9 | 3 | PASS |
| perfect (glass bloom + time-slow) | release › peak › sustain › dissipation | 1.20 | -24.3 | 10 | PASS |
| skill1 Chime Burst (ระฆังเป็นกลุ่ม) | ครบ 7 เฟส | 1.28 | -20.3 | 15 | REVIEW |
| skill2 Crescent Cut (กวาดสว่าง) | anticipation › release › peak › impact › sustain › dissipation | 0.85 | -25.6 | 5 | PASS |
| skill3 Crystal Break (กระจกแตก: noise burst + partial สูง) | buildup › release › peak › impact › dissipation | 1.23 | -20.8 | 10 | REVIEW |
| meteorA Prismatic Rain (10 impact) | ครบ 7 เฟส | 5.55 | -22.6 | 9 | REVIEW |
| meteorB Crystal Starfall (14 impact) | ครบ 7 เฟส | 5.15 | -22.7 | 9 | REVIEW |
| meteorC Arcane Storm (7 impact) | ครบ 7 เฟส | 5.85 | -21.2 | 9 | REVIEW |
| ultimate (charge → คอร์ด → หางยาว ไม่มี noise เต็มย่าน) | ครบ 7 เฟส | 3.75 | -18.1 | 19 | REVIEW |
| ui tap / confirm / cancel | impact | 0.07 / 0.37 / 0.24 | -39.1 / -29.4 / -31.6 | 2-4 | PASS |

หมายเหตุสถานะ: PASS = เกณฑ์ที่วัดได้ผ่าน (peak ต่ำกว่า master 0.5 = -6 dBFS, voice ≤ 24, WAV ≤ 300 KB) · REVIEW = ผ่านเกณฑ์วัดแต่ต้องให้คนฟังและทีม A ตัดสิน (ทุกเสียงยังไม่มีมนุษย์ฟัง จึงเป็น NOT TESTED ในด้านความรู้สึก)
ไฟล์: `wav/<id>.wav`, `png/<id>.png` (waveform + spectrogram + แถบเฟส), `metrics.json` (peak, RMS, ความยาว, จำนวน voice/oscillator, ช่วงเวลาของแต่ละเฟส, ค่าของเสียงเดิมเพื่อเทียบ)

## ข้อเท็จจริง / ข้อเสนอ / สิ่งที่ยังไม่ทราบ
**ข้อเท็จจริง**
- peak สูงสุดของ v2 คือ -18.1 dBFS (ultimate) ต่ำกว่าเพดาน 0.5 (-6 dBFS) ชัดเจน เพราะ bus ต่อผ่าน tanh clip + master 0.5 เดิม และมี TRIM 0.5 ที่ bus ของ v2
- ค่า warn เดิม: peak -27.4 dBFS, RMS -44.6..-46.0 (เทียบ hit เดิม -25.1, perfect เดิม -19.2, skill เดิม -19.8) แปลว่า **warn เดิมเบากว่าเสียงผู้เล่นเดิมอยู่แล้ว** v2 ถูกลดให้เสียงทั่วไปอยู่ในระดับเสียงเดิมคู่เทียบ (atk1 -25.6 vs hit -25.1, perfect -24.3 vs -19.2, skill1 -20.3 vs -19.8) แต่ atk3/คริ/สกิล/อัลติเมต ยังดังกว่า warn โดยตัวเลข peak (warn เป็นโทนเดี่ยวช่วงกลาง ความเด่นจริงต้องฟังเอง)
- warn/telegraph ไม่ถูกแตะ และเมื่อบอสขึ้นวงเตือน v2 จะถูก duck ลง ~45% ราว 0.4 วินาที
- เกมจริงรัน `?sfx=v2` กับบอท 20 วินาทีในโหมดบอส: 47 การเล่น, 183 voice, ตัดเพราะเพดาน 0, ไม่มี error ในคอนโซล · ปิดแฟลก v2 ไม่ถูกโหลดเลย
- ไม่แตะ shared/, sim, server, hitbox, ดาเมจ, คูลดาวน์

**ข้อเสนอ (ให้ทีม A ตัดสิน)**
- ถ้าต้องการให้ warn เด่นขึ้นจริง ควรยกระดับ warn (เปลี่ยนเฉพาะเมื่อมี `?sfx=v2` ก่อน) แทนการลดเสียงผู้เล่นให้เบาลงอีก · ปุ่ม TRIM ในโค้ดจุดเดียว (`sfxV2.ts`)
- เลือกหนึ่งใน Meteor A/B/C ตามภาพที่ผ่าน (ปรับสเกล/จังหวะได้ที่ตัวแปรเดียว)
- ผูกอัลติเมตและ Meteor กับ event ของ sim เมื่อ sim มี event (ตอนนี้ไม่มี `ult`/`meteor` event)
- ถ้าชอบ ค่อยย้ายเป็นค่าเริ่มต้น และเขียนเสียงอื่น (heal, victory) ในสไตล์เดียวกัน

**ยังไม่ทราบ**
- ความรู้สึกจริงของเสียง (ยังไม่มีมนุษย์ฟัง) และความดังเทียบกับดนตรี/ลำโพงมือถือ
- ประสิทธิภาพ CPU บนมือถือ (ตัวเลขนี้มาจาก PC เท่านั้น; reverb แบบ Convolver 1.3 วินาทีอาจหนักบนเครื่องอ่อน)
- เสียงเตือนบอสเด่นพอเมื่อฟังรวมกับ v2 หรือไม่

## สถานะการทดสอบแยกอุปกรณ์
| อุปกรณ์ | สถานะ |
|---|---|
| Android | NOT TESTED |
| iPhone | NOT TESTED (Safari/WebKit มีข้อจำกัดเรื่อง AudioContext ต้อง gesture ปลดล็อก; ยังไม่ได้ลอง) |
| PC | รันจริง: vitest 732/732 ผ่าน (มี 12 เทสต์ใหม่ใน `tests/sfxV2.test.ts`), `tsc --noEmit` สะอาด, render offline ใน Edge headless, เล่นเกมบอท `?sfx=v2` ใน Edge headless 20 วินาที ผลของ PC/headless **ไม่ใช่ผลบนมือถือ** และ headless ไม่ได้ให้คนฟัง |
