# DECISION_LOG — proposed ADR-030+
Status: ADR-030–033 ACCEPTED 2026-12-11 (PM update after owner approval) · ADR-034 ACCEPTED (Team A DES-R002) 2026-12-12 · ADR-035 ACCEPTED เฉพาะ Pilot RB-VFX-001/002 (OAR 13, เจ้าของ 2026-12-12) · ADR-036 ACCEPTED (Animation Quality First, เจ้าของ 2026-12-12)
Owner agent: doc-keeper; producer-pm รับรอง; owner อนุมัติ
Date: 2026-12-11
Sources: [ADR เดิม](../DECISIONS.md), [Team A](REVIEW-teamA-REBORN-001.md), [report §13/18](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1

VERIFIED: อ่านหัวข้อ `## ADR-*` ใน `docs/DECISIONS.md` เมื่อ 2026-12-11 ได้ ADR-001–029; **ADR-029 เป็นเลขสุดท้ายใน log เดิม** ไม่พบ ADR-030 ในไฟล์นั้น
VERIFIED: ใน `docs/reborn/` ต้นทางมี report และ REVIEW เท่านั้น ณ ตรวจครั้งนี้; ADR ต่อไปเป็นข้อเสนอ ยังไม่ใช่ accepted ADR
VERIFIED: **Owner approved OAR 5** ตามบรีฟ R3-K01 (2026-12-11): ใช้เลข ADR-030+; ไม่เท่ากับอนุมัติเนื้อหา ADR-031 หรือ engine
PROPOSED: PM ตรวจเลขอีกครั้งก่อนคัดลอก/รับเข้า repo เพื่อกันชนงานอื่น; ไม่ renumber หรือ rewrite ประวัติเดิม

## ADR-030 — REBORN pivot + scope
Status: **ACCEPTED** 2026-12-11 (owner REBORN-001/002 + OAR 5) · Generation: REBORN · Owner agent: doc-keeper + producer-pm
- PROPOSED: กำหนด generation ใหม่ full 2D/2D-first MMORPG; [Constitution](PROJECT_CONSTITUTION.md) และ [GDD](MASTER_GDD.md) เป็น context ใหม่ที่รอตรวจ
- VERIFIED: OAR 5 อนุมัติ rules/docs/เลข ADR ตามบรีฟ; authority ของ owner และทีม A คงเดิม
- Team A decision (REBORN-REVIEW-001): [REVIEW §2/3/6](REVIEW-teamA-REBORN-001.md) ให้คง sim/replay และทำ sample ก่อนขยาย
- Related: [ADR-001/002/007/020/029 เดิม](../DECISIONS.md); เปลี่ยนขอบเขตการอ้างกฎ 3D เฉพาะ generation ใหม่ ไม่แก้ข้อความเก่า
- OAR 9 final engine ยัง **HOLD**; OAR 12 อนุมัติเฉพาะ spike 16×16 ม. + Hero Pilot Gate 1 (2026-12-11); ไม่มี engine ถูกเลือกโดย ADR นี้

## ADR-031 — Reserved Visual Language (C1)
Status: **ACCEPTED เฉพาะ REBORN** 2026-12-11 (Team A C1 + owner OAR 10) · Generation: REBORN · Owner agent: concept-prompt-artist + lighting-color-artist
- Team A decision (REBORN-REVIEW-001): [C1](ART_BIBLE.md#c1-ไฟและวงเตือน) คงไฟส้ม/แดง/เหลือง/ทอง; แยก telegraph ด้วยรูปทรง เส้นขอบ ลาย จังหวะ ชั้นภาพ
- Team A decision (REBORN-REVIEW-001): telegraph เหนือ World VFX, ไม่ถูก mask/grade, ตรวจภาพสีและขาวดำ
- **Owner approved OAR 10 (2026-12-11)** เฉพาะ REBORN โดยมีเงื่อนไขว่าวงเตือนต้องผ่านการตรวจทั้งภาพสีและภาพขาวดำ · Gen-1 คงกฎสีเดิม
- Related: [Gen-1 reserved colors / ADR-005](../DECISIONS.md), [context §2](../PROJECT_SYNES.md); เสนอ supersession เฉพาะ REBORN หลัง owner อนุมัติ; Gen-1 คงเดิม
- NOT TESTED: ยังไม่มีหลักฐาน motion/color/grayscale QA ของ REBORN

## ADR-032 — camera C6
Status: **ACCEPTED** 2026-12-11 (Team A C6 · เป็นค่าตั้งต้นทดลอง) · Generation: REBORN · Owner agent: camera-feel-designer + tech-architect
- Team A decision (REBORN-REVIEW-001): [C6](ART_BIBLE.md#c6-กล้อง): q=0.65, v=0.76, Fixed, Wide 1.0×/Close 1.5×, Foot anchor, Danger-fit, Portrait adaptive framing เป็นค่าทดลอง
- Team A decision (REBORN-REVIEW-001): ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ภาพ
- Related: [REVIEW §1/2](REVIEW-teamA-REBORN-001.md), [ADR-002 เดิม](../DECISIONS.md), [TDD owner](TECHNICAL_DESIGN.md)
- PROPOSED: รอ R3-T01 วาง adapter; NOT TESTED: framing/occlusion/device QA; ค่าทดลองไม่ใช่ค่าที่ผ่าน gate แล้ว

## ADR-033 — Golden Scene sample 16×16 ม. first
Status: **ACCEPTED** 2026-12-11 (Team A REVIEW §6) · Generation: REBORN · Owner agent: producer-pm + level-designer
- Team A decision (REBORN-REVIEW-001): [REVIEW §6](REVIEW-teamA-REBORN-001.md) เริ่ม sample 16×16 ม. ก่อน 48×40 ม.; scope ตาม [Roadmap](MASTER_ROADMAP.md)
- Team A decision (REBORN-REVIEW-001): ตรวจต้นแบบก่อนขยาย; ห้ามเพิ่มเมือง/คลาสใหม่/MMORPG ทั้งหมดก่อน Gate
- Related: [report §12/15](REBORN-001-002-REPORT.md), [legacy proof scope ADR-020](../DECISIONS.md)
- Owner: OAR 3 และ OAR 12 (เฉพาะ spike + Pilot Gate 1) อนุมัติ 2026-12-11 · **OAR 4 ยืนยันแล้ว** (เจ้าของ 2026-12-11: "แก้แล้ว เสถียร") · Backup Gate **PASS** 2026-12-11 · ไม่ครอบคลุม full map/mass animation ([Task Registry](TASK_REGISTRY.md))
- NOT TESTED: sample, Golden Scene, Visual Gate และ Performance Gate

## ADR-034 — Prismatic Painted VFX Standard v1.0
มติแก้: [DES-R003](DES-R003-teamA-vfx-system.md) R01–R16/คำตอบ 1–7 revises ADR-034 โดยเฉพาะ TA8 Fire Bolt 3 components ทุก tier และ QA12 FPS ตามอุปกรณ์ PC≥60/มือถือ≥30 ทุก tier; ไม่เพิ่ม ADR ไม่อนุมัติเริ่ม implementation/asset/engine/commit
Status: **ACCEPTED (Team A design)** 2026-12-12 ([DES-R002](DES-R002-teamA-vfx-standard.md) APPROVED WITH REVISIONS) · Generation: REBORN · Owner agent: vfx-artist + render-engineer + producer-pm
- Team A decision (DES-R002): [VFX_STANDARD](VFX_STANDARD.md) เป็นฐานมาตรฐาน: hand-painted 2D sprite เป็นหลัก, particle/geometry เสริม, normal blend หลัก, palette 8 ธาตุ, fps ตาม tick, components ต่อระดับสกิล
- ใช้ภายใต้ ADR-002, ADR-007, [ADR-031](#adr-031--reserved-visual-language-c1) และ C1–C6 · **ไม่แก้กฎ Gen-1 ย้อนหลัง** (ADR-005, `ASSET_PIPELINE.md` คงเดิม)
- งบเป็น **PROVISIONAL** ไม่ใช่ Accepted Device Limits จนมีผลเครื่องจริง · placeholder ไม่ผ่าน Visual Gate
- ไม่อนุมัติ asset จริง, dependency ใหม่, ค่าใช้จ่าย หรือ engine ขั้นสุดท้าย (OAR 8/9 HOLD) · ห้ามผลิตทุกสกิลก่อนผ่าน Pilot Gate RB-VFX-001/002
- NOT TESTED: ทุกค่าในงบบน PC / iPhone / Android

## ADR-035 — AI-generated VFX เป็น production asset ของ REBORN
Status: **ACCEPTED เฉพาะ Pilot RB-VFX-001/002** 2026-12-12 (เจ้าของอนุมัติ OAR 13 ทางเลือก (ข): "Approve pilot only") · Generation: REBORN · Owner agent: producer-pm + license-legal-checker
- Team A decision (DES-R002 TA2): อนุมัติแนวทางด้านดีไซน์แล้ว · เจ้าของอนุมัตินโยบายเฉพาะ Pilot แล้ว · asset จริงยังต้องอนุมัติรายชิ้น (ADR-006)
- **ขอบเขตที่อนุมัติ:** RB-VFX-001 Fire Bolt และ RB-VFX-002 Meteor Storm เท่านั้น · สกิลอื่นต้องขออนุมัติใหม่หลัง Pilot Gate · ไม่รวมเครื่องมือเสียเงิน (OAR 8), engine (OAR 9), การเริ่ม implementation ของ Modular VFX System หรือการ commit
- **เงื่อนไขนโยบาย (เฉพาะ VFX ของ REBORN):** ภาพจาก GPT Image หรือเครื่องมือที่เจ้าของอนุญาต เป็น production asset ได้เมื่อครบทุกข้อ
  1. ทีม A เขียน art brief ก่อน (ADR-007)
  2. มี provenance ครบ: เครื่องมือ/รุ่น, prompt, วันที่, ผู้สร้าง, ไฟล์ต้นฉบับ
  3. ตรวจเงื่อนไขการใช้เชิงพาณิชย์ของเครื่องมือนั้น ณ วันที่สร้าง (license-legal-checker) · เครื่องมือเสียเงินยังเป็น OAR 8
  4. ห้ามใส่ชื่อ ภาพ หรือสไตล์เฉพาะของเกมอ้างอิงใน prompt · ทีม A ตรวจความคล้ายก่อนรับ
  5. ผ่าน pipeline 10 ขั้นของ TA2 ([VFX_STANDARD A4](VFX_STANDARD.md)) และเกณฑ์ §D
  6. ทีม A ตรวจภาพในเกม + เจ้าของ APPROVED รายชิ้น (ADR-006) · ภาพดิบที่ไม่ผ่านเก็บนอก repo สาธารณะ
- **ไม่ครอบคลุม:** ตัวละคร/มอน (ตัดสินแยกใน R3-C01), Gen-1 (`ASSET_PIPELINE.md` §2 ที่ให้ภาพ GPT เป็นต้นแบบยังใช้กับ Gen-1)
- **ทางเลือกที่เสนอให้เจ้าของ (เลือก (ข)):** (ก) อนุมัติทั้งนโยบาย · (ข) อนุมัติเฉพาะ Pilot RB-VFX-001/002 ก่อน แล้วทบทวนหลัง Gate · (ค) ไม่อนุมัติ (ใช้แพ็กที่มีสิทธิ์หรือวาดเอง)
- PM เสนอ (ข): จำกัดความเสี่ยงเรื่องเงื่อนไขเครื่องมือและความคล้ายไว้ที่ 2 สกิลก่อน
- ความเสี่ยง: เงื่อนไขเครื่องมือเปลี่ยนได้ · ภาพไม่สม่ำเสมอข้ามเฟรม (report §13 ข้อ 9) · ความคล้ายงานที่มีอยู่

## ADR-036 — Animation Quality First
Status: **ACCEPTED** 2026-12-12 (คำสั่งเจ้าของ) · Generation: REBORN · Owner agent: rigger-animator + producer-pm
- เหตุผลของเจ้าของ: ท่าในเกมเวอร์ชันเก่าแข็งและไม่เป็นธรรมชาติ
- **ห้ามใช้ Animation ของ Gen-1 เป็นมาตรฐานของ REBORN** โดยไม่ตรวจคุณภาพก่อน
- **Team A มีอำนาจอนุมัติคุณภาพ Animation ก่อนเริ่ม Mass Production**
- ก่อน rig Flame Nomad ต้อง (1) ตรวจท่าเดิมจากไฟล์และการเล่นจริง (2) มีสเปกท่า Chibi ของทีม A (3) เทียบสามวิธี: M1 3D Rig ตรง ๆ, M2 3D-to-2D ที่ปรับท่าแบบ stylized, M3 AI 2D ทีละเฟรม
- ขอบเขตทดลอง: Flame Nomad 03 · เฉพาะ Idle, Walk, Cast · ขนาดและความเร็วเดียวกัน · ส่ง GIF/MP4 ให้เจ้าของ · วัด foot sliding, ความต่อเนื่อง, การหันทิศ, ความคม 64/128 px · ประเมินเวลา ต้นทุน ความสม่ำเสมอ การขยายการผลิต
- **ผลตัดสิน 2026-12-13:** ทีม A แนะนำ ([DES-R008](DES-R008-teamA-animation-route.md)) และ**เจ้าของเลือก "ใช้ 2+3"** สำหรับฮีโร่: 3D คุมท่า + AI วาดทับ · มอน บอส NPC ตามทีม A = M2 · ขอบเขตตอนนี้คือ pilot ≤40 ภาพ
- **การควบคุม (เจ้าของ 2026-12-13):** ความเร็วเคลื่อนที่หลัก ~2.0 ม./วิ (ความรู้สึกในสนามซ้อม) · กดยิงขณะวิ่ง = **วิ่งไปยิงไป** ไม่หยุด · ค่า simulation ยังไม่เปลี่ยน ต้องผ่านทีม A ก่อน
- **G2 อนุมัติแบบมีเงื่อนไข (เจ้าของ 2026-12-13 "ทำได้เลย"):** เมื่อทีม A ให้ผ่าน ทำ Flame Nomad ครบ 8 ทิศ (Walk/Idle/Cast, ~24–30 ภาพ) ด้วยวิธีวาดทั้งท่าในแผ่นเดียว · ไม่รวมตัวละครอื่น, การ commit, engine
- ไม่อนุมัติ: การผลิตจำนวนมาก, engine/architecture, commit/push/merge/deploy, งานหนักโดยไม่ตรวจความร้อนของเครื่องก่อน

## ADR-037 — ปลดคิวงานหนักทีละงาน และสายงาน API credit
Status: **บันทึกตามที่แชตข้าง (side chat) แจ้งเมื่อ 2026-12-13** · PM ไม่ได้รับข้อความนี้จากเจ้าของโดยตรงในแชตหลัก · Generation: REBORN · Owner agent: producer-pm
- คำพูดเจ้าของที่แชตข้างอ้าง: "ขอปลดลอคการัน เรนเดอ ตัดเรื่องไฟดับออกไป" → งานเรนเดอร์/บิลด์ไม่ต้องเข้าคิวทีละงาน · benchmark ยังต้องรันเดี่ยว
- **ยังใช้อยู่:** ตรวจความร้อนของเครื่องก่อนงานหนัก (ADR-036) · Codex ทีละงาน · งาน Blender สองงานห้ามแก้ไฟล์เดียวกัน
- branch `lane/reborn-tools`: งานที่เจ้าของจ่ายด้วย API credit และเริ่มเองจากหน้าต่างแยก (manifest validator, DTO + Meteor fixture, metrics, atlas tool, VFX core ที่ไม่ผูก engine, หน้าตรวจภาพ) · สายนี้ห้ามทำซ้ำ · ไม่ merge และไม่เลือก engine

## ADR-038 — แนวทางเควส ของดรอป ตีบวก และตลาดกลาง
Status: **ACCEPTED (แนวทาง)** 2026-12-13 (เจ้าของ: "อนุมัติตามนั้น") · Generation: REBORN · ดีไซน์: [DES-R009](DES-R009-teamA-quest-loot-market.md)
1. ตีบวกถึง +6 พลาดแล้วของไม่พัง พลาดติดกัน 2 ครั้ง ครั้งที่ 3 สำเร็จแน่นอน
2. ตลาดรุ่นแรกขายวัสดุและของใช้ก่อน อุปกรณ์เป็นระยะถัดไป
3. เศษเขาปริซึมได้ทั้งจากบอสและจากการจบเส้นทางล่า
4. อุปกรณ์จากมอนทดลองเก็บไม่เกิน 2 ชิ้นต่อรอบ แล้วฟังผลจากผู้เล่น
5. ไม่เปิดตลาดจนระบบบัญชี บัญชีรายการถาวร การกันของซ้ำ และจำนวนผู้เล่นพร้อม
- **ยังไม่อนุมัติ:** เริ่ม implementation, ค่าตัวเลขสุดท้าย, การใช้เงินจริง · ลำดับ R0–R17 และ Golden Scene Gate คงเดิม
- ต้องแก้ก่อนเปิดตลาด: ทองสะสมเกินเมื่อผู้เล่นตีบวกเต็มแล้ว

## Research Candidates (ยังไม่ใช่ ADR และยังไม่อนุมัติ)
| ID | เรื่อง | สถานะ |
|---|---|---|
| RC-001 | **AI Sprite Production Factory** 12 ขั้น + Pilot Flame Nomad [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md) | เจ้าของสั่งให้ศึกษา 2026-12-12 · **Research Candidate** · ไม่เปลี่ยน engine, architecture หรือ scope · **Pilot G0–G1 อนุมัติแล้ว (OAR 14, เจ้าของ 2026-12-12)** · G2 และการผลิตจำนวนมากยังไม่อนุมัติ · จะเป็น ADR ได้หลัง G1 มีผลจริงเท่านั้น |
