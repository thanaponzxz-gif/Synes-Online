# รอบ 2-G: คำตัดสินเจ้าของ + กระทบยอดผล P1 · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-G
ไฟล์นี้บันทึกชุดคำตัดสินของเจ้าของ (Owner Decision Package) และผลกระทบยอดรายงาน P1 ของ Codex · ไม่มีการเปลี่ยนเกณฑ์ผ่านใด ๆ · ไม่ QA ซ้ำงานที่ผ่านแล้ว
**ห้ามในรอบนี้:** push ขึ้น repo Public (ต้องอนุมัติแยก, รวมเอกสาร) · merge `main` · ขึ้น Pages · แก้ pilot หรือ worktree ของ Codex/Local Art · ติดตั้งหรือดาวน์โหลด
**Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ · PC: ไม่มีงานบน PC (Gaming Mode คงเดิม)**

## 1. คำตัดสินของเจ้าของ (2026-11-25)
| # | คำตัดสิน | ผลต่อแผน |
|---|---|---|
| D1 | รับ C-2 = PASS with notes จาก QA อิสระเดิม 6/6 · ไม่ QA ซ้ำ | `pm-accept-c2.md` = รับแล้ว · Minor F1–F3 เข้าขอบเขต C-2b ที่เสนอ (C-2b ยังไม่อนุมัติ) |
| A2 (บางส่วน) | อนุมัติ implementation **SEC-1/2a/3/5 เท่านั้น** ตาม WP ใน `2026-11-25-2G-prep.md` ข้อ 3.3 · Sonnet medium · branch `lane/claude-sec` | C-6, C-5, SEC-2b ยังไม่อนุมัติ |
| QA | QA อิสระโดย Sonnet agent คนละตัว · ต้องมีหลักฐานทุกเกณฑ์ก่อน PM ตรวจรับ | ข้อ 3 |
| A5 (แก้) | C-4 = **QA เท่านั้น** · คง commit ของ Codex `a26122f` · ห้ามสร้างเครื่องมือ HUD ใหม่ | `claude-first-allocation.md` ข้อ 1, 3, 5 และ ADR-011 แก้แล้ว |
| คุ้มครอง | คงไฟล์ Env R4 และ worktree ทุกตัวไว้โดยไม่แก้ | ข้อ 5 |
| เอกสาร | อัปเดตการติดตามงานและเอกสารกำกับตามกฎอนุมัติเดิม | commit ในเครื่อง ไม่ push |
| ไม่อนุมัติ (ช่วงท้าย) | **ยังไม่อนุมัติ push, merge หรือ deploy** | เก็บ commit ด้วย bundle (ข้อ 9) |
| Q4-6 | ยึดเกณฑ์ QA ที่อนุมัติไว้ ไม่ตัดการทดสอบเอง | lifecycle 20/20 ต้องรัน (ข้อ 4) |
| C-4 | เทียบกับ `CLOUD_BRIEF.md` + ตรวจการเข้าถึง/SHA256 ของไฟล์บน Drive ก่อน · ห้ามสร้าง patch หรือรัน QA ซ้ำโดยยังไม่ตรวจของเดิม | ข้อ 4.1 |
| SEC-8 | เตรียมขอบเขตเป็นงานแยก | ข้อ 7 (ยังไม่เริ่ม) |
| Asset Library | ใช้ให้เป็นประโยชน์ · แยก CC0 / สิทธิ์จำกัด / ยังไม่ทราบสิทธิ์ · ไม่ใช่การอนุมัตินำทุกไฟล์เข้าเกม | ข้อ 8 |

## 2. กระทบยอดผล P1 (ข้อเท็จจริงที่ตรวจได้จาก repo)
| งาน | Codex P1 รายงาน | ตรวจแล้ว | สรุป |
|---|---|---|---|
| C-2 | QA อิสระบนคลาวด์ยังค้าง | QA อิสระทำแล้ว 2026-11-24 (`docs/qa/c2-v01/QA_C2.md`, PASS with notes, 6/6, JSON ดิบ 10 ไฟล์) · patch SHA `1368EC32…` ตรง | HANDOFF ในเครื่องของ Codex ยังไม่อัปเดต · ไม่มีเกณฑ์ขาด · หลักฐานส่วน PNG/log/สคริปต์อยู่ใน container เก่า (หายแล้ว) ไม่กระทบคำตัดสิน |
| C-4 | มี commit `a26122f` | ไม่อยู่บน remote (อยู่บน PC ของเจ้าของเท่านั้น) | ยังไม่ทราบว่ามีไฟล์ patch + SHA256 แล้วหรือยัง และขั้นเบราว์เซอร์รันที่ใดแล้วบ้าง |
| C-1, C-2b, C-5, C-6 | (ประเด็นที่ส่งมาไม่ได้ระบุ) | — | ห้ามเริ่มจนกว่าจะเห็นบรรทัดของงานนั้นใน P1 ฉบับเต็ม |
| SEC | — | ไม่เคยมอบให้ Codex (D8) | ไม่มีทางซ้ำ |

## 3. SEC-1/2a/3/5 (อนุมัติแล้ว)
- ผู้ลงมือ: Claude Sonnet · medium · Agent `isolation: worktree` · branch `lane/claude-sec` · port 8151
- QA อิสระ: Claude Sonnet agent ใหม่ (ได้โค้ด + เกณฑ์ S-1…S-R ไม่ได้ข้อสรุปของผู้ลงมือ) · ผลลง `docs/qa/sec-v01/QA_SEC.md`
- ตรวจรับ: PM Opus · **ไม่ push** จนเจ้าของอนุมัติแยก
- เกณฑ์ผ่าน: `2026-11-25-2G-prep.md` ข้อ 3.3 (S-1, S-2a, S-3, S-5, S-R) ไม่เปลี่ยน
- **ผล (2026-11-25):** ผู้ลงมือ commit `eb68317` บนฐานผิด (`3136fe0` = `main` เพราะ worktree ของ agent ตัดจาก default branch) → PM ย้ายไปบน `art/env-polish` เป็น `65f30a9` (`server/`, `tests/` ของสองฐานเท่ากันทุกบรรทัด) · QA อิสระตรวจบน `65f30a9`
- **QA อิสระ (`docs/qa/sec-v01/QA_SEC.md`): PASS with notes** · Blocker 0 · Major 1 (ของเดิม นอกขอบเขต) · Minor 2 · Info 5 · S-1 (BEFORE รั่ว 5 รูปแบบ → AFTER 404 ทั้ง 34 แบบ, ไฟล์ปกติ 14 คำขอ header/เนื้อหาเท่าเดิม) · S-2a (80,000 การตัดสินต่างจากเดิม 0, กวาด 5,000 IP เหลือ 1) · S-3 (ค่าเริ่มปิด: 429 ที่ครั้งที่ 31 เหมือนเดิม) · S-5 (รหัสเดิม 31 คำขอเท่ากัน, exception ดิบ → `bad-request` 400 + log) · S-R (vitest 176/176, typecheck, build, lifecycle 20/20)
- **PM ตรวจรับ (Opus): รับ SEC-1/2a/3/5 = PASS with notes** · PM อ่าน diff เอง: ไม่แตะ `runs`/SEC-2b, รหัสเดิมผ่าน `json(...)` เหมือนเดิม · PM ทำซ้ำ M-1 ได้ (`new URL('//a%2fb','http://x')` → `ERR_INVALID_URL` ที่ `server/index.ts` ก่อน `try`)
- **M-1 (Major, มีมาก่อน):** คำขอ `GET //a%2fb` ทำให้ process server ออก (exit 1) ทั้ง BEFORE/AFTER · ตอนนี้ไม่มี server สาธารณะ (Pages = ออฟไลน์) · เสนอเป็นงานแยก SEC-8 (ย้าย `new URL` เข้า `try` + ตอบ 404/400) · **รออนุมัติ**
- m-1: path ที่ decode ไม่ได้ เดิม 400 `URI malformed` → 404 · m-2: เปิด `SYNES_TRUST_PROXY=1` หลัง proxy หลายชั้นจะนับทุกคนเป็น IP เดียว (คำเตือนในหัวไฟล์ครอบแล้ว: ใช้ได้เมื่อมี proxy ตัวเดียว)
- ไม่ push · commit `65f30a9` อยู่บน branch `lane/claude-sec` ในเครื่อง (worktree `.claude/worktrees/agent-a2c91157934c33540` เก็บไว้)

## 4. C-4: เตรียม QA (QA-only)
**สถานะ (อัปเดต 2026-11-25 ช่วงท้าย): BLOCKED เพราะไม่มีค่า SHA256 อ้างอิงของ patch** (ไฟล์ได้แล้ว ดูข้อ 4.1) · ไม่ต้องอนุมัติใหม่ (สิทธิ N2 ใน `claude-first-allocation.md` ข้อ 2) · ไม่สร้างหรือแก้ `tools/qa/hud-gate.mjs` เอง
| ต้องมี | สถานะ |
|---|---|
| patch C-4 จาก `a26122f` (`git -C <codex-c4> format-patch -1 a26122f -o C:\SYNES_ASSETS\SYNES_OUTPUT\c4` + `Get-FileHash`) | **ได้ไฟล์จาก Drive แล้ว** · SHA256 ที่คำนวณได้ `8555ECA8…1E7C` · **ไม่มีค่าอ้างอิงให้เทียบ** (ข้อ 4.1) |
| F1 `SYNES_Handoff_v05c_r5_fix2.zip` (`fix2_code.patch` SHA `8E37A1B7…0654` + ต้นฉบับ hud_gate) | **ได้จาก Drive แล้ว · SHA ตรง** (ข้อ 4.1) |
| ฐาน `24f56b4` สำหรับ baseline | มีใน repo (ตรวจแล้ว) |
| `tools/qa/pw.mjs`, `profiles.mjs`, `serve.mjs`, `webgl2-probe.mjs` | มีใน repo (ตรวจแล้ว) |
| Chromium บนคลาวด์ | ติดตั้งมากับ container (ไม่ต้องติดตั้ง) · webgl2-probe ใน container นี้: ยังไม่ได้รัน |
| baseline lifecycle ของฐาน `839c9c0` | 20/20 (ตรวจรับ fix2 2026-11-24, `2026-11-24-pm-accept-r5-fix2.md`) |

เกณฑ์ (จากกล่อง C-4 ใน `2026-11-25-pm-c2-qa-and-c4-plan.md` ข้อ 4 · ไม่เปลี่ยน) และขั้น QA:
| # | ตรวจ | หมายเหตุ |
|---|---|---|
| Q4-1 | SHA ของ patch · ขอบเขต `tools/qa/` เท่านั้น (ไม่รวม hunk `docs/HANDOFF.md`) · ไม่มี path ในเครื่อง/ข้อมูลส่วนตัว/shell string | — |
| Q4-2 | อ่านโค้ดเทียบวิธีวัด/นิยามกับต้นฉบับ `hud_gate.mjs`, `hud_gate_measure.mjs`, `qa_core.mjs` | อ่านอย่างเดียว ไม่รันต้นฉบับ |
| Q4-3 | `839c9c0` + `?envlib=1` เทียบ `24f56b4`: Potion จุดบังเกิน 60% low 16 vs 13, medium 25 vs 20 · Dodge low 2 vs 1, medium 4 vs 5 · exit 1 · รัน 2 ครั้งผลเท่ากัน | browser ทีละตัว · timeout ≤ 300 วินาที/คำสั่ง · `--jobs 1` |
| Q4-4 | exit 0/1/2 ตามนิยาม · `--jobs` ค่าเริ่ม 1 · `SYNES_BROWSER` | — |
| Q4-5 | vitest, tsc, build บนคลาวด์ | ผลของ Codex = ข้อมูลผู้ผลิต |
| Q4-6 | **lifecycle 20/20 รันจริงบน (ฐาน `839c9c0` + C-4)** ตามกล่อง C-4 ที่อนุมัติ (`2026-11-25-pm-c2-qa-and-c4-plan.md` ข้อ 4) | เจ้าของสั่ง 2026-11-25: ยึดเกณฑ์ที่อนุมัติ ไม่ตัดการทดสอบเอง · ข้อเสนอเดิม (ใช้ผลเดิมเมื่อ `dist/` ตรง) **ยกเลิก** |
ผู้ทำ: QA Sonnet · high (agent ใหม่) · ตรวจรับ Opus · ผลลง `docs/qa/c4-v01/QA_C4.md` + JSON ดิบ · ห้าม commit ภาพ pilot

### 4.1 ผลเทียบกับ `docs/qa/c4-v01/CLOUD_BRIEF.md` (2026-11-25 ช่วงท้าย, ตรวจของเดิมเท่านั้น ยังไม่รัน QA)
| ตรวจ | ผล | หลักฐาน |
|---|---|---|
| หา `CLOUD_BRIEF.md` | **ไม่พบ** · ไม่มีใน branch ใดของ repo (หลัง `git fetch --all`), ไม่มีใน history ของ path `docs/qa/c4-v01/`, ไม่มีใน GitHub search, ไม่มีในโฟลเดอร์ Drive `SYNES_ASSETS` | ข้อความ "A8 + รหัสไฟล์ Drive" ใน brief จึง**ตรวจไม่ได้** (brief น่าจะอยู่ในเครื่องเจ้าของ/Codex ยังไม่ commit หรืออัปโหลด) |
| เข้า Drive `SYNES_ASSETS` | **PASS** (connector อ่านได้) | patch id `1oiJBj1L…`, zip v05c id `15CJAMkY…` |
| F1 zip v05c | **PASS** SHA256 `84119AC4…DEE2E` · testzip ผ่าน 155 ไฟล์ · `r5/pilot_fix2/fix2_code.patch` = `8E37A1B7…0654` **ตรงกับค่าที่บันทึกไว้** | ต้นฉบับ hud_gate อยู่ครบ (`hud_gate.mjs` `D6F1EB10…`, `hud_gate_measure.mjs` `2E7EACB9…`, `qa_core.mjs` `52FE7E47…`) |
| patch C-4 SHA256 | **BLOCKED** คำนวณได้ `8555ECA8BB1B3284372C103887CB9F3C7449C417DDEBAA2E7B80726C7E411E7C` (27,599 B) แต่**ไม่มีค่าอ้างอิง** (ไม่มี brief, ผล P1 ไม่มีบรรทัด Get-FileHash) | blocker จริง: ต้องได้ `Get-FileHash` จาก Codex/เจ้าของ หรือเจ้าของยอมรับหลักฐานแทนในแถวถัดไป |
| ความสอดคล้องภายในของ patch (ไม่ใช่การยืนยันที่มา) | **PASS** หัว `From a26122f7…` ตรง commit ที่ P1 แจ้ง · ไม่มี BOM/CR · ส่วน `tools/qa/` apply ได้สะอาดบน `24f56b4` และ `art/env-polish` (index ชั่วคราว ไม่แตะ working tree) · blob ที่ได้ `506d562`/`fe6c111`/`68a0d14` ตรงกับบรรทัด `index` ใน patch · 3 ไฟล์ +297 บรรทัด · ไม่มี path ในเครื่อง อีเมล หรือ `child_process` ในส่วน tools | hunk `docs/HANDOFF.md` apply บนฐานใน repo ไม่ได้ (preimage `31e6746` = HANDOFF ของ Codex ที่ไม่อยู่ใน repo) ตามคาด และอยู่นอกขอบเขต Q4-1 · **หัว patch มีอีเมลผู้เขียน ห้าม commit ไฟล์ patch ทั้งไฟล์** |
| ผลเดิมของ Codex (ใน hunk HANDOFF) | vitest 168/168, tsc ผ่าน, build ผ่าน, ตัวเครื่องมือ exit 2 เมื่อไม่ระบุ baseline · **hud-gate 2 รอบ + lifecycle 20/20: "ยังไม่ได้รัน รอ PM รันบนคลาวด์"** | QA บนคลาวด์จึง**ยังไม่เคยรัน** (ไม่ใช่การรันซ้ำ) · ผลของ Codex = ข้อมูลผู้ผลิต |
| ผลอ้างอิงเดิม (ต้นฉบับใน F1) | `qa/round5/fix2/evidence/hud_gate_run1/hud_gate.txt`: Potion low 13→16, medium 20→25 · Dodge low 1→2, medium 5→4 · C1 FAIL, C2 FAIL · exit 1 ทั้ง run1/run2 | ตรงกับเกณฑ์ Q4-3 |
สรุป: เริ่ม QA C-4 ได้ทันทีที่ (ก) ได้ค่า SHA256 อ้างอิงของ patch และค่าตรง หรือ (ข) เจ้าของยอมรับหลักฐานความสอดคล้องภายในแทน · ยังไม่ได้สร้างฐาน `839c9c0` ใหม่ ยังไม่ apply ลง branch และยังไม่รัน QA ใด ๆ

## 5. รายการคุ้มครอง worktree และไฟล์ (ห้าม clean / reset / checkout ทับ / stash / ลบ / prune / merge)
| ที่ (PC เจ้าของ) | branch / SHA | ผู้รับผิดชอบ | ของที่ยังไม่ commit | ข้อกำหนด |
|---|---|---|---|---|
| `C:\SYNES_ASSETS\_repo_worktrees\synes-env-r5` | `art/env-r5-pilot` (push ยังไม่อนุมัติ) | **Local Art** (🟢 SUB · Synes · Local Art, ตารางแบ่งงาน `2026-11-23-pm-to-local-art.md`) | **ไฟล์ asset Env R4** (รายชื่อ: ต้องดูจาก P1 ฉบับเต็ม) | ไม่มีงานใดแตะ · ไม่ push · สำรองได้เฉพาะ Local Art เองเมื่อเจ้าของสั่ง |
| `…\codex-r5` | `lane/codex-r5` `839c9c0` | Codex | อาจมีงาน C-1 v1 ที่ยังไม่ commit (บันทึก 2026-11-24) | ฐาน pilot + เป้าหมาย node_modules junction ของ worktree อื่น |
| `…\codex-c2` | `lane/codex-c2` `69301b5` | Codex | ตาม P1 | จุดถอย C-2 (รับแล้ว) |
| `…\codex-c4` | `lane/codex-c4` `a26122f` | Codex | ตาม P1 | ใช้ `format-patch` อ่านจาก commit เท่านั้น |
| checkout หลักในโฟลเดอร์เอกสารของเจ้าของ | ไม่ทราบ | เจ้าของ | ไม่ทราบ | ห้ามแตะ |
| `C:\SYNES_ASSETS\SYNES_OUTPUT\` | zip v05c/d/e, patch C-2/C-4 | เจ้าของ | — | แหล่งเดียวของ F1/F2 |
| คลาวด์: worktree ของ agent ใน `.claude/worktrees/` | `lane/claude-sec` | PM | — | เก็บไว้จนเจ้าของตัดสิน push (commit ในเครื่องหายเมื่อ container ถูกคืน) |
พรอมป์ต์ใด ๆ ที่ส่งให้ Codex/Local Art ต่อจากนี้ต้องมีบรรทัด "ห้ามแตะ synes-env-r5, codex-r5, codex-c2, codex-c4 และ checkout หลัก"

## 6. รอเจ้าของตัดสิน (อัปเดต 2026-11-25 ช่วงท้าย)
1. push `lane/claude-sec` (`65f30a9`) และ commit เอกสาร/หลักฐานบน `art/env-polish` ขึ้น repo Public · **ยังไม่อนุมัติ** (เจ้าของ 2026-11-25) · ระหว่างนี้ใช้วิธีเก็บในข้อ 9
2. อนุมัติ SEC-8 ตาม work package ข้อ 7
3. C-4: ค่า SHA256 อ้างอิงของ patch (`Get-FileHash` ของ Codex) หรือยอมรับหลักฐานแทนในข้อ 4.1 · และอัปโหลด `CLOUD_BRIEF.md` ลง Drive/commit ถ้าต้องการให้เทียบตาม brief
4. ~~ยืนยันวิธี Q4-6~~ **ตัดสินแล้ว 2026-11-25:** รัน lifecycle 20/20 ตามกล่องเดิม
5. ผล P1 ฉบับเต็ม (บรรทัด C-1/C-2b/C-5/C-6, รายชื่อไฟล์ Env R4, worktree + จำนวนไฟล์ค้าง, patch ใน `SYNES_OUTPUT`)
6. ส่งคำถาม REQ-005 เพิ่ม (ค่า TTL/เพดาน SEC-2b + แจ้งรหัส `bad-request` ของ SEC-5) ให้ทีม A
7. A8 แบบ "อ่านและเขียน" (ถ้าเลือกวิธี ข-2 ในข้อ 9) · ตอนนี้ใช้ Drive แบบอ่านอย่างเดียวตามคำสั่งตรวจไฟล์
8. Asset Library: ยืนยันลำดับขั้นในข้อ 8 (ยังไม่นำไฟล์ใดเข้าเกม)

## 7. SEC-8: Work Package แยก (เตรียมไว้ **ยังไม่เริ่ม** รอเจ้าของอนุมัติ)
**ปัญหา (M-1, มีมาก่อน SEC):** `server/index.ts` บรรทัด `const url = new URL(req.url!, 'http://x');` อยู่**นอก** `try` ใน handler แบบ `async` · คำขอเดียว `GET //a%2fb` (หรือ `//x` ที่ authority ผิด) โยน `ERR_INVALID_URL` → process ล้ม exit 1 ทั้งก่อนและหลัง SEC (`docs/qa/sec-v01/crash-url-double-slash.txt`) · ไม่ต้องยืนยันตัวตน = ใครก็ทำ server ล่มได้
| หัวข้อ | รายละเอียด |
|---|---|
| เป้าหมาย | คำขอที่ URL ผิดรูปต้องได้คำตอบ 4xx และ server ต้องอยู่ต่อ · ไม่เปลี่ยนพฤติกรรมอื่น |
| ขอบเขตไฟล์ | `server/index.ts` (การ parse URL ใน handler + บล็อก `catch` ที่อ้าง `url.pathname`) · เทสต์ใหม่ `tests/server-sec8.test.ts` · **ห้ามแตะ** `shared/`, `src/`, `tuning.ts`, ไฟล์ pilot, worktree ของ Codex/Local Art |
| ฐาน | `lane/claude-sec` `65f30a9` (แก้บรรทัดเดียวกับ SEC) → branch `lane/claude-sec8` ในเครื่อง ไม่ push · worktree ของ agent ต้อง rebase จาก `main` มาที่ `65f30a9` และตรวจ `git merge-base` (L-026) |
| แนวแก้ (ทางเทคนิค ไม่กระทบสิ่งที่ผู้เล่นเห็น) | parse URL ใน `try` หรือครอบเฉพาะจุด แล้วตอบ `400 {"error":"bad-request"}` (ใช้รหัสเดิมของ SEC-5 ไม่เพิ่มรหัสใหม่) · บล็อก `catch` ต้องไม่โยนซ้ำเมื่อ `url` ยังไม่มีค่า (log `req.url` ดิบแบบตัดความยาว) · ไม่ใช้ `process.on('uncaughtException')` กลบปัญหา |
| เกณฑ์ผ่าน | **S8-1** `GET //a%2fb`, `//x`, `//`, `//[` ได้ 4xx ทุกตัว · **S8-2** หลังยิงชุด S8-1 แล้ว `GET /` = 200 และ `POST /api/run/start` ตอบตามเดิม (process ยังอยู่, ไม่มี exit) · **S8-3** บล็อก `catch` ไม่โยน exception เอง · **S8-4** ตาราง `matrix.mjs` ของ `docs/qa/sec-v01` ก่อน/หลังตรงกันทุกแถว ยกเว้นแถวที่เคยล้ม · **S8-5** เทสต์ใหม่ fail บน `65f30a9` และผ่านหลังแก้ (red→green มีหลักฐาน) · **S8-6** vitest, tsc, build, lifecycle 20/20 · **S8-R** ไม่เพิ่ม dependency ไม่แตะ `shared/` |
| ผู้ทำ / ตรวจ | Sonnet · medium (implement) → QA อิสระ Sonnet agent อื่น (หลักฐานทุกเกณฑ์ใน `docs/qa/sec8-v01/`) → Opus ตรวจรับ · งานเบา (Node server, เบราว์เซอร์เฉพาะ lifecycle) |
| ความเสี่ยง | เปลี่ยนคำตอบของ path ที่ขึ้นต้น `//` จาก "ล้ม" เป็น 400 เท่านั้น · ไม่กระทบ client เพราะ client ไม่เรียก path แบบนั้น |
| ไม่อยู่ในขอบเขต | SEC-2b (รอค่า REQ-005), การจัดการ `too-large` ที่เป็น socket reset (I-5), proxy หลายชั้น (m-2) |

## 8. Asset Library: คำตัดสินล่าสุดของเจ้าของ (2026-11-25) + การแยกสิทธิ์
**คำสั่งเจ้าของ:** ใช้ Asset Library ให้เป็นประโยชน์ · แยก CC0 / สิทธิ์จำกัด / ยังไม่ทราบสิทธิ์ · **ไม่ใช่การอนุมัติให้นำทุกไฟล์เข้าเกมทันที**
กรอบที่ยังใช้: ADR-010 (CC0 เฉพาะ environment ทั่วไป; ตัวละคร ศัตรู บอส UI เสียง ต้องเป็นต้นฉบับ) · ADR-007 (ทีม A คุมดีไซน์และ artwork) · CLAUDE.md ข้อ 5.2/6 (เจ้าของอนุมัติทุกชิ้นก่อนใช้จริง)
| กลุ่ม | รายการ | หลักฐานสิทธิ์ | ใช้ได้แค่ไหน |
|---|---|---|---|
| **CC0 (ตามหน้าทางการ)** | Quaternius Stylized Nature MegaKit **[Standard]** (`Stylized Nature MegaKit[Standard].zip` 104,088,529 B ใน Drive) · Kenney Nature Kit (`kenney_nature-kit.zip` 10,537,521 B ใน Drive) · Poly Haven | หน้าทางการระบุ CC0 (`lane/env-assets` `docs/art/ENV_ASSET_LIBRARY.md`) · **ไฟล์ license ใน zip ยังไม่ได้อ่าน** (connector ของ Drive ปฏิเสธทั้ง 2 zip เพราะเกินเพดานขนาด ทดสอบ 2026-11-23) · Poly Haven ตรวจแล้วว่าสมจริง/tris สูงเกินงบ ไม่ได้ดาวน์โหลด | เฉพาะ environment ทั่วไป (ต้นไม้ หญ้า ดอกไม้ หิน เห็ด พื้นผิว) · ทีละชิ้น: อ่าน license ใน zip → ลงทะเบียน `docs/ASSETS.md` → ตรวจงบ tris/ภาพในเกม (QA แยกผู้ผลิต + Before/After + perf) → ทีม A ยอมรับสไตล์ → เจ้าของอนุมัติ · รุ่น `[Pro]`/`[Source]` ต้องจ่าย **ห้ามใช้** |
| **สิทธิ์จำกัด / มีเงื่อนไข** | Poly Pizza และคลังทั่วไป (ส่วนใหญ่ CC-BY) · output ของ Tripo แผนฟรี · output ของ GPT Image | CC-BY ต้องใส่เครดิตรายชิ้น · Tripo: หน้า Help ระบุผลงานแผนฟรี Tripo ถือสิทธิ์ ใช้เชิงพาณิชย์ไม่ได้ (TOOL_REGISTRY) · GPT Image: เงื่อนไข OpenAI ให้ผู้ใช้เป็นเจ้าของ output แต่ยังไม่ยืนยันบัญชีที่ใช้และ prompt บางชิ้นไม่ได้บันทึก (L-010) | CC-BY: ยังไม่ใช้จนกว่าเจ้าของตัดสินเรื่องเครดิต + ตรวจรายชิ้น · Tripo ฟรี: **ห้ามใช้ในเกม/repo Public** (ต้องแผนเสียเงิน = ข้อ 6) · GPT Image: ใช้ได้เฉพาะชิ้นที่บันทึกที่มาครบ |
| **ยังไม่ทราบสิทธิ์** | `c9ca59b6439c1e54f5801b01124e367d.glb` (52 MB ใน Drive, น่าจะเป็น Hero/Tripo แต่ไม่มีบันทึก) · `ชีตอ้างอิงนินจาจิบิผมเงิน.png` (ใน Drive) · node ใน pilot `env_library_v01.glb` ที่ไม่มีแถวที่มา | ไม่พบใน `docs/ASSETS.md`/HANDOFF/TOOL_REGISTRY | **ห้ามนำเข้าเกมหรือ commit** · ใช้เป็นภาพอ้างอิงภายในได้เฉพาะเมื่อเจ้าของบอกที่มา · ต้องได้ที่มา (เครื่องมือ บัญชี วันที่ license) ก่อนจัดกลุ่มใหม่ |
ขั้นถัดไปที่เสนอ (ยังไม่ทำ): (1) เจ้าของแบ่ง zip เป็นส่วนละ ≤ 9 MB หรือส่งเฉพาะไฟล์ `License.txt` ของแต่ละ kit เพื่อให้อ่าน license จริง (2) แก้แถว Kenney/Quaternius ใน `TOOL_REGISTRY.md` ที่ยังเขียนว่า ON-HOLD/ขัดข้อ 1 ให้ตรงกับ ADR-010 (3) เลือกชิ้นที่ทีม A ระบุในแบบ ไม่นำเข้าทั้ง kit

## 9. เก็บ commit 3 ชุดโดยไม่ push สาธารณะ
**ข้อเท็จจริง:** `98c7bc5`, `fd69e0a` (+ commit เอกสารรอบนี้) บน `art/env-polish` และ `65f30a9` บน `lane/claude-sec` **อยู่ใน container นี้เท่านั้น** (`origin/art/env-polish` = `c33fa5b`, ไม่มี `lane/claude-sec` บน origin) · หายเมื่อ container ถูกคืน · commit ทั้งหมด author `Claude <noreply@anthropic.com>` ไม่มีข้อมูลส่วนตัว
| วิธี | ต้องอนุมัติ | สถานะ |
|---|---|---|
| **ข-1 git bundle ส่งให้เจ้าของ** (ไฟล์เดียว มีทั้ง 2 branch, ต้องมี `c33fa5b` ซึ่งอยู่บน origin แล้ว) | ไม่ต้อง (ส่งให้เจ้าของโดยตรง ไม่ใช่บริการภายนอก/Public) | **ทำแล้ว:** สร้าง + `git bundle verify` ผ่าน + ทดสอบกู้ใน clone ใหม่ของ repo ได้ SHA ตรงทุกตัว · **เก็บได้จริงเมื่อเจ้าของบันทึกไฟล์ลงเครื่อง/Drive แล้ว** |
| ข-2 อัปโหลด bundle ลง Drive `SYNES_ASSETS` (ส่วนตัว) | A8 แบบอ่านและเขียน | รอ |
| ข-3 repo ส่วนตัว (private) แยก | push ไป remote ใหม่ = CLAUDE.md ข้อ 6 + บัญชีภายนอก | รอ (ไม่แนะนำตอนนี้ เพราะ ข-1 พอ) |
วิธีกู้ (บนเครื่องที่มี repo): `git fetch <ไฟล์>.bundle "refs/heads/*:refs/remotes/bundle/*"` แล้วตรวจ `git log bundle/art/env-polish` และ `bundle/lane/claude-sec` · ไม่ต้อง push
