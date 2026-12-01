# QA อิสระ: SEC-1 / SEC-2a / SEC-3 / SEC-5 (server hardening)

ผู้ตรวจ: Claude Sonnet (QA อิสระ ไม่ได้เขียนโค้ดงานนี้) · BEFORE `98c7bc5` · AFTER `65f30a9` (`lane/claude-sec`)
สภาพแวดล้อม: คลาวด์ Linux, Node 22.23.5, Chromium headless (เฉพาะ lifecycle) · Android / iPhone: ไม่เกี่ยว (server) · **ยังไม่ได้ทดสอบบนโฮสต์จริงหลัง reverse proxy** (S-3 ทดสอบด้วยการส่ง header เองโดยตรง)

## คำตัดสินรวม: **PASS with notes**
เกณฑ์ S-1, S-2a, S-3, S-5, S-R ผ่านทุกข้อด้วยหลักฐานของผู้ตรวจเอง ไม่มี Blocker ที่เกิดจากงานนี้
ข้อค้นพบ: **Blocker 0 · Major 1 (ของเดิม ไม่ได้เกิดจาก commit นี้ และอยู่นอกขอบเขต) · Minor 2 · Info 5**

## ตารางเกณฑ์
| # | ผล | หลักฐาน (ตัวเลขจริง) |
|---|---|---|
| S-1 | **ผ่าน** | สร้าง root `dist/` + โฟลเดอร์พี่น้อง `dist-spike/` (มีไฟล์ลับ) + `outside.txt` นอก root ชี้ server ทั้งสองฝั่งไป root เดียวกัน ยิง 34 path อันตราย + 8 path ปกติ · **BEFORE รั่วจริง 5 แบบ (200 + เนื้อไฟล์ลับ)**: `/..%2fdist-spike/index.html`, `/%2e%2e%2fdist-spike/secret.txt`, `/%2E%2E%2Fdist-spike%2Fsecret.txt`, `/..%2fdist-spike/`, `/..%2Fdist-spike%2Findex.html` · **AFTER ทั้ง 5 แบบได้ 404 ไม่มีเนื้อลับ** · ที่เหลือ (`..%2f..%2fetc/passwd`, `%5c`, `%00`, double-encode `%252f`, path ยาว 5000 และ 200000 ตัว, `..%2f` x60, `..%c0%af`) ได้ 404 หรือ reset เหมือนกันทั้งสองฝั่ง ไม่มี LEAK ทั้ง AFTER · ไฟล์ปกติ 7 ไฟล์ (js/css hash, 2 glb, 2 png, json) x (ไม่ gzip/gzip) = 14 คำขอ: status, content-type, cache-control, content-encoding และ sha256 ของเนื้อหา (หลัง gunzip) **เท่ากันทั้งสองฝั่งและเท่ากับไฟล์บนดิสก์** · `/`, `/index.html` 200 `text/html; charset=utf-8` `no-cache` เหมือนกัน · `/assets` และ `/nope.js` 404 เหมือนกัน |
| S-2a | **ผ่าน** | เทียบตรรกะ BEFORE (ดึงซอร์ส `rateLimited` จากไฟล์ BEFORE มา eval ด้วย `Date` ที่ฉีดเอง) กับ `createRateLimiter` ของ AFTER: 7 สถานการณ์ตรงกันทั้งหมด · 30 ครั้งแรกผ่าน ครั้งที่ 31 ถูกจำกัด · ที่ +60,000 ms พอดียังอยู่หน้าต่างเดิม (ถูกจำกัด) · ที่ +60,001 ms เริ่มหน้าต่างใหม่ · สุ่มเทียบ 200 seed x 400 คำสั่ง = **80,000 การตัดสิน ต่างกัน 0** · พิสูจน์การกวาด: 5,000 IP แล้วข้าม 60,001 ms เรียกอีก 1 ครั้ง → AFTER `size` = 1 (BEFORE ค้าง 5,001) · `runs` ไม่ถูกแตะ (ดูข้อ 1 ด้านล่าง) |
| S-3 | **ผ่าน** | AFTER ไม่ตั้งตัวแปร: XFF ต่างกัน 33 ครั้ง → ลำดับ 200 x30 แล้ว **429 ตั้งแต่ครั้งที่ 31** เหมือน BEFORE ทุกตัว · ตั้ง `SYNES_TRUST_PROXY=1`: XFF ต่างกัน (ค่าเดียวต่อคำขอ) → 200 ทั้ง 33 ครั้ง (นับแยก) · XFF เดียวกัน / ไม่มี XFF → 429 ครั้งที่ 31 (ตกกลับไป socket) · `SYNES_TRUST_PROXY=true` (ไม่ใช่ `1`) → ยังปิด (429 ที่ 31) |
| S-5 | **ผ่าน** | เทียบ 31 คำขอ API ชุดเดียวกัน: รหัสและ HTTP status เหมือนกันทุกตัว: `bad-json` 400, `bad-variant` 422, `bad-ruleset` 422, `tuning-mismatch` 422, `unknown-run` 404, `already-finished` 409, `ruleset-mismatch` 422, `bad-log-shape`/`non-integer`/`out-of-range`/`too-long`/`faster-than-real-time` 422, `not-found` 404 (GET+POST), `rate-limited` 429, finish สำเร็จ 200 (summary/reward เท่ากัน) · `too-large`: ทั้งสองฝั่ง **socket reset (ECONNRESET) และ server ยังอยู่** ทั้ง start 20KB และ finish 2MB (พฤติกรรมเดิม ไม่ใช่ HTTP 400) · exception ไม่คาดคิด: `finish` body `null` → BEFORE ส่ง `{"error":"Cannot read properties of null (reading 'runId')"}` · AFTER ส่ง `{"error":"bad-request"}` 400 และ log `[server] unexpected error POST /api/run/finish TypeError: ... + stack` ฝั่ง server · อีกกรณี `runId` เป็น object → BEFORE ส่ง `Cannot convert object to primitive value` · AFTER `bad-request` |
| S-R | **ผ่าน** | `npm test` บน AFTER: **176/176** (7 ไฟล์) = เดิม 155 + ใหม่ 21 · `npm run typecheck` exit 0 · `npm run build` exit 0 · lifecycle (port 8153) **20/20** · ขอบเขต diff: แตะเฉพาะ `server/index.ts` + `tests/server-sec.test.ts` (ใหม่) · `tests/server.test.ts` ไม่เปลี่ยน |

## ตรวจขอบเขต (วิธีตรวจข้อ 1)
- `git diff --stat`: 2 ไฟล์ (`server/index.ts` +60/-12, `tests/server-sec.test.ts` +116) ตรงที่อ้าง
- `runs` (สร้าง/อ่าน/ลบ): ไม่มีบรรทัดแก้ในส่วนนั้น (SEC-2b ไม่ถูกแตะ: ไม่มี TTL/เพดานของ `runs`) · ไม่แตะรางวัล ruleset variant หรือเพดานเวลา (grep diff ไม่พบ)
- ไม่มีอีเมล / path ส่วนตัว / key ใน diff
- ผลเพิ่ม: คำตอบ finish ที่สำเร็จ (summary/reward/rulesetVersion/tuningHash) เหมือน BEFORE

## ตารางเทียบ BEFORE / AFTER (ย่อ ตัวเต็มใน `matrix-before-after.json`)
| คำขอ | BEFORE | AFTER |
|---|---|---|
| `/..%2fdist-spike/index.html` | 200 + เนื้อลับ | 404 |
| `/%2e%2e%2fdist-spike/secret.txt` | 200 + เนื้อลับ | 404 |
| `/..%2fdist-spike/` | 200 + เนื้อลับ | 404 |
| `/..%2f..%2fetc/passwd` | 404 | 404 |
| `/a%00.html`, `/%00` | 404 | 404 |
| `/%zz`, `/%` (URI เสีย) | **400** `URI malformed` | **404** `not found` |
| ไฟล์ปกติ 14 คำขอ | เท่ากับดิสก์ | เท่ากับดิสก์ และเท่า BEFORE |
| finish body `null` | 400 ข้อความ exception ดิบ | 400 `bad-request` + log |
| XFF ต่างกัน 33 ครั้ง (ปิด) | 429 ที่ 31 | 429 ที่ 31 |
| XFF ต่างกัน (เปิด `=1`) | (ไม่มีฟีเจอร์) | ไม่ถูกจำกัด (นับแยก) |

## ข้อค้นพบ
**Major M-1 (ของเดิม ทั้ง BEFORE และ AFTER, นอกขอบเขตงานนี้): คำขอเดียวทำ server ล้มทั้งตัว** `GET //a%2fb` (หรือ `//x`-แบบ authority ไม่ถูกต้อง) ทำให้ `new URL(req.url, 'http://x')` ที่บรรทัด `const url = new URL(req.url!, 'http://x')` (อยู่นอก `try`) โยน `ERR_INVALID_URL` เป็น uncaught exception → process exit code 1 ทั้งสองฝั่ง (`crash-url-double-slash.txt`) · ใครก็ส่งได้โดยไม่ต้องยืนยันตัวตน ข้อเสนอ (ให้ทีมตัดสิน): ย้าย `new URL` เข้า `try` หรือครอบด้วย try/catch ตอบ 400/404 · ตัว SEC-5 ไม่ครอบเพราะ exception เกิดก่อน `try` · ไม่ถือเป็นความล้มเหลวของ SEC-1/2a/3/5 เพราะไม่ใช่ regression

**Minor m-1: พฤติกรรมเปลี่ยนนอกเกณฑ์** path ที่ decode ไม่ได้ (`/%zz`, `/%`, `%c0%ae`) เดิม 400 + `{"error":"URI malformed"}` ตอนนี้ 404 `not found` (ถูกต้องตามเจตนา SEC-1 และดีกว่าเดิม แต่ไม่อยู่ในรายการรหัสที่ต้องคงเดิม จึงแจ้งไว้)

**Minor m-2: ผลของ `=1` เมื่อมี proxy มากกว่า 1 ชั้น** ใช้ entry สุดท้าย (= IP ที่ proxy ชั้นนอกสุดต่อมา ไม่ใช่ลูกค้า) · ถ้ามี CDN + nginx สองชั้น ผู้ใช้ทั้งหมดอาจถูกนับเป็น IP เดียว แล้วโดนเพดาน 30/นาทีรวมกัน (ปัญหาความพร้อมใช้ ไม่ใช่ช่องโหว่) · หัวไฟล์ระบุเงื่อนไข "proxy ตัวเดียว" ไว้แล้ว จึงเป็นข้อควรระวังตอน deploy

**Info I-1 (ประเมินการปลอม XFF ตามที่ขอ):** ภายใต้สมมติฐาน proxy ตัวเดียวที่ *ต่อท้าย* peer address: ปลอมไม่ได้ ทดสอบ XFF `6.6.6.<i>, 1.1.1.1` (ค่าแรกสุ่ม ค่าท้ายคงที่) → นับเป็น `1.1.1.1` → 429 ที่ครั้งที่ 31 · แต่ถ้าเปิด `=1` โดย **ไม่มี proxy** (หรือ proxy ไม่ต่อท้าย/ส่งผ่าน XFF เดิมของไคลเอนต์) XFF ค่าเดียวที่ไคลเอนต์ส่งเองหลบเพดานได้ครบ (200 ทั้ง 33 ครั้ง) · เป็นไปตามคำเตือนในหัวไฟล์ ไม่ใช่บั๊ก
**Info I-2:** ไม่มี normalization ของ entry (IPv6 / `ip:port` จาก LB บางยี่ห้อ จะนับแยกต่างค่า) ไม่กระทบกรณี proxy มาตรฐาน
**Info I-3:** log `unexpected error` มี method + pathname (pathname ผ่าน URL จึง percent-encode ไม่มี newline) และ stack · เกิดได้สูงสุดเท่าเพดาน 30/นาที/IP เพราะเส้นทางเดียวที่โยน exception ไม่คาดคิดคือหลัง `rateLimited`
**Info I-4:** เทสต์ใหม่ `tests/server-sec.test.ts` ตรวจของที่อ้างจริง: ใช้ `http.request` ส่ง path ดิบ (fetch จะ normalize `..`), สร้างโฟลเดอร์พี่น้องชื่อ `dist-spike` ใน `os.tmpdir()` และลบใน `afterAll` (ตรวจแล้วไม่มี `synes-sec-*` ค้างหลังรันเทสต์) · ใช้นาฬิกาฉีดสำหรับ rate limiter · กรณีเสี่ยงชนเพดาน rate: ไฟล์นี้ยิง `/api/run/*` เพียง 3 ครั้ง และ vitest แยกโมดูลต่อไฟล์ (limiter แยก) จึงไม่ชนกับ `tests/server.test.ts` (ประมาณ 8 ครั้ง) · ช่องว่างของเทสต์: ไม่มีเคส `//` (M-1) และไม่ได้ยืนยันว่าเทสต์จะ fail บน BEFORE (ผู้ตรวจยืนยันแทนด้วยการรัน server จริงในตารางด้านบน)
**Info I-5:** `too-large` ทั้งสองฝั่งเป็น socket reset ไม่ใช่ `400 too-large` (เพราะ `req.destroy()` ก่อนส่งคำตอบ) เป็นพฤติกรรมเดิม SEC-5 ไม่ได้เปลี่ยน

## สิ่งที่ไม่ได้ทดสอบ
- โฮสต์จริงหลัง reverse proxy / CDN จริง (ทดสอบ header โดยตรง) · Windows (`path.sep`, ไดรฟ์) · symlink ใน root (ไม่ได้สร้าง) · โหลดจริงของ rate-limit sweep (ทดสอบ 5,000 IP) · ไม่ได้รัน lifecycle ของ BEFORE (ตามสั่ง) · Android / iPhone ไม่เกี่ยว
- ผู้ตรวจใช้ scratchpad แทน `os.tmpdir()` ของระบบ (เนื้อหาเหมือนกัน: root และโฟลเดอร์พี่น้องอยู่ใต้ parent เดียวกัน)

## ไฟล์หลักฐาน (`docs/qa/sec-v01/`)
`matrix-before-after.json` · `ratelimit-compare.json` · `compare-summary.txt` · `crash-url-double-slash.txt` · `vitest-after.txt` · `typecheck-after.txt` · `build-after.txt` · `lifecycle-after.txt` · `scripts/` (`matrix.mjs`, `ratelimit-compare.mjs`, `crash.mjs`, `cmp.mjs`)
ทำความสะอาดแล้ว: worktree `sec-before`/`sec-after` ถูกลบ, server พอร์ต 8152/8153 ไม่ค้าง, ไม่ได้ commit
