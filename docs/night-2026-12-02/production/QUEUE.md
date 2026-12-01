# Production Queue · Autonomous Production Directive V2 · 2026-12-02 (คืนที่ 2)

> คำสั่งเจ้าของ: "AUTONOMOUS PRODUCTION DIRECTIVE V2" (วางในแชต 2026-12-02) · โหมด: ผลิต prototype จริงหลัง flag
> GREEN: prototype/experiment/tools/tests/benchmarks ในพื้นที่แยก ไม่เปิดเป็นค่าเริ่มต้น · YELLOW: รอเจ้าของเฉพาะขั้น integrate · RED: ห้าม
> git: แต่ละสาย commit ในเครื่องบน `lane/<ชื่อ>` เท่านั้น · ไม่ push / merge / deploy ในคืนนี้
> ทำต่อหลังเซสชันขาด: ดูตาราง แล้วตรวจ worktree ของสายที่ยัง RUNNING (`git -C <worktree> log --oneline -3`, `docs/qa/<task>/README.md`)

## เริ่มคืน (ตรวจจริง)
- `main` = `origin/main` = `e8322d8` · `origin/gh-pages` = `382036a`
- RAM ว่าง 18.9 / 31.9 GB · ดิสก์ C ว่าง 208 GB
- ภาพอ้างอิงทีม A (เจ้าของแนบ 8 ภาพ): `C:/SYNES_ASSETS/reference/teamA-visual-pack-2026-12-02/` (ไม่ commit: ภาพ 3 เป็นภาพหน้าจอเบราว์เซอร์ของเจ้าของ)
  - 1 = ภาพบรรยากาศสู้บอส (anime) · 2 = แผนที่ด่าน 1 (1,200 × 800 ม.) · 3 = `/seyrin/?debug` บน PC ของเจ้าของ (fps 174, high, calls 165, tris 350,201) · 4–8 = Prismatic Fantasy V2 concept pack 5 แบบ
- ไฟล์ส่วนตัวของเซย์ริน/บอสปู สำหรับ dev server: `SYNES_SEYRIN_DIR=<repo>/.claude/worktrees/free-roam/assets/_inbox`

## สาย (≤ 3 สาย Claude พร้อมกัน + Codex ทีละงาน Blender)
| ID | Track | ผู้ทำ · โมเดล | worktree · branch · port | flag | สถานะ |
|---|---|---|---|---|---|
| P-AB | A Combat VFX + B Skill visuals | subagent · Opus 5.5 | `C:/SYNES_ASSETS/_repo_worktrees/vfx-v2` · `lane/vfx-prismatic-v2` · 5301 | `?fx=v2`, `?vfxlab=1` | RUNNING |
| P-D | D Rendering V2 (L1) | subagent · Opus 5.5 | `…/render-v2` · `lane/render-v2` · 5302 | `?look=v2` | RUNNING |
| P-E | E Nature pilot (renderer) | subagent · Opus 5.5 | `…/nature-pilot` · `lane/nature-pilot` · 5303 | `?nature=pilot` | RUNNING |
| CX-E | E Nature asset optimization (Blender) | Codex Sol · high | `C:/SYNES_ASSETS/_work/nature_pilot_opt` (นอก repo) | – | **DONE** (exit 0, 59,483 tokens) 39 GLB · LOD0 ในงบ 6/13 (อีก 7 เกินเพื่อรักษาแผ่นใบ: Pine 1,492/700, CommonTree 2,590/700, Bush 1,368/250, Grass_Wispy 494/120, Clover 379/120, Fern 288/120, Grass_Common 155/120) · PM ดู compare_sheet แล้ว · ส่งต่อ P-E แล้ว |
| CX-C | C Hero 001 rig audit + animation preview (รวม CX-2 + CX-5) | Codex Sol · high | `C:/SYNES_ASSETS/_work/hero001_anim_v01` (นอก repo) | – | รอบ 1 หยุดเอง (102,072 tokens): ตรวจ SHA 3 ไฟล์ผ่าน, preview 45 joints / 9,316 tris / weights ≤ 4 · ไม่เปิด Blender เพราะเห็น Blender GUI ของเจ้าของ (PID 13740 "Unsaved") · PM ตรวจแล้ว: เป็นหน้าต่างของเจ้าของ ห้ามปิด, headless 1 โปรเซสข้างกันได้ (CX-E ทำแล้ว) → **รอบ 2 RUNNING** |
| PM-G | G บอสปู: provenance + ตัวแทนที่ license ชัด | PM · Opus 5.5 | – | – | **DONE** `g-boss-provenance.md` (raw ปูมีลายนิ้วมือเดียวกับ raw เซย์ริน hy3d · หยุดเผยแพร่เพิ่ม · ไม่ลบไฟล์) |
| PM-K | Kenney: ตรวจไฟล์จริง + license + manifest + contact sheet + ปรึกษาทีม | PM · Opus 5.5 | – | – | **DONE** `kenney-inventory.md` (Particle Pack 1.1 CC0 = ไฟล์เดิมที่วิจัยแล้ว 11-29 · 192 PNG · สีสงวน 0 · ไม่มีเสียง/UI Kenney ในเครื่อง) |
| P-AB+ | ขยายขอบเขต P-AB ตามคำสั่ง Kenney/Premium VFX: atlas Kenney, ไลบรารี VFX, timeline 7 ช่วง, ตีปกติ V2, สกิล 1/2/3 + อัลติ, **Meteor Storm A/B/C**, Signature Ultimate | subagent P-AB · Opus 5.5 | เดิม | `?fx=v2`, `?vfxlab=1` | ส่งข้อความแล้ว (RUNNING) |
| W2-F | F Audio prototype | subagent · Sonnet 5.5 | ใหม่ | `?sfx=v2` | READY (รอช่องว่าง) |
| W2-H | H Dev tools (preview/compare/capture) | subagent · Sonnet 5.5 | ใหม่ | – | READY (รอช่องว่าง) |
| W2-G | G Boss presentation (intro/phase/victory) | subagent · Opus 5.5 | ใหม่ | `?bossfx=v2` | รอ PM-G |
| W2-I | I Map greybox 300 × 400 ม. | subagent · Sonnet 5.5 | ใหม่ | `?greybox=1` | READY (P2) |
| W2-J | J HUD functional prototype | subagent · Opus 5.5 | ใหม่ | `?hud=v2` | READY (P2) |
| QA-* | QA อิสระต่อ prototype | subagent · Sonnet 5.5 (ไม่ใช่ผู้ทำ) | – | – | ตามสายที่เสร็จ |

## หยุดชั่วคราว: โควตา 5 ชั่วโมงของบัญชีเต็ม (รีเซ็ต 06:00 เวลาไทย)
- P-E (agent `a381d8b68ff39cb65`) หยุดกลางงาน: กำลังแก้ loader (fetch ก่อน, 1 owner ต่อภาพ, ตัด texture ที่ยืมมา, ฐานโมเดล min y = 0) · งานที่ทำไว้ยังอยู่ใน worktree `nature-pilot` (ยังไม่ commit)
- P-AB (`a7239f0f55aa3c87e`), P-D (`acec9bca527adbb75`) ใช้โควตาเดียวกัน อาจหยุดแบบเดียวกัน
- Codex CX-C รอบ 2 ใช้โควตาของ Codex แยกกัน ทำงานต่อได้
- **ทำต่อหลัง 06:00:** SendMessage ให้แต่ละ agent ทำต่อจากจุดที่หยุด (ไม่สร้าง agent ใหม่) → ตรวจ CX-C → เริ่มสายเสียง W2-F (บรีฟพร้อมใน scratchpad `w2f/brief.md`, worktree `audio-v2` npm ci แล้ว) → QA อิสระ → รายงานเช้า

## Approval Board สะสม (ถามเจ้าของรวดเดียวตอนเช้า)
| # | เรื่อง | หลักฐาน |
|---|---|---|
| B1 | บอสปูเจนจากเครื่องมือไหน · ใช้การยกเว้นแบบเซย์รินหรือไม่ | `g-boss-provenance.md` |
| B2 | ถอด `seyrin/seyrin-boss/*` ออกจาก Pages (deploy) · ถ้าถอด หน้าเกมใช้ Prismback อัตโนมัติ | `g-boss-provenance.md`, `src/boss/profile.ts` |
| B3 | ตัวแทนบอส: Prismback ระหว่างรอ และ/หรือ ปูต้นฉบับใหม่จากสคริปต์ (ทีม A ออกแบบ) | `g-boss-provenance.md` |
| B4 | เสียง: Ovani Sound ยังไม่ยืนยัน license, Vefects เป็น EULA แจกต่อแบบแยกไฟล์ไม่ได้ และ **ไม่มีเสียง Kenney ในเครื่อง** → Track F ใช้เสียงสังเคราะห์ต้นฉบับเท่านั้น · จะอ่าน terms ของ Ovani หรือไม่ | `docs/art/ASSET_LIBRARY_STATUS.md:32-33`, `kenney-inventory.md` §1 |
| B5 | ใช้ texture Kenney Particle (CC0) ในเกมจริง: คืนนี้อยู่หลัง flag เท่านั้น · ใช้จริงต้องให้ทีม A เลือกรูปแบบใน REQ-016 และเจ้าของอนุมัติ (CLAUDE.md §6) | `kenney-inventory.md`, `docs/design/REQ-016-vfx-layered-style.md` |
| B6 | "Kenney Game Assets" ที่เจ้าของพูดถึง: ในเครื่องมีแค่ Particle Pack (ไฟล์เดิม SHA เดียวกับ 11-29) · ถ้าตั้งใจโหลดชุดรวม ไฟล์อยู่ที่ใด (คืนนี้ไม่ได้ดาวน์โหลด/ไม่ได้ซื้อ) | `kenney-inventory.md` §1 |
