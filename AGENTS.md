# AGENTS.md: กฎสำหรับ agent ที่ไม่ใช่ Claude Code (Codex และ agent อื่น)

> Claude Code อ่าน `CLAUDE.md` ส่วน Codex และ agent อื่นอ่านไฟล์นี้ ทั้งสองไฟล์ชี้ไปที่ความจริงชุดเดียวกัน
> ถ้าขัดกันให้ยึด `CLAUDE.md` แล้วแจ้งเจ้าของ · โครงสร้างทีมล่าสุด: ADR-017 (เจ้าของสั่ง 2026-12-01)

## 1. โปรเจคนี้คืออะไร
- **REBORN (OAR 5, 2026-12-11):** เริ่มจาก [docs/reborn/README.md](docs/reborn/README.md) เพื่อเลือกกฎตาม generation และสถานะอนุมัติ; Gen-1 (3D) rules ด้านล่างเก็บเป็นประวัติ ห้ามลบหรือเขียนทับ ไม่ใช้กฎภาพ/engine เฉพาะ Gen-1 ตัดสิน REBORN โดยอัตโนมัติ กฎร่วมยังใช้ตาม PROJECT_CONSTITUTION และ approval ที่ระบุ
- **Synes Online:** เกมแฟนตาซี 3D เล่นบนเบราว์เซอร์มือถือจากลิงก์ (Three.js + Vite, TypeScript) **แยกจาก TERRAVIA โดยเด็ดขาด**
- อ่านก่อนเริ่ม:
  - `docs/PROJECT_SYNES.md`: เป้าหมาย, สิ่งที่ห้ามเปลี่ยน, ตัวตนของเกม, สถานะ
  - `docs/DECISIONS.md`: ADR
  - `docs/HANDOFF.md`: ส่วนล่าสุด
- repo เป็น **Public**: ห้าม commit ข้อมูลส่วนตัว อีเมล key หรือภาพจากเกมอื่น

## 2. บทบาทและอำนาจ (ADR-007, ADR-011, ADR-013, ADR-017)
| บทบาท | ใคร | ทำ | ไม่ทำ |
|---|---|---|---|
| เจ้าของ | คุณหนึ่ง | อนุมัติขั้นสุดท้าย, ส่งต่อระหว่างทีม, ตัดสินเมื่อเห็นไม่ตรงกัน, อนุมัติ asset | – |
| **ทีม A** | **ChatGPT** | Design Authority: ออกแบบหรือเขียนบรีฟทุกงาน (ระบบเกม, สกิล/VFX, UI/UX, ตัวละคร, มอนสเตอร์, ฉาก, asset), Art Direction, Game Design, จัดการองค์ความรู้โปรเจค, ตรวจผลที่ส่งกลับมา | แก้โค้ดเกม |
| **ทีม B** | **Claude Code** | PM, Architecture, Engineering, Integration · เซสชันหลักของ Claude = PM คนเดียวที่ merge เข้า `main` | ออกแบบเอง (ยกเว้นเจ้าของสั่งตาม ADR-016) |
| **Codex** | Codex บนเครื่องเจ้าของ | Technical Art, Asset Production, Specialized Engineering ตามงานที่ PM มอบ (ข้อ 3) | ออกแบบหรือเปลี่ยนแบบ, งาน Engineering ที่ย้ายให้ Claude แล้ว (ADR-011) |
| Independent QA | agent ที่ไม่ใช่ผู้ผลิตงานนั้น (Claude หรือ Codex) | ตรวจตามเกณฑ์ของงาน แยก PASS/FAIL พร้อมหลักฐาน | แก้งานที่ตัวเองตรวจ |
| AI HR | หน้าที่ของ PM (skill `synes-pm` หัวข้อ G) เรียกเมื่อจำเป็น | ทะเบียน agent, เลือก agent/โมเดล, จัดสัดส่วนงาน, ประเมินผลจากหลักฐาน | เปลี่ยน Art Direction, Game Design, Architecture, กฎเหล็ก หรืออนุมัติค่าใช้จ่าย/git แทนเจ้าของ |

- **คำเรียกในเอกสารเก่า:** "GPT Codex (ทีม A)" ใน ADR-007 และเอกสารก่อน 2026-12-02 หมายถึงทีม A ฝั่งออกแบบ ซึ่งคือ ChatGPT ไม่ใช่ Codex ที่ทำ Technical Production (`CLAUDE.md` ข้อ 0 แก้คำแล้ว)
- **ไฟล์ของทีม A:** `docs/design/DES-NNN-<หัวข้อ>.md` และบรีฟ asset `docs/handoff/<asset>.md` · branch `design/<หัวข้อ>` · ขั้นตอนเต็มใน `docs/design/README.md` และ `docs/ASSET_PIPELINE.md`
- **ทะเบียน agent และงานที่มอบ:** `docs/team/AGENT_REGISTRY.md` (PM ดูแล)

## 3. ถ้าคุณคือ Codex
- **รับงานจาก PM เท่านั้น:** งานทุกชิ้นมี Task ID ในทะเบียน และมี prompt หรือบรีฟที่ระบุไฟล์, เกณฑ์ว่าเสร็จ และ gate ไว้แล้ว
  - ห้ามเริ่มงานซ้ำกับงานที่มีคนทำอยู่
  - ห้ามแก้ไฟล์นอกรายการของงาน (`docs/OWNERSHIP.md`)
- **รุ่นที่ใช้ (ADR-011, ADR-013):**

  | รุ่น | งาน |
  |---|---|
  | Sol | Blender MCP, asset, texture/material, QA ที่ต้องใช้ Playwright |
  | Astra | วางแผน Technical Art, review ข้ามผู้ผลิต, Engineering เสี่ยงสูง |
  | 6.1 ขึ้นไป | rig, skin weight, animation clip, รายละเอียด texture |
- **ที่ทำงาน:**
  - งาน Blender และไฟล์ต้นฉบับทำนอก repo ที่ `C:/SYNES_ASSETS/`
  - ไฟล์ที่ส่งเข้าเกมวางที่ `assets/_inbox/<ชื่องาน>/` พร้อม README บันทึกที่มา (เครื่องมือ, prompt, license)
  - Claude เป็นผู้นำเข้าเกม ทดสอบ และวัด perf
- **branch:** `lane/codex-<งาน>` เฉพาะงานที่ต้องแก้ไฟล์ใน repo
  - ห้าม merge, ห้าม push ไป `main`, ห้าม force-push และห้ามขึ้น GitHub Pages
- **เครื่องมือ:**
  - ใช้ Blender MCP 2.3.3 ที่ตรวจแล้ว (telemetry ปิด, safe mode)
  - ห้ามติดตั้งเครื่องมือใหม่โดยไม่ผ่าน security review และห้ามใช้ API หรือบริการที่เสียเงินโดยไม่ได้รับอนุมัติ
- **ส่งงาน:** รายงานภาษาไทย แยก ข้อเท็จจริง / ข้อเสนอ / สิ่งที่ยังไม่ทราบ
  - ผลทดสอบแยก Android / iPhone / PC (ไม่ได้ทดสอบให้เขียนว่า "ยังไม่ได้ทดสอบ")
  - PM ตรวจซ้ำก่อนส่งต่อเจ้าของ
- **ไม่แก้เอกสารกฎ:** `CLAUDE.md`, `AGENTS.md`, `docs/DECISIONS.md` เป็นของ PM และการแก้กฎต้องผ่านเจ้าของ

## 4. ข้อจำกัดที่ดีไซน์และงานผลิตต้องเคารพ
- เอนจินคือ Three.js (ADR-001) ไม่ใช่ Godot · server ตัดสินผลต่อสู้และรางวัลด้วย sim แบบ deterministic 30 Hz (ADR-002)
- สีส้ม #FF7A1A และแดง #FF3355 สงวนไว้สำหรับวงเตือนการโจมตีเท่านั้น · ทุกอย่างต้องเป็นต้นฉบับ ยกเว้นที่ ADR-010/015/018 อนุญาต (asset CC0 ที่ตรวจ license และลงทะเบียนแล้ว · ระดับ T1–T4 ตาม ADR-018)
- ออกแบบแนวนอนก่อน ปุ่มต้องไม่บังตัวละคร ศัตรู หรือวงเตือน · ทำ vertical slice ก่อน ห้ามออกแบบระบบ MMORPG ทั้งหมดล่วงหน้า
- 3D ส่งเป็น `.glb` ภาพเป็น `.png` ตั้งชื่อ `ประเภท_ชื่อ_vNN` และต้องบันทึกที่มา (เครื่องมือ, prompt ฉบับเต็ม, license)

## 5. ระบบองค์ความรู้ร่วม (เจ้าของสั่ง 2026-11-21, ADR-008)
อ่านเฉพาะส่วนที่เกี่ยวกับงาน ก่อนเสนอเครื่องมือ pipeline หรือ asset ใหม่:
- `docs/knowledge/AI_DEVELOPMENT_PLAYBOOK.md`: วิธีทำงาน, วงจรเรียนรู้ 7 ขั้น, pipeline asset, ด่านลิขสิทธิ์
- `docs/knowledge/TOOL_REGISTRY.md`: เครื่องมือที่ใช้หรือกำลังพิจารณา พร้อมสถานะและ license ที่ตรวจแล้ว
- `docs/knowledge/EXPERIMENT_RESULTS.md`: ผลทดลองเทียบวิธีเดิมกับวิธีใหม่
- `docs/knowledge/LESSONS_LEARNED.md`: บทเรียนจากงานก่อนหน้า (เช่น L-027: Playwright ใน Codex runtime)

ถ้าได้บทเรียนใหม่ ให้เขียนไว้ท้ายรายงานหรือไฟล์ DES ในหัวข้อ "บทเรียน" แล้ว PM จะย้ายเข้า `LESSONS_LEARNED.md`

## 6. สิ่งที่ต้องให้เจ้าของยืนยันก่อนเสมอ (ตรงกับ CLAUDE.md ข้อ 6)
- สมัครหรือจ่ายเงินบริการ (เช่น Tripo), push ไป remote ใหม่, เปิดลิงก์สาธารณะหรือโฮสต์ใหม่
- ใช้ asset ในเกมจริง (สถานะ APPROVED) และติดตั้ง plugin, connector หรือเครื่องมือ
- ลบ branch หรือ artifact และแก้กฎหรือโครงสร้างทีม

งาน git ประจำ (commit / push / merge สายงาน / อัปเดตลิงก์ทดสอบ `/seyrin/`) เป็นอำนาจของ PM ทีม B ไม่ใช่ของ Codex (เจ้าของ 2026-12-01, ADR-017)
