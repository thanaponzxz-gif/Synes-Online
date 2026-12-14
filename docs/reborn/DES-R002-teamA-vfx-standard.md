# DES-R002-VFX-STANDARD: มติทีม A ต่อ Master 2D VFX Standard (2026-12-12)
หมายเหตุการแทนที่: [DES-R003](DES-R003-teamA-vfx-system.md) แทน TA8 Fire Bolt components ด้วย projectile + trail + impact (3 ทุก tier) และ QA12 FPS gate ด้วย PC≥60 / iPhone/Android≥30 ทุก tier; ข้อความมติเดิมด้านล่างเก็บตามที่ส่งมา

- **ที่มา:** เจ้าของวางข้อความมติทีม A ในแชต PM เมื่อ 2026-12-12 · อ้างอิงแพ็ก `teamA-pack-vfx-standard.zip`
- **Team A Decision:** **APPROVED WITH REVISIONS** · Generation: REBORN only
- **ผลต่อเอกสาร:** PM นำไปแก้เป็น [VFX_STANDARD.md](VFX_STANDARD.md) v1.0 · ข้อความด้านล่างคัดตามที่ทีม A ส่ง (จัดรูปแบบเท่านั้น)

## TA1 — Master Standard
- รับ VFX_STANDARD.md เป็นฐานมาตรฐานโครงการ · ชื่อมาตรฐาน: **SYNES — Prismatic Painted VFX Standard v1.0**
- ใช้ Hand-painted 2D Sprite เป็นองค์ประกอบหลักของ VFX · Particle และ geometry เป็นองค์ประกอบเสริมเท่านั้น
- Placeholder ใช้ทดสอบระบบได้ แต่ไม่ถือว่าผ่าน Visual Gate
- รักษา ADR-002, ADR-007, ADR-031 และ C1–C6

## TA2 — AI-generated Production Assets
- Team A อนุมัติแนวทางใช้ AI-generated VFX เป็น production asset ของ REBORN ในเชิงดีไซน์ โดยรอ Owner อนุมัตินโยบายและ asset จริง
- ใช้ GPT Image หรือเครื่องมือที่ได้รับอนุญาต
- Pipeline: Team A Brief → Image Generation → Provenance → Asset Cleanup → Alpha/Pivot/Trim → Atlas → Animation Manifest → Integration → QA → Team A + Owner Approval
- ภาพเดี่ยวคุณภาพสูงร่วมกับ Transform Animation เป็นค่าเริ่มต้น · ใช้ Flipbook เมื่อรูปทรงต้องเปลี่ยนตามเวลา
- ห้ามคัดลอกงานศิลป์ของเกมอ้างอิง

## TA3 — Blend Standard
- Normal Blend เป็นหลัก · Additive อนุญาตเฉพาะ Core Glow, Halo, Spark และ Impact Highlight
- Additive coverage budget: Low ≤ 0.08× · Medium ≤ 0.12× · High ≤ 0.18×
- Night additive intensity เริ่มทดลองที่ 70% ของกลางวัน
- ไม่ใช้ Full-screen Bloom หรือ Full-screen White Flash ใน Golden Scene · ห้าม additive ใน Layer 5–6
- ค่าทั้งหมดเป็น provisional pilot values

## TA4 — Master Element Palette (Shadow / Main / Highlight / Core)
| ธาตุ | Shadow | Main | Highlight | Core |
|---|---|---|---|---|
| Neutral | #596579 | #A5B4C8 | #DFE7F0 | #FFFFFF |
| Fire | #A52B18 | #FF5A24 | #FFBD45 | #FFF6D8 |
| Ice | #225BA8 | #56C9F5 | #B7F1FF | #F0FCFF |
| Lightning | #4B32BD | #876BFF | #BBB4FF | #F3EFFF |
| Nature | #236B43 | #45C976 | #A3EF90 | #E6FFD3 |
| Shadow | #241638 | #7139A8 | #BD77F4 | #F1D8FF |
| Holy | #9A7130 | #FFC857 | #FFE9A0 | #FFFBE9 |
| Lumen | #207F84 | #2BB3A3 | #5CF2E6 | #C6FAF6 |
- Palette เป็นฐานการผลิต Pilot ไม่ใช่ข้อห้ามใช้สีอื่น · รักษา Reserved Visual Language ตาม ADR-031

## TA5 — Animation Standard
- Default flipbook FPS:
  - 30 FPS: Core Impact, Lightning Strike, Meteor Impact
  - 15 FPS: Slash, Fireball, Explosion, Flame Loop, Meteor Trail, Phoenix Spirit, Ice Shatter
  - 10 FPS: Smoke, Healing Aura, Magic Circle
  - 7.5 FPS: Dust
  - Ground Decal: Static + Fade · Environmental Magic: 7.5–10 FPS
- ให้ใช้ Transform Animation และ interpolation เมื่อเหมาะสม · เวลาของ VFX อ้างอิง Simulation Tick
- Hit marker คลาดจาก sim ได้ไม่เกิน 1 tick · ห้ามใช้ VFX animation เป็นผู้ตัดสิน damage หรือ hitbox

## TA6 — Effect Complexity
- Normal Attack 1–2 · Basic Skill 2–3 · Advanced Skill 3–5 · Ultimate 5–8 · Boss Signature 6–10 components
- จำนวน components นับตลอด lifecycle ไม่ใช่จำนวนชั้นที่ซ้อนพร้อมกัน · รักษาเพดาน VFX overlap ≤4 ต่อพิกเซล
- Signature Art ของ Ultimate และ Boss Signature ต้องมีเอกลักษณ์ ห้ามเปลี่ยนสีจากสกิลเดิมอย่างเดียว
- อนุมัติการ reuse neutral assets เช่น sparks, smoke, impact และ decals

## TA7 — Performance Budget (PROVISIONAL BUDGET)
| Low / Medium / High | ค่า |
|---|---|
| VFX sprites | 64 / 128 / 192 |
| VFX coverage | 0.70 / 1.10 / 1.50 |
| Ultimate coverage | 0.35 / 0.55 / 0.80 |
| VFX overlap | ≤4 ทุก tier |
| Decorative cumulative alpha over actor | ≤0.25 |
| VFX texture memory | 8 / 16 / 24 MiB |
| VFX draw calls | 17 / 25 / 35 |
| Additive coverage | 0.08 / 0.12 / 0.18 |
- วัดพื้นที่ quad จริงรวมส่วนโปร่งใส · นับ texture memory จริง รวมทรัพยากร rendering อื่นในงบ renderer รวม
- ต้องตรวจ PMA ให้ถูกต้องตาม engine ห้าม premultiply ซ้ำ · รักษา pooling และ lifecycle tests
- ค่าที่เสนอทั้งหมดยังไม่ถือเป็น Accepted Device Limits จนกว่าจะมีผลทดสอบจริง

## TA8 — First VFX Pilots
- **RB-VFX-001: Basic Fire Bolt:** Cast charge, projectile, trail, impact, sparks
- **RB-VFX-002: Meteor Storm:** Ground rune, meteor sprite, trail, impact flipbook, residual flame, ground decal, sparks
- จำนวน components ลดได้ตาม tier โดยรักษา signature และ impact หลัก
- Team A จะออกแบบ production art brief และตรวจภาพจริงแยกจาก technical placeholder

## Additional QA Corrections
1. ตรวจ Layer 5 isolation เปิด/ปิด VFX ที่ tick และกล้องเดียวกัน
2. ตรวจ final composite image แบบสีและขาวดำ
3. วงเตือนต้องไม่หายแม้แต่เฟรมเดียว
4. VFX ต้องไม่บดบังท่า windup
5. ตรวจ footprint เทียบ simulation
6. ตรวจ alpha สะสมบน actor
7. ตรวจ overdraw heatmap
8. ตรวจ pooling หลัง restart 5 รอบ, chunk transition 10 รอบ และ context restore
9. ตรวจ memory และ resource allocation เทียบ baseline
10. ทดสอบ PC, iPhone และ Android แยกกัน
11. ทดสอบ sustained performance 30 นาทีด้วย asset ที่อนุมัติจริง
12. แยก 30 FPS และ 60 FPS gate ตาม tier

## Engine Decision
- รับทราบผล S01 iPhone: PixiJS 59.4 FPS / 86 วินาที · Three.js 33.5 FPS / 78 วินาที เป็น Discovery Evidence เท่านั้น
- PixiJS ยังเป็นอันดับ 1 ในการทดลอง · Three.js adapter ยังไม่ได้ batching/instancing อย่างเหมาะสม · PixiJS ยังไม่มี draw-call measurement
- ห้ามประกาศ Engine Winner หรือ Performance PASS จากผลครั้งนี้ · **OAR 9 ยังคง HOLD**

## PM Tasks
1. นำคำตอบ TA1–TA8 ไปแก้ VFX_STANDARD.md
2. แยก APPROVED DESIGN, OWNER APPROVAL REQUIRED และ PROVISIONAL TECHNICAL BUDGET
3. ตรวจความสอดคล้องกับ ART_BIBLE.md, TECHNICAL_DESIGN.md และ QA_STANDARDS.md
4. เชื่อมโยงมาตรฐานกับ ADR-031 โดยไม่แก้กฎ Gen-1 ย้อนหลัง
5. เสนอ ADR สำหรับนโยบาย production AI-generated VFX ให้ Owner อนุมัติ
6. จัด Task Registry สำหรับ RB-VFX-001 และ RB-VFX-002
7. เพิ่ม instrumentation ที่ขาดในขอบเขต spike ที่ได้รับอนุมัติ
8. ส่ง Diff และ Acceptance Checklist กลับ Team A

## Agent Allocation (ทีม A เสนอ)
- PM: Claude Opus Medium — CONTINUE · Document Update: Codex Sol Medium หรือ Claude Sonnet Medium
- Technical VFX Review: Codex Sol High · Performance Instrumentation: Codex Sol Medium · Independent QA: คนละ agent กับผู้ผลิต
- ไม่จำเป็นต้องเรียก Astra · รักษา Heavy Lock และ Quota Watcher · ห้าม Codex แตก subagent โดยพลการ

## Authorization Boundary
- อนุมัติมาตรฐานด้านดีไซน์และค่าเริ่มต้นสำหรับ Pilot เท่านั้น
- ห้ามถือว่าคำตอบนี้อนุมัติ asset จริง, dependency ใหม่, ค่าใช้จ่าย หรือ Engine ขั้นสุดท้ายแทน Owner
- ทำงานภายในขอบเขต Pilot ที่ Owner อนุมัติไว้เท่านั้น · ห้าม commit / push / merge / deploy ตามคำสั่งเดิม
- ห้ามขยายขอบเขตไปผลิตทุกสกิลก่อนผ่าน Pilot Gate
