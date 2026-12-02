# Independent QA · W2-G bossfx · d38f32c

**Overall: FAIL — ยังไม่แนะนำให้รวมเข้าเกมจริง**

ผู้ตรวจ: Codex (คนละผู้ผลิต/ผู้ให้บริการกับ Claude Opus W2-G) · 2026-12-02 · branch `lane/boss-fx-v2` · ฐาน `e8322d8` · checkpoint `0d87e4b` · ตรวจแบบ read-only ต่อ source ผู้ผลิต

## ข้อเท็จจริง

ทดสอบบน Windows ด้วย **headless Edge + ANGLE SwiftShader**, Playwright จาก `NODE_PATH` ที่เจ้าของกำหนด, viewport 844×390 และ 932×430, DPR 1 เป็นหลัก ไม่ใช่ GPU จริงหรือ Safari/โทรศัพท์จริง ไม่มี Blender/งาน GPU หนักอื่นที่ผู้ตรวจเริ่ม ไม่ตั้ง `SYNES_SEYRIN_DIR` และใช้ `boss=old` ในชุดตรวจ layout/restart ที่เพิ่มเอง

- Android: **NOT TESTED — ยังไม่ได้ทดสอบ**
- iPhone: **NOT TESTED — ยังไม่ได้ทดสอบ**
- PC: **ทดสอบแล้วเฉพาะ headless Edge/SwiftShader** ไม่ใช้ผลนี้ยืนยัน FPS บน GPU หรือมือถือ

Vite ของผู้ตรวจใช้ `127.0.0.1:5406` เท่านั้น สร้าง production build ใต้ `raw/build/` แล้วเสิร์ฟด้วย `SYNES_STATIC` + `server/index.ts` พอร์ต 8080 หลังตรวจพอร์ตว่าง ฐานมาจาก `git archive e8322d8` สร้าง build แยกและเสิร์ฟ static ที่ 5407 ไม่ติดตั้ง dependency/เครื่องมือใหม่

หลักฐานย่อที่เก็บใน git: [evidence.json](evidence.json) พร้อม SHA256 ของ stats/source ที่สำคัญ หลักฐานภาพ/log/build อยู่ [raw/](raw/) **ไม่ commit** ตามคำสั่งเจ้าของ จึงต้องเก็บโฟลเดอร์นี้ไว้หากต้องตรวจซ้ำบนเครื่องอื่น

### ผลตามเกณฑ์ 1–8

| ข้อ | Verdict | ผลและหลักฐาน |
|---|---|---|
| 1 ปิด flag เทียบ main | **REVIEW** | calls/tris ตรงทั้งทุ่งและลานทุก tier; ไม่มี request chunk bossFxV2 และ preDraw เป็น null แต่ภาพไม่ตรงทุกกรณี ดูรายละเอียดด้านล่าง |
| 2 ทำซ้ำ README | **FAIL** | +3 calls/+486/+1,248 tris ถูกเฉพาะ mesh ใหม่ที่แยกวัด ไม่ใช่ต้นทุนภาพทั้งหมด ช่วงชนะเพิ่มจริง +23/+23/+43 calls; จำนวนภาพเหมือนกันและ Low programs/geometries ทำซ้ำไม่ได้ |
| 3 สีสงวน | **FAIL** | พบพิกเซล HSV เข้าเกณฑ์นอก telegraph ทั้งของเดิมและที่เพิ่มจากการเรนเดอร์ต้นแบบ ไม่อาจใช้สีต้นทางที่เป็นโทนเย็นแทนการตรวจภาพสุดท้าย |
| 4 ความชัด/DOM | **PASS** | ในเฟรมจริงที่ทดสอบ playerChanged=0, telegraph edgeChanged=0 ทุก tier; title ไม่ทับ silhouette ผู้เล่น/telegraph ในสอง viewport; กรณีสังเคราะห์มี edge เปลี่ยนเล็กน้อย ดูข้อจำกัด |
| 5 flash/flicker | **REVIEW** | เก็บตัวอย่าง 30 Hz รอบ intro/stun/phase/victory ไม่พบ full-screen flash; ความเปลี่ยนแสงสุทธิจาก VFX <1.5%/frame แต่ยังไม่ได้ทำ per-pixel local-flash frequency detector จึงไม่รับรองข้ออ้าง >3 flashes/s ทั้งภาพโดยเด็ดขาด |
| 6 perf/เพดาน/leak | **FAIL** | ไม่ยกเพดานเดิม: peak Low 65 >56, Medium 67 >60; Medium ช่วงชนะ delta +23 เกิน shared +8 อยู่แล้ว; restart มาตรฐานและหลังเปิดเอฟเฟกต์จริงไม่พบ resource โตต่อเนื่อง |
| 7 gameplay/regression | **PASS** | `git diff e8322d8 -- shared/ server/` ว่าง; npm test 734/734, 41 files; typecheck ผ่าน; production lifecycle 20/20 |
| 8 licence/provenance/ปู | **PASS** | ไม่มี asset เกมใหม่ใน diff; ไม่มีไฟล์/เนื้อหา `mon_boss_crab` ใต้ public/, dist/ และ build ที่ตรวจ; guard ปฏิเสธ crab และ unit test ผ่าน ไม่มีไฟล์ปูถูกนำมาตรวจหรือเผยแพร่ |

### 1. Flag off: counters ผ่าน แต่ภาพยังไม่ยืนยันความเหมือนทั้งหมด

ที่ seed=1, frame ที่เดิน sim 1 tick, กล้อง/viewport เดียวกัน ตัวเลข candidate/base ตรงกันทุกช่อง:

| ฉาก | Low calls / tris | Medium calls / tris | High calls / tris |
|---|---|---|---|
| ทุ่ง | 53 / 76,315 | 54 / 90,434 | 71 / 151,060 |
| ลาน (ก่อนเดินเข้า trigger) | 53 / 71,816 | 55 / 87,489 | 71 / 149,449 |

Canvas RGBA ของ Low/High ตรงทั้งสองฉาก ส่วน Medium ต่างทุ่ง 3,940 px (max channel delta 6) และลาน 6,029 px (max 7) ภาพ screenshot รวม DOM ต่างเพิ่มจากคำใบ้/การจางตามเวลาจริง: ทุ่ง Low 0, Medium 3,567, High 16,447 px; ลาน Low 0, Medium 21,353, High 16,178 px การต่างของ canvas กับ screenshot มีได้เพราะ screenshot ถ่ายภายหลัง readback

รันฉากต่อสู้ผู้ผลิตเดิมแบบ BFX_IDENT=1 ที่ seed=1 บน production builds: **candidate/base ตรง 75/81** ต่าง victory-f0/f1; control **base/base ตรง 50/81** มี Medium ต่างระดับ 3–5 channel และช่วง victory ต่างมากด้วย จึงยืนยันจำนวน 80/81 และ 78/81 ไม่ได้ และ control รอบนี้ยังไม่นิ่งพอชี้ว่าความต่างทั้งหมดเป็น regression ของ branch นี้

หลักฐาน: `raw/field-arena.json`, `*-field-*.rgba/png`, `*-boss-*.rgba/png`, `raw/identity-{candidate,base,control}/` และ `evidence.json.identity/control/fieldDiff`

### 2. จุดสำคัญ: +3 mesh calls ไม่เท่ากับต้นทุนรวม

รัน `tools/qa/bossfx-shots.mjs` เดิมซ้ำที่ seed=11 ทั้ง on/off ทุก tier (ไม่มีการแก้ source/harness ผู้ผลิต) ได้ผล:

| ระดับ | mesh เพิ่มสูงสุด calls / tris | ระหว่าง telegraph P1/P2 | delta ทั้งเฟรมที่ victory 0.6–0.9s | delta tris สูงสุดทั้งเฟรม |
|---|---|---|---|---|
| Low | +3 / +486 | +0 calls | **+23 calls** | **+3,138** |
| Medium | +3 / +1,248 | +1 call | **+23 calls** | **+3,878** |
| High | +3 / +1,248 | +1 call | **+43 calls** | **+6,610** |

ตัวอย่าง Medium victory-f2: off **39**, on **62**; victory-f3: off **38**, on **61** ส่วน High คือ 59→102 และ 58→101 ตามลำดับ เหตุผลสอดคล้องกับโค้ดที่คงโมเดลบอส 1.25s แทนการหายแบบเดิม 0.45s การซ่อนเฉพาะ `bossfx_ground/sprites/flare` ในเฟรมเปิด flag ยังคงโมเดลบอสไว้ จึงมองไม่เห็นต้นทุนส่วนนี้

**ข้อมูลผู้ผลิตเองก็มีตัวเลขเดียวกัน** ใน `docs/qa/w2-g-bossfx/data/budget.json`: `moments.victory.addCallsMax=23/23/43` และ `addTrisMax=3138/3878/6610` ตาราง README เลือก `addCallsInFrameMax`/`addTrisInFrameMax` ซึ่งตอบเฉพาะ mesh ใหม่ ไม่ครอบคลุมคำว่า “เพิ่มสูงสุดทั้งต้นแบบ” ดังนั้น “Rendering V2 +2 รวมเป็น +5 จาก +8” ใช้ยืนยันงบรวมไม่ได้ แม้ยังไม่ได้รวม Rendering V2 เข้ากับ branch นี้ Medium ก็มี delta +23 ในช่วงดังกล่าวแล้ว

Low intro รอบซ้ำมี delta +8/+7 ในสองเฟรมแรกด้วย แต่ shader/geometry warm-up ของ Low ต่างระหว่างรัน จึงไม่ใช้เป็นหลักฐานหลักของข้อบกพร่อง; กรณี victory ข้างต้นทำซ้ำได้และตรงข้อมูลผู้ผลิต

### ทะเบียนข้ออ้างของ README

| ข้ออ้าง | ผลตรวจ |
|---|---|
| Intro halo/ripple/dust/crown/title มีจริง | **PASS ด้านการปรากฏภาพ**: `raw/audit/intro-f*-*-on.png`; title ปรากฏระหว่างช่วง intro และหายก่อน telegraph แรกที่วัด |
| ตัวคูณ halo 1.75→1.2, สอง peak 0.3/0.95, ripple 3 วง, fade 0.2/2.15s | **REVIEW ตัวเลขภาพทั้งหมด**: constants/source สอดคล้อง แต่ไม่ได้แยกวัดความสว่าง/นับทุกวงจากภาพ; unit test การ์ด/telegraph ผ่านและ layout สุ่มเฟรมยืนยันการแยกเวลาดังกล่าว |
| Phase flare, shockwave, ผลึกฝั่งไกลกล้อง, violet sky มีจริง | **PASS ด้านภาพ**: `phase-f*-*-on.png`; ค่า 8 แฉก/0.7/0.8/1.8s/35%→16% ยังเป็น **REVIEW** สำหรับการวัดภาพครบทุกค่า |
| Stun pop/ring/orbit/glint มีจริง | **PASS ด้านภาพ**: `stun-f*-*-on.png`; source/test จำกัด pulse 1.25Hz และ glint ≤2Hz แต่ local pixel flicker detector ยัง **NOT TESTED** |
| Victory glow/shards/column/afterglow/result card มีจริง | **PASS ด้านภาพ**: `victory-f*-*-on.png`, `victory-card-*-on.png`; ระยะเสา ≤2.4m, sky +14%, fog 38%, fallback เมื่อบังผู้เล่นยัง **REVIEW** ด้านการวัด runtime แต่ละค่า |
| Highlight +3 ทุก tier, tris +486/+1,248 | **PASS เฉพาะ 3 mesh / FAIL หากใช้แทน delta ทั้ง prototype** ตามตารางข้างต้น |
| Normal fight Low +0, Medium/High +1 | **PASS** ใน telegraph P1/P2 ที่จับได้ ไม่ใช่ทุกสถานะของเกม |
| Textures ใหม่ 0 | **PASS**: 5→5, 6→6, 8→8 |
| Programs ใหม่ 0, geometries 70→73/72→75/75→78 | Medium/High **PASS**: 28→28/32→32 และ geometries 72→75/75→78; Low **REVIEW**: sparse harness ได้ programs 25→27, geometries 66→73 แทน 27→27/70→73; dense sampling อีกแบบได้ค่าต่างออกไป ต้อง warm-up ให้เท่ากันก่อนสรุป |
| Player/telegraph edge 0px จริง, synthetic 15/6,358px | **PASS** ทำซ้ำได้ทุก tier; synthetic ไม่ใช่จังหวะเกิดจริงของ sim |
| WarmNew ≤34, reservedNew ≤13 ตามวิธีผู้ผลิต | **PASS** ทำซ้ำ warmNew 34/33/33 และ reservedNew สูงสุด 13; **ไม่ใช่เกณฑ์ HSV ของเจ้าของ** |
| Hook names / once per moment | **PASS** ชื่อ onIntroPeak/onPhaseShift/onVictoryPeak มีและ fired; synthetic เรียก phase/stun เพิ่มอีกครั้งตามสคริปต์ ไม่ใช่เกมยิงซ้ำเอง |
| Hook peak ตรง 0.3/0.9s พอดี | **REVIEW จังหวะ callback**: dense intro 0.300, sparse intro 0.333; victory 0.933 ในหลักฐานทั้งผู้ตรวจและผู้ผลิต เป็นการตรวจ threshold ตอนวาดเฟรม ไม่ใช่เสียงที่ถูก schedule แบบตรงเวลาทั้งหมด |
| Flag-off 80/81, control 78/81 | **REVIEW** ทำซ้ำไม่ได้ตามข้อ 1 |
| Tests 734, typecheck, lifecycle 20 | **PASS** ทำซ้ำครบ |
| ไม่มี asset ภายนอก/ไม่มีการแก้ sim/camera เพิ่ม | **PASS** ตาม diff/source ที่ตรวจ; no allocation per event ยัง **REVIEW** เพราะไม่ได้ทำ allocation profiling |

### 3. สีสงวน: วัดภาพสุดท้ายด้วย HSV ที่เจ้าของกำหนด

ใช้ hue กลาง **25.6769° (#FF7A1A)** และ **350° (#FF3355)** ระยะเชิงมุม ±15°, S≥0.6, V≥0.5 ใน sRGB readback ของเฟรมเดียวกับการถ่ายหลักฐาน แยก telegraph mask จากการเรนเดอร์เฉพาะ warning บนพื้นดำ จึงไม่ตัดเพียงกรอบสี่เหลี่ยมใหญ่ทิ้ง

Low phase-f3 (0.63s) ไม่มี active telegraph: พบพิกเซลสีสงวน **107 px เมื่อเปิด / 92 px เมื่อปิด**; ซ่อนเฉพาะ 3 mesh แล้วเทียบเฟรมเดียวกันยังพบ **2 px ใหม่ภายนอก mask** แสงที่เปลี่ยนทั้งฉากไม่ได้ถูกตัดออกในการทดสอบแยก mesh นั้น จึงรายงานทั้ง count on/off และ in-frame separately

Telegraph P2: นอก mask Low **21/13**, Medium **35/27**, High **39/30** (on/off) แสดงว่าการตรวจสีของ material ต้นทางอย่างเดียวไม่รับรองสีที่ผสม/ส่องสว่างแล้ว รอบรวมพบสีสงวนนอก mask สูงสุด 2,047/2,150/1,927 px โดยมีของเดิม เช่น ring หลังจบ warning/รายละเอียดฉากอยู่ด้วย **ไม่กล่าวว่าทุกพิกเซลเหล่านี้สร้างใหม่โดย W2-G** แต่เกณฑ์ “ไม่มีนอก enemy telegraph” ยังไม่ผ่าน

ภาพ/ข้อมูล: `raw/audit/phase-f3-low-{on,off}.png`, `teleP2-*-{on,off}.png`, stats และ `evidence.json.audit.*.rows.strictOutside/strictNewOutside/offStrictOutside` การวัด canvas นี้ไม่รวม HUD/DOM จึงไม่อ้างว่าเป็นจำนวนสีทั้งหน้าจอรวม UI

### 4. Player, telegraph contrast และการ์ดชื่อ

ตัวตรวจผู้ผลิตที่รันซ้ำ: silhouette ผู้เล่นเปลี่ยน 0 px; ขอบ warning จริงเปลี่ยน 0 px ทุก tier; synthetic phase+stun ร่วม warning phase 2 เปลี่ยน 15/6,358 px ข้อมูล delta ตรงกับผู้ผลิต

เพิ่มการวัด local luminance contrast ระหว่างพิกเซลขอบ warning ที่สว่าง >200 กับพิกเซลห่าง 4px ที่ไม่มี mask (absolute luminance difference บนสเกล 0–1 ไม่ใช่ WCAG ratio):

| Warning | Low off→on | Medium off→on | High off→on |
|---|---|---|---|
| P1 | 0.134040→0.134040 | 0.126542→0.126542 | 0.126559→0.126559 |
| P2 | 0.131366→0.134100 | 0.129440→0.132274 | 0.129440→0.132274 |

ไม่พบ contrast ลดในตัวอย่างจริงเหล่านี้ อีกชุดที่ seed=1 ทั้ง 844×390 และ 932×430 การ์ดชื่อใน intro ที่จับได้ไม่ทับ silhouette ผู้เล่น (0px) และหายที่ tick65/66 ก่อน warning แรก tick67 จึงไม่มีเฟรมจริงที่ intro กับ warning ทำงานพร้อมกันในเส้นทางนี้

จึงเพิ่ม **กรณีสังเคราะห์**: ใส่ event intro/phase/stun บนเฟรมที่มี telegraph จริงโดยไม่เปลี่ยนรูปทรง telegraph มีหลักฐาน `raw/synthetic-{844,932}-{boss-start,boss-phase,stun}.png`; title/player/telegraph overlap=0px ที่วัดได้; warning contrast ยังประมาณ 0.102–0.104 กรณี phase ที่ 844 มี edgeChanged 2px ทั้งนี้ synthetic ซ้อน event ต่อกัน ไม่ใช่ isolated benchmark ของแต่ละ event และไม่ใช่พฤติกรรมที่ sim จริงทำได้

**ขอบเขต PASS** คือสอง viewport/กล้อง/ตำแหน่งที่ตรวจ ไม่ใช่การพิสูจน์ว่า DOM ไม่มีทางทับ warning ในทุกกล้อง/ทุกตำแหน่ง

### 5. แสงและ flicker

เพิ่มการอ่าน framebuffer ระหว่างเดิน sim ทุก tick: intro 57, stun 69, phase 42, victory 121 samples ต่อ tier (victory เดิน render clock ถึง 4s) ความสว่างเฉลี่ยเปลี่ยนมากสุดในภาพรวมบางเฟรมถึง ~5.37% ใน intro และ ~3.39% ใน victory แต่ฐานปิด flag ก็เปลี่ยนด้วย จึงห้ามเหมารวมว่าเป็น flash ใหม่

หลังหักค่า mean ของ off ณ sample เดียวกัน delta ต่อเฟรมของเอฟเฟกต์สูงสุด intro **0.168%**, stun **0.042%**, phase **1.305%**, victory **1.130%** สนับสนุนข้ออ้างแสงเพิ่มแบบค่อยเป็นค่อยไปในเงื่อนไขที่วัด สัดส่วนพิกเซล luminance>0.9 สูงสุดประมาณ **4.50%** ไม่พบ flash เต็มจอในภาพตัวอย่าง

ยังไม่ได้วัดจำนวนการสลับขึ้น/ลงของแสงรายพิกเซลในหน้าต่าง 1s; mean luminance ไม่สามารถตัดปัญหา localized flicker ออกได้ จึงให้ REVIEW ต่อเกณฑ์รวมข้อ 5 แม้ constants/unit tests จำกัด oscillator ≤2Hz และภาพที่เปิดดูไม่พบ rapid flicker

### 6. เพดานและ restart

ยึด `docs/art/ART_INTEGRATION_READINESS.md` §7 และ `docs/qa/KNOWN_ISSUES.md`: Low ≤56, Medium ≤60; **ไม่ปรับเพดานเพื่อให้ผ่าน** KPI-001 เป็นของเดิมและไม่ใช่เหตุให้โทษงานนี้ทุกอย่าง แต่ผลต้นแบบยังเรียกว่า “ผ่านเพดาน” ไม่ได้ และต้นทุนส่วนต่างชัยชนะที่เพิ่มใหม่สูงกว่า +8 ชัดเจน

Dense sampling ที่ seed=11, on: peak calls **65/67/107**, tris **64,717/72,975/133,025**, textures **5/6/8**, geometries **73/75/78**; JS heap ที่อ่านสูงสุด **55,196,370 / 57,872,788 / 87,917,333 bytes** (~52.64/55.19/83.84 MiB) ตัวเลข heap มี overhead การอ่านภาพและ GC ของ QA จึงไม่ใช่ retained heap ของเกมล้วน

ไม่พบเพดาน tris รวม/geometry count/High calls ที่ล็อกไว้สำหรับกรณีนี้ งบ +60k tris medium ผ่านในเชิง delta แต่ไม่ชดเชย calls ที่เกิน ค่า texture ≤64MB และ heap ≤80MB ใน PM pack เป็น **ข้อเสนอเริ่มต้น ยังไม่ล็อก** จึงไม่ใช้ผ่าน/ตกแทนเพดานที่อนุมัติ จำนวน texture ไม่ได้เท่ากับ MB ของ GPU texture และยังไม่ได้วัด GPU texture bytes

- `node tools/qa/restart-leak.mjs 'http://127.0.0.1:5406/?bossfx=v2&boss=old&offline&start=boss&qaBase=' - high 5`: 6 readings คงที่ **55 geometries / 8 textures / 23 programs**; `qaBase=` รับ suffix `/?ruleset=...` ที่เครื่องมือเติมเอง จึงรักษา query bossfx ไว้ได้โดยไม่แก้เครื่องมือ
- ชุดมาตรฐานไม่ได้เดินเข้า boss trigger จึงเพิ่ม `restart-active.mjs`: เดินเข้า intro ทุกครั้ง ตรวจ fx=true, introFired=true, bossStarted=true และ DOM card=1 ทุก 6 readings ได้ geometries **64,62,62,61,62,62**, textures **8 ทุกครั้ง**, programs **27,26,26,25,26,26** ไม่มีโตหลัง round1; heap ไม่โตต่อเนื่อง
- ยังไม่ได้ทดสอบ restart หลังครบ intro→phase→stun→victory ทุกครั้ง, heap retained หลังบังคับ GC, หรือ long-session leak

### 7–8. Regression, provenance และการกันปู

`raw/test.txt`: 734/734 ผ่าน; `raw/typecheck.txt`: ผ่าน; `raw/lifecycle.txt`: 20/20 ผ่านบน production build พอร์ต 8080 (default flag off เช่นเดียวกับผู้ผลิต) สิ่งนี้ไม่ใช่ lifecycle ทั้ง 20 กรณีที่เปิด bossfx; restart-active และ layout เป็น coverage เปิด flag เพิ่มต่างหาก

ไม่มี diff ใต้ `shared/`/`server/` หรือ asset เกมใต้ `public/` เทียบ e8322d8 ไฟล์ใหม่ของงานภาพเกมคือ `src/exp/bossFxCore.ts`/`bossFxV2.ts` เป็น procedural TypeScript ของผู้ผลิต ไม่ใช่ GLB/PNG/texture จากภายนอก SHA256 อยู่ `evidence.json.rawManifest` ไม่มี asset ใหม่ให้ลงทะเบียน จึงไม่มีแถวใหม่ใน `docs/ASSETS.md` เป็นข้อยกเว้น N/A ที่สมเหตุผล ภาพ jpg ใน docs ของผู้ผลิตเป็น QA capture ไม่ใช่ asset ส่งเข้าเกม

`src/boss/profile.ts::bossPictureFor` เลือก crab เฉพาะ ruleset ที่กำหนดเมื่อมีช่องทางไฟล์และไม่มี boss=old; `main.ts` ส่งผลนั้นเข้า `bossFxOn`; `bossFxOn` เป็นเงื่อนไข `query.get('bossfx')==='v2' && picture==='prismback'` จึงไม่มีเส้นทางสร้าง BossFxV2 เมื่อ picture เป็น crab Unit test ทั้ง crab และ flag ไม่ตรงผ่าน ไม่มีการทดสอบด้วยการโหลดไฟล์ปูจริงเพราะ licence ไม่ทราบและเจ้าของพักเผยแพร่

สแกนทั้งชื่อไฟล์และเนื้อหา public/, dist/, และ raw/build/ ไม่พบ `mon_boss_crab` ผลนี้รับรองเฉพาะ snapshot/build ปกติที่ตรวจ **ไม่รับรอง build ในอนาคตที่ตั้ง SYNES_SEYRIN_PUBLIC=1** ซึ่งเป็นอีกเส้นทางใน build plugin และไม่ได้ใช้รอบนี้

## ข้อค้นพบและข้อเสนอสำหรับเจ้าของ

1. **แก้การรายงานงบและต้นทุน victory ก่อนรับงาน:** นับโมเดลที่คงอยู่เพิ่มด้วย ต้นทุน medium จริง +23 calls เกิน shared +8; ส่งให้ผู้ผลิต/ทีม A ตัดสินวิธีปรับ โดย QA ไม่เปลี่ยนดีไซน์หรือ source เอง
2. **สีสงวนยังไม่ผ่านภาพสุดท้าย:** แยก inherited pixels กับพิกเซลที่แสงใหม่ผลักเข้า HSV ให้ชัด และให้ทีม A ตัดสิน/แก้ก่อนตรวจซ้ำ ไม่ยกเว้นด้วยเหตุว่าสี material เป็นโทนเย็น
3. **หลักฐาน identity ยังไม่เสถียร:** ต้องทำ asset/shader readiness และเวลา DOM/อนุภาคให้ควบคุมได้ แล้วรัน base/base ให้เสถียรก่อนรับคำว่า flag off เหมือนเดิมทุกพิกเซล

**ข้อเสนอ integration: HOLD** เก็บไว้เป็น prototype หลัง flag เพื่อให้ทีม A ตรวจภาพได้ แต่ยังไม่ merge/deploy/อนุมัติ asset ใช้จริง ผล PASS ของ regression และ restart ไม่ลบ FAIL ของงบและสี ให้ PM ตรวจรายงานซ้ำก่อนส่งต่อเจ้าของ

## สิ่งที่ยังไม่ทราบ / บทเรียน

- Android/iPhone จริง, Safari, FPS, overdraw, GPU/thermal และเวลาจริง: ยังไม่ได้ทดสอบ
- Rendering V2 รวมจริงกับ BossFX, local flicker frequency, allocation profiling, GPU texture MB, retained heap/long-session: ยังไม่ได้ทดสอบ
- รายละเอียดตัวคูณภาพทุกค่าและทุกสถานการณ์ fallback/ทุกกล้อง: ยังไม่ยืนยันครบตามตารางข้ออ้าง
- Playwright ถ่ายภาพครั้งแรกรอฟอนต์จน timeout จึงรันใหม่ด้วย `PW_TEST_SCREENSHOT_NO_FONTS_READY=1`; screenshot DOM มีข้อจำกัดเรื่อง readiness/time ต้องอ้าง canvas identity แยก
- บทเรียน: ซ่อน mesh ของโมดูลในเฟรมเดียวกันวัดต้นทุนโมดูลได้ แต่ไม่ครอบคลุม lifetime ของโมเดลเดิมที่ prototype เปลี่ยน; ต้องมี end-to-end on/off ณ เวลาเดียวกันเสมอ

## สถานะส่งงาน

เพิ่มเฉพาะไฟล์ใต้ `docs/qa/w2-g-bossfx-qa/`; ไม่แก้ source ผู้ผลิต ไม่ push/merge/deploy รายการ commit/ข้อจำกัด sandbox และการหยุด server จะบันทึกท้ายหัวข้อนี้หลังจบการตรวจ

**ผลส่งงานสุดท้าย:** หยุด dev server 5406 และ static server 8080/5407 ของผู้ตรวจแล้ว `git diff --exit-code` ว่าง source ผู้ผลิตไม่เปลี่ยน Local commit = **BLOCKED**: `git add` ถูก filesystem sandbox ปฏิเสธการสร้าง `C:/Users/PC-01/Documents/ChatGPT/Synes Online/Synes-Online/.git/worktrees/boss-fx/index.lock` (Permission denied) จึงไม่มี QA commit ใหม่ และไม่มี push/merge/deploy

HEAD ที่ตรวจและ HEAD สุดท้ายยังเป็น **d38f32c** เตรียมข้อความ commit ตาม trailer ที่เจ้าของกำหนดไว้ใน `commit-message.txt` แล้ว ไฟล์ QA 10 ไฟล์ยังเป็น untracked ภายใต้โฟลเดอร์ที่อนุญาต; raw/ และ harness ที่ generate ถูก ignore
