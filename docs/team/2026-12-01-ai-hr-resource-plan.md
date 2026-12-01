# AI HR & Resource Plan · 2026-12-01 · PM ทีม B (Claude Code, Opus 5.5)

> ตอบ **OWNER DIRECTIVE — AI HR & RESOURCE MANAGEMENT** (2026-12-01, Codex โควตารีเซ็ตแล้ว)
> **สถานะไฟล์:** ร่างเพื่อขออนุมัติ ยังไม่ commit · ไม่ได้ push, merge หรือ deploy · ยังไม่ได้แก้กฎหรือโครงสร้างทีม (Execution Gate ข้อ 9)
> อ่านแล้ว: `CLAUDE.md`, `AGENTS.md` (ไม่อยู่ใน git), `docs/PROJECT_SYNES.md`, `docs/DECISIONS.md` (ADR-001…014 บน branch นี้ + ADR-015/016 บน `lane/free-roam` ในเครื่อง), `docs/OWNERSHIP.md`, `docs/design/PENDING_QUEUE.md`, `docs/team/2026-11-25-claude-first-allocation.md`, `.claude/agents`, `.claude/skills`, `.codex/`, `.agents/`, git branch / worktree / เซสชันทั้งหมด

---

## 0. สรุปสำหรับเจ้าของ (อ่านส่วนนี้ส่วนเดียวก็พอ)
- **ไม่ต้องสร้าง HR Agent ใหม่:** หน้าที่ HR ส่วนใหญ่มีอยู่แล้วกระจายใน 3 ที่
  - agent `project-synes`
  - skill `synes-pm`
  - ADR-011 (สัดส่วน 65/35 และบทบาทโมเดล)
  - **ข้อเสนอ (เจ้าของอนุมัติ A1 2026-12-01, ทำแล้วเป็นหัวข้อ G เพราะ E ใช้อยู่แล้ว · ADR-017):** รวมเป็นหัวข้อ "HR & Resource" ใน `synes-pm` แบบเรียกเมื่อจำเป็น และเพิ่ม `docs/team/AGENT_REGISTRY.md` (§3)
- **พบปัญหาจริง 6 ข้อที่ควรแก้ก่อนเพิ่มคนหรือเพิ่มงาน** (§10)
  - `AGENTS.md` ที่ Codex อ่านเขียนผิดว่า **Codex เป็นทีม B**
  - `main` ไม่ได้อัปเดตตั้งแต่ 2026-11-21 ขณะที่ 2 branch หลักนำหน้าไป 130 และ 147 commit
  - `lane/free-roam` มี **43 commit ที่ยังไม่ push** อยู่บนเครื่องนี้เครื่องเดียว
  - ไฟล์ต้นฉบับโมเดลเซย์รินที่ใช้บิลด์หน้าเว็บอยู่ใน **โฟลเดอร์ Temp** ของเซสชันอื่น
- **Codex (โควตาใหม่):** เสนอ 3 งานที่ช่วยเกมจริง (§7, prompt ใน §8)
  - **CX-1** QA + regression ที่เครื่อง Claude รันไม่ได้
  - **CX-2** ท่าจริงของเซย์ริน ตาม ADR-013 ซึ่งตอนนี้ยังใช้ท่าแทน 14 คลิป
  - **CX-3** ลดไฟล์ท่า KayKit 6 MB ให้เหลือเฉพาะคลิปที่ใช้ (เกมโหลดเร็วขึ้นบนมือถือ)
- **สัดส่วน:** คง 65/35 ตาม ADR-011
  - ถ้าอนุมัติ CX-2 ขอปรับชั่วคราวเป็น **60/40 ถึง 2026-12-03** แล้วกลับ 65/35
  - ถ้าไม่อนุมัติ CX-2 งาน Codex จริงมีราว 30% ไม่ควรสร้างงานเพิ่มเพื่อใช้โควตา

---

## 1. Current Agent Organization Chart (ตามเอกสารและสิ่งที่มีจริงในเครื่อง)
```
เจ้าของ (Final Approval)
├── ทีม A · ChatGPT / GPT  ── Design Authority, Art Direction, Game Design, Project Knowledge (ADR-007)
│     └── เขียน DES-* / REQ ตอบ / บรีฟ asset (docs/design, docs/handoff) · ผลิตภาพด้วย GPT Image
├── ทีม B · Claude Code ── PM, Architecture, Engineering, Integration (ADR-011: ~65%)
│     ├── เซสชันหลัก (PM) · ตอนนี้ = เซสชันนี้ (branch claude/seyrin-engine-0af27e)
│     ├── เซสชันสายงาน (SUB) · ทำพร้อมกันได้ ≤ 3 สาย (CLAUDE.md §4)
│     │     └── กำลังทำ: "Monsters in groups of 3 with spacing" (เริ่ม 2026-12-01)
│     ├── subagent ชั่วคราว (Agent tool) · ใช้แล้วจบ เช่น agent 3 ตำแหน่งของ DES-021 (ระบบต่อสู้ / ท่า+VFX / UI)
│     ├── agent `project-synes` (.claude/agents) · ตรวจสุขภาพ repo + backlog + rollover (อ่าน/เสนอ ไม่เขียนฟีเจอร์)
│     └── skill `synes-pm`, `synes-playtest`
├── Codex ── Technical Art, Asset Production, Specialized Engineering (ADR-011: ~35%, ADR-013: rig/animation/texture)
│     ├── Codex Sol (ผลิต asset, Blender MCP, Technical Art) · Codex Astra (วางแผน TA, งานเสี่ยงสูง, code review) · "Codex 6.1+" สำหรับแอนิเมชัน (ADR-013)
│     ├── agent `project-synes` (.codex/agents/project-synes.toml) = สำเนาของ PM agent
│     └── worktree ค้าง: lane/codex-c2 (11-25), lane/codex-c4 (11-25), lane/codex-r5 (11-24) · ไม่ push · สถานะ: NOT ENOUGH DATA
└── Independent QA ── ยังไม่มีตำแหน่งถาวร · ใช้ subagent/agent ผู้ตรวจแยกจากผู้ผลิต (ADR-010 "QA ภาพ", ADR-011 "QA อิสระ")
```
**ยังไม่มี:** ตำแหน่ง HR, Agent Registry และระบบประเมิน agent

## 2. Agent Registry และหน้าที่ (ปัจจุบัน + ซ้ำซ้อน)
| ตำแหน่ง / ชิ้นส่วน | อยู่ที่ | หน้าที่ | ซ้ำกับ / ปัญหา |
|---|---|---|---|
| PM (เซสชันหลัก Claude) | CLAUDE.md | วางแผน, merge `main` คนเดียว, รายงานเจ้าของ, rollover | ทำหน้าที่ HR อยู่แล้วบางส่วน (แบ่งสาย, เลือกโมเดล, rollover) |
| agent `project-synes` (Claude) | `.claude/agents/project-synes.md` | ตรวจ repo/ความจำ/backlog/ความต้องการ, เสนอสาย ≤3, rollover | ซ้ำกับ skill `synes-pm` ข้อ A–D เกือบทั้งหมด |
| agent `project-synes` (Codex) | `.codex/agents/project-synes.toml` (ไม่อยู่ใน git) | สำเนาเดียวกันสำหรับ Codex | อ้าง `AGENTS.md` ที่เขียนผิด (§10 ข้อ 1) |
| skill `synes-pm` | `.claude/skills/` + สำเนา `.agents/skills/` | routine PM ต้น/ท้ายรอบ, แบ่งงาน, rollover (หัวข้อ D) | สำเนา 2 ชุด ต่างกันแค่ชื่อไฟล์กฎ · ไม่อยู่ใน git ฝั่ง `.agents` |
| skill `synes-playtest` | `.claude/skills/` + `.agents/skills/` | agent ผู้ทดสอบเล่นเกมแล้วให้คะแนน | ไม่ซ้ำ |
| subagent ตามงาน | Agent tool | ร่างดีไซน์/ตรวจ/QA ชั่วคราว | ไม่มีทะเบียน จึงวัดผลย้อนหลังไม่ได้ |
| Codex Sol / Astra / 6.1+ | ADR-011, ADR-013 | TA, asset, rig/animation, review | ชื่อรุ่นจริงใน Codex ตอนนี้: **ยังไม่ทราบ** (ให้เจ้าของยืนยัน) |
| Independent QA | ADR-010/011 | ตรวจแยกจากผู้ผลิต | ไม่มีเจ้าของตำแหน่ง · lifecycle QA รันบนเครื่องนี้ไม่ได้ (ไม่มี Playwright) |

## 3. HR Agent Proposal (ปรับของเดิม ไม่สร้างซ้ำ)
**ข้อเท็จจริง:**
- มีบทบาทที่ทำหน้าที่ HR บางส่วนอยู่แล้ว:
  - `project-synes` แบ่งสายและดู rollover
  - `synes-pm` หัวข้อ D ทำ rollover
  - ADR-011 กำหนดสัดส่วน 65/35, บทบาทโมเดล และกฎประหยัด token
- ตามคำสั่งข้อ 2 ("หากมี ให้เสนอปรับปรุงบทบาทเดิม ห้ามสร้างซ้ำ") จึง **ไม่เสนอ agent ใหม่ที่เปิดค้าง**

**ข้อเสนอ (ต้องอนุมัติก่อนทำ):**
1. **เพิ่มหัวข้อ "E. HR & Resource (on-demand)" ใน skill `synes-pm`** (และสำเนาฝั่ง Codex) เรียกเมื่อ:
   - เริ่มรอบหรือโควตารีเซ็ต
   - จะเปิดสายใหม่
   - งานล่าช้าหรือแก้ซ้ำเกิน 2 รอบ
   - เจ้าของสั่ง
   - ขั้นตอนของหัวข้อ E:
     - (ก) อ่าน Agent Registry + git/worktree/เซสชัน
     - (ข) ตรวจงานซ้ำและไฟล์ชนกับ `OWNERSHIP.md`
     - (ค) เลือก agent/โมเดล/reasoning ตาม §4
     - (ง) จัดสัดส่วนตาม §5
     - (จ) ประเมินผลตาม §9 จากหลักฐานเท่านั้น
     - (ฉ) ส่งข้อเสนอเพิ่ม/ลด/เปลี่ยน agent ให้ PM ตัดสิน
2. **ให้ agent `project-synes` รันหัวข้อ E ได้** (อ่านและเสนออย่างเดียว ตามข้อห้ามเดิม) ไม่ต้องเพิ่มไฟล์ agent
3. **เพิ่ม `docs/team/AGENT_REGISTRY.md`** (PM เป็นเจ้าของตาม OWNERSHIP) ทุกงานที่มอบให้ agent/เซสชันมีแถวเดียว:
   - Task ID
   - ผู้ทำ
   - โมเดล
   - reasoning
   - branch
   - ไฟล์
   - ผลตรวจ
   - จำนวนรอบแก้
   - regression
   - วันที่เริ่ม/จบ
   - ตารางนี้คือข้อมูลดิบของการประเมินใน §9
4. **ขอบเขตอำนาจ (ข้อ 3 ของคำสั่ง):**
   - HR เสนอได้อย่างเดียว ห้ามเปลี่ยน Art Direction, Game Design, สถาปัตยกรรม หรือกฎเหล็ก
   - ห้ามอนุมัติค่าใช้จ่าย และห้ามทำ git operation แทนเจ้าของ
   - PM เป็นผู้ตัดสินแทน HR
   - ADR-007 และ ADR-011…016 คงเดิม
5. **ทางเลือกที่ไม่แนะนำ:** สร้าง `.claude/agents/synes-hr.md` แยก
   - เหตุผล: ซ้ำกับ `project-synes` 70–80%
   - เปิดเฉพาะเมื่อหัวข้อ E ทำให้ `synes-pm` ยาวจนเรียกใช้ยาก

## 4. Model Selection Matrix
**หลัก:** ใช้รุ่นถูกที่สุดที่ทำงานนั้นได้จริง และระบุเหตุผลเมื่อใช้ Opus หรือ Fable (ADR-011)
- โน้ตความจำ "ใช้ Fable 5.2 medium จนถึงรีเซ็ตวันจันทร์" หมดอายุแล้ว (2026-11-30) จึงกลับไปใช้ ADR-011

| งาน | ผู้ทำ | โมเดล | reasoning | เหตุผล |
|---|---|---|---|---|
| PM, ตัดสินใจ, ตรวจรับขั้นสุดท้าย, เขียนใบขอออกแบบ | Claude | Opus 5.5 | high | CLAUDE.md §5.2, ADR-011 |
| ออกแบบกราฟิกที่เจ้าของสั่งทีม B ตรง | Claude | Opus 5.5 | high | คำสั่งเจ้าของ 2026-11-21 (ห้าม Sonnet) |
| เขียนโค้ดตามดีไซน์, แก้บั๊ก, integration, เทสต์ | Claude | Sonnet 5.5 | medium (high ถ้าแตะ sim/server) | ADR-011 |
| สถาปัตยกรรมยาก, perf ลึก, บั๊กหาไม่เจอ | Claude | Fable 5.2 | high, จำกัด ≤ 2 รอบแล้วหยุด | ADR-011 กฎวินิจฉัยจำกัดรอบ |
| สำรวจอ่านอย่างเดียว (ทะเบียน, สแกน log/ไฟล์) | Claude subagent | Haiku 5.5 | low | **ข้อเสนอใหม่**: ถูกที่สุดสำหรับงานที่ไม่ต้องตัดสิน |
| QA อิสระของงาน Claude | Claude subagent ใหม่ หรือ Codex | Sonnet 5.5 / Codex Astra | high | ผู้ตรวจต้องไม่ใช่ผู้ผลิต |
| Blender MCP, ผลิต/ปรับ asset, material | Codex | Codex Sol | medium–high | ADR-011 |
| rig, skin weight, animation clip, texture detail | Codex | "Codex 6.1+" | high | ADR-013 (ชื่อรุ่นจริง: ยังไม่ทราบ) |
| วางแผน TA, code review ข้ามผู้ผลิต, งานเสี่ยงสูง | Codex | Codex Astra | high | ADR-011 A10 |
| Lifecycle/Playwright regression | Codex | Codex Sol | medium | เครื่อง Claude ไม่มี Playwright (L-027) |
| ดีไซน์ / art direction / บรีฟ | ทีม A (ChatGPT) | ตามทีม A | – | ADR-007 |

## 5. Resource Allocation Plan (จากงานจริง 2026-12-01)
| แหล่งงาน | ใคร | ขนาดโดยประมาณ* | หมายเหตุ |
|---|---|---|---|
| CL-1 มอนเป็นกลุ่มละ 3 (เจ้าของสั่งวันนี้) | Claude Sonnet/Opus | M | กำลังทำในเซสชันแยก |
| CL-2 แผน integration: push free-roam 43 commit, รวมเข้า `main` | Claude Opus (วางแผน) + Sonnet | L | ต้องอนุมัติ (merge `main`) · critical path |
| CL-3 ข้อค้าง DES-021 (คำตอบ §7 ข้อ 2–3, ใบขอไอคอนให้ทีม A) | Claude Opus | S | |
| CL-4 แก้ `AGENTS.md` + ทะเบียน + หัวข้อ HR ใน synes-pm | Claude Opus | S | ต้องอนุมัติ (กฎ) |
| CX-1 QA/regression + lifecycle บน branch เซย์ริน | Codex Sol | M | อ่านอย่างเดียว + รายงาน |
| CX-2 ท่าจริงของเซย์ริน (rig/clip) | Codex 6.1+ | L | ต้องอนุมัติ + เจ้าของอนุมัติ asset |
| CX-3 ลดไฟล์ท่า KayKit | Codex Sol | S–M | ต้องอนุมัติ (แทนไฟล์ asset) |
| CX-4 review โค้ด VFX/ท่ารายตัวข้ามผู้ผลิต (ไม่บังคับ) | Codex Astra | S | ADR-011 A10 |

\* S ≈ ครึ่งเซสชัน · M ≈ 1 เซสชัน · L ≈ 2–3 เซสชัน · **ยังไม่มีข้อมูล token จริงต่องาน (NOT ENOUGH DATA)** จึงใช้ขนาดงานแทน
- **สัดส่วน (ตามขนาดงาน):**
  - ถ้าอนุมัติทุกงาน: Claude ≈ 60% · Codex ≈ 40% → ขอปรับเป็น **60/40 ชั่วคราวถึง 2026-12-03** แล้วกลับ 65/35
  - ถ้าไม่อนุมัติ CX-2: Codex ≈ 25–30% และ **ไม่ควรสร้างงานเพิ่มเพื่อเติมสัดส่วน**

## 6. Parallel Work Plan (≤ 3 สายพร้อมกัน, CLAUDE.md §4)
| ช่อง | งาน | ผู้ทำ | branch / worktree | ไฟล์ที่เป็นเจ้าของ | ชนกับใคร |
|---|---|---|---|---|---|
| 1 | CL-1 มอนกลุ่มละ 3 | Claude (เซสชันแยก) | **worktree เดียวกับเซสชัน PM นี้** (`claude/seyrin-engine-0af27e`) ยังไม่ commit · ตรวจแล้ว 2026-12-01 | `src/exp/denseMonsters.ts`, `src/render/monlib.ts`, จุด `monlibPick` ใน `src/render/view.ts`, เทสต์ใหม่ | ไม่มี (สายอื่นไม่แตะไฟล์นี้) |
| 2 | CX-1 QA/regression | Codex Sol | worktree ใหม่ detached ที่ `02ab2db` (อ่านอย่างเดียว) | `docs/qa/cx1-2026-12-01/**` เท่านั้น | ไม่มี |
| 3 | CX-3 แล้วต่อด้วย CX-2 (**ทีละงาน**: Blender เปิดได้ instance เดียว) | Codex | ทำนอก repo ที่ `C:/SYNES_ASSETS/...` แล้วส่งไฟล์เข้า `assets/_inbox/` | ไฟล์ใน inbox เท่านั้น · Claude เป็นคนนำเข้า | ไม่มี |
| รอ | CL-2 integration `main` | Claude PM | `main` | ทั้ง repo | **ชนทุกสาย** จึงทำหลังช่อง 1 จบ และหลังเจ้าของอนุมัติ |

**ข้อห้าม:**
- ห้ามสองสายแก้ `src/main.ts`, `src/render/view.ts` หรือ `src/exp/kaykit.ts` พร้อมกัน
- ห้ามสองเซสชันใช้ dev server พอร์ตเดียวกัน
- `.claude/launch.json` ใน checkout หลักใช้ร่วมกันทุกเซสชัน: พอร์ต 5191/4197 เป็นของสายเซย์ริน ส่วนสายอื่นต้องใช้พอร์ตใหม่

## 7. Codex Priority Task Queue
| ลำดับ | ID | Priority | งาน | เริ่มพร้อมกันได้กับ | Approval gate | Rollback |
|---|---|---|---|---|---|---|
| 1 | **CX-1** | P1 | Regression + lifecycle QA ของ `claude/seyrin-engine-0af27e@02ab2db` (ท่า+VFX 7 ตัว) | CL-1, CX-3 | อนุมัติให้เริ่ม (อ่านอย่างเดียว ไม่มีความเสี่ยงกับโค้ด) | ลบโฟลเดอร์รายงาน |
| 2 | **CX-3** | P2 | ลดไฟล์ท่า KayKit 6.03 MB (ใช้จริง ≥ 44/110 คลิป) | CX-1, CL-1 | อนุมัติแทนไฟล์ asset เดิม (CC0 เดิม ตัดคลิปออกเท่านั้น) | คืนไฟล์ 7 ไฟล์เดิมจาก git |
| 3 | **CX-2** | P1 (critical path ตัวหลัก) แต่เริ่มหลัง CX-3 | ท่าจริงของเซย์รินแทนท่าแทน 14 คลิป (`standIns.ts`) ตาม DES-007 + `spec.ts` | CX-1 | อนุมัติเริ่มงาน + **เจ้าของอนุมัติ asset ก่อนใช้จริง** (CLAUDE.md §5.2) | ใช้ท่าแทนเดิม (ไม่ลบ) |
| 4 | CX-4 | P3 | Review โค้ด `6546bef`, `3a92e60`, `ccf502a` ข้ามผู้ผลิต | ทุกงาน | ใช้เมื่อ CX-1 พบข้อสงสัยเท่านั้น | – |

**รายละเอียดต่องาน:**
- **CX-1**
  - Model: Codex Sol · reasoning medium · New session
  - Worktree: `git worktree add --detach <ที่ใหม่> origin/claude/seyrin-engine-0af27e`
  - File ownership: `docs/qa/cx1-2026-12-01/**`
  - Scope: อ่าน/รัน/รายงานเท่านั้น ห้ามแก้โค้ด
  - Dependencies: ไม่มี
  - Acceptance: ผลที่ได้ต้องมีครบ
    - `npm test` + typecheck
    - lifecycle 20/20
    - ตัวละคร 7 ตัว × (คอมโบ, สกิล 1–3, อัลติ) มีภาพและไม่มี console error
    - draw calls ตอนสกิลซ้อนกัน
    - ทุกข้อแยก PASS/FAIL พร้อมหลักฐาน
  - QA: Android/iPhone เขียน "ยังไม่ได้ทดสอบ" ถ้าไม่ได้รันบนเครื่องจริง
  - Est.: M
- **CX-2**
  - Model: Codex 6.1+ · reasoning high · New session
  - งาน Blender ทำนอก repo
  - File ownership: ไฟล์ใน `assets/_inbox/seyrin_anim_v01/` + บันทึกที่มา
  - Dependencies:
    - ไฟล์ P1 ของเซย์ริน (ต้องย้ายจาก Temp ก่อน, §10 ข้อ 4)
    - DES-007 §5 / `src/seyrin/spec.ts` (20 คลิป + marker)
  - Acceptance:
    - ชื่อคลิปและ marker ตรง `spec.ts`
    - ผ่านตัวตรวจ manifest ของเซย์ริน
    - ท่ากระทบตรง tick ของ sim
  - QA: Claude นำเข้า แล้ววัดด้วยเทสต์ `seyrinAnim` + ภาพเทียบ
  - Est.: L
- **CX-3**
  - Model: Codex Sol · reasoning medium · New session
  - File ownership: `public/assets/models/kaykit/anim/*.glb` (ส่งผ่าน inbox ก่อน)
  - Acceptance:
    - ทุกชื่อคลิปที่โค้ดใช้ยังอยู่ (รวมคลิปที่อ้างด้วย pattern เช่น `Dodge_*`)
    - ข้อมูลคลิปที่เก็บไว้เหมือนเดิม (เทียบ track/keyframe)
    - ขนาดรวมลดลง ≥ 40%
    - `tests/kaykitMoves.test.ts` + `seyrinAnim` ผ่าน
  - Est.: S–M

## 8. Ready-to-Use Prompts สำหรับ Codex
> เจ้าของคัดลอกไปวางใน Codex ได้ทันทีหลังอนุมัติ · ทุก prompt สั่งให้อ่านกฎก่อนและห้าม push/merge/deploy

### P-CX-1 · Regression + lifecycle QA (Codex Sol, medium, เซสชันใหม่)
```
คุณคือ Independent QA ของ Synes Online (Codex, ทีม Technical/QA) งานนี้อ่านและทดสอบอย่างเดียว ห้ามแก้โค้ด
กฎ: อ่าน CLAUDE.md (ไม่ใช่ AGENTS.md ฉบับไม่อยู่ใน git ซึ่งระบุบทบาทผิด) ข้อ 0, 2, 6 และ docs/HANDOFF.md 3 หัวข้อล่าสุด
ห้าม commit / push / merge / deploy · ห้ามติดตั้งเครื่องมือใหม่ (ใช้ Playwright ที่มีใน Codex runtime ตาม docs/knowledge/LESSONS_LEARNED.md L-027)
1) git fetch แล้วสร้าง worktree ใหม่แบบ detached ที่ origin/claude/seyrin-engine-0af27e (ต้องเป็น 02ab2db หรือใหม่กว่า ระบุ SHA ที่ใช้)
2) npm ci, npm test, npm run typecheck · บันทึกจำนวนผ่าน/ไม่ผ่าน
3) npm run build && npm run server แล้วรัน node tools/qa/lifecycle.mjs http://localhost:8080 (ต้องได้ 20/20)
4) เปิด dev ด้วย ?ruleset=ninja-roam-1&offline&party=0&qafreeze&autostart&player=<id> สำหรับ id = knight, barbarian, mage, ranger, rogue,
   rogue_hooded (และเซย์รินโดยตั้ง localStorage synes.player=seyrin) · ใช้ window.__synesQA.stepTicks กดคอมโบ (KeyJ), สกิล 1–3 (Digit1–3),
   อัลติ (ตั้ง __synes.world.ns.meter=4 แล้ว Digit4) · เก็บภาพทุกช่อง, console error, window.__ninjaFx.calls(), window.__layeredFx.calls()
   และ __layeredFx.snapshot().tris สูงสุดตอนสกิล 2+3+อัลติซ้อนกัน (เพดาน 4000)
5) เขียนรายงานภาษาไทยที่ docs/qa/cx1-2026-12-01/README.md + ภาพในโฟลเดอร์เดียวกัน (ไม่ commit): ตาราง PASS/FAIL ต่อข้อ, หลักฐาน,
   regression ที่พบ (เทียบกับ docs/design/DES-021-class-moves-draft.md §10–11), Android / iPhone = "ยังไม่ได้ทดสอบ" ถ้าไม่ได้ใช้เครื่องจริง
เกณฑ์เสร็จ: ทุกข้อ 2–4 มีผลพร้อมหลักฐาน · แยกข้อเท็จจริง / ข้อเสนอ / สิ่งที่ยังไม่ทราบ · ส่งรายงานกลับให้ PM ทีม B ตรวจซ้ำ
```

### P-CX-3 · ลดไฟล์ท่า KayKit (Codex Sol, medium, เซสชันใหม่)
```
คุณคือ Technical Artist ของ Synes Online (Codex) งานนี้ optimize asset ที่มีอยู่ ไม่ใช่งานออกแบบ ห้ามเปลี่ยนท่าหรือหน้าตา
กฎ: อ่าน CLAUDE.md ข้อ 0, 5.2, 6 และ docs/ASSETS.md แถว KayKit (CC0) · ห้าม commit / push · ห้ามติดตั้งเครื่องมือใหม่ (ใช้ Blender + MCP 2.3.3
ที่ติดตั้งและตรวจแล้ว, telemetry ปิด) · ทำงานนอก repo ที่ C:/SYNES_ASSETS/work/kaykit-trim/
1) จาก branch claude/seyrin-engine-0af27e อ่าน src/exp/kaykit.ts และ src/render/monlib.ts แล้วทำรายการ "ชื่อคลิปที่เกมใช้จริง" ทั้งที่อ้างตรง
   (KIT, HERO_MAP, SHARED, SKELETON_CLIPS) และที่อ้างด้วย pattern (เช่น prepClips ใช้ Dodge_*) · ตอนนี้นับชื่อตรงได้อย่างน้อย 44 จาก 110 คลิป
2) สำหรับ public/assets/models/kaykit/anim/*.glb ทั้ง 7 ไฟล์ (รวม 6.03 MB) ส่งออกใหม่โดยเก็บเฉพาะคลิปในรายการ ชื่อคลิป ชื่อกระดูก
   และ keyframe ต้องเหมือนเดิมทุกค่า (ห้าม resample/ลดคีย์ในรอบนี้) ไฟล์ที่ไม่มีคลิปเหลือให้ระบุไว้ ห้ามลบเอง
3) เขียนสคริปต์ตรวจ (node, ไม่ใช้แพ็กเกจใหม่) เทียบ track/keyframe ของทุกคลิปที่เก็บไว้กับไฟล์เดิม ต้องเท่ากัน 100%
4) วางไฟล์ใหม่ที่ assets/_inbox/kaykit_anim_trim_v01/ พร้อม README: รายการคลิปที่เก็บ/ตัด, ขนาดก่อน/หลัง, ผลสคริปต์ตรวจ, ที่มา (CC0, ตัดคลิปเท่านั้น)
เกณฑ์เสร็จ: ขนาดรวมลดลง ≥ 40% · คลิปที่โค้ดใช้ครบ · ผลเทียบ keyframe = เท่ากัน · Claude จะนำเข้า รัน npm test (kaykitMoves, seyrinAnim) และขออนุมัติเจ้าของก่อนแทนไฟล์
```

### P-CX-2 · ท่าจริงของเซย์ริน (Codex 6.1+, high, เซสชันใหม่ · เริ่มหลัง CX-3 และหลังย้ายไฟล์ P1 ออกจาก Temp)
```
คุณคือ Animator / Rigger ของ Synes Online (Codex รุ่น 6.1 ขึ้นไป ตาม ADR-013) งานนี้ทำท่าตามดีไซน์ที่ทีม A ออกไว้แล้ว ห้ามออกแบบท่าใหม่เอง
กฎ: อ่าน CLAUDE.md ข้อ 0, 5.2, 6 · docs/DECISIONS.md ADR-007, ADR-013, ADR-014 · DES-007 §5 (ท่าและ marker) · DES-009 §10 (ท่าแทนชั่วคราว 14 คลิป)
ห้าม commit / push · ห้ามใช้บริการที่มีค่าใช้จ่าย · ทำงานนอก repo ที่ C:/SYNES_ASSETS/work/seyrin-anim/
1) ใช้ไฟล์ P1 ของเซย์ริน (hero.glb + hero.manifest.json) จากที่เจ้าของระบุ (ห้ามใช้ไฟล์ใน Temp ของเซสชันอื่น)
2) ทำคลิปตามชื่อใน src/seyrin/spec.ts ทั้ง 20 คลิป เริ่มจาก 6 คลิปที่เห็นบ่อยที่สุดก่อน: attack_01, attack_02, attack_03, dodge, run, idle
   ท่ากระทบต้องตรง marker ของ spec.ts (combo hit 5/5/9 tick ที่ 30 Hz) · rig และชื่อกระดูกห้ามเปลี่ยน
3) ส่งออกเป็นไฟล์เดียวที่ assets/_inbox/seyrin_anim_v01/ พร้อม README: รายชื่อคลิป, ความยาว, tick ของ marker, เครื่องมือ, license/ที่มา,
   ภาพ before/after (ท่าแทน vs ท่าใหม่) ณ tick ที่ตีโดน
4) จุดที่ดีไซน์ไม่ระบุ ให้จดเป็นคำถามถึงทีม A ห้ามตัดสินเอง (ADR-007)
เกณฑ์เสร็จ: ชื่อ/marker ตรง spec.ts · ไฟล์ผ่านตัวตรวจ manifest · Claude นำเข้าและรัน tests/seyrinAnim.test.ts ผ่าน · เจ้าของอนุมัติ asset ก่อนใช้จริง
```

## 9. HR Performance Evaluation (ระบบเสนอ + ผลเท่าที่มีหลักฐาน)
**ตัวชี้วัด (บันทึกต่องานใน AGENT_REGISTRY):**

| ตัวชี้วัด | วัดจาก | หมายเหตุ |
|---|---|---|
| คุณภาพผลงาน | ผลตรวจทีม A / PM: รับ, รับบางส่วน, ไม่รับ | |
| Acceptance Criteria Pass Rate | ข้อ AC ที่ผ่านในการตรวจครั้งแรก ÷ ข้อทั้งหมด | |
| รอบแก้ซ้ำ | จำนวนรอบตรวจจนรับ | |
| Regression | เทสต์/QA ที่เคยผ่านแล้วตก หลัง merge หรือหลังงาน | |
| ระยะเวลา | วันที่เริ่ม → รับ | |
| Token efficiency | ใช้เท่าที่ระบบรายงานได้ (`get_usage` / Codex HUD) ต่องาน | ไม่ใช้เป็นตัววัดเดี่ยว |
| การทำตามกฎ | จำนวนครั้งที่ผิด ADR-007 / gate / ไฟล์นอก ownership | |
| ความแม่นยำของรายงาน | ข้อที่รายงานว่าผ่าน แต่ตรวจซ้ำแล้วไม่ผ่าน | |

**ผลเท่าที่มีหลักฐานตอนนี้:**

| ผู้ทำ | งาน | หลักฐาน | สรุป |
|---|---|---|---|
| Claude สายเซย์ริน | DES-009 ระบบโหลด + ninja-roam-1 | ทีม A ตรวจ 3 รอบจนรับ: ข้อค้าง 7 → 2 → 0 · ตรวจผ้า 4 รอบจนรับ (`81de3db`) · เทสต์ 426 → 506 ไม่มี regression ที่บันทึกไว้ | รอบแก้ซ้ำสูงในงานผ้า (4 รอบ) · ความแม่นยำรายงาน: NOT ENOUGH DATA (ไม่มีบันทึกว่ารายงานผ่านแล้วตรวจซ้ำไม่ผ่าน) |
| Claude PM (เซสชันนี้) | DES-021 แบบ A + VFX รายตัว | 705/705, ตรวจ hash ว่าภาพเซย์รินเหมือนเดิม | **ทีม A ยังไม่ได้ตรวจ จึงยังไม่มีผลประเมิน** |
| Codex | C-2, C-4, R5 (11-24/25) | branch ในเครื่อง ไม่ push ไม่มีรายงานใน HANDOFF | **NOT ENOUGH DATA** |
| ทีม A | DES-001…021 | – | **NOT ENOUGH DATA** (ไม่มีข้อมูลเวลา/รอบต่อดีไซน์) |

## 10. ความเสี่ยงและสิ่งที่ต้องขอ Owner Approval
**ความเสี่ยงที่พบจริง (เรียงตามความรุนแรง):**
1. **`AGENTS.md` (ไม่อยู่ใน git) เป็นสำเนา CLAUDE.md ที่แทนคำว่า "Claude" ด้วย "Codex" ทั้งไฟล์**
   - ข้อความตัวอย่างในไฟล์:
     - "**Codex (ทีม B)** รับดีไซน์…"
     - "ให้ใช้ **Codex Opus 5.5** (`Codex-opus-5-5`)"
     - "`.Codex/settings.json`"
   - Codex ที่อ่านไฟล์นี้จะเข้าใจบทบาทผิด จึงขัดกับข้อ 3 ของคำสั่ง และ ADR-007/011/013
   - skill ฝั่ง `.agents/` อ้างไฟล์นี้ด้วย
2. **`main` ไม่ได้อัปเดตตั้งแต่ 2026-11-21**
   - `claude/seyrin-engine-0af27e` นำหน้า +130 และ `lane/free-roam` นำหน้า +147 commit และสอง branch แยกทางกันแล้ว
   - ยิ่งรอ การรวมยิ่งยากและเสี่ยง
3. **`lane/free-roam` มี 43 commit ที่ยังไม่ push** (ล่าสุด 2026-11-30) งานอยู่บนเครื่องนี้เครื่องเดียว
4. **ไฟล์ต้นฉบับเซย์รินที่ใช้บิลด์หน้าเว็บอยู่ใน `…/AppData/Local/Temp/claude/88e5…/scratchpad/seyrin-pair`** (scratchpad ของเซสชันอื่น)
   - ถ้าเครื่องล้าง Temp จะบิลด์หน้าเว็บซ้ำไม่ได้
   - **แก้แล้ว 2026-12-01:** คัดลอกไป `C:/SYNES_ASSETS/seyrin/public-build-source/` (นอก repo เพราะ repo เป็น Public)
5. **ไฟล์ที่ไม่ควรขึ้น repo Public วางอยู่ใน checkout หลัก**
   - ไฟล์: `*.zip` ×3, `*.patch`, `synes-2G-local-commits.bundle`, `pathA-before-after.jpg`
   - เสี่ยงถูก `git add -A` โดยไม่ตั้งใจ
6. **เซสชัน Synes ที่ไม่ได้ใช้แล้วแต่ยังไม่ archive ราว 12 เซสชัน**
   - ตัวอย่าง: `MAIN · รอบ 2-H`, `SUB · Local Art`, `SUB · DES-008`, `ติดตั้ง MCP Blender`, `VFX Research`, `Monster Asset Audit`
   - หลายเซสชันไม่มีป้าย MAIN/SUB ตามข้อ 5.1 ทำให้ HR เช็กความพร้อมของเซสชันได้ยาก
6.1 **สองเซสชันใช้ worktree เดียวกัน** (หมดไปแล้ว: งานมอน commit แล้วที่ `242baed`; บทเรียน: เซสชันย่อยที่เขียนโค้ดควรได้ worktree ของตัวเอง)
   - เซสชันมอนกลุ่มละ 3 แก้ `src/exp/denseMonsters.ts`, `src/render/monlib.ts`, `src/render/view.ts`, `docs/HANDOFF.md` และ `docs/design/PENDING_QUEUE.md` ใน worktree ของเซสชัน PM นี้ (ยังไม่ commit)
   - ไฟล์รายงานนี้ก็อยู่ใน worktree เดียวกัน ถ้าเซสชันนั้นใช้ `git add -A` ไฟล์นี้จะติดไปใน commit ของงานมอนด้วย
   - ตอนนี้ไฟล์ไม่ชนกัน แต่ PM ต้องไม่แก้ `HANDOFF.md` จนกว่างานมอนจะ commit
7. **QA ช่องโหว่:** lifecycle QA รันบนเครื่อง Claude ไม่ได้ (ไม่มี Playwright) งานล่าสุดหลายรอบจึงไม่ได้รัน → CX-1
8. ~~ข้อขัดกันของกฎ git~~ **ตอบแล้ว (เจ้าของ 2026-12-01):** "ทำไมผมยังต้องคอมมินเลเวลนี้อีก ไม่มีทีม HR หรือ PM หรอ"
   - กฎ "ห้าม commit/push/deploy โดยไม่ได้รับอนุมัติ" ใช้เฉพาะงานจัดโครงสร้างทีมรอบนี้ ไม่ใช้กับงานประจำ
   - งานประจำกลับไปใช้ CLAUDE.md §6: PM ตัดสิน commit / push / merge สายงาน / อัปเดตลิงก์ทดสอบ `/seyrin/` ของงานที่เจ้าของสั่งเอง แล้วรายงานผลหลังทำ

**แบ่งอำนาจตัดสินหลังคำตอบข้อ 8**

ต้องให้เจ้าของตัดสิน:

| # | เรื่อง | เหตุผลที่ต้องเป็นเจ้าของ |
|---|---|---|
| A1 | ใช้ข้อเสนอ HR แบบปรับของเดิม (§3): หัวข้อ G ใน synes-pm + `docs/team/AGENT_REGISTRY.md` | **อนุมัติ + ทำแล้ว 2026-12-01** (ADR-017) |
| A2 | แก้ `AGENTS.md` ให้ระบุบทบาทถูกต้อง (ทีม A = ChatGPT, ทีม B = Claude, Codex = TA/asset/specialized) และนำเข้า git | **อนุมัติ + ทำแล้ว 2026-12-01** (ADR-017) รวมสำเนาฝั่ง Codex |
| A3–A5 | เริ่ม CX-1 / CX-3 / CX-2 และสัดส่วนชั่วคราว 60/40 | เจ้าของเป็นคนเปิด Codex และวาง prompt เอง · แทนไฟล์ asset ต้องผ่านเจ้าของ (CLAUDE.md §5.2) |

PM ทำเองแล้วรายงานผล:

| # | เรื่อง | สถานะ |
|---|---|---|
| A6 | push `lane/free-roam` (43 commit) ขึ้น origin | **รอ PM:** ต้องสแกนข้อมูลส่วนตัว/ไฟล์ใหญ่ใน 43 commit ก่อน เพราะ repo เป็น Public |
| A7 | รวม `main` (CL-2) | **รอ PM:** ทำหลังวางแผนลำดับ merge แล้วรันเทสต์ทั้งชุดหลัง merge (CLAUDE.md §4) |
| A8 | ย้ายไฟล์ต้นฉบับเซย์รินออกจาก Temp | **เสร็จ 2026-12-01:** คัดลอกไป `C:/SYNES_ASSETS/seyrin/public-build-source/` (md5 ตรงกับบน Pages) |
| A9 | ย้ายไฟล์ zip/patch/bundle/jpg ออกจาก checkout หลัก ไป `C:/SYNES_ASSETS/_archive/` | รอ PM (ย้ายเท่านั้น ไม่ลบ) |
| A10 | archive เซสชัน Synes ที่เลิกใช้ | รอ PM: ทำได้เฉพาะเซสชันที่มีแท็ก `project-synes` (CLAUDE.md §5.1) |
| A11 | กฎ git | **ตอบแล้ว** (ข้อ 8) |
| A12 | งานมอนกลุ่มละ 3 | **เสร็จ:** `242baed` + แก้ error ช่วงโหลด `ea150d7` · Pages `/seyrin/` `382036a` |

**สิ่งที่ยังไม่ทราบ:**
- ชื่อรุ่น Codex ที่มีจริงตอนนี้
- โควตา Codex รอบใหม่มีเท่าไร
- Codex ทำ C-2, C-4 และ R5 เสร็จหรือค้าง
- ข้อมูล token จริงต่องาน
- FPS บนมือถือจริงของบิลด์ล่าสุด
