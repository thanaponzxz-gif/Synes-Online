# กะกลางคืน 2026-12-02 · คิวงานและ checkpoint (PM)

> คำสั่ง: "AUTONOMOUS NIGHT SHIFT MASTER EXECUTION ORDER" (เจ้าของวางในแชต 2026-12-02)
> กฎ git ของกะนี้: **ไม่ push, ไม่ merge, ไม่ deploy, ไม่ลบ branch** · commit ในเครื่องให้น้อยที่สุด (เอกสารเท่านั้น)
> งานทุกชิ้นในกะนี้ **อ่านอย่างเดียว/เอกสาร** ไม่แตะโค้ดเกม ไม่ผลิตงานภาพ (OA-1 ยังไม่อนุมัติ) ไม่ตัดสินดีไซน์แทนทีม A
> ทำต่อหลังเซสชันขาด: เปิดไฟล์นี้ ดูสถานะ แล้วทำรายการ READY/RUNNING ที่ยังไม่มีไฟล์รายงาน

## สถานะเริ่มกะ (ตรวจจริง)
- `main` = `origin/main` = `093e39f` · worktree งาน PM: `.claude/worktrees/pm-main` (สะอาด)
- checkout หลักอยู่บน `lane/prismatic-graphics` มีไฟล์ untracked 11 รายการ (ไม่แตะ)
- worktree ที่มีงานค้าง: `stage1-v05-walk` 116, `synes-env-r4` 4, `codex-c2/c4/r5` อย่างละ 2, `practical-franklin` 2, `seyrin-engine` 1
- branch ในเครื่องที่ไม่มีบน origin: `art/env-r4-local`, `art/env-r5-pilot`, `claude/practical-franklin-a011aa`, `docs/env-cc0-adr011`, `exp/dense-monsters`, `exp/vfx-layered`, `lane/codex-c2/c4/r5`, `lane/stage1-v05-walk` · `art/env-polish` นำ origin 5 commit
- เครื่อง: i7-11700K, RAM 31.9 GB (ว่าง 17.7), RTX 3060 Ti, ดิสก์ C ว่าง 210 GB
- เทสต์ล่าสุด (ที่ `bc4e606`, โค้ดไม่เปลี่ยนตั้งแต่นั้น): `npm test` 718/718, typecheck ผ่าน
- ไม่พบไฟล์ชื่อ MASTER CONTEXT / KNOWN ISSUES / CURRENT STATUS แยก: ใช้ `docs/PROJECT_SYNES.md` ข้อ 4–5, `docs/HANDOFF.md`, `docs/team/2026-11-25-master-handoff-2F.md` แทน
- คำตอบทีม A ต่อ DES-022: **ยังไม่ได้รับ**

## คิว
| ID | งาน (ข้อในคำสั่ง) | ผู้ทำ · โมเดล | ไฟล์ผล | สถานะ |
|---|---|---|---|---|
| N-01 | L1 Rendering preparation + ตาราง perf (5-L1) | subagent · Opus 5.5 | `01-l1-rendering-prep.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-02 | L2 Asset catalog + license (5-L2) | subagent · Sonnet 5.5 | `02-l2-asset-catalog.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-03 | L3 combat prep + Rig compatibility + Universal Rig (5-L3, 6) | subagent · Fable 5.2 | `03-l3-rig-study.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-04 | Reusable VFX library (7) | subagent · Opus 5.5 | `04-vfx-library.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-05 | Sound pipeline (8) | subagent · Sonnet 5.5 | `05-audio-pipeline.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-06 | Boss Director + license บอสปู (9) | subagent · Fable 5.2 | `06-boss-director.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-07 | L4 map expansion 3 ขนาด (11) | subagent · Fable 5.2 | `07-l4-map-options.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-08 | L5 HUD data pack ให้ทีม A (12) | subagent · Sonnet 5.5 | `08-l5-hud-data.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-09 | Developer tools inventory (13) | subagent · Sonnet 5.5 | `09-dev-tools.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-10 | CX-3 วิเคราะห์คลิป KayKit (4) | subagent · Sonnet 5.5 | `10-cx3-kaykit-clips.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-11 | External case study (14) | web-fetch | `11-case-study.md` | BLOCKED (ดึงได้แค่ชื่อคลิป ไม่มี transcript) |
| N-12 | CX-1 ส่วนที่ทำได้บนเครื่องนี้: test, typecheck, build (4) | PM | `12-cx1-partial.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-13 | Vertical Slice 01 plan (10) | PM · Fable 5.2 | `13-vertical-slice-01.md` | PASS (รายงานเสร็จ, PM ตรวจข้ออ้างหลักซ้ำแล้ว) |
| N-14 | Morning report + Approval Board (19) | PM | `MORNING_REPORT.md` | เสร็จ |
| CX-1 | baseline QA เต็มชุด (Playwright) | Codex Sol | `docs/qa/cx1-2026-12-02/README.md` | PASS บางส่วน · พบ FAIL texture รั่วตอนเริ่มรอบใหม่ (แก้แล้วใน FIX-RESTART) |
| CX-3 | ตัดคลิป KayKit ที่ไม่ใช้ | Codex Sol | `cx1-qa/assets/_inbox/kaykit_anim_trim_v01/README.md` | REVIEW · PM ตรวจซ้ำแล้ว: A 4,173,056 B (−30.82%), B 1,391,444 B (−76.93%), 44 คลิปครบ · **ยังไม่นำเข้าเกม** (รออนุมัติ) |
| FIX-RESTART | แก้ texture +41/รอบ | subagent · Sonnet 5.5 | commit `6b06578` บน `lane/restart-texture-leak` (ในเครื่อง) | PASS · PM ตรวจซ้ำ: test 720/720, typecheck · **ยังไม่ merge/push** (กฎกะนี้) |
| N-15 | ประเมินชุดธรรมชาติ 2 ชุด (คำสั่ง New Asset Pack Evaluation + New Environment Asset Update) | PM + Codex Sol (Blender) + 7 บทบาท | `14-nature-packs-facts.md`, `15-nature-packs-evaluation.md`, `roles/`, `nature-packs/` | PASS WITH NOTES (QA อิสระ) · รอทีม A ตัดสินสไตล์ |
| – | CX-4, RIG-0, CX-2/5 | Codex | – | OWNER APPROVAL REQUIRED (OA-1, OA-3) + รอค่าทีม A |
| – | L1/L2/L3 ผลิตจริง | Claude | – | OWNER APPROVAL REQUIRED (OA-1) + รอค่าทีม A |

## อัปเดตระหว่างกะ
- **Codex ใช้ได้ผ่าน CLI** (`codex exec`, โมเดล `gpt-6.1-sol`, เจ้าของสั่งกลางกะให้ PM สั่ง Codex เอง) · Playwright ของ Codex runtime ใช้ได้ผ่าน `NODE_PATH` (L-027)
- **CX-1 (Codex Sol): เสร็จ** รายงาน `docs/qa/cx1-2026-12-02/README.md` · test 718/718, typecheck, build, lifecycle 20/20 = PASS · **FAIL: กดเริ่มรอบใหม่ texture +41/รอบ** · เซย์รินจริง NOT TESTED (ไม่มีไฟล์ใน worktree QA)
- **CX-3 (Codex Sol): เสร็จ (REVIEW)** ใน `C:/SYNES_ASSETS/_repo_worktrees/cx1-qa` → `assets/_inbox/kaykit_anim_trim_v01/` (log: scratchpad `cx3/`)
- **FIX-RESTART (Claude Sonnet): เสร็จ `6b06578`** worktree `C:/SYNES_ASSETS/_repo_worktrees/restart-leak` branch `lane/restart-texture-leak` (commit ในเครื่อง ไม่ push)
- สำรองไฟล์ต้นทาง rig ของเซย์ริน (raw + `.blend`) ไว้ที่ `C:/SYNES_ASSETS/_archive/hero001-rig-source-2026-12-02/` (hash ตรงต้นฉบับ)
- license ของ KayKit Character Animations 1.1: ตรวจ `License.txt` ใน zip ต้นทางแล้ว = CC0 (ไฟล์ license ใน repo เป็นของแพ็ก Adventurers 2.0 จึงควรเพิ่มสำเนาของแพ็ก animation ตอนนำ CX-3 เข้า)
- **N-15 ชุดธรรมชาติ:** USN (ใหม่, 63 โมเดล, CC0) สำเนาเข้าคลังแล้ว · MegaKit ใน Downloads = ไฟล์เดียวกับที่มีในคลัง (SHA ตรง) · Codex ตรวจใน Blender ทีละชุด (USN-1 แล้ว MK-1) · ความเห็น 7 บทบาทอยู่ใน `roles/`
- ไม่พบ "Master Visual Reference Pack" ของทีม A ในเครื่อง
- ถัดไป: รอ Blender 2 ชุด + 7 บทบาท → `15-nature-packs-evaluation.md` → N-14 รายงานเช้า → commit เอกสารในเครื่อง 1 ครั้ง

## หลังกะ (เจ้าของสั่ง "Merge + push" 2026-12-02 เช้า)
- merge `lane/restart-texture-leak` เข้า `main` (`047b6b9`) · หลัง merge: test 720/720, typecheck, build, lifecycle 20/20, `restart-leak.mjs` PASS (PC, Edge + SwiftShader) · push ขึ้น `origin/main` แล้ว · Approval Board A1, A2 = APPROVE
