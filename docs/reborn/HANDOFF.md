# HANDOFF — R3-K01 draft migration
Status: DRAFT (PROPOSED)
Owner agent: doc-keeper; task owner ส่งข้อมูลให้ producer-pm
Date: 2026-12-11
Sources: [legacy handoff](../HANDOFF.md), [ownership](../OWNERSHIP.md), [report §15](REBORN-001-002-REPORT.md), [Team A](REVIEW-teamA-REBORN-001.md)
Generation: REBORN · Revision: R3-K01 draft 1

| Field | Session handoff |
|---|---|
| Task / scope | VERIFIED: R3-K01 draft-only; อ่าน sources และ role briefs แบบ plain text; ทำคนเดียว |
| Outputs | PROPOSED: README + 14 docs; entry edits แยกส่ง PM ใน job output; ไม่มีการแก้ repo/history |
| Authority | VERIFIED: OAR 5 approved 2026-12-11 ตามบรีฟ; Team A decision (REBORN-REVIEW-001): C1–C6 / Art Bible v1 |
| Source identity | VERIFIED: source worktree HEAD `51d180f`; targeted git status ของ sources ไม่มีรายการเปลี่ยนแปลง; lane/deployed identity ยัง UNVERIFIED; PM ตรวจ revision อีกครั้งก่อนรับเข้า |
| Checks | VERIFIED: ผู้ผลิตตรวจ relative link targets 164 จุดแบบ overlay, exact old blocks 4 จุด, headers/line limits และสแกนพาธเครื่อง/ข้อมูลส่วนตัว ไม่พบปัญหาในการตรวจนี้; ไม่ใช่ independent QA |
| Runtime | NOT TESTED: build/test/server/render/Blender/benchmark และ PC/Android/iPhone |
| Pending owner decisions | อ่าน [รายการกลาง README](README.md): (snapshot 2026-12-11 · สถานะล่าสุดดู README เท่านั้น) อนุมัติแล้ว OAR 2(ก)(ข)/3/4/5/6(ก)/7/10/12 · HOLD 8/9/11 · OAR 7 ครอบคลุมเอกสารชุด K01 ไม่ใช่สิทธิ์ commit งาน VFX รอบ 2026-12-12 |
| Blocker | Team A turnaround ยังรอ · TDD เป็นของ R3-T01 (คิวหลัง 02:45) |
| Owner actions | PROPOSED: พิจารณา OAR ที่เปิดตาม board ของ PM; ไม่ต้องอนุมัติ OAR 5 ซ้ำ |
| Rules | PROPOSED: ไม่คัด legacy, ไม่แก้ประวัติ, ไม่ย้ายภาพอ้างอิง/public personal data, ไม่เลือก engine เอง |
| Next step / model | PROPOSED: PM ตรวจร่างและ Backup Gate; independent document QA: Codex gpt-6.1-sol low; TDD: gpt-6.2-astra high หลัง dependency พร้อม |

PROPOSED: task status และ acceptance ใช้ [Task Registry](TASK_REGISTRY.md); current blockers ใช้ [Current Status](CURRENT_STATUS.md); ไม่ทำสำเนารายการ OAR ใน handoff ทุกครั้ง
PROPOSED: handoff ถัดไปเพิ่ม entry สั้นพร้อม `task | commit/build | changed files | evidence | unresolved | next owner/model`; ไม่เขียนทับผลหรือบทเรียน Gen-1

## Handoff 2026-12-13 01:50 — Animation Quality First (ADR-036)
| รายการ | ข้อเท็จจริง |
|---|---|
| เจ้าของรับแล้ว | Master A-pose 4 มุม · ขอบแบบ B · "ถูกทางแล้ว ทำต่อไม่ต้องรอโควต้า" (ทิศทางท่า) |
| ไฟล์งาน | `<asset-store>/_work/reborn-2026-12-12/`: `anim-audit`, `anim-spec`, `real-proto` (ร่างแรก), `anim-ruling` (v02), `anim-v03` (รอบ 2), `m3-ai2d`, `three-methods` (คลิปเทียบ), `three-qa`, `three-score`, `anim-v04` (กำลังทำ) |
| โมเดล | `<asset-store>/incoming/hero-flame-nomad/char_ignis_hy3d_raw_v01.glb` RAW ไม่มีกระดูก |
| เจ้าของเลือก | ฮีโร่ใช้ 2+3 (pilot ≤40 ภาพ) 2026-12-13 |
| รอเจ้าของ | อนุมัติ commit |
| ถัดไป | ตรวจ `anim-v04` → ถ้าเจ้าของเลือก 2+3 ให้เปิด pilot AI วาดทับ ≤40 ภาพตาม DES-R008 → QA อิสระ → ทีม A + เจ้าของให้คะแนน |
| NOT TESTED | ในเกม, PC, Android, iPhone, cancel/event/warning |

## Handoff 2026-12-14 00:40 — Flame Nomad 4 ท่า × 8 ทิศ + สนามซ้อม
| รายการ | ข้อเท็จจริง |
|---|---|
| เจ้าของเลือกแล้ว | แนวภาพ 2+3 · ความเร็ว x2 (2.0 ม./วิ) · ท่าวิ่ง "ใช้ได้" · **วิ่งไปยิงไป** · ท่าร่ายพอได้ แก้ทีหลัง |
| ชุดภาพ | `<asset-store>/_work/reborn-2026-12-12/hero-fix/out/set_B` และ `set_run_ai` (ล่าสุด) · 256 เฟรม · คะแนนทีม A 70.5/100 ก่อนซ่อม 3 แผ่น |
| วิธีผลิต | 3D คุมท่า → ไกด์ทั้งแผ่น → AI วาดทับ 1 แผ่นต่อท่า/ทิศ → ตัด/แก้สี/ขอบ B · 24 แผ่น ≈ 24–30 ภาพ ≈ 12 จุดของสัปดาห์ต่อฮีโร่ 3 ท่า |
| สนามซ้อม | `node reborn/sandbox/field/serve.mjs --data <asset-store>/_work/reborn-sandbox-owner/` ที่ localhost:8100 · ชุด runAI, runShoot, run, AI · แก้ `logic.js`/`page.js` ใน worktree ของ `lane/reborn-tools` **ยังไม่ commit** (วิ่งยิง + ชั้นภาพ) |
| รอเจ้าของ | (1) ใช้ชุดนี้เป็นฮีโร่ทดลองในต้นแบบเกมแรก: **เจ้าของตอบ "ยังก่อน" 2026-12-14** ไม่ถามซ้ำจนกว่าชุดจะดีขึ้นหรือเจ้าของพูดถึง (2) วาดทับท่าวิ่งยิง ≤28 ภาพ (3) commit เอกสาร (4) ลองบนมือถือ (ต้องเปิด LAN) |
| ค้างทางเทคนิค | แสงรวบไฟขึ้นกลางตัว ไม่ใช่ปลายคทา · ท่าออกตัว/เบรกยังไม่อยู่ในสนาม · engine ยัง HOLD (OAR 9) |
| NOT TESTED | มือถือ, เกมจริง, cancel/event ในเกม |
