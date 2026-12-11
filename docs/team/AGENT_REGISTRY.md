# AGENT_REGISTRY: ทะเบียน agent และงานที่มอบ (PM ดูแล, ADR-017)

> หน้าที่ HR อยู่ใน skill `synes-pm` หัวข้อ G (เรียกเมื่อจำเป็น) · ไฟล์นี้คือข้อมูลดิบสำหรับจัดคนและประเมินผล
> ทุกงานที่มอบให้ agent, เซสชัน หรือ Codex ต้องมีแถวในข้อ 3 · ประเมินจากหลักฐานเท่านั้น ไม่มีข้อมูลให้เขียน `NOT ENOUGH DATA`

## 1. ตำแหน่งที่มีอยู่
| ตำแหน่ง | ตัวจริง | เรียกใช้เมื่อ | กำหนดไว้ที่ |
|---|---|---|---|
| PM | เซสชันหลักของ Claude Code (Opus 5.5) | ตลอด · merge `main` คนเดียว | `CLAUDE.md`, skill `synes-pm` |
| AI HR | หน้าที่ของ PM | เริ่มรอบ, โควตา Codex รีเซ็ต, จะเปิดสาย/agent ใหม่, งานแก้ซ้ำเกิน 2 รอบ, เจ้าของสั่ง | `synes-pm` หัวข้อ G |
| ตัวช่วย PM (Claude) | agent `project-synes` | ต้องการความเห็นที่ไม่ผูกกับเซสชันหลัก: สถานะ, backlog, HR (อ่าน/เสนอ) | `.claude/agents/project-synes.md` |
| ตัวช่วย PM (Codex) | agent `project-synes` ฝั่ง Codex | เจ้าของสั่ง Codex ให้ตรวจสถานะ (อ่าน/เสนอ ส่งผลให้ PM) | `.codex/agents/project-synes.toml` |
| สายงาน (SUB) | เซสชันแยกของ Claude Code ≤ 3 สาย | งานอิสระที่แก้ไฟล์คนละชุด · เขียนโค้ดต้องได้ worktree ของตัวเอง | `CLAUDE.md` ข้อ 4 |
| subagent | Agent tool (ใช้แล้วจบ) | ร่าง, ค้น, ตรวจ ที่ผลต้องกลับมาในรอบเดียวกัน | – |
| ผู้ทดสอบเล่น | skill `synes-playtest` | หลังแก้ gameplay, UI หรือภาพ | `.claude/skills/synes-playtest/` (+ สำเนา `.agents/`) |
| Independent QA | agent ที่ไม่ใช่ผู้ผลิตงานนั้น | ก่อนรับงานสำคัญ · lifecycle/Playwright ใช้ Codex (เครื่อง Claude ไม่มี Playwright) | งานแต่ละชิ้น |
| Codex Sol | Codex | Blender MCP, asset, texture/material, QA ที่ต้องใช้ Playwright | ADR-011 |
| Codex Astra | Codex | วางแผน Technical Art, review ข้ามผู้ผลิต, Engineering เสี่ยงสูง | ADR-011 |
| Codex 6.1+ | Codex | rig, skin weight, animation clip, รายละเอียด texture | ADR-013 |
| วิศวกร HUD/UI | agent `ui-ux-designer` (Opus) · แต่งตั้ง 2026-12-04 ADR-023 | HUD, เมนู, รองรับจอ/แนวตั้ง ตามดีไซน์/mockup | `.claude/agents/ui-ux-designer.md` |
| ผู้ทำ VFX | agent `vfx-artist` (Opus) · 2026-12-04 | เอฟเฟกต์สกิล/บอส/เศษหิน (asset ที่มีก่อน) | `.claude/agents/vfx-artist.md` |
| ผู้ดูแลริก/อนิเมชัน | agent `rigger-animator` (Opus) สั่ง Codex ผลิต · 2026-12-04 | ริก กระดูก ท่า แล้วนำเข้า + ตรวจ | `.claude/agents/rigger-animator.md` |
| ผู้ตรวจรับ asset | agent `asset-inspector` (Opus) · แต่งตั้ง 2026-12-04 ADR-023 | ตรวจรับโมเดล/asset ใหม่ก่อนนำเข้า READY / NEEDS FIX / BLOCKED | `.claude/agents/asset-inspector.md` |
| ผู้ทำเสียง | agent `audio-designer` (ไฟล์จริง `model: sonnet`, ตรวจ 2026-12-11) · แต่งตั้ง 2026-12-04 ADR-023 | เสียงเอฟเฟกต์ + บรรยากาศด่าน (สังเคราะห์ก่อน) | `.claude/agents/audio-designer.md` |
| ผู้วัด perf/อุปกรณ์ | agent `performance-profiler` (Sonnet) · 2026-12-04 | วัดภาระต่อเฟรม หน่วยความจำ ตาราง PC/Android/iPhone | `.claude/agents/performance-profiler.md` |
| ทีม A | ChatGPT | ออกแบบ/บรีฟทุกงาน, Art Direction, ตรวจผล | ADR-007, `AGENTS.md` |

ชื่อรุ่น Codex ที่มีจริง (VERIFIED 2026-12-11 จาก `~/.codex/models_cache.json` และงาน REBORN):
- gpt-6.2-sol, gpt-6.2-astra, gpt-6.1-terra, gpt-6.1-sol, gpt-6-astra, gpt-6-sol, gpt-6-luna และ gpt-5.6-luna
- reasoning มี low ถึง xhigh และ max
- `codex exec` รันได้จริงบน 6.1-sol และ 6.2-astra
- **ห้ามให้ Codex แตก subagent โดยไม่ได้รับอนุมัติ** (ทีม A, REBORN-REVIEW-001 §5)

## 1.1 ทีมเอเจนต์ของเจ้าของ (`Synes-Agents.zip`, 2026-12-04, ADR-025) · ไฟล์ใน `.claude/agents/`
| กลุ่ม | เอเจนต์ | โมเดล |
|---|---|---|
| บริหาร | hr-agent-manager, producer-pm, doc-keeper | Opus, Opus, Haiku |
| ออกแบบเกม | game-designer, boss-encounter-designer (Opus) · monster-designer (Opus: งานภาพ) · level-designer (ไฟล์จริง `model: sonnet`, ตรวจ 2026-12-11), combat-balance, camera-feel-designer, narrative-writer | ตามไฟล์ |
| โปรแกรม | tech-architect (Opus) · gameplay-programmer, sim-determinism-guard, render-engineer, performance-profiler | Sonnet |
| ศิลป์ | environment-artist, lighting-color-artist, vfx-artist, concept-prompt-artist, rigger-animator, ui-ux-designer (**Opus** ตาม CLAUDE.md ข้อ 0) · asset-pipeline, audio-designer | Opus / Sonnet |
| ทดสอบ/ตรวจ | code-reviewer (Opus) · qa-test-engineer, mobile-qa, security-anticheat, license-legal-checker | Sonnet |
| สนับสนุน | asset-librarian (Haiku), tech-scout, server-network-researcher | |
| เพิ่มโดย HR | asset-inspector (ตรวจรับ asset อิสระ, Opus) · project-synes (ตัวช่วย PM อ่าน/เสนอ ที่ skill `synes-pm` เรียกใช้) | |
- ทุกไฟล์มีหัวข้อ "กฎของ repo Synes" ต่อท้าย (ชนะไฟล์เมื่อขัดกัน) · ชื่อเล่นของเจ้าของถูกแทนด้วย "เจ้าของโปรเจกต์" (repo สาธารณะ)
- เอเจนต์ที่ HR แต่งตั้งก่อนหน้า (ADR-023) ถูกรวมเข้าตัวที่ทำหน้าที่เดียวกัน: ui-engineer→ui-ux-designer, vfx-artist→vfx-artist, rig-animator→rigger-animator, perf-device→performance-profiler, audio-designer→audio-designer, asset-inspector→asset-inspector

## 2. เลือกโมเดล
| งาน | ผู้ทำ / โมเดล | reasoning |
|---|---|---|
| PM, ตัดสินใจ, ตรวจรับ, ใบขอออกแบบ, เอกสารกฎ | Claude Opus 5.5 | **xhigh** (เจ้าของแก้ 2026-12-11: "Opus สูง ต้องเป็น สูงมาก") |
| ออกแบบกราฟิกที่เจ้าของสั่งทีม B ตรง | Claude Opus 5.5 (ห้าม Sonnet, เจ้าของ 2026-11-21) | **xhigh** (เจ้าของแก้ 2026-12-11) |
| เขียนโค้ดตามดีไซน์, แก้บั๊ก, นำ asset เข้า, เทสต์ | Claude Sonnet 5.5 | **xhigh** (นโยบายเจ้าของ 2026-12-10: Claude ทุกสายใช้ xhigh) |
| สถาปัตยกรรมยาก, perf ลึก, บั๊กหาไม่เจอ | ~~Claude Fable 5.2~~ → **Claude Opus 5.5** | **xhigh** · เจ้าของ 2026-12-10 ห้ามใช้ Fable และห้าม max · หรือใช้ Codex Astra high |
| สำรวจอ่านอย่างเดียว (สแกนไฟล์, log) | Claude Haiku 5.5 หรือ Codex Sol medium | ระดับสูงสุดที่รุ่นรองรับ ไม่เกิน xhigh |
| Blender MCP, asset, Playwright QA | Codex Sol | medium–high |
| rig, animation, texture | Codex 6.1+ | high |
| review ข้ามผู้ผลิต, งานเสี่ยงสูง | Codex Astra | high |

สัดส่วนงาน: Claude ~65% / Codex ~35% วัดจากขนาดงาน (ADR-011) · ปรับชั่วคราวได้เมื่อมีเหตุผลและวันสิ้นสุด · ห้ามสร้างงานเพื่อใช้โควตา
**ชั่วคราว (REBORN-002, เจ้าของ 2026-12-11):** Codex 75% / Claude 25% จนถึงรีเซ็ตโควตา Claude วันที่ 2026-12-14 08:00 หรือจนกว่าเจ้าของจะสั่งใหม่

**ไฟล์ agent ที่มีในเครื่องแต่ยังไม่อยู่ในทะเบียนและยังไม่ commit** (ตรวจ 2026-12-11):
- `art-director.md` (opus)
- `build-qa-infra.md` (sonnet)

จะลงทะเบียนหรือ commit ต้องรอเจ้าของอนุมัติ (OAR 6)

## 3. งานที่มอบ (ใหม่สุดอยู่บน)
| ID | งาน | ผู้ทำ · โมเดล | เซสชัน · branch | ไฟล์ | สถานะ | ผลตรวจ · รอบแก้ · regression |
|---|---|---|---|---|---|---|
| ACCEPT-S2MON-1 | ตรวจรับโมเดลมอนด่าน 2 จำนวน 4 ไฟล์ (เจ้าของ 2026-12-04) ไม่นำเข้าเกม ไม่ push | `asset-inspector` · Opus | สาย 🔵 ตรวจรับมอนด่าน 2 | `C:/SYNES_ASSETS/incoming/stage2-monsters-2026-12-04/` | ทำอยู่ | – |
| AUDIO-1 | เสียงหินแตก + เสียงบรรยากาศแต่ละด่าน (เจ้าของ 2026-12-04) | `audio-designer` · Opus | สาย 🔵 เสียง | โมดูลเสียงใหม่ + hook ใน `src/audio.ts` / `handleEvents` | ทำอยู่ | – |
| PORTRAIT-1 | รองรับจอแนวตั้งตาม mockup เจ้าของ 2026-12-04 | `ui-ux-designer` · Opus | สาย 🔵 แนวตั้ง | `index.html`, `src/style.css`, `src/ui/*`, กล้องแนวตั้งใน `view.ts` | ทำอยู่ | – |
| RIG-CRAB-1 | บอสปู: ริกขาแยก ท่าเดินขาไม่พร้อมกัน (Codex ผลิต) | `rigger-animator` + Codex · Opus | สาย 🔵 ริกบอสปู | `mon_boss_crab_v04.glb` (นอก repo), การนำเข้าใน `src/boss/*` | ทำอยู่ | – |
| VFX-ROCK-1 | เอฟเฟกต์หินแตกกระจายบริเวณสกิล | `vfx-artist` · Opus | สาย 🔵 หินแตก | โมดูล VFX ใหม่ + hook | ทำอยู่ | – |
| FS-1 | ปุ่มเต็มจอ/กลับจอปกติ + เพิ่มไปหน้าโฮม iPhone | PM · Opus | `main` | `src/ui/fullscreen.ts`, `index.html`, `public/manifest.webmanifest` | เสร็จ `30948e6` | vitest 1116, lifecycle 20/20 |
| ICON-K5 | วาดอัศวินสกิล 2 และ 3 ใหม่ (v05 จาก v04) ตาม Team A: ดาบฟันลงใหญ่ขึ้นโทนฟ้าน้ำแข็ง · วงทองใหญ่และสว่างขึ้น | Codex · gpt-6.1-sol · medium (image_gen, อิง v04) | codex exec · worktree `pm-main` → inbox | `ui_skill_knight_s2_v05.png`, `ui_skill_knight_s3_v05.png` + provenance | เสร็จ 2026-12-03 · นำเข้าแล้ว · รอ Owner/Team A ตรวจ | สีสงวน 0 px · สกิล 2 สี 195° ความสว่าง 0.66 (ดีไซน์ 195°/0.68) · สกิล 3 ส่วนสว่าง 0.13 → 0.31 (ดีไซน์ 0.39) · PC Edge ตรวจภาพแล้ว · Android/iPhone NOT TESTED · รอบแก้ 3 |
| ICON-K4 | วาดอัศวิน v04 แก้เฉพาะจุดจาก v03 ตาม Team A (สกิล 1 หมุนรอบตัว · สกิล 2 ดาบฟันลงเป็นหลัก · อัลติ ระฆัง + ปราการ · พื้นย้อมสีช่อง · ทองแทนส้มยืนยันแล้ว) | Codex · gpt-6.1-sol · medium (image_gen, อิง v03) | codex exec · worktree `pm-main` → inbox | `ui_skill_knight_*_v04.png` + provenance | เสร็จ 2026-12-03 · นำเข้าแล้ว · รอ Owner/Team A ดู | สีสงวน 0 px · ข้อแก้ทั้ง 4 ทำครบ · สีพื้นตรงสีช่อง · ยังมืดกว่าดีไซน์ (พื้น 0.21–0.25 vs 0.27–0.34) · ตรวจที่ปุ่ม 60 px จริง (Edge) · มือถือจริง NOT TESTED · รอบแก้ 2 |
| ICON-K3 | วาดรูปอัศวิน v03 ตามผลตรวจ (สีประจำช่องตามภาพดีไซน์, พื้นมืด, ตีธรรมดาไม่ซ้ำสกิล 1) · เจ้าของ "ทำอัศวิน v03 ก่อน" | Codex · gpt-6.1-sol · medium (image_gen) | codex exec · worktree `pm-main` → inbox | `ui_skill_knight_*_v03.png` + provenance | เสร็จ 2026-12-03 · นำเข้าแล้ว | สีสงวน 0 px · สีประจำช่องผ่าน (hue ห่าง 30° = ดีไซน์) · มืดกว่าดีไซน์ (ความสว่าง 0.28–0.49 vs 0.42–0.68) · รอบแก้ 1 (v02 → v03) |
| QA-ICON-K | ตรวจรูปอัศวิน v02 เทียบภาพดีไซน์ที่ขนาดมือถือ (Team A สั่ง) | Claude PM · Opus 5.5 (ไม่ได้วาดภาพ) | 🟢 MAIN รอบ 14 · `main` | `tools/qa/hud-a-icon-check.mjs`, `docs/qa/hud-a/icon-check-knight.*` | เสร็จ 2026-12-03 · ส่ง Owner/Team A | สไตล์ผ่าน · สีประจำช่องไม่ผ่าน (hue ห่าง 0° vs ดีไซน์ 30°) · สว่าง/ฟุ้งเกิน · กรอบ CSS หนากว่า · Edge+SwiftShader ไม่ใช่มือถือจริง |
| HR-3 | ผัง 16 สาขา + ข้อเสนอ 8 บทบาทแรก (เจ้าของสั่ง 2026-12-03) · **ฉบับแก้ 1** หลัง Team A ตรวจ | Claude PM · Opus 5.5 | 🟢 MAIN รอบ 14 · `main` | `docs/team/2026-12-03-org-chart-16.md`, `docs/qa/des036-hand-runs.md` | **ส่ง Owner + Team A ตรวจรอบ 2** · ไม่สร้างเอเจนต์ · ยังไม่สั่งวาดชุดถัดไป | พบข้อมูลในทะเบียนไม่ตรงความจริง 3 จุด (เสนอแก้ใน R8 รอตรวจ) |
| ICON-K | วาดรูปสกิลอัศวิน 5 รูปตามภาพดีไซน์ look A | Codex · gpt-6.1-sol · medium (image_gen) | codex exec · worktree `pm-main` → `assets/_inbox/` | `ui_skill_knight_*_v02.png` + provenance | เสร็จ 2026-12-03 · นำเข้าแล้ว `e2495bb` | ผ่านไฟล์ครั้งแรก (สีสงวน 0 px, 13–18 KB หลังแปลง) · รอบแก้ 0 · รอเจ้าของ/ทีม A ตรวจภาพ |
| REQ-035-X | ขอ DES-038 หน้าตา HUD A จากทีม A | Codex · gpt-6.1-sol · medium | codex exec · worktree `pm-main` | – | **หยุดกลางทาง 2026-12-03** (ยังไม่เขียนไฟล์) เพราะเจ้าของยืนยันว่าภาพที่ส่งมาคือดีไซน์ทีม A แล้ว | ผิดกฎข้อ "ตรวจของที่มีอยู่ก่อน" (บทเรียน HR) · โควตาที่ใช้: ไม่ได้วัด |
| MG-C | DES-026 แพ็กเกจ C: เชื่อมเข้าเกม + ปิดเอฟเฟกต์เก่าของนักเวท + ตรวจรับ/ภาพเทียบ | Claude PM · Fable 5.2 | เซสชัน PM · `main` (ในเครื่อง) | `src/main.ts`, `src/exp/kaykitFx.ts`, `src/seyrin/ninjaFx*.ts`, `src/exp/vfxLayered.ts` | เสร็จ 2026-12-03 · รอทีม A ตรวจภาพ | เทสต์ 941/941 · รอบแก้ 1 (ภาพจางเกิน → stage gain + วงเวท) |
| MG-B | DES-026 แพ็กเกจ B: ตัววาดเอฟเฟกต์นักเวท | Claude · Sonnet 5.5 | subagent ของ PM (ใช้แล้วจบ) · worktree `pm-main` | `src/exp/mageGrandFx.ts`, `tests/mageGrandFx.test.ts` | เสร็จ 2026-12-03 · รอทีม A ตรวจภาพ | เทสต์ 941/941 · รอบแก้ 1 (ภาพจางเกิน → stage gain + วงเวท) |
| MG-A | DES-026 แพ็กเกจ A: texture 4 แผ่นวาดด้วยโค้ด | Codex · gpt-6.1-sol · medium | codex exec · worktree `pm-main` | `src/exp/mageGrandTextures.ts` | เสร็จ 2026-12-03 · รอทีม A ตรวจภาพ | เทสต์ 941/941 · รอบแก้ 1 (ภาพจางเกิน → stage gain + วงเวท) |
| MG-DES | REQ-023 → DES-026 ออกแบบเอฟเฟกต์นักเวท (ภาพอ้างอิงเจ้าของ 10 ภาพ) | ทีม A · Codex gpt-6.1-sol · medium | codex exec | `docs/design/DES-026-mage-vfx-grand.md` | เสร็จ 2026-12-03 (`d60fba1`) | ยังไม่ได้ตรวจภาพจริง |
| PM-DES022 | ถอด DES-022 + ชุดงาน PM 10 ข้อ + ADR-019 | Claude PM · Opus 5.5 | เซสชันหลัก · `claude/seyrin-engine-0af27e` (ในเครื่อง) | `docs/design/DES-022-*`, `docs/team/2026-12-02-des022-pm-pack.md`, DECISIONS, HANDOFF, PROJECT_SYNES | เสร็จ 2026-12-02 · push แล้ว (เจ้าของอนุญาต OA-2) | เอกสารเท่านั้น · วัด calls ฉากเริ่ม 105/106/166 · rig SHA ตรง manifest |
| AUD-1 | ตรวจที่มา `env_library_v01.glb` (อ่านอย่างเดียว) | Claude · Sonnet 5.5 · medium | subagent ของ PM (ใช้แล้วจบ) · ไม่แก้ repo | รายงานถึง PM → `docs/qa/aud1-env-library-2026-12-02.md` (PM เขียน) | เสร็จ 2026-12-02 · **procedural ทั้งหมด ไม่มีชิ้น MegaKit** | **รับบางส่วน:** ข้อเท็จจริงหลักตรวจซ้ำแล้วตรง (SHA, 8 node, ไม่มี texture, ชื่อไม่ตรง MegaKit) · subagent บอกว่าหาสคริปต์ไม่ได้ แต่ PM พบใน `C:/SYNES_ASSETS/SYNES_OUTPUT/r5/pilot_fix1/blender/` (hash GLB ตรง) · ระดับ "T1" ที่เสนอใช้ไม่ได้เพราะไม่ใช่ asset ที่ดาวน์โหลด · ~100k token, 44 วินาที · รอบแก้ 0 |
| L1 + L2 | ฟ้า/ฉากไกล `?look=v2` + นำเข้าค่าย `?camp=v2` | Claude · Sonnet 5.5 · high / medium | 🔵 SUB · `lane/look-v2` | `src/render/**` | **รอ:** OA-1 + ค่าทีม A (DES-022 §11 ข้อ 1–4, 9, 10) · L2 รอ CX-4 | – |
| L3-prep | stage ส่งมอบ + เทสต์ tick + เครื่องมือถ่ายภาพ (ไม่เปลี่ยนภาพ) | Claude · Sonnet 5.5 · high | 🔵 SUB · `lane/feel-prep` | `src/seyrin/spec.ts`, `tests/**`, `tools/qa/**` | **รอ:** คำตอบทีม A (stage ของคลิปขึ้นกับฉบับแก้ DES-007) · ไม่ต้องรอ OA-1 แล้ว (ไม่เปลี่ยนภาพ อยู่ในคำอนุมัติเจ้าของ 2026-12-02) | – |
| L3 | Combat Feel `?feel=1` | Claude · Sonnet 5.5 · high | 🔵 SUB · `lane/feel-v2` | `src/render/**`, `src/exp/**`, เสียง | **รอ:** CX-2/5 ชุด 1 + OA-5 + OA-6 (ฉบับแก้ DES-007) | – |
| RIG-0 | ตรวจ rig เซย์ริน round-trip ก่อน CX-2/5 | Codex 6.1+ · high | ใหม่ · นอก repo | รายงานใน inbox | **รอ:** OA-3 + L3-prep | – |
| QA-1 / QA-3 | QA อิสระของ L1+L2 และ L3 | Codex Sol (Playwright) หรือ Claude Opus 5.5 | แยกจากผู้ทำ | `docs/qa/look-v2/`, `docs/qa/feel-v2/` | **รอ:** งานแต่ละชิ้นเสร็จ | – |
| MEET-2 | ประชุม "ภาพสวยแบบภาพต้นแบบ + ท่าแบบคลิป" (3 ตำแหน่ง) | subagent ×3 · Rendering: Sonnet 5.5 · Environment art, Animation/VFX: Opus 5.5 (กฎเจ้าของ 2026-11-21 ห้าม Sonnet ออกแบบกราฟิก) · อ่านอย่างเดียว | ใช้แล้วจบ | `docs/team/2026-12-02-visual-target.md` + `docs/design/REQ-019-visual-target.md` (PM) | เสร็จ 2026-12-02 · REQ-019 **รอทีม A** | PM ตรวจข้ออ้างหลักในโค้ดแล้วตรง · แก้ 2 ข้อ: ตัวเลข debug ในภาพต้นแบบใช้ได้ (ตรงกับที่ PM วัด), มุมกล้องใน prompt Codex · Rendering ~124k / Env ~210k token |
| NIGHT-1 | กะกลางคืน 2026-12-02: ศึกษา N-01…N-10 (L1, L2, rig, VFX, เสียง, บอส, L4, HUD, เครื่องมือ, คลิป KayKit) | subagent: Opus 5.5 (N-01, N-04) · Sonnet 5.5 (N-02, N-05, N-08, N-09, N-10) · Fable 5.2 (N-03, N-06, N-07) · อ่านอย่างเดียว | ใช้แล้วจบ | `docs/night-2026-12-02/01…10-*.md` | เสร็จ 2026-12-02 | token ที่ระบบรายงาน: N-01 216,776 · N-02 211,907 · N-03 344,573 · N-04 297,849 · N-05 148,834 · N-06 216,976 · N-07 252,108 · N-08 241,441 · N-09 171,890 · N-10 202,863 · PM แก้ข้ออ้างผิดของเอกสารเดิม 4 จุด (ดู MORNING_REPORT) |
| FIX-RESTART | texture รั่ว +41/รอบ เมื่อกดเริ่มรอบใหม่ (พบโดย CX-1) | subagent · Sonnet 5.5 | worktree `C:/SYNES_ASSETS/_repo_worktrees/restart-leak` · `lane/restart-texture-leak` | `src/render/disposeSkins.ts`, `src/render/view.ts` (1 บรรทัด), เทสต์, `tools/qa/restart-leak.mjs` | เสร็จ `6b06578` · merge เข้า `main` `047b6b9` และ push แล้ว (เจ้าของอนุมัติ 2026-12-02) | 113,804 token · PM ตรวจซ้ำ 720/720 + typecheck · textures 68 คงที่ 5 รอบ (SwiftShader) · มือถือยังไม่ได้ทดสอบ |
| USN-1 / MK-1 | ตรวจชุดธรรมชาติ 2 ชุดใน Blender + contact sheet | Codex Sol (`gpt-6.1-sol`) | นอก repo `C:/SYNES_ASSETS/_work/usn_eval_2026-12-02`, `…/megakit_eval_2026-12-02` | `out/` ของแต่ละชุด | เสร็จ 2026-12-02 · headless Blender 5.3 (MCP ฝั่ง Codex ถูกบล็อก) | 86,664 + 68,506 token · QA อิสระยืนยัน tris ของ glTF ตรง |
| ROLE-7 | ความเห็นแยก 7 บทบาทต่อชุดธรรมชาติ | subagent: Opus 5.5 (Rendering, Environment Artist, Map Designer, Technical Artist) · Sonnet 5.5 (Performance, HR, QA) | ใช้แล้วจบ · อ่านอย่างเดียว | `docs/night-2026-12-02/roles/*.md` | เสร็จ 2026-12-02 · QA อิสระ PASS WITH NOTES | 156,395 · 133,430 · 149,228 · 171,352 · 174,225 · 195,652 · 179,729 token · QA พบตัวเลขคลาด 3 จุดในไฟล์บทบาท (บันทึกในรายงานประเมินข้อ 18) |
| HR-2 | ตรวจ branch เก่า 9 สาย (+ เจอบน GitHub อีก 5) | Claude PM · Opus 5.5 | scratch worktree `pm/merge-old-branches` → `main` | เอกสาร + `tools/blender/**` | เสร็จ `56fabce` | รวม 3 สาย, ซ้ำซ้อน 3, พักไว้ 4 · สำรองทั้งหมดใน `C:/SYNES_ASSETS/_archive/branches-2026-12-02/old-branches.bundle` · 718/718 · การลบ branch รอเจ้าของ |
| CX-4 | ชุดฉากค่าย `env_camp_v01.glb` (ชิ้นทดลองภาพ) | Codex Sol · medium–high | ใหม่ · นอก repo → `assets/_inbox/env_camp_v01/` | ไฟล์ใน inbox | **รอ:** OA-1 + ค่าทีม A DES-022 §11 ข้อ 4 (AUD-1 ผ่านแล้ว 2026-12-02) → เจ้าของวาง prompt (P-CX-4 ใน des022-pm-pack ข้อ 12) | – |
| CX-5 | คอมโบตีปกติเซย์ริน (ชิ้นทดลองท่า) | Codex 6.1+ · high | ใหม่ · นอก repo → `assets/_inbox/seyrin_combo_v01/` | ไฟล์ใน inbox | **รวมกับ CX-2 แล้ว (DES-022 §5):** ชุด 1 = `attack_01/02/03` · รอ OA-3 + RIG-0 | – |
| INT-1 | รวม `lane/free-roam` เข้าสายเซย์ริน + อัปเดต `main` | Claude PM · Opus 5.5 | เซสชันหลัก · `claude/seyrin-engine-0af27e` → `main` | เอกสารที่ชน 5 ไฟล์ | เสร็จ `7dba91d` (main) | 718/718 · ชนเฉพาะเอกสาร · ยังเหลือ 9 สายเก่าที่ยังไม่ได้รวม |
| REQ-018 | ใบขอออกแบบ เป้าหมายในทุ่ง | Claude PM · Opus 5.5 → ทีม A (ChatGPT) | – | `docs/design/REQ-018-field-objective.md` | **รอทีม A** (เจ้าของส่งต่อ) | – |
| MEET-1 | ประชุม "พัฒนาด้านไหนต่อ" (3 ตำแหน่ง) | subagent ×3 · Sonnet 5.5 · อ่านอย่างเดียว | ใช้แล้วจบ · ไม่แก้ไฟล์ | `docs/team/2026-12-02-next-focus.md` (PM สรุป) | เสร็จ 2026-12-02 | ข้อมูลผิด 1 ข้อ (Technical Art: "ยังไม่มีไฟล์ G1" แต่โมเดลอยู่ในเกมแล้ว) PM แก้ในสรุป · ราว 92–95k token ต่อตำแหน่ง |
| CX-2 | ท่าจริงของเซย์ริน (แทนท่าแทน 14 คลิป) | Codex 6.1+ · high | ใหม่ · นอก repo → `assets/_inbox/seyrin_anim_v01/` | ไฟล์ใน inbox | **รวมกับ CX-5 (DES-022 §5):** ชุด 2 = อีก 11 คลิป หลัง QA-3 ผ่าน · ไม่รอ CX-3 แล้ว · rig ต้องผ่าน OA-3 + RIG-0 | – |
| CX-3 | ลดไฟล์ท่า KayKit 6.03 MB เหลือเฉพาะคลิปที่ใช้ | Codex Sol (`gpt-6.1-sol`) · PM สั่งผ่าน `codex exec` | worktree `C:/SYNES_ASSETS/_repo_worktrees/cx1-qa` → `assets/_inbox/kaykit_anim_trim_v01/` | ไฟล์ใน inbox | **REVIEW 2026-12-02:** A (ตัดคลิป) 4,173,056 B −30.82% · B (ตัดคลิป + mesh) 1,391,444 B −76.93% · 44 คลิปครบ · ยังไม่นำเข้าเกม | PM ตรวจซ้ำขนาด/จำนวนคลิป/mesh ตรง · ภาพและ gameplay ยังไม่ได้ทดสอบ |
| CX-1 | regression + lifecycle QA บน `093e39f` | Codex Sol (`gpt-6.1-sol`) · PM สั่งผ่าน `codex exec` | worktree detached `C:/SYNES_ASSETS/_repo_worktrees/cx1-qa` | `docs/qa/cx1-2026-12-02/**` | **เสร็จ 2026-12-02:** test 718/718, typecheck, build, lifecycle 20/20 PASS · FAIL texture +41/รอบเมื่อเริ่มรอบใหม่ · เซย์รินจริง NOT TESTED | 231,932 token (Codex รายงาน) · พบบั๊กจริง 1 → FIX-RESTART |
| HR-1 | รายงาน AI HR + ปรับบทบาท (A1, A2) | Claude PM · Opus 5.5 | เซสชันหลัก · `claude/seyrin-engine-0af27e` | `docs/team/**`, `AGENTS.md`, skill/agent | เสร็จ `0974928` + ADR-017 | เจ้าของอนุมัติ A1/A2 · รอบแก้ 0 |
| FIX-LOAD | error `reading 'update'` ช่วงโหลด | Claude PM · Opus 5.5 | เซสชันหลัก · เดียวกัน | `src/main.ts` | เสร็จ `ea150d7` · Pages `382036a` | 714/714 · ลิงก์จริง error 0 (เดิม ~500) · regression: ไม่พบ |
| CL-1 | มอนกลุ่มละ 3 ตัว ห่างกัน ≥ 8 ม. | Claude เซสชันย่อย · โมเดล: ไม่ได้บันทึก | `local_e7a241be` (ใช้ worktree เดียวกับ PM) · เดียวกัน | `src/exp/denseMonsters.ts`, `src/render/monlib.ts`, `src/render/view.ts`, `tests/denseMonsters.test.ts` | เสร็จ `242baed` · Pages `14aaa78` · รอทีม A ตรวจ P8 | 714/714 · PC ผ่าน · รอบแก้ 0 · พบ error ช่วงโหลดเดิม → FIX-LOAD |
| FX-CAP | เพดาน `layered-fx` 2,600 → 4,000 | Claude PM · Opus 5.5 | เซสชันหลัก · เดียวกัน | `src/exp/vfxLayered.ts`, เทสต์ | เสร็จ `3a92e60` | 705/705 · ในเกมสูงสุด 2,994 ไม่ถูกตัด |
| FX-LOOKS | VFX แยกตามตัวละคร (DES-021 §4.2) | Claude PM · Opus 5.5 | เซสชันหลัก · เดียวกัน | `src/exp/kaykitFx.ts`, `src/seyrin/ninjaFx*.ts`, `src/exp/vfxLayered.ts` | เสร็จ `6546bef` · รอทีม A ตรวจ P7 | 40 เทสต์ใหม่ · ภาพเซย์รินเหมือนเดิม (hash) |
| C-2 / C-4 / R5 | dispose, HUD gate, ต้นไม้/หินนำร่อง (2026-11-24/25) | Codex | `lane/codex-c2`, `lane/codex-c4`, `lane/codex-r5` (ในเครื่อง ไม่ push) | – | **ปิดบัญชี 2026-12-02 (HR-2):** C-2 ซ้ำซ้อน (`main` แก้ leak แล้วใน `5ab6ff6`) · C-4 พักไว้ (ยังไม่เคยรัน, ค่าเริ่มต้นชี้ `envlib=1` ที่ไม่มีใน `main`, ต้องใช้ Playwright) · R5 พักไว้ (GLB ยังไม่อนุมัติขึ้น repo สาธารณะ) | C-2 QA อิสระ PASS with notes (2026-11-24) · C-4/R5: ไม่มีผลรัน |

prompt พร้อมใช้ของ CX-1/2/3 และรายละเอียดเต็มอยู่ใน `docs/team/2026-12-01-ai-hr-resource-plan.md` ข้อ 7–8

## 4. ช่องที่ต้องมีเมื่อมอบงานใหม่
Task ID · Priority · ผู้ทำ · โมเดล · reasoning · เซสชันใหม่/ต่อเซสชันเดิม · branch/worktree · ไฟล์ที่เป็นเจ้าของ · ขอบเขต · ขึ้นกับงานไหน ·
เกณฑ์ว่าเสร็จ · QA · ทรัพยากรโดยประมาณ (S ≈ ครึ่งเซสชัน, M ≈ 1, L ≈ 2–3) · gate · วิธีถอยกลับ

## 5. ตัววัดผล
คุณภาพ (ทีม A / PM: รับ, รับบางส่วน, ไม่รับ) · AC ผ่านในการตรวจครั้งแรก · รอบแก้ซ้ำ · regression หลังงาน · ระยะเวลาเริ่มถึงรับ ·
token เท่าที่ระบบรายงานได้ (ห้ามใช้เป็นตัววัดเดี่ยว) · ครั้งที่ผิดกฎ (ADR-007, gate, ไฟล์นอกงาน) · ข้อที่รายงานว่าผ่านแต่ตรวจซ้ำไม่ผ่าน
