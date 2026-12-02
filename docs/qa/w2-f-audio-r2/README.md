# REQ-020 รอบ 2 · งาน D: เสียง (SFX v2) ตาม DES-023 §4 (S1-S5) และ §9 ข้อ 5

> ดีไซน์เสียงยังเป็นของทีม A (ADR-007) ทุกอย่างในนี้เป็น **ตัวเลือกให้ฟัง** ใช้เฉพาะเมื่อ `?sfx=v2` · **ยังไม่มีมนุษย์ฟัง = NOT TESTED** (ตัวเลขทั้งหมดคือการวัดระดับ/สเปกตรัมจากการ render offline บน PC)
> ไม่แตะ `shared/` และ `server/` (`git diff e8322d8 -- shared server` ว่าง) · ไม่มี sim event ใหม่ · ไม่แตะ `src/main.ts` (ผูก hook ผ่านตัวเครื่องเสียงเอง)

## ทำอะไรไป
- **S1** ลดเสียงผู้เล่นที่แข่งกับ warn (`PLAYER_GAIN` ใน `sfxV2Plan.ts`): atk3 x0.4, crit1 x0.75, crit3 x0.35, skill1 x0.55, skill2 x0.9, skill3 x0.6, ultimate x0.45, meteor A/B x0.65, meteor C x0.55 (หาค่าด้วยการ bisect ให้ peak ลงที่ประมาณ -24.5 dBFS; ultimate -23; meteor/skill2 -26) **ไม่มีเสียงใดถูกยกให้ดังขึ้น** และ warn ไม่ถูกแตะ
  ตัวเลือกฟัง `?sfx=v2&warnmix=`: `0` ค่าเริ่มต้นใหม่ (เสียงผู้เล่นเบาลง + duck เดิม -5.19 dB/ค้างตลอด telegraph/คืน ~120 ms) · `1` + duck ลึก -9.1 dB · `2` = 1 + เจาะช่อง -8 dB ที่ 400 Hz (Q 0.7) ระหว่าง duck · `r1` = ระดับรอบ 1 (ไว้ฟังเทียบ)
- **S2** render ซ้อนจริงแบบ offline (44.1 kHz) warn เดิม + {atk3, crit3, skill1-3, ultimate, meteor A} x warn เบา/หนัก x 5 การตั้งค่า, วัดว่า warn เด่นแค่ไหนในย่านของมันเอง · ชุดฟัง WAV คู่ + คู่มือไทย (`kit/HOWTO_LISTEN_TH.md`)
- **S3** Meteor A เป็นค่าเริ่มต้น (`DEFAULT_METEOR_VARIANT`; `v2.meteor()` ไม่ระบุ variant = A; แล็บเลือก A เป็นค่าตั้งต้นและติดป้าย "หลัก") B/C ยังอยู่
- **S4** ฟัง `synes-fx-phase` (VFX v2) และ `synes-bossfx-hook` (boss) ใน `SfxV2` เอง (เฉพาะ `?sfx=v2`) · ทดสอบด้วย event สังเคราะห์ (เทสต์หน่วย + ปุ่มในแล็บ) เพราะ branch นี้ไม่มีตัวผลิต event
  - `effect:'ult'`: phase anticipation/buildup → เล่นส่วน charge · release/peak/impact → เล่นคอร์ด (แยกจาก `ultimatePlan('charge'|'climax')`) · กันซ้ำ 3 s
  - `effect:'meteor'|'storm'`: phase แรก (anticipation/buildup) → Meteor A (ใช้ `detail.impacts` ถ้ามี ไม่งั้น timeline มาตรฐาน 10 impact) · กันซ้ำ 4 s
  - boss `onIntroStart / onIntroPeak / onPhaseShift / onVictoryStart / onVictoryPeak` → เสียงชั่วคราว (`bossPlan`) · `onStunStart` ไม่ผูก เพราะ sim มี `sfx.stun()` อยู่แล้ว
  - effect อื่น (attackN, skill1-3, dodge, perfect) **ไม่ผูกโดยเจตนา** เพราะ sim ออกเสียงให้แล้ว (skill2 = Crescent Cut) ผูกซ้ำจะซ้อนกัน; ตารางชื่ออยู่ที่ `HOOK_EFFECTS` จุดเดียว PM ปรับได้ตอนรวม branch
- **S5** `&reverb=long|short|dry` (ค่าเริ่มต้น **long เหมือนเดิม** จนกว่าฟังแล้วตัดสิน) · แล็บสลับสดได้ · วัด CPU และระดับ
- **`tools/qa/av-record.mjs`**: Playwright GPU จริง (ไม่มี flag SwiftShader, `--autoplay-policy=no-user-gesture-required`) + init script ดัก `AudioNode.connect` ไปที่ destination ของทุก AudioContext ต่อเข้า MediaStreamDestination (เพิ่มอีกเส้น ไม่เปลี่ยนเสียงในเกม) รวมกับ `canvas.captureStream(30)` แล้ว MediaRecorder เป็น webm (VP9 + Opus) · `node tools/qa/av-record.mjs <url> <out.webm> <วินาที> [--script botActions|ไฟล์.mjs] [--viewport 844x390] [--fps 30] [--shot still.png]` · สรุปผล (JSON ข้างไฟล์) ตรวจว่ามี audio track จริง: สแกน codec ใน webm, ถอดเสียงกลับมาวัด RMS, เล่นวิดีโอกลับมาวัดว่าภาพไม่ว่าง · exit code 0 เมื่อผ่านครบ
  ข้อควรระวังสำหรับ PM: ให้เรียกผ่าน `heavylock.mjs acquire/release` (อย่าใช้ `run -- ` กับ URL ที่มี `&` เพราะ shell แยกคำสั่ง) และใช้ `--script ไฟล์.mjs` ถ้าต้องกดปุ่มในเกม

## ข้อเท็จจริง
**ระดับเสียงต่อเสียง (S1)** render offline mono 22.05 kHz master 0.5 (warn เดิม: peak -27.35 / -27.42, RMS -44.6 / -46.0)
| เสียง | gain | peak เดิม (r1) | peak ใหม่ | Δ | RMS เดิม | RMS ใหม่ | peak ใหม่ เทียบ warn (-27.4) |
|---|---|---|---|---|---|---|---|
| atk1 | 1 | -25.6 | -25.6 | 0 | -45.41 | -45.41 | +1.75 dB |
| atk2 | 1 | -24.3 | -24.3 | 0 | -43.42 | -43.42 | +3.05 dB |
| atk3 | 0.4 | -18.57 | -24.4 | -5.8 | -40.44 | -46.73 | +2.95 dB |
| crit1 | 0.75 | -22.3 | -24.64 | -2.3 | -44.09 | -46.35 | +2.71 dB |
| crit3 | 0.35 | -18.16 | -24.23 | -6.1 | -40.07 | -46.95 | +3.12 dB |
| dodge | 1 | -28.87 | -28.87 | 0 | -48.83 | -48.83 | -1.52 dB |
| perfect | 1 | -24.3 | -24.3 | 0 | -41.18 | -41.18 | +3.05 dB |
| skill1 | 0.55 | -20.33 | -24.74 | -4.4 | -36.94 | -41.72 | +2.61 dB |
| skill2 | 0.9 | -25.64 | -26.47 | -0.8 | -44.48 | -45.31 | +0.88 dB |
| skill3 | 0.6 | -20.8 | -24.92 | -4.1 | -40.93 | -44.95 | +2.43 dB |
| meteorA | 0.65 | -22.63 | -26.22 | -3.6 | -38.49 | -42.11 | +1.13 dB |
| meteorB | 0.65 | -22.73 | -26.3 | -3.6 | -38.44 | -42.06 | +1.05 dB |
| meteorC | 0.55 | -21.18 | -26.08 | -4.9 | -38.98 | -44.01 | +1.27 dB |
| ultimate | 0.45 | -18.14 | -22.58 | -4.4 | -35.58 | -41.95 | +4.77 dB |
| ui tap / confirm / cancel | 1 | -39.1 / -29.4 / -31.6 | เท่าเดิม | 0 | | | -11.7 / -2.1 / -4.2 dB |
peak สูงสุดของ v2 ลดจาก -18.1 เป็น -22.6 dBFS (ultimate) · peak ไม่ลดเป็นเส้นตรงตาม gain เพราะ compressor + tanh ของ bus ช่วงเสียงดัง (จึงหา gain ด้วยการ bisect ไม่ใช่การคำนวณ) · peak ของ warn กับเสียงผู้เล่นยังเทียบความ "เด่น" ตรง ๆ ไม่ได้ เพราะ warn เป็นโทนเดี่ยว จึงวัดต่อด้วยย่านความถี่ด้านล่าง

**warn เด่นแค่ไหนตอนซ้อน (S2)** ตัวเลข = พลังงานของ warn ลบของเสียงผู้เล่นในย่านของ warn (เบา 400-700 Hz, หนัก 200-400 Hz) หน่วย dB บวก = warn ดังกว่า · ช่อง = เฉลี่ยตลอด warn / เฟรม 46 ms ที่แย่สุด · จุดดังสุดของเสียงผู้เล่นตรงกับ 0.1 s หลัง warn เริ่ม, telegraph 900 ms
| ฉาก | warn | รอบ 1 ไม่ duck | รอบ 1 + duck (สถานะเดิม) | warnmix 0 (ใหม่) | warnmix 1 | warnmix 2 |
|---|---|---|---|---|---|---|
| atk3 | เบา | 14.1 / 7.9 | 19.2 / 13.0 | 26.4 / 20.1 | 30.3 / 24.0 | 37.4 / 31.5 |
| atk3 | หนัก | -6.7 / -18.5 | -1.6 / -13.3 | 4.5 / -7.3 | 8.4 / -3.5 | 12.8 / 0.1 |
| crit3 | เบา | 14.5 / 8.2 | 19.6 / 13.4 | 27.7 / 21.4 | 31.6 / 25.2 | 38.7 / 32.8 |
| crit3 | หนัก | -6.3 / -18.0 | -1.1 / -12.9 | 5.6 / -6.2 | 9.5 / -2.3 | 13.9 / 1.2 |
| skill1 | เบา | -18.7 / -38.4 | -13.5 / -33.2 | **-8.8 / -29.6** | -4.9 / -25.7 | 0.9 / -19.8 |
| skill1 | หนัก | 1.7 / -5.5 | 6.8 / -0.3 | 12.3 / 5.0 | 16.2 / 8.9 | 21.1 / 13.1 |
| skill2 | เบา | 28.3 / 23.2 | 33.5 / 28.3 | 34.3 / 29.2 | 38.1 / 33.1 | 44.4 / 39.2 |
| skill2 | หนัก | 32.6 / 24.2 | 37.8 / 29.3 | 38.7 / 30.2 | 42.6 / 34.1 | 49.5 / 41.1 |
| skill3 | เบา | 16.8 / 10.2 | 21.9 / 15.4 | 26.7 / 18.2 | 30.5 / 22.1 | 37.4 / 28.7 |
| skill3 | หนัก | 2.8 / -4.7 | 7.9 / 0.4 | 12.3 / 4.8 | 16.2 / 8.6 | 21.1 / 13.0 |
| ultimate | เบา | -19.5 / -48.5 | -14.3 / -43.3 | **-8.2 / -37.7** | -4.3 / -33.8 | 1.7 / -27.1 |
| ultimate | หนัก | -19.1 / -47.5 | -13.9 / -42.3 | **-7.8 / -36.6** | -3.9 / -32.6 | 4.1 / -24.6 |
| meteorA | เบา | -15.5 / -47.8 | -10.3 / -42.6 | **-6.6 / -38.9** | -2.7 / -35.0 | 4.2 / -28.1 |
| meteorA | หนัก | 1.0 / -3.9 | 6.2 / 1.3 | 9.5 / 4.3 | 13.4 / 8.2 | 17.7 / 11.9 |
อ่านผล: (1) duck เดิม -5.19 dB ช่วยได้ราว +5 dB ทุกฉาก (2) ลดเสียงผู้เล่นเพิ่มได้อีกราว +1 ถึง +9 dB ตามตัว (3) warnmix 1 / 2 ได้เพิ่มอีก +4 / +10 dB เกือบสม่ำเสมอ (4) **ปัญหาที่เหลือไม่ใช่ความดัง แต่คือโน้ตค้างที่อยู่ย่านเดียวกับ warn เบา (440-700 Hz)**: ultimate, meteor A, skill1 ยังต่ำกว่า warn ในย่านนั้น 7-9 dB แม้ใช้ค่าเริ่มต้นใหม่ และเฟรมที่แย่สุดยัง -30 ถึง -38 dB ถึง warnmix 2 ค่าเฉลี่ยเพิ่งผ่าน 0 dB (5) warn หนัก (ทุ้ม) ถูกกวนน้อยกว่ามากยกเว้นเสียงทุ้มของ atk3/crit3 (thump 190 Hz)
**ข้อจำกัดของตัวชี้วัด:** เป็นพลังงานในย่านและไม่รวมการบังกันทางการได้ยิน (masking ของหูจริง), ตำแหน่ง/สเตอริโอ, หรือเพลงพื้นหลัง (ไม่มีใน render) · การตัดสินว่า "รู้ว่าโดนโจมตี" ต้องรอฟัง

**reverb (S5)** render ฉากแน่น (Meteor A 10 impact + ultimate + skill1 + atk3 = 100 voice, 5.85 s, 48 kHz สเตอริโอ) ใน headless Edge บน PC (GPU RTX 3060 Ti แต่เสียงใช้ CPU), มัธยฐาน 7 รอบ
| โหมด | impulse | เวลา render | เวลาสร้าง bus | เร็วกว่าเรียลไทม์ | Convolver |
|---|---|---|---|---|---|
| long (ค่าเริ่มต้น) | 1.3 s | 441 ms | 15.4 ms | 13x | 1 |
| short | 0.45 s | 302 ms (-32%) | 7.3 ms | 19x | 1 |
| dry | ไม่มี | 163 ms (-63%) | 1.4 ms | 36x | 0 |
ส่วนที่เป็นต้นทุนของ Convolver ใน long ราว 278 ms จาก 441 ms; short ตัดครึ่งหนึ่ง · ต่างระดับเสียง ≤ 0.2 dB (peak) และ ≤ 0.3 dB (RMS) ในทั้ง 17 เสียง (`reverb-levels.json`) แปลว่าต่างกันที่ "หาง" เป็นหลัก ซึ่งต้องฟังเอง · ตัวเลขนี้เป็นตัวแทน CPU ของ PC ไม่ใช่โทรศัพท์

**บันทึกวิดีโอเสียง** ทดสอบ 20 วินาที `?sfx=v2&start=boss&bot=1&botskills=1` 844x390, renderer = NVIDIA GeForce RTX 3060 Ti (ผ่านเงื่อนไข GPU จริง): 6.9 MB, VP9 + Opus, 1 video + 1 audio track, ถอดเสียงได้ 20.1 s (peak 0.18, RMS -42 dBFS, ไม่เงียบ 55%), ภาพไม่ว่าง (luma std 39.5), เสียงเกม 52-53 การเล่น 193 voice ตัดเพราะเพดาน 0 · `av/av-test_boss_bot_sfxv2_gpu.webm` + `.json`
**แล็บ:** โหลด 6 แบบ (`warnmix=r1/1/2`, `reverb=short/dry`, ค่าเริ่มต้น) ไม่มี error, ปุ่ม hook สังเคราะห์ 8 ปุ่มทำงาน (hooks=8, hookIgnored=0); กดรัว 8 ปุ่มภายในไม่กี่ ms ถูกเพดาน 24 voice ตัด 32-33 voice ตามออกแบบ (ไม่ใช่ปัญหาในเกมปกติ)
**เกมจริง:** เปิด `?sfx=v2` บอท 20 s: 53 การเล่น, 193 voice, ตัด 0, ไม่มี error · ปิดแฟลก v2 ไม่ถูกโหลด · vitest 750/750 ผ่าน (เพิ่ม 13 เทสต์) · `tsc --noEmit` สะอาด

## ตาราง DES-023
| รายการ | สถานะ | หลักฐาน |
|---|---|---|
| S1 warn ต้องได้ยินก่อนเสียงผู้เล่น (ลดเสียงที่แข่งกันก่อน, ไม่ยกเสียงรวม, ตัวเลือก warn-mix สำหรับฟัง) | DONE (ฝั่งวัดระดับ) · ความได้ยินจริง NOT TESTED | `metrics.json`, `scenarios.json`, ตารางด้านบน, ธง `warnmix=` |
| S2 duck -5.19 dB / 120 ms เป็นแค่จุดเริ่ม · ตรวจเสียงซ้อน | PARTIAL: จำลองซ้อน 14 ฉาก x 5 ค่า + ชุดฟังพร้อมคู่มือแล้ว; **การฟังโดยมนุษย์ NOT TESTED** | `scenarios.json`, `D-audio/kit/` (41 MB), `kit/HOWTO_LISTEN_TH.md` |
| S3 Meteor A เป็นค่าเริ่มต้น เก็บ B/C | DONE | `DEFAULT_METEOR_VARIANT`, เทสต์, `wav_sounds/meteor{A,B,C}.wav` |
| S4 presentation hook (ไม่เพิ่ม sim event) | PARTIAL: DES-024 ผูก skill2 → Meteor A ตาม 7 จังหวะหลัก และ onStunStart → crystal shiver/crack; คง Crescent Cut จาก sim; ยังรอฟังจริงและทดสอบร่วมกับภาพ | tests/sfxV2Hooks.test.ts, ส่วน DES-024 ด้านล่าง |
| S5 เทียบ Convolver 1.3 s / สั้น / dry | DONE (วัด CPU + ระดับ + WAV); ค่าเริ่มต้นไม่เปลี่ยน; **ตัดสินจากการฟัง NOT TESTED** · มือถือ NOT TESTED | `reverb-bench.json`, `reverb-levels.json`, `D-audio/reverb/` |
| §9 ข้อ 5 ตัวอย่าง WAV + บันทึกเสียงซิงก์กับภาพ | DONE (WAV) · PARTIAL (ตัวบันทึก `av-record.mjs` พร้อมและพิสูจน์แล้ว แต่ยังไม่มีคลิป VFX/boss ซิงก์จริง: รอ PM รวม branch) | `D-audio/wav_sounds/`, `D-audio/av/` |

## อุปกรณ์
| อุปกรณ์ | สถานะ |
|---|---|
| PC GPU จริง (RTX 3060 Ti, headless Edge ไม่มี flag SwiftShader) | คลิปบันทึก AV 20 s ผ่าน (renderer ระบุ NVIDIA) · ส่วนเสียงเป็น CPU จึงเหมือนกันทุก renderer |
| PC SwiftShader | ไม่ได้ใช้ (ไม่เกี่ยวกับเสียง) |
| Android | NOT TESTED |
| iPhone | NOT TESTED (ต้องฟัง/ปลดล็อก AudioContext จริงบน Safari) |
| มนุษย์ฟัง (หูฟัง/ลำโพง) | NOT TESTED |

## งบ draw call / สีสงวน
- งานนี้ไม่เพิ่ม draw call, ไม่แตะ render, ไม่มีเอฟเฟกต์ภาพ (ผลต่างทั้งเฟรม flag เปิด-ปิด = 0 โดยโครงสร้าง; ไม่ได้วัดซ้ำ) · เพดาน Low 56 / Medium 60 ไม่เปลี่ยน (ฐานเกมปัจจุบันเกินอยู่แล้ว: ปัญหาเดิมไม่ใช่ PASS)
- สีส้ม #FF7A1A / แดง #FF3355: ไม่มีการเพิ่มสีใหม่ (UI แล็บใช้สี palette เดิมของแล็บ) จึงไม่มีรายการในหมวด (1)-(4)

## ข้อเสนอ (ให้ทีม A ตัดสิน)
1. ฟังชุด `kit/` ก่อนเลือก warnmix: ถ้า `4` (ค่าเริ่มต้นใหม่) พอ ก็ไม่ต้องเปิดตัวเลือก 1/2 · ถ้า ultimate/meteor/skill1 ยังจมกับ warn เบา ทางแก้ที่ได้ผลกว่าการลดความดังคือ **ย้ายโน้ตค้าง (pad/bell) ของ 3 เสียงนี้ออกจากย่าน 440-700 Hz** หรือไม่เริ่มส่วนค้างขณะมี telegraph (เป็นการแก้ดีไซน์เสียง จึงรอทีม A)
2. ถ้าจะใช้ duck ลึกกว่า -5.19 dB ให้พิจารณาควบกับ carve (warnmix 2) ซึ่งได้ผลมากกว่า duck ลึกอย่างเดียวและไม่ลดความมันของเสียงนอกย่าน warn
3. reverb: ถ้าฟังไม่ออกความต่าง long/short ให้ใช้ short บนมือถือ (-32% ต้นทุน) · dry ถ้าชอบเสียงแห้ง · ยังไม่เปลี่ยนค่าเริ่มต้น
4. ชื่อ effect ของ Meteor ใน `synes-fx-phase` ต้องยืนยันกับ VFX (ตอนนี้ ninja skill2 พายุใช้ชื่อ `skill2` ซึ่งไม่ผูกเพื่อไม่ให้ซ้อนกับ Crescent Cut) และถ้า VFX ส่ง `impacts` มาใน detail เสียงจะซิงก์รายลูกได้
5. เสียงบอสจาก `bossPlan` เป็นเสียงชั่วคราวเพื่อพิสูจน์ hook เท่านั้น ควรให้ทีม A ออกแบบจริง

## สิ่งที่ยังไม่ทราบ
- ได้ยิน warn ชัดจริงหรือไม่ตอนฟังจริง (ตัวชี้วัดเป็นพลังงานในย่าน ไม่ใช่การรับรู้) · ผลบนลำโพงมือถือ/หูฟัง · CPU บนมือถือ (ตัวเลขเป็น PC offline)
- ตัวผลิต `synes-fx-phase`/`synes-bossfx-hook` จริงจะยิง phase ใดและบ่อยแค่ไหน (ที่เห็นใน `lane/vfx-prismatic-v2`: `hookQueue` สูงสุด 32 ต่อเฟรม ส่ง `{effect, phase, tick, x, z}`; ส่วน `synes-bossfx-hook` ยังไม่มีตัวส่งใน branch ที่ตรวจ มีแต่ `hooks`/`fired` ภายใน)

## ข้อจำกัดของแนวทาง hook ฝั่งนำเสนอ (S4)
- **เวลาเป็นของฝั่ง render:** hook ยิงจากลูป render ตามเฟรม (หน่วงได้ 1-2 เฟรม และตอนแท็บถูกพักเบราว์เซอร์จะหยุดยิง/ยิงรวม) ไม่ใช่เวลา tick ของ sim
- **ไม่มีเสียงถ้าไม่เปิดแฟลกภาพ:** ไม่มี `?fxv2`/`?bossfx=v2` ก็ไม่มี event ก็ไม่มีเสียง ultimate/meteor/boss (ปลอดภัย: เกมปกติไม่เปลี่ยน) และต้องมี `?sfx=v2` ด้วย
- **ไม่มีความจริงจาก server:** เสียงตามภาพ ไม่ตามผลที่ server ตัดสิน ถ้าสกิลถูกยกเลิก/ล้ม/ถูกปฏิเสธ ภาพกับเสียงจะยังเล่นต่อ ไม่มีการตัดเสียง charge เมื่อ cast ถูกขัด
- ไม่มีการจับคู่ phase ถึง impact รายลูกของ meteor ถ้า event ไม่ส่ง `impacts` (ใช้ timeline 10 ลูกมาตรฐาน) · hook ที่ยิงรัวชนเพดาน 24 voice จะถูกตัดตามเดิม
- เสียงที่ sim ออกให้อยู่แล้ว (ตี/สกิล/หลบ) ไม่ผูก hook ซ้ำ

## ทางเลือกในการทำ (รอทีม A ตรวจภาพ)
- ค่า gain ของ `PLAYER_GAIN` และจุดตกของ peak เป้าหมาย (-24.5 / -23 / -26) เป็นการเลือกแบบอนุรักษ์นิยมของทีม B (DES-023 ไม่ระบุตัวเลข)
- นิยาม warnmix 1/2 (duck x0.35, carve -8 dB ที่ 400 Hz Q 0.7) เป็นตัวเลือกให้ฟังที่ทีม B เลือกเอง ไม่ใช่ดีไซน์
- เสียงบอส 5 ตัวและการแยก ultimate เป็นช่วง charge/climax เพื่อผูกกับ phase เป็นแบบชั่วคราว
- ชื่อ effect ที่ผูก (`ult`, `meteor`, `storm`) และช่วงกันซ้ำ 3/4 วินาที

## ไฟล์
`src/exp/sfxV2Plan.ts` (gain, mix, boss, ult parts), `src/exp/sfxV2.ts` (bus, reverb, duck, hook), `src/exp/sfxV2Analyze.ts` (ตัววัดย่านความถี่), `src/exp/sfxLab.ts` (แล็บ: warnmix, reverb, ซ้อน, hook สังเคราะห์, render ซีนาริโอ), `tools/qa/sfxV2Render.mjs`, `sfxV2Scenarios.mjs`, `sfxV2Live.mjs`, `av-record.mjs`, `tests/sfxV2.test.ts`
หลักฐานเต็ม (นอก repo): `C:/SYNES_ASSETS/review/req020-r2/D-audio/` = `wav_sounds/` (17 เสียง), `kit/` (ชุดฟัง 14 ฉาก), `reverb/long|short|dry/`, `av/`, `png/`

## ขั้นถัดไป (โมเดล)
Opus: ตรวจผลฟังของเจ้าของ/ทีม A และเลือก warnmix + reverb · Sonnet: รวม branch แล้วเรียก `av-record.mjs` กับ VFX/boss จริง, ปรับชื่อ effect ใน `HOOK_EFFECTS` · ไม่ต้องใช้ Codex Blender (งานนี้ไม่มีโมเดล 3D)

## Hook contract (ตรวจ source 2026-12-03)
ส่วนนี้แทนข้อสมมติ S4 เดิมด้านบน: ตรึง VFX `6aec838` และ boss `9747573`; ไม่เปลี่ยน sound plan ใด ๆ
VFX ส่ง `{effect, phase, tick, x, z}` จาก `src/exp/fxV2.ts:238`; `src/exp/fxV2Core.ts:193` ส่งเมื่อ render ข้าม boundary (`from < boundary <= to`) ขณะ effect ทำงานและเปิด hooks โดย tick = เวลาเริ่ม + offset ด้านล่าง ไม่รับประกันทุก phase เมื่อยกเลิก/ข้ามเฟรม/queue เต็ม 32 รายการ
ทุก path ในตารางอยู่ใต้ `src/exp/`; ตัวเลขหลัง phase คือ offset หน่วย tick (30 Hz)

| effect | phase:offset ทั้งหมด | source core / timeline | เสียง |
|---|---|---|---|
| attack1 | anticipation:0, release:3, peak:5, impact:5, dissipation:6 | fxV2Core.ts:288 / fxV2Concepts.ts:49 | ignored: sim มีเสียงแล้ว |
| attack2 | anticipation:0, release:3, peak:5, impact:5, dissipation:6 | fxV2Core.ts:288 / fxV2Concepts.ts:50 | ignored: sim มีเสียงแล้ว |
| attack3 | anticipation:0, buildup:3, release:6, peak:9, impact:9, sustain:10, dissipation:13 | fxV2Core.ts:288 / fxV2Concepts.ts:51 | ignored: sim มีเสียงแล้ว |
| dodge | release:0, sustain:2, dissipation:6 | fxV2Core.ts:229 / fxV2Concepts.ts:52 | ignored: sim มีเสียงแล้ว |
| perfect | peak:0, dissipation:4 | fxV2Core.ts:237 / fxV2Concepts.ts:53 | ignored: sim มีเสียงแล้ว |
| skill1 | anticipation:0, buildup:2, release:5, sustain:6 | fxV2Core.ts:301 / fxV2Concepts.ts:54 | ignored: sim มีเสียงแล้ว |
| skill2 | anticipation:0, buildup:4, release:10, peak:28, sustain:29, dissipation:96 | fxV2Core.ts:203 / fxV2Concepts.ts:55 | ignored: sim มีเสียงแล้ว; storm เป็นชื่อ timeline |
| skill3 | anticipation:0, buildup:6, release:14, peak:14, impact:14, sustain:16, dissipation:21 | fxV2Core.ts:259 / fxV2Concepts.ts:56 | ignored: sim มีเสียงแล้ว |
| ult | anticipation:0, buildup:3, release:9, peak:21, impact:21, sustain:23, dissipation:30 | fxV2Core.ts:219 / fxV2Concepts.ts:57 | anticipation → ultimate charge; peak → climax; ที่เหลือ ignored ป้องกันเล่นซ้ำ/เล่น climax ก่อนเวลา |

Boss ใช้ชื่อ event จาก `bossFxCore.ts:158` และส่ง `{hook,t}` ที่ `bossFxV2.ts:227` โดย t เป็นวินาทีของ moment ปัด 3 ตำแหน่ง; ชื่อ hook ประกาศที่ `bossFxV2.ts:33`

| hook | เมื่อใด / source | เสียง |
|---|---|---|
| onIntroStart | เริ่ม intro, t=0 / bossFxV2.ts:156 | bossPlan(onIntroStart) |
| onIntroPeak | render ถึง intro peak ≥0.3 s / bossFxV2.ts:190 | bossPlan(onIntroPeak) |
| onPhaseShift | boss-phase, t=0 / bossFxV2.ts:159 | bossPlan(onPhaseShift) |
| onStunStart | boss stun, t=0 / bossFxV2.ts:160 | ignored: ไม่มีเสียงเดิม; รอทีม A; payload ไม่มี long |
| onVictoryStart | victory, t=0 / bossFxV2.ts:165 | bossPlan(onVictoryStart) |
| onVictoryPeak | render ถึง victory peak ≥0.45 s / bossFxV2.ts:191 | bossPlan(onVictoryPeak) |

ไม่พบ effect `meteor` หรือ `storm`: ลบ alias ที่เดาไว้ ไม่ผูก meteorPlan เข้ากับ skill2; meteor ยังทดลองผ่าน timeline เดิมใน lab ได้ ชื่อ/phase ที่ไม่รู้จักถูกละเว้น · **รอทีม A (เพิ่มโดย PM หลัง QA อิสระ):** พายุ meteor ในภาพคือ effect `skill2` แต่เสียง sim ของ skill2 เดิมคือ Crescent Cut ทีม A ต้องตัดสินว่า skill2 จะเล่น meteorPlan (และเสียง sim เดิมทำอย่างไร) หรือให้เงียบ
ผล: vitest 805/805 (42 ไฟล์), fixture suite 55/55; typecheck ผ่าน; diff เทียบ `e8322d8` ใน shared/server ว่าง
PC: ทดสอบหน่วยเท่านั้น; runtime/การฟังยังไม่ได้ทดสอบ · Android / iPhone: ยังไม่ได้ทดสอบ · ข้อเสนอ: PM ตรวจซ้ำและทดสอบร่วม emitter หลังรวม branch

## DES-024 (2026-12-03 · candidate / PARTIAL)
ส่วนนี้แทนข้อสรุปเดิมด้านบนที่ระบุว่า skill2 และ stun เงียบ ตามคำตัดสิน §4 ของทีม A
- เปิดทั้ง `?fx=v2` และ `?sfx=v2`: skill2 ใช้ anticipation:0 / release:10 / peak:28 เป็น anchor แรกที่ได้รับ; คำนวณ audio origin = currentTime − offset/30 เพียงครั้งเดียว ไม่ต่อ timer ตาม phase
- กันซ้ำด้วย cast start tick (= hook.tick − phase offset) + x/z; phase ถัดไปไม่ restart; หากเริ่มที่ release/peak ข้ามเสียงก่อน anchor; เก็บ key ล่าสุด 128 cast
- VFX 6aec838: field เกิด tick 10, waves ที่ field+18+9*j → จังหวะตกหลัก visual/audio ตรงกัน: 28,37,46,55,64,73,82 (30 Hz)
- ทุก meteor ใหญ่ในชุดตก tick เดียวกัน; ใช้หนึ่ง impact ต่อชุด ลูกเล็กเป็น seed/tier-dependent รอบ tick หลัก ±2 และ hook ไม่มี seed จึงยังไม่อ้างว่าซิงก์รายลูกเล็ก
- ไม่เพิ่ม/แก้ sim event และไม่แก้ skillStart/skillHit: Crescent Cut จาก sim ยังอยู่; attack, skill1/3, dodge/perfect hook ยัง ignored
- onStunStart ใช้ stunPlan: 2349/3136/3951 Hz ห่าง 45 ms ยาว 220 ms gain .025; crack highpass 6500 Hz ที่ .14 s ยาว .055 s gain .018; shard 4698 Hz ที่ .18 s ยาว .32 s gain .012; ไม่มี reverb send; source จบ .50 s (+stop guard .03)
- ทั้งสองเสียงผ่าน bus, duck เดิมและเพดาน 24 voices; lab มีปุ่มตรงและปุ่มซ้อน warn
- renderScenario เพิ่ม band 440–700 Hz และ 170–220 Hz (ครอบคลุม 190 Hz), ใช้ warnClarity เดิม; ไม่เปลี่ยน metric band เดิม; scenario renderer ใช้ cap 24 และ headless SwiftShader
- หลักฐาน/สถานะเรนเดอร์: C:/SYNES_ASSETS/review/req020-r2/D-audio/codex-meteor-stun/REPORT.md (WAV/JSON อยู่นอก repo เท่านั้น)
- Gate: vitest 815/815, 42 files; typecheck ผ่าน; diff e8322d8 ใน shared/ server/ ว่าง
- PC: unit tests ผ่าน; การฟังจริงและ runtime ซิงก์ข้าม branch ยังไม่ได้ทดสอบ; Android / iPhone: ยังไม่ได้ทดสอบ
- หมายเหตุ QA อิสระ (Sonnet medium, ผ่านแบบมีเงื่อนไข): `sfxLab` เปลี่ยนเพดาน voice ของ renderPlayer จาก 1e9 เป็น 24 ตัวเลข scenario ที่วัดก่อนหน้านี้จึงอาจเปลี่ยนเมื่อเรนเดอร์ใหม่ · การวัดว่าไม่กลบ warn (440–700 Hz, 170–220 Hz) ยังไม่ได้รัน (หลักฐาน: `C:/SYNES_ASSETS/review/req020-r2/D-audio/codex-meteor-stun/QA.md`)
