# Independent QA — W2-F audio v2

**ผลรวม: FAIL — แนะนำ HOLD การ integrate จนแก้ข้อบกพร่องและตรวจซ้ำ**
ผู้ตรวจ: Codex (OpenAI), แยกจากผู้ผลิต Claude Sonnet (Anthropic); รับงานตาม Autonomous Production Directive V2
ตรวจ branch lane/audio-v2, commit **7d65cbdd9df5fcc8d4223eeba61c44c7ed97ed57** รวม dc87a8e + 7d65cbd; ฐานเปรียบเทียบ e8322d8
วันที่ตรวจ: 2026-12-02 (Asia/Bangkok)

## ข้อเท็จจริงและผลตามเกณฑ์

| ข้อ | ผล | หลักฐาน / ขอบเขต |
|---|---|---|
| 1 Flag off = legacy | PASS | [legacy-traces.json](legacy-traces.json): 600 ticks, 53 calls ต่อ revision เหมือนกันทุกลำดับ/arguments/count |
| 2 Metrics / voice cap / bot | FAIL | Metrics PASS 17/17; cap FAIL; console.warn PASS; bot 20s dropped=0 PASS |
| 3 Master ceiling / clipping | PASS | [audio.json](audio.json): 6 stress renders ไม่พบ clipping หรือ sample เกิน 0.5 หลัง master |
| 4 Warning clarity / duck | FAIL + REVIEW | Duck ทำงานแต่ไม่ครอบคลุม telegraph; ความเด่นเมื่อฟังจริง REVIEW |
| 5 Meteor synchronization | FAIL | 9 กรณีปกติ PASS; 18 กรณี impact แรก 0/0.1s FAIL ด้วย RangeError |
| 6 Resource / pause / mute | PASS | [native-nodes.json](native-nodes.json), [hygiene.json](hygiene.json), [live.json](live.json) |
| 7 Gameplay / tests | PASS | diff shared/server ว่าง; default test รอบซ้ำ 732/732; typecheck exit 0 |
| 8 Audio licence / external load | PASS | ไม่มีไฟล์เสียงเปลี่ยนนอก docs/qa และไม่พบ runtime external-audio load |

### 1. Flag off — PASS ใน seeded run ที่ตรวจ

ให้ Vite บริการ main.ts ของ lane และฐาน e8322d8 ผ่าน Playwright route ในหน่วยความจำโดยไม่ checkout หรือแก้ source บนดิสก์; transpile ด้วย TypeScript ตัวเดียวกันและกำหนด dev constants เหมือนกัน ทั้งสอง revision ใช้ไฟล์ runtime อื่นที่เหมือนฐาน (git diff มีเพียง main.ts และไฟล์ v2 ใหม่)
ใช้ ?offline&seed=1&bot=1&botskills=1&autostart=1&start=boss&qafreeze&nokit=1; stepTicks(600,false) = 20 วินาทีของ sim
page script wrap public Sfx methods เพื่อเก็บ arguments และ wrap AudioContext.createOscillator/createBufferSource เพื่อจัดจำนวนตาม invocation

ผล: 53 calls เหมือนกันทุกตำแหน่ง; tap 1, gate 1, roar 1, hit 19, skill 4, warn 5, dodge 5, swing 17; ไม่สร้าง SfxV2 และไม่มี page error ทั้งสอง run
เป็นการยืนยัน trace ที่เกิดจริงในชุดนี้; hurt/perfect/heal/stun/victory/defeat ไม่เกิดใน 600 ticks นี้ ส่วน call sites ของวิธีเหล่านั้นไม่เปลี่ยนใน diff

### 2. Metrics — PASS; hard voice cap — FAIL

Render อิสระด้วย OfflineAudioContext mono 22050 Hz ผ่าน makeBus/playVoices จริงและ master=0.5; ปิด cap ในการเทียบตามวิธีผู้ผลิต แต่คำนวณ peak/RMS ใหม่ด้วย loop ของ QA
17/17 เสียงอยู่ใน tolerance ±0.5 dB / ±5 ms: คลาดเคลื่อนสูงสุด peak 0.0044 dB, RMS 0.0044 dB, duration 0.3333 ms
Ultimate peak -18.14 dBFS ยืนยันคำกล่าวประมาณ −18.1 dBFS

Duration ใน metrics เป็น **plan duration** ไม่รวม source stop +30ms และ reverb tail; render เทียบใช้ length=ceil((planDuration+0.25)*22050), เริ่มที่ 0.01s เช่นผู้ผลิต จึงไม่ได้พิสูจน์ว่าเสียงทั้งหมดเงียบเมื่อครบ durationS

**ข้อบกพร่อง cap:** src/exp/sfxV2Plan.ts:66 admit() ตรวจจำนวนเฉพาะจุดเริ่มของ voice ใหม่ ไม่ตรวจทุกช่วงที่มันคร่อม interval ที่จองล่วงหน้า; priority sorting ใน playVoices ทำให้จองอนาคตก่อนเสียงเริ่มเร็วได้
Pure counterexample: จอง 24 sources ที่ [1,2], แล้วเพิ่ม 1 source ที่ [0,1.5] ได้ทั้งคู่ รวมจริง 25 ที่ t=1
ยืนยันด้วย start/stop ของ oscillator/buffer จริงผ่าน SfxV2.ultimate + meteor + combo: **27 sources พร้อมกัน** แม้ VOICE_CAP=24 และมี warning dropped 41 ใน meteor
ชุด stress ผ่าน playVoices ด้วย cap=24 พบ 34 sources พร้อมกัน ทั้ง A/B/C; ไม่ใช่เพียงความคลาดเคลื่อนของตัวนับ stats
console.warn เมื่อ drop ทำงานจริงตาม [native-nodes.json](native-nodes.json)

Bot จริง ?offline&seed=1&bot=1&botskills=1&autostart=1&start=boss&sfx=v2&nokit=1 รอ 20 วินาที: calls=53, scheduled=187, dropped=0, tick=609; ไม่มี page error และไม่มี warning cap
ยืนยัน dropped=0 ใน run อิสระ แต่ไม่อ้างว่าทำซ้ำ totals 47/183 ของผู้ผลิตได้ตรงกัน เพราะเป็น realtime run และผู้ผลิตไม่ได้กำหนด seed ในสคริปต์

### 3. Loudness / clipping — PASS ตามขอบเขต digital output

Stress: ultimate + meteor 12 impacts ช่วง 1.45–2.05s + คอมโบ 3 hit แบบ crit ซ้อนกัน ตรวจ A/B/C ทั้ง cap=24 และปิด cap รวม 6 renders
Peak สูงสุด -18.03 dBFS; ทุกชุด clipping samples |x|≥1 เท่ากับ 0 และ peak ต่ำกว่า 0.5
โครงสร้าง gain: shaper curve จำกัดที่ ±tanh(1), TRIM=0.5, master=0.5 จึงมี ceiling v2 ประมาณ 0.1904 ใน path นี้ แม้รับเสียงหลายชั้น
master 0.5 เป็นตัวคูณ ไม่ใช่ limiter ด้วยตัวเอง; ผลนี้ตรวจ v2 bus หลัง master ไม่ใช่ผลรวม legacy ทุกชนิดหรือระดับความดังที่หู/ลำโพงจริง

### 4. Boss-warning clarity — ตัวเลขยืนยันความเสี่ยง; duck ไม่ครอบคลุมวงเตือน

Legacy warn(false): peak -27.35, RMS -44.60 dBFS; warn(true): peak -27.42, RMS -46.04 dBFS
ตาราง delta = v2 ลบ warn เบา / หนัก; ค่าบวกแปลว่าตัวเลข v2 สูงกว่า

| เสียง | Peak dBFS | RMS dBFS | Δpeak เบา / หนัก dB | ΔRMS เบา / หนัก dB |
|---|---:|---:|---:|---:|
| atk1 | -25.60 | -45.41 | 1.75 / 1.82 | -0.81 / 0.64 |
| atk2 | -24.30 | -43.42 | 3.05 / 3.12 | 1.18 / 2.63 |
| atk3 | -18.57 | -40.44 | 8.78 / 8.85 | 4.16 / 5.61 |
| crit1 | -22.30 | -44.09 | 5.05 / 5.12 | 0.51 / 1.95 |
| crit3 | -18.16 | -40.07 | 9.19 / 9.26 | 4.53 / 5.98 |
| dodge | -28.87 | -48.83 | -1.52 / -1.45 | -4.23 / -2.78 |
| perfect | -24.30 | -41.18 | 3.05 / 3.12 | 3.42 / 4.87 |
| skill1 | -20.33 | -36.94 | 7.02 / 7.09 | 7.66 / 9.11 |
| skill2 | -25.64 | -44.48 | 1.71 / 1.78 | 0.12 / 1.56 |
| skill3 | -20.80 | -40.93 | 6.55 / 6.62 | 3.67 / 5.11 |
| meteorA | -22.63 | -38.49 | 4.72 / 4.79 | 6.10 / 7.55 |
| meteorB | -22.73 | -38.44 | 4.62 / 4.69 | 6.16 / 7.60 |
| meteorC | -21.18 | -38.98 | 6.17 / 6.24 | 5.62 / 7.06 |
| ultimate | -18.14 | -35.58 | 9.20 / 9.28 | 9.02 / 10.47 |
| ui_tap | -39.08 | -58.24 | -11.73 / -11.66 | -13.64 / -12.20 |
| ui_confirm | -29.40 | -45.51 | -2.05 / -1.98 | -0.92 / 0.53 |
| ui_cancel | -31.56 | -50.31 | -4.22 / -4.14 | -5.71 / -4.26 |

ยืนยันข้อ REVIEW ของผู้ผลิต: hit 3, crit, skill ทั้งสาม และ ultimate มี peak สูงกว่า warning ทั้งสองแบบ และยังมี attack 1/2, perfect, meteor ด้วย (รวม 13/17 เสียง)
RMS ของ atk1/atk2 และ crit1 ไม่ได้สูงกว่า warn เบาทั้งหมด จึงห้ามเหมารวมว่า “ดังกว่า” ในทุกความหมาย; RMS ใช้หน้าต่างตามวิธีผู้ผลิตซึ่งยาวไม่เท่ากัน ไม่ใช่ loudness-weighted measure หรือผลการฟัง

การ duck ลด **เหลือ 55%** (ลด 45%) = −5.19 dB; วัดด้วย tone คงที่ผ่าน bus เดียวกันเทียบ duck/no duck: ที่ 0.10s −5.16 dB, 0.30s −5.19 dB, 0.50s −1.44 dB, 0.74s −0.18 dB, 1.00s −0.02 dB
[src/exp/sfxV2.ts:107](../../../src/exp/sfxV2.ts) ใช้ attack time constant 20ms; เริ่ม release ที่ 380ms ด้วย time constant 120ms ไม่ใช่ mute 380ms แล้วกลับทันที
[duck-calls.json](duck-calls.json) ยืนยัน wiring จริง 5 duck calls ต่อ 5 warn calls ใน seeded game; main.ts:323 เรียก duck() โดยไม่ส่งอายุ telegraph
วงเตือนบอสจาก tuning.ts: sweep 0.95s, slam 1.25s, charge/shard 1.0s; ดังนั้น duck เกือบหายก่อนวงเตือนจบ และ climax ของ ultimate ที่ 1.45s อยู่นอกช่วง duck หากเริ่มพร้อมกัน
แม้สมมติ duck คงที่เต็ม −5.19 dB เสียง hit3 ก็ยัง peak ประมาณ −23.76 dBFS สูงกว่า warn เบาประมาณ 3.59 dB
ผลการได้ยิน/การกลบย่านความถี่ยังเป็น **REVIEW** เพราะไม่มีมนุษย์ฟัง; ส่วนข้อกำหนด duck ตลอด telegraph เป็น **FAIL**

### 5. Meteor — PASS เฉพาะช่วงเวลาที่ทดสอบปกติ; FAIL ที่เวลาเริ่มเร็ว

ตรวจ SfxV2.meteor จริงผ่านการ wrap oscillator frequency/start; แต่ละ impact ประกอบหลาย layers จึงนับ body tick 220Hz หนึ่งตัวต่อ impact แทนการเหมารวม oscillator ทั้งหมด
A/B/C × 1/5/12 impacts เริ่ม 0.7s กระจายใน 2.1s: **9/9 PASS**, ครบ N จุดตรง requested time +0.005s (intentional scheduling lead; ไม่ใช่ sample-accurate เวลา 0 offset)

เพิ่ม boundary ตาม API ที่รับเวลาตั้งแต่ 0: A/B/C × 1/5/12 × first=0 หรือ 0.1s ใน context ใหม่: **18/18 FAIL**
RangeError: AudioParam time เป็น −0.245 หรือ −0.145; สาเหตุ meteorPlan บรรทัด 162 ใช้ rise=max(0.25,first) แล้วสร้าง buildup ที่ first-rise ซึ่งติดลบ และไม่มี clamp ตอน schedule
first=0.25s ทั้ง 9 ชุดไม่ throw; [meteor-edges.json](meteor-edges.json)
ขณะเล่นไปนานแล้วเวลา absolute อาจไม่ติดลบ แต่ buildup จะถูกขอให้เริ่มในอดีต; ยังไม่ได้วัดผล onset ของกรณีนั้น

### 6. Resource hygiene / lifecycle — PASS ใน PC Edge ชุดนี้

Connection ledger อย่างเดียวดูเหมือนโต 472→1822 nodes แต่ไม่สามารถใช้สรุป leak เพราะ browser อาจเก็บกราฟที่หมดอายุให้เอง
ตรวจเพิ่มด้วย CDP WebAudio.audioNodeCreated/audioNodeWillBeDestroyed; harness เก็บ ID/type ไม่เก็บ reference ของ AudioNode
200 confirm calls แบ่ง 4 ชุด ชุดละ 50 ระยะห่าง 40ms; หลังแต่ละชุดรอ 1.7s และ forced GC สองครั้ง: **9 live native nodes ทุกครั้ง**, destroyed สะสม 445/905/1365/1825
9 nodes ที่เหลือเป็น destination + Gain 5 + Convolver + DynamicsCompressor + WaveShaper ซึ่งเป็น bus/master ที่ใช้ร่วมกัน; baseline แรกใน JSON เป็น 0 เพราะ event CDP ส่งมาหลัง snapshot แรก จึงใช้สี่ snapshot หลัง drain/GC เป็นหลักฐานแนวโน้ม
run แยก 200 calls พบ sources ended ครบ 726/726, unended=0; ชุดเรียกถี่ทำให้ cap drop บาง voice ตามที่บันทึก ไม่ใช่การทดสอบเสียงทั้ง 17 แบบอย่างละ 200 ครั้ง

mute: host.master.gain=0, v2 ไม่รับ call ใหม่ขณะ muted; offline render ของ ultimate ที่ schedule ไว้ก่อน mute มี peak=0
pause: ปุ่มเกมทำ state=paused และ shared AudioContext=suspended; context time หยุดจริง delta=0; resume กลับ running และเวลาเดินต่อ
ไม่พบ leak ภายใต้ forced GC ใน Edge นี้; ไม่ใช่หลักประกัน Safari หรือการใช้งานยาวหลายชั่วโมง

### 7. Gameplay / test gates — PASS พร้อมประวัติ timeout

- git diff e8322d8 -- shared/ server/ ว่าง
- npm test -- --cache=false รอบแรก 729/732: timeout 5000ms ใน ninja.test.ts, seyrinAnim.test.ts, kaykitFx.test.ts; ไม่มี assertion failure
- รัน worker เดียว: npm test -- --maxWorkers=1 --no-file-parallelism --cache=false ผ่าน 732/732
- ปิด browser/server แล้วรันค่าเริ่มต้นซ้ำ npm test -- --cache=false ผ่าน **732/732, 41 files, 7.31s**
- npm run typecheck ผ่าน exit 0

เก็บ log ทุกครั้งใน [raw/](raw/) และ exit codes ใน checks.json / serial-checks.json / default-repeat.json; ไม่มีการแก้ tests เพื่อให้ผ่าน

### 8. Licence / runtime audio — PASS เฉพาะ audio scope

คำสั่ง git diff --stat e8322d8 -- '*.wav' '*.mp3' '*.ogg' ':!docs/qa/**' ไม่มีผลลัพธ์; ไฟล์ wav ใหม่ทั้งหมดเป็นหลักฐานผู้ผลิตใน docs/qa/w2-f-audio/wav
ตรวจ audio.ts และ src/exp/sfx*.ts: synthesis จาก oscillators, filtered PRNG noise และ generated convolution impulse; ไม่มี external audio URL, fetch/decodeAudioData หรือ HTMLAudio load ใน path นี้
เก็บ runtime requests ใน run จริง ไม่พบ audio file request; ไม่ได้สรุป licence ของ asset ประเภทอื่นในเกม

## ข้อเสนอเพื่อ integration

ให้ผู้ผลิตแก้ hard cap โดยตรวจทุกช่วง overlap รวมเสียงที่จองอนาคต และเพิ่ม regression test ที่ทำให้เกิด 27/34 concurrent sources ข้างต้น
ให้ผู้ผลิตแก้เวลาเริ่ม Meteor ไม่ให้ติดลบ โดยรักษา N impacts และเวลาที่ API รับ แล้วทดสอบ 0/0.1/0.25s ซ้ำ
ส่งตาราง warning และระยะ duck ให้ PM/ทีม A ตัดสินเกณฑ์ความเด่นและอายุ duck; ดำเนิน QA การฟังหลังแก้ ตามอำนาจทีมออกแบบ
หลังแก้ให้ independent QA ตรวจสามเรื่องนี้ซ้ำก่อน integrate; ยังไม่แนะนำเปิด v2 เป็นค่าเริ่มต้น

## สิ่งที่ยังไม่ทราบ / อุปกรณ์

- Android: **NOT TESTED — ยังไม่ได้ทดสอบ**
- iPhone: **NOT TESTED — ยังไม่ได้ทดสอบ**
- PC: **headless Edge / offline render เท่านั้น; ไม่มีมนุษย์ฟัง และไม่ใช่ผลมือถือ**
- ความชัดของ warning เมื่อฟังบนลำโพงมือถือ/หูฟัง, mobile CPU ของ convolver และ Safari autoplay ยังไม่ทราบ
- Meteor/ultimate ยังไม่มี event เชื่อม gameplay ใน prototype; ทดสอบ API/แล็บโดยตรง ไม่อ้างว่าได้ยินใน game event จริง

## ขอบเขตงานและ cleanup

เขียนเฉพาะ docs/qa/w2-f-audio-qa/; ไม่แก้ src/tests/tools หรือกฎ ไม่ใช้ Blender ไม่ build ไม่ push/merge/deploy
ไม่ commit (เป็นทางเลือกและไม่ได้ลอง จึงไม่อ้างว่า sandbox บล็อก commit)
ปิด Edge ทุก instance ผ่าน finally และหยุด Vite ที่เริ่มเองด้วย session interrupt; ตรวจ port 5404 ไม่เหลือ listener
ใช้ Node v26.13.1, Playwright จาก NODE_PATH ที่ผู้มอบงานระบุ, Edge executable ที่กำหนด และ Vite 6.4.6 port 5404 เท่านั้น
PowerShell เรียก npx.cmd/npm.cmd เพราะ script execution policy บล็อก npx.ps1; ไม่เปลี่ยน execution policy

## บทเรียน

การนับ connection ที่ไม่มี disconnect ไม่พิสูจน์ native-node leak; ควรตรวจ destroy events หลัง drain/GC ด้วย
Offline render ที่ปิด cap อาจยืนยัน metrics ได้ครบ แต่ไม่ยืนยัน hard cap ใน runtime; ต้องตรวจ start/stop ของ sources ที่ยอมรับจริง
