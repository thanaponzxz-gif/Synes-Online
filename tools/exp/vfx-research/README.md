# หน้าทดลอง VFX (REQ-016)

หน้านี้อยู่นอกเกม `src/` ไม่ได้ import ไฟล์ใดในโฟลเดอร์นี้ และ build ของเกมไม่รวมโฟลเดอร์นี้
รายงาน: `docs/qa/vfx-research-2026-11-29.md` · ใบขอออกแบบ: `docs/design/REQ-016-vfx-layered-style.md`

## ไฟล์
- `index.html`, `fx.js`: เอฟเฟกต์ 3 แบบ × วิธีประกอบชั้น 3 รูปแบบ ทุกเฟรมคำนวณจากเวลา `t` อย่างเดียว
- `serve.mjs`: เซิร์ฟเวอร์ไฟล์นิ่งในเครื่อง (127.0.0.1) ส่ง three.js r187 จาก `node_modules`
- `capture.mjs`: ถ่ายภาพคีย์เฟรม ภาพแยกชั้น และอัดคลิป `.webm` ทีละหน้า
- `sheet.html`, `sheet-shot.mjs`: แผ่นรวม texture ในโฟลเดอร์ที่ส่งให้เซิร์ฟเวอร์
- `pvfx.html`, `pvfx.js`: รูปแบบ 4 วาง sprite sheet ของ PVFX Foundry ในฉากเดียวกัน (เปิดเซิร์ฟเวอร์ด้วยโฟลเดอร์ที่แตก zip ของชุด) · `?fx=slash|bless|bloom`
- `color-check.mjs`: นับพิกเซลที่ใกล้ #FF7A1A / #FF3355 และพิกเซลในแถบสีอุ่น

## วิธีเปิด
```
node tools/exp/vfx-research/serve.mjs 8791 "<โฟลเดอร์ PNG (Transparent) ของ Kenney Particle Pack>"
```
เปิด `http://127.0.0.1:8791/?fx=slash&style=3`
- `fx` = `slash` | `bless` | `bloom`
- `style` = `1` (mesh + shader ไม่มีไฟล์ texture) | `2` (texture ของ Kenney บนแผ่น quad) | `3` (ผสม)
- `layer=<ชื่อชั้น>` ดูทีละชั้น · `t=<วินาที>` หยุดที่เวลาหนึ่ง · `clean=1` ซ่อนเมนู

รูปแบบ 1 เปิดได้โดยไม่ต้องมีโฟลเดอร์ texture

## texture
ไฟล์ของ Kenney Particle Pack (CC0) **ไม่อยู่ใน repo** เซิร์ฟเวอร์อ่านจากโฟลเดอร์ที่ระบุตอนเปิด
หน้าใช้ 14 ไฟล์: `circle_02`, `circle_03`, `circle_05`, `flame_05`, `flare_01`, `magic_02`, `magic_03`, `magic_05`, `muzzle_04`, `smoke_07`, `star_07`, `star_09`, `trace_06`, `twirl_02`
(`flare_01` และ `magic_05` โหลดไว้แต่ยังไม่ได้ใช้วาด)

## ถ่ายภาพและคลิป
```
node tools/exp/vfx-research/capture.mjs docs/qa/vfx-research --clips
node tools/exp/vfx-research/capture.mjs docs/qa/vfx-research http://127.0.0.1:8792 --styles=4 --clips   # เซิร์ฟเวอร์ที่ชี้ไปที่ชุด PVFX
```
ใช้ Edge ที่ติดตั้งในเครื่องผ่าน `tools/qa/pw.mjs` เปิดทีละหน้า
