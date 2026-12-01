# CX-1 · Independent QA · 2026-12-02

## ข้อเท็จจริง

- ตรวจ worktree นี้เท่านั้น: detached HEAD `093e39ff534c296ab373f322c54058e6ae02d3bf` ไม่มีการแก้โค้ดเกมหรือใช้คำสั่ง git ที่เปลี่ยนสถานะ
- อ่าน AGENTS.md, CLAUDE.md ข้อ 0/2/6, HANDOFF.md สามหัวข้อท้าย รวมถึงข้อมูลโปรเจค ทะเบียนงาน และ L-027
- PC: Edge headless ผ่าน Playwright ที่ติดมากับ Codex runtime; viewport 844×390, DPR 1, ใช้ SwiftShader ไม่ใช่ GPU ของมือถือ
- Android: **ยังไม่ได้ทดสอบ** · iPhone: **ยังไม่ได้ทดสอบ** · ผล UA/touch/layout emulation ใน lifecycle เป็นผล PC เท่านั้น
- ไม่ติดตั้ง/ดาวน์โหลดเครื่องมือ ไม่แตะ worktree อื่น ไม่ commit/push/merge/checkout/deploy

## สรุปต่อข้อ

| ข้อ | สถานะ | หลักฐาน/ขอบเขต |
|---|---|---|
| 1 · npm test | PASS | 718 ผ่าน / 0 ไม่ผ่าน; 39 test files ผ่าน [log](npm-test.log) |
| 1 · typecheck | PASS | exit 0; TypeScript ไม่รายงาน error [log](typecheck.log) |
| 2 · build | PASS | exit 0; มีคำเตือน chunk ใหญ่กว่า 900 kB [log](build.log) |
| 2 · lifecycle | PASS | 20/20 [log](lifecycle.log); รายละเอียดทุกข้อด้านล่าง |
| 3 · วัด 9 ฉาก | PASS | วัดจริงครบ; ตารางด้านล่าง ใช้ตัวสำรองเซย์ริน/บอสตามไฟล์ที่มี |
| 3 · เทียบ baseline บิลด์ PM แบบ asset เดียวกัน | NOT TESTED | private hero/boss pair ไม่มีใน worktree นี้; ตัวเลขต่างกันยังไม่พิสูจน์ regression |
| 3 · เกณฑ์ Golden Reference เดิม 56/60 calls | FAIL | ฉากเริ่มเกินเกณฑ์เดิม; ADR-019 ระบุว่าเกินอยู่แล้ว และเพดานใหม่ยังรอทีม A ไม่ได้ปรับเกณฑ์เพื่อให้ผ่าน |
| 4 · ตัวละครเซย์รินจริง × 5 ช่อง | NOT TESTED | ได้ทดสอบ ruleset/VFX บนตัวสำรอง; โมเดลเซย์รินจริงไม่ได้โหลด |
| 4 · KayKit 6 ตัว × 5 ช่อง | PASS | action-start เป็นหลักฐานว่าคำสั่งทำงานจริง พร้อมภาพและ VFX counters |
| 4 · ไม่มี console error ตลอด boot | FAIL | พบ HTTP 404 และ fallback; ดูรายการ URL ด้านล่าง |
| 5 · retry ทำงาน / GPU counts | PASS | retry พบ respawn 5/5; geometries/textures คงที่ 79/67 |
| 5 · JS heap ไม่โตต่อเนื่อง | FAIL | หลัง GC โต 5/5 รอบ รวม 381496 bytes (+1.15%); ยังไม่พิสูจน์ว่าเป็น leak |
| 5 · ปุ่มเริ่มรอบใหม่ 5 รอบ | FAIL | textures 68→109→150→191→232→273 (+41/รอบ), geometries 80 คงที่; heap โตด้วย |
| 5 · WebGL2 / context recovery | PASS | WebGL2 ใช้ได้; lifecycle จำลอง context loss แล้วกู้คืนผ่าน |
| 5 · context lost ครอบคลุมทุกหน้า action รอบหลัก | NOT TESTED | เก็บตัวนับในฉาก/memory และรอบ combo แล้ว; รอบหลักไม่ได้อ่านตัวนับหลังทุก action จึงไม่ยืนยันทั้งรอบ |
| Android / iPhone | NOT TESTED | ยังไม่ได้ทดสอบบนอุปกรณ์จริง |

## คำสั่งและวิธีทดสอบ

```powershell
$env:PATH='%USERPROFILE%\AppData\Local\Programs\nodejs-v26;'+$env:PATH
$env:NODE_PATH="$env:USERPROFILE\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
node -e "console.log(require.resolve('playwright')); console.log(!!require('playwright').chromium)"
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd run server
node tools/qa/lifecycle.mjs http://localhost:8080
# ปิด production server หลัง lifecycle จบ แล้วเปิด dev server
npm.cmd run dev -- --host 127.0.0.1
node docs/qa/cx1-2026-12-02/browser-qa.cjs
node docs/qa/cx1-2026-12-02/combo-qa.cjs
```

- require Playwright แบบไม่กำหนด NODE_PATH หา module ไม่พบ; ใช้ตำแหน่ง runtime ที่ repo ระบุใน L-027 แล้ว require สำเร็จ ([หลักฐาน](playwright-check.log)) ไม่ติดตั้งเพิ่ม
- URL dev ต้องเพิ่ม `ruleset=ninja-roam-1` เพื่อเข้าหน้าเซย์ริน; ใช้ `autostart&debug&seed=4&q=low|medium|high` แล้วเพิ่ม `bot=1` และ `start=boss` ตามตาราง
- ไม่ใช้ตัวเลข FPS บน HUD ในโหมด qafreeze เป็นหลักฐาน performance; งานนี้วัด calls/tris และ resource counts เท่านั้น
- ฉาก: รอ playing + 1.5 วินาที อ่าน renderer.info ณ เวลานั้น; tick ในตารางแสดงว่าฉาก bot เป็น snapshot ต้นรอบ ไม่ใช่ค่าสูงสุดทั้งการวิ่ง
- สกิล: q=high, qafreeze; กดปุ่ม keyboard ที่เกม bind จริง แล้ว stepTicks ทีละ tick ผ่าน sim/render ของเกม; ไม่เรียกสร้าง VFX โดยตรง ตรวจ events action-start และเก็บ snapshot ทุก tick
- รอบคอมโบแรกเว้น 30 ticks จนพ้น reset window จึงได้ท่า 0 ซ้ำ ไม่นับเป็นการผ่านคอมโบ; รันทดสอบซ้ำแยกด้วยช่วง 16 ticks ต่อการกด ได้หลักฐานใน combo-results.json และแทนภาพ combo ด้วยรอบที่ถูกต้อง
- calls รูปแบบ withFx/without (Δ) จาก hooks ที่ render scene ซ้ำ; เป็นค่าของเฟรมที่เก็บ ไม่ใช่ draw calls สูงสุดตลอดทุกเฟรม; max tris มาจากการอ่านทุก tick ในช่วงที่ทดสอบ

## Lifecycle ทุกข้อ

| สถานะ | ข้อทดสอบและผล |
|---|---|
| PASS | app switch pauses the sim  — state=paused ticks 23→23 |
| PASS | return shows tap-to-resume (no instant damage) |
| PASS | resume continues the run |
| PASS | no page errors (app switch) |
| PASS | online run survives signal loss (sim is local)  — during="กำลังบันทึกผล…" |
| PASS | result is verified after reconnect  — ✅ บันทึกผลแล้ว: อันดับ S💰 240 ทอง · ✨ 600 EXPได้รับ เศษเขาป |
| PASS | no page errors (offline) |
| PASS | context loss shows recovery overlay |
| PASS | context restore → game continues |
| PASS | no page errors (context loss) |
| PASS | starts without fullscreen (in-app browser UA) |
| PASS | touch joystick moves the player  — z 1.50 → -5.59 |
| PASS | attack button registers a swing |
| PASS | no page errors (in-app) |
| PASS | layout 640x360: no overlaps/offscreen |
| PASS | layout 760x360: no overlaps/offscreen |
| PASS | layout 844x390: no overlaps/offscreen |
| PASS | layout 932x430: no overlaps/offscreen |
| PASS | layout 1280x720: no overlaps/offscreen |
| PASS | layout 390x844: portrait shows rotate prompt |

ภาพ layout: [640x360](layout-640x360.png) · [760x360](layout-760x360.png) · [844x390](layout-844x390.png) · [932x430](layout-932x430.png) · [1280x720](layout-1280x720.png) · [390x844](layout-390x844.png)

## ฉาก / draw calls / triangles

| ฉาก | q | tick | Calls | Tris | ภาพ |
|---|---|---:|---:|---:|---|
| start | low | 34 | 106 | 168151 | [ภาพ](scene-start-low.png) |
| start | medium | 33 | 107 | 182429 | [ภาพ](scene-start-medium.png) |
| start | high | 21 | 168 | 341415 | [ภาพ](scene-start-high.png) |
| field | low | 35 | 105 | 167656 | [ภาพ](scene-field-low.png) |
| field | medium | 34 | 105 | 181717 | [ภาพ](scene-field-medium.png) |
| field | high | 24 | 167 | 341899 | [ภาพ](scene-field-high.png) |
| boss | low | 34 | 80 | 153272 | [ภาพ](scene-boss-low.png) |
| boss | medium | 32 | 82 | 169124 | [ภาพ](scene-boss-medium.png) |
| boss | high | 24 | 169 | 348724 | [ภาพ](scene-boss-high.png) |

Baseline PM ฉากเริ่ม: low/medium/high = 105/106/166 calls และประมาณ 175k/190k/356k tris. รอบนี้ 106/107/168 calls และ 168151/182429/341415 tris. ความต่างของ calls = +1/+1/+2; ชุด asset ไม่ตรงกันจึงไม่ตัดสิน PASS/FAIL เทียบ baseline.

## ตัวละคร × การกระทำ

| ตัวละคร | ช่อง | สถานะ | action-start | Ninja calls | Layered calls | max layered tris | ภาพ |
|---|---|---|---|---|---|---:|---|
| seyrin | combo | NOT TESTED¹ | attack 0, attack 1, attack 2 | 168/168 (Δ0) | 168/168 (Δ0) | 0 | [ภาพ](seyrin-combo.png) |
| seyrin | skill1 | NOT TESTED¹ | echo_needle | 170/169 (Δ1) | 170/169 (Δ1) | 476 | [ภาพ](seyrin-skill1.png) |
| seyrin | skill2 | NOT TESTED¹ | chime_storm | 169/169 (Δ0) | 169/168 (Δ1) | 1284 | [ภาพ](seyrin-skill2.png) |
| seyrin | skill3 | NOT TESTED¹ | resonant_knot | 170/169 (Δ1) | 170/169 (Δ1) | 1270 | [ภาพ](seyrin-skill3.png) |
| seyrin | ult | NOT TESTED¹ | lumen_loom | 170/169 (Δ1) | 170/169 (Δ1) | 1786 | [ภาพ](seyrin-ult.png) |
| knight | combo | PASS | attack 0, attack 1, attack 2 | 167/166 (Δ1) | 167/167 (Δ0) | 0 | [ภาพ](knight-combo.png) |
| knight | skill1 | PASS | echo_needle | 168/167 (Δ1) | 168/167 (Δ1) | 502 | [ภาพ](knight-skill1.png) |
| knight | skill2 | PASS | chime_storm | 167/167 (Δ0) | 167/166 (Δ1) | 1284 | [ภาพ](knight-skill2.png) |
| knight | skill3 | PASS | resonant_knot | 168/167 (Δ1) | 168/167 (Δ1) | 1270 | [ภาพ](knight-skill3.png) |
| knight | ult | PASS | lumen_loom | 168/167 (Δ1) | 168/167 (Δ1) | 1786 | [ภาพ](knight-ult.png) |
| barbarian | combo | PASS | attack 0, attack 1, attack 2 | 167/166 (Δ1) | 167/167 (Δ0) | 0 | [ภาพ](barbarian-combo.png) |
| barbarian | skill1 | PASS | echo_needle | 168/167 (Δ1) | 168/167 (Δ1) | 492 | [ภาพ](barbarian-skill1.png) |
| barbarian | skill2 | PASS | chime_storm | 167/167 (Δ0) | 167/166 (Δ1) | 1148 | [ภาพ](barbarian-skill2.png) |
| barbarian | skill3 | PASS | resonant_knot | 168/167 (Δ1) | 168/167 (Δ1) | 1270 | [ภาพ](barbarian-skill3.png) |
| barbarian | ult | PASS | lumen_loom | 168/167 (Δ1) | 168/167 (Δ1) | 1786 | [ภาพ](barbarian-ult.png) |
| mage | combo | PASS | attack 0, attack 1, attack 2 | 167/166 (Δ1) | 167/167 (Δ0) | 0 | [ภาพ](mage-combo.png) |
| mage | skill1 | PASS | echo_needle | 168/167 (Δ1) | 168/167 (Δ1) | 502 | [ภาพ](mage-skill1.png) |
| mage | skill2 | PASS | chime_storm | 167/167 (Δ0) | 167/166 (Δ1) | 1284 | [ภาพ](mage-skill2.png) |
| mage | skill3 | PASS | resonant_knot | 168/167 (Δ1) | 168/167 (Δ1) | 1270 | [ภาพ](mage-skill3.png) |
| mage | ult | PASS | lumen_loom | 168/167 (Δ1) | 168/167 (Δ1) | 1778 | [ภาพ](mage-ult.png) |
| ranger | combo | PASS | attack 0, attack 1, attack 2 | 169/168 (Δ1) | 169/169 (Δ0) | 0 | [ภาพ](ranger-combo.png) |
| ranger | skill1 | PASS | echo_needle | 170/169 (Δ1) | 170/169 (Δ1) | 480 | [ภาพ](ranger-skill1.png) |
| ranger | skill2 | PASS | chime_storm | 169/169 (Δ0) | 169/168 (Δ1) | 1284 | [ภาพ](ranger-skill2.png) |
| ranger | skill3 | PASS | resonant_knot | 170/169 (Δ1) | 170/169 (Δ1) | 1270 | [ภาพ](ranger-skill3.png) |
| ranger | ult | PASS | lumen_loom | 170/169 (Δ1) | 170/169 (Δ1) | 1786 | [ภาพ](ranger-ult.png) |
| rogue | combo | PASS | attack 0, attack 1, attack 2 | 169/168 (Δ1) | 169/169 (Δ0) | 0 | [ภาพ](rogue-combo.png) |
| rogue | skill1 | PASS | echo_needle | 170/169 (Δ1) | 170/169 (Δ1) | 476 | [ภาพ](rogue-skill1.png) |
| rogue | skill2 | PASS | chime_storm | 169/169 (Δ0) | 169/168 (Δ1) | 1284 | [ภาพ](rogue-skill2.png) |
| rogue | skill3 | PASS | resonant_knot | 170/169 (Δ1) | 170/169 (Δ1) | 1270 | [ภาพ](rogue-skill3.png) |
| rogue | ult | PASS | lumen_loom | 170/169 (Δ1) | 170/169 (Δ1) | 1786 | [ภาพ](rogue-ult.png) |
| rogue_hooded | combo | PASS | attack 0, attack 1, attack 2 | 169/168 (Δ1) | 169/169 (Δ0) | 0 | [ภาพ](rogue_hooded-combo.png) |
| rogue_hooded | skill1 | PASS | echo_needle | 170/169 (Δ1) | 170/169 (Δ1) | 500 | [ภาพ](rogue_hooded-skill1.png) |
| rogue_hooded | skill2 | PASS | chime_storm | 169/169 (Δ0) | 169/168 (Δ1) | 1284 | [ภาพ](rogue_hooded-skill2.png) |
| rogue_hooded | skill3 | PASS | resonant_knot | 170/169 (Δ1) | 170/169 (Δ1) | 1270 | [ภาพ](rogue_hooded-skill3.png) |
| rogue_hooded | ult | PASS | lumen_loom | 170/169 (Δ1) | 170/169 (Δ1) | 1786 | [ภาพ](rogue_hooded-ult.png) |

¹ เซย์ริน: ตัวสำรองทำงานจริง แต่ยังไม่ได้ทดสอบโมเดลเซย์รินจริง; ค่าที่แสดงเป็นของตัวสำรอง. PASS ของ KayKit เป็นการยืนยัน event/VFX/เพดานในช่วงทดสอบ ไม่ใช่การอนุมัติ asset หรือรับรองคุณภาพภาพทุกเฟรม.

ข้อมูลตัวละครที่หน้าเกมรายงาน:

- seyrin: ninja-roam-1 · ตัวสำรอง Wayfarer · ไม่พบไฟล์เซย์รินใน inbox · look=seyrin
- knight: ตัวผู้เล่น: อัศวิน (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=knight
- barbarian: ตัวผู้เล่น: นักรบเถื่อน (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=barbarian
- mage: ตัวผู้เล่น: นักเวท (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=mage
- ranger: ตัวผู้เล่น: นักธนู (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=ranger
- rogue: ตัวผู้เล่น: นักย่อง (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=rogue
- rogue_hooded: ตัวผู้เล่น: นักย่องฮู้ด (KayKit, CC0) · REVIEW ยังไม่อนุมัติ · look=rogue_hooded

## Console / ข้อจำกัด / regression

- รายการ console/pageerror ทั้งหมด: [browser-results.json](browser-results.json); HTTP URLs: [combo-results.json](combo-results.json).
- ไม่พบ private pair `char_hero001_ninja_preview_v01` / `mon_boss_crab_v03` ใน worktree; ไม่คัดลอกจากโฟลเดอร์อื่นตามข้อจำกัดงาน.
- สถานะ console ตอน boot ไม่ผ่านเพราะ HTTP 404; การยืนยันว่าเป็น regression ใหม่จาก commit ก่อนหน้า: NOT TESTED.

- pageerror ที่จับได้ในรอบหลัก: 0; console error: 72; ขณะ action ที่จับได้: 0.

- `404 http://localhost:5173/__seyrin/hero.glb`
- `404 http://localhost:5173/__seyrin/hero.manifest.json`
- `404 http://localhost:5173/__seyrin/boss.glb`
- `404 http://localhost:5173/__seyrin/boss.manifest.json`

## Memory และ WebGL

retry ใช้สถานะ QA จำลอง down (`ns.down=true`, downTick ย้อน 30, hp=0) แล้วกด R ผ่าน input ของเกม; ตรวจ event respawn ก่อนวัด ไม่ใช่การตายตามธรรมชาติหรือ reload. หลัง retry เดิน sim อีก 60 ticks แล้วบังคับ `HeapProfiler.collectGarbage`.

| รอบ | Heap bytes หลัง GC | Geometries | Textures | respawn event | Context lost |
|---:|---:|---:|---:|---|---:|
| 0 | 33303666 | 79 | 67 | baseline | 0 |
| 1 | 33468286 | 79 | 67 | พบ | 0 |
| 2 | 33507694 | 79 | 67 | พบ | 0 |
| 3 | 33590706 | 79 | 67 | พบ | 0 |
| 4 | 33642462 | 79 | 67 | พบ | 0 |
| 5 | 33685162 | 79 | 67 | พบ | 0 |

Renderer: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`. WebGL2=true. ค่าบนตารางฉากและ memory ไม่พบ context lost ที่เกิดเอง; รอบ combo มี 0 ครั้ง. Lifecycle มี context loss ที่สั่งจำลอง 1 ครั้งและผ่านการกู้คืน. ไม่ได้ยืนยันว่า context ไม่เคยสูญหายในทุกหน้า action ของรอบหลัก เพราะตัวนับถูก reset ตอน navigation และไม่ได้เก็บหลังทุก action.

**ข้อสรุป memory:** retry ทำงาน 5/5 และ GPU resource counts คงที่ แต่ JS heap หลัง GC โตต่อเนื่องจาก 33303666 เป็น 33685162 bytes (+381496 bytes, +1.15%) จึงไม่ผ่านการตรวจว่า heap ไม่โตต่อเนื่อง. ยังยืนยัน memory leak ไม่ได้: มี input/QA logs สะสมตาม tick ในเกม และยังไม่ได้วิเคราะห์ retained paths. ดูผลปุ่มเริ่มรอบใหม่เพิ่มเติมท้ายรายงาน.

## ข้อเสนอ

- ให้ PM เตรียม hero/boss pair ใน worktree QA ที่ได้รับอนุญาต แล้วตรวจเซย์รินจริงกับ baseline ด้วยชุด asset เดียวกันอีกครั้ง.
- ทดสอบ Android Chrome และ iPhone Safari บนอุปกรณ์จริงก่อนตัดสิน performance, memory pressure และ context loss บนมือถือ.

## สิ่งที่ยังไม่ทราบ

- ผลบน Android/iPhone จริง, native GPU ของ PC, peak tris ทุกสถานการณ์ที่มีศัตรูหนาแน่น และ memory หลังเล่นระยะยาว.
- ความต่าง draw calls เกิดจากแต่ละสาเหตุเท่าใด; ยังแยก asset/fallback/tick ของ snapshot ไม่ได้.

## บทเรียน

- L-027 ใช้งานได้: require Playwright ผ่าน NODE_PATH ของ Codex runtime กับ Edge ที่ติดเครื่อง ไม่ต้องดาวน์โหลด.
- คอมโบต้องพิสูจน์ action-start ของ step 0/1/2; ภาพจากการกด attack สามครั้งเพียงอย่างเดียวไม่พอยืนยันคอมโบ.
- worktree detached ไม่มี private inbox pairs โดยอัตโนมัติ ต้องบันทึก fallback ก่อนตีความ perf.

## ไฟล์หลักฐานและการปิดงาน

- [browser-qa.cjs](browser-qa.cjs), [browser.log](browser.log), [browser-results.json](browser-results.json): ฉาก/สกิล/retry และ snapshot ราย tick.
- [combo-qa.cjs](combo-qa.cjs), [combo.log](combo.log), [combo-results.json](combo-results.json): คอมโบที่กดภายในหน้าต่างต่อท่า พร้อมข้อมูลตัวละครและ HTTP status.
- lifecycle ปิด browser สำเร็จ (exit 0); สคริปต์ browser/combo มี finally ปิด browser และบันทึก closed=true.
- สถานะ server/port หลังจบ: ดู [cleanup.log](cleanup.log).

## ประเด็น FAIL เพิ่มเติม: ปุ่มเริ่มรอบใหม่ทำให้ textures โตทุกครั้ง

ทดสอบเพิ่มเติมผ่าน UI จริงบน rogue_hooded, q=high, qafreeze: กดปุ่มพัก → ปุ่มเริ่มรอบใหม่ (`#btn-pause` → `#btn-restart`) 5 รอบ ตรวจว่า world เปลี่ยนเป็น object ใหม่ เดิน sim 60 ticks และบังคับ GC ก่อนอ่าน renderer.info.memory. ไม่ใช้การจำลอง down ในชุดนี้.

| รอบเริ่มใหม่ | Heap bytes หลัง GC | Geometries | Textures |
|---:|---:|---:|---:|
| 0 | 34863733 | 80 | 68 |
| 1 | 35502715 | 80 | 109 |
| 2 | 35733503 | 80 | 150 |
| 3 | 35862539 | 80 | 191 |
| 4 | 35935923 | 80 | 232 |
| 5 | 35999875 | 80 | 273 |

**FAIL:** textures เพิ่ม 205 (68 → 273) หรือ 41 ต่อการเริ่มใหม่ทุกครั้ง, geometries คงที่ 80, heap เพิ่ม 1136142 bytes (34863733 → 35999875). ไม่ลดลงหลัง GC ในช่วงวัด. หลักฐาน raw: combo-results.json / combo.log.

นี่เป็นข้อบกพร่องที่สังเกตและทำซ้ำได้ใน commit ที่ตรวจ; ยังไม่ได้เทียบ commit ก่อนหน้า จึงยังไม่ยืนยันว่าเพิ่งเกิดจากการเปลี่ยนแปลงใด. ยังไม่ได้วิเคราะห์ retained texture paths หรือแยกขนาด GPU bytes; เรียกว่า texture resource growth ที่ต้องตรวจต่อ ไม่อ้างสาเหตุของ leak.

ข้อเสนอให้ PM ตรวจเป็นอันดับแรก: ทาง newRun/buildLevel และการปล่อย texture ตอนเริ่มใหม่ แล้วให้ independent QA รันปุ่มเดิม 5 รอบหลังแก้. งาน CX-1 นี้ไม่ได้แก้ implementation.
