---
name: synes-pm
description: ฝั่ง Codex ของ routine ผู้จัดการโปรเจค Synes ใช้เมื่อเจ้าของสั่ง Codex ให้ตรวจสถานะ repo, งานค้าง หรือการจัดคน/โมเดล/โควตา (HR & Resource) แบบอ่านและเสนออย่างเดียว PM ตัวจริงคือเซสชันหลักของ Claude Code
---

# synes-pm (ฝั่ง Codex)

ใช้กับ repo Synes Online เท่านั้น ทำตาม `AGENTS.md` เสมอ (ถ้าขัดกันให้ยึด `CLAUDE.md`)

**PM ของ Synes คือเซสชันหลักของ Claude Code (ทีม B, ADR-017)** Codex ไม่ทำหน้าที่ PM:
- ไม่ merge, ไม่ push ไป `main`, ไม่ขึ้น GitHub Pages
- ไม่สร้างหรือปิดเซสชัน, ไม่แก้เอกสารกฎ
- routine เต็มของ PM อยู่ที่ `.claude/skills/synes-pm/SKILL.md`

**กฎเหล็ก (ADR-007):** งานออกแบบหรือปรับดีไซน์ทุกประเภทต้องให้ทีม A (ChatGPT) ออกแบบหรือเขียนบรีฟก่อน Codex ทำตามแบบที่อนุมัติแล้วเท่านั้น

## เมื่อเจ้าของสั่ง Codex ให้ตรวจสถานะ
1. รัน `git fetch --all -q; git status; git log --oneline -8; git branch -a; git worktree list`
2. อ่าน `docs/HANDOFF.md` ส่วนล่าสุด, `docs/OWNERSHIP.md`, `docs/team/AGENT_REGISTRY.md`
3. ถ้างานแตะเครื่องมือ, pipeline หรือ asset ให้อ่านหมวดที่เกี่ยวใน `docs/knowledge/LESSONS_LEARNED.md`
4. รายงานเป็นภาษาไทย แยก ข้อเท็จจริง / ข้อเสนอ / สิ่งที่ยังไม่ทราบ แล้วส่งให้ PM (ผ่านเจ้าของ)

## เมื่อเจ้าของสั่งเรื่อง HR & Resource
ทำตามหัวข้อ G ใน `.claude/skills/synes-pm/SKILL.md` แบบอ่านและเสนออย่างเดียว:
- ตรวจงานซ้ำและไฟล์ชนกัน
- ดูว่างานของ Codex ในทะเบียนอยู่สถานะไหน
- ประเมินจากหลักฐานเท่านั้น ไม่มีข้อมูลให้เขียน `NOT ENOUGH DATA`
- ห้ามสร้างงานเพื่อใช้โควตา

ข้อเสนอทุกข้อเป็นของ PM ตัดสิน ยกเว้นรายการใน `CLAUDE.md` ข้อ 6 และการเปลี่ยนกฎหรือโครงสร้างทีม ซึ่งเป็นของเจ้าของ
