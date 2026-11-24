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
**สถานะ: BLOCKED รอไฟล์** · ไม่ต้องอนุมัติใหม่ (สิทธิ N2 ใน `claude-first-allocation.md` ข้อ 2) · ไม่สร้างหรือแก้ `tools/qa/hud-gate.mjs` เอง
| ต้องมี | สถานะ |
|---|---|
| patch C-4 จาก `a26122f` (`git -C <codex-c4> format-patch -1 a26122f -o C:\SYNES_ASSETS\SYNES_OUTPUT\c4` + `Get-FileHash`) | **ยังไม่ได้รับ** · Codex/เจ้าของทำ (อ่านจาก commit ไม่แก้ worktree) |
| F1 `SYNES_Handoff_v05c_r5_fix2.zip` (`fix2_code.patch` SHA `8E37A1B7…0654` + ต้นฉบับ hud_gate) | **ยังไม่ได้รับ** |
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
| Q4-6 | lifecycle: ถ้า `dist/` ของ (ฐาน + C-4) ตรงทุกไบต์กับ `dist/` ของฐาน → ใช้ผล 20/20 เดิม (ไม่รันซ้ำ) · ถ้าไม่ตรง → รัน lifecycle | วิธีนี้ **รอเจ้าของยืนยัน** (ข้อ 6) · ถ้าไม่ยืนยัน = รัน lifecycle ตามกล่องเดิม |
ผู้ทำ: QA Sonnet · high (agent ใหม่) · ตรวจรับ Opus · ผลลง `docs/qa/c4-v01/QA_C4.md` + JSON ดิบ · ห้าม commit ภาพ pilot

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

## 6. รอเจ้าของตัดสิน (หลังตรวจรับ SEC)
1. push `lane/claude-sec` (`65f30a9`) และ commit เอกสาร/หลักฐานบน `art/env-polish` ขึ้น repo Public · ไม่ push = หายเมื่อ container ถูกคืน
2. อนุมัติ SEC-8 (แก้ M-1 server ล่มจาก URL ผิดรูป) · Sonnet medium + QA อิสระ · ขอบเขต `server/index.ts` + เทสต์
3. ส่ง patch C-4 (`a26122f`) + SHA256 และ F1 (หรืออนุมัติ A8 Drive) เพื่อเริ่ม QA C-4
4. ยืนยันวิธี Q4-6 (ใช้ผล lifecycle เดิมเมื่อ `dist/` ตรงทุกไบต์)
5. ผล P1 ฉบับเต็ม (บรรทัด C-1/C-2b/C-5/C-6, รายชื่อไฟล์ Env R4, worktree + จำนวนไฟล์ค้าง, patch ใน `SYNES_OUTPUT`)
6. ส่งคำถาม REQ-005 เพิ่ม (ค่า TTL/เพดาน SEC-2b + แจ้งรหัส `bad-request` ของ SEC-5) ให้ทีม A
