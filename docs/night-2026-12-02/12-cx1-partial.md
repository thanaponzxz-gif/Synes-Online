# N-12 · CX-1 ส่วนที่ทำได้บนเครื่อง Claude · 2026-12-02 (กะกลางคืน, PM)

> นี่ **ไม่ใช่ CX-1 ฉบับเต็ม** งาน CX-1 (Codex Sol + Playwright) ยัง BLOCKED จนเจ้าของวาง prompt P-CX-1

## ข้อเท็จจริง (รันจริงที่ `main` `093e39f`, PC Windows, Node v26.13.1)
| รายการ | ผล | หลักฐาน |
|---|---|---|
| `npm test` (vitest) | **PASS** 39 ไฟล์ / 718 เทสต์ / 8.6 วินาที | รัน 02:54 |
| `npm run typecheck` | **PASS** ไม่มี error | `tsc --noEmit` |
| `npm run build` | **PASS** 1.6 วินาที · bundle หลัก `index-*.js` 959.69 kB (gzip 270.39 kB) · vite เตือนว่า chunk เกิน 900 kB | ผล vite |
| lifecycle (`tools/qa/lifecycle.mjs`) | **NOT TESTED** ต้องใช้ Playwright (`tools/qa/pw.mjs`) ซึ่งไม่มีใน `node_modules` ของเครื่องนี้ | – |
| Memory, FPS, frame time, WebGL compatibility | **NOT TESTED** ต้องเปิดเบราว์เซอร์จริงผ่าน Playwright | – |
| ระบบเซย์ริน 7 ตัวละคร × คอมโบ/สกิล/อัลติ ในเบราว์เซอร์ | **NOT TESTED** (เทสต์หน่วยของเซย์รินและ VFX รวมอยู่ใน 718 ข้อที่ผ่าน) | – |
| Android / iPhone | **ยังไม่ได้ทดสอบ** | – |

## ข้อเสนอ
- ให้เจ้าของวาง P-CX-1 (`docs/team/2026-12-02-des022-pm-pack.md` ข้อ 12) ใน Codex Sol เพื่อปิดช่อง NOT TESTED ทั้งหมดบน PC
- bundle หลักใกล้ 1 MB: ถ้าจะลด ให้แยก chunk ของตัวละคร KayKit/monlib ด้วย dynamic import (งาน perf ไม่เปลี่ยนภาพ, ยังไม่ทำ)

## ยังไม่ทราบ
- ผล lifecycle 20/20 บน `main` ปัจจุบัน (ครั้งสุดท้ายที่รันคือก่อนรวมสายเซย์ริน)
