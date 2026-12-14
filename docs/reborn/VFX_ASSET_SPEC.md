# VFX_ASSET_SPEC: สเปกไฟล์ Asset Library 10 หมวด (REBORN)
Status: Team A APPROVED WITH REVISIONS (DES-R003), revisions applied; OWNER start of implementation pending
มติ: [DES-R003](DES-R003-teamA-vfx-system.md) · brief ภาพ: [BRIEF-RB-VFX-001/002](BRIEF-RB-VFX-001-002.md) · asset จริง/engine ยังรอเจ้าของ; ห้าม commit/push/merge/deploy
ที่มา: [VFX_STANDARD](VFX_STANDARD.md) v1.0 (TA4/TA5/TA7) + ประเมินของ Codex gpt-6.1-sol high (job `vfx-eval`) · คู่กับ [VFX_SYSTEM_PLAN](VFX_SYSTEM_PLAN.md)
ตัวเลขทุกตัวเป็น **ค่าตั้งต้นที่ยังไม่ได้วัด** · บนเครื่องจริง: NOT TESTED

## 1. กติการ่วมทุกหมวด
- **ไฟล์ต้นทาง:** straight RGBA PNG → cleanup คง RGB/soft alpha → PMA ครั้งเดียวใน loader; ห้ามพื้นดำ/ขาวแทน alpha และ alpha dilation ที่ปิดรู
- **ชื่อ:** `vfx_<ธาตุ>_<skill-or-shared>_<piece>_vNN.png` + `.provenance.json` (เครื่องมือ/รุ่น, prompt, วันที่, ผู้สร้าง, license); หมวดเก็บใน manifest ไม่ใช้แทนธาตุ · วางที่ `assets/_inbox/`
- **Manifest (R11):** schemaVersion, assetId/category, provenance/hash, tier, fullCanvas, trimOffset, pivotPx, frames/fps/loop/durationTicks, space/sourceProjection, allowedLayer/blend/tintMode, atlas allocation, reuse IDs และ role/core/decor priority; ขนาดโลกอยู่ใน effect แยกจาก canvas resolution
- **ขนาด:** ตัวเลขในตาราง §2 คือ canvas เต็มต่อเฟรม**ก่อน trim** · จำนวนเฟรมเท่ากันทุก tier (จังหวะไม่เปลี่ยน) · ≤16 เฟรมต่อชุด
- **ภาพเดี่ยวก่อน flipbook:** ถ้ารูปทรงไม่ต้องเปลี่ยนตามเวลา ให้ส่ง 1 ภาพแล้วขยับด้วยโค้ด (TA2)
- **fps:** ตาม TA5 (30 / 15 / 10 / 7.5) ซึ่งลงตัวกับ sim 30 Hz (1 / 2 / 3 / 4 tick ต่อเฟรม)
- **pivot:** พิกเซลบน canvas เต็ม ทุกเฟรม canvas/pivot เดียวกัน ห้าม recenter ทีละเฟรม; ชิ้นติดพื้นใช้ foot anchor ตาม TDD
- **`space` (R12/คำตอบ 6):** pilot ground source ทุกชิ้น orthographic แบน `sourceProjection: flat`; engine ฉายครั้งเดียว q=.65/v=.76 วงกลมโลกกลายเป็น ellipse บนจอ ห้าม bake ellipse; rune/decal/light-pool ground; flame/head/trail/impact upright ภาพตั้งไม่บีบ q ที่ anchor ฉายจากโลก; screen เฉพาะ UI
- **Tint:** neutral เป็น grayscale shading mask ไม่ bake TA4 Neutral น้ำเงิน ไม่ใช่ flat white silhouette; คง facet มืด/midtone กว้าง/highlight ขอบ/core เล็ก/ช่องใส; vertex multiply คง value แต่เปลี่ยนสี่โทนอิสระไม่ได้; signature ไฟใช้ fixed TA4 Fire คง core ครีม
- **Blend:** normal เป็นหลัก · additive เฉพาะ Core Glow, Halo, Spark, Impact Highlight (TA3) · ส่ง additive เป็นไฟล์ชิ้นแยก
- **Atlas:** packing group ชุดเดียวต่อโซนต่อ tier: ground/fire/impact/neutral; UV scroll แยกนอก atlas; gutter/extrude 2 px, UV inset, no rotation pack รอบแรก, Linear/Clamp, mipmap off
- **Reuse:** asset อ้างด้วย ID ใน manifest · สกิล/อาชีพใหม่ใช้ asset เดิมได้โดยแก้แค่ข้อมูล · **signature ของ Ultimate/Boss ห้ามเป็นแค่การย้อมสีของเดิม** (TA6)

## 2. สเปกต่อหมวด
| # | หมวด | canvas L / M / H (px) | เฟรม · fps · loop | pivot · space | blend · tint · group | ใช้ซ้ำ |
|---|---|---|---|---|---|---|
| 1 | Magic Circle | 128² / 256² / 256² | 1 ภาพ + transform; Meteor ไม่หมุน footprint · ถ้ารูปเปลี่ยน 8 เฟรม 10 fps loop | กลาง; cone กลางที่ apex · ground/flat | normal · neutral · ground | open rune ไม่เลียนวงเตือน; light-pool นับแยกใน 8 components |
| 2 | Fire Ring | 128² / 256² / 256² | 8 เฟรม 15 fps loop | กลางพื้นที่ · ground (ไฟตั้งแยกชิ้นหน้า/หลัง) | normal · fixed (Fire) · fire | พื้นที่ไฟ, ตกแต่ง · ห้ามใช้แทนวงเตือน |
| 3 | Meteor / Projectile | 64×128 / 128×256 / 128×256 | 1 ภาพ + เคลื่อนที่ · ถ้าหัวเปลี่ยนรูป 8 เฟรม 15 fps loop | หัว/จุดสัมผัส · upright | normal · fixed · fire | กระสุนเวท · Meteor กับ Fire Bolt มี signature แยกกัน |
| 4 | Flame Trail | 64×128 / 64×256 / 128×256 | 8 เฟรม 15 fps loop **หรือ** strip สำหรับ UV scroll (ไฟล์แยก) | ปลายด้านหัว · upright | normal · fixed · fire (strip นอก atlas) | ต่อท้ายกระสุนทุกชนิด, เสาไฟ |
| 5 | Explosion | 128² / 256² / 512² | 8 เฟรม one-shot · Meteor/Core impact 30 fps · Explosion ทั่วไป 15 fps (คนละ ID) | จุดระเบิด · upright | normal · neutral (ทั่วไป) / fixed (signature) · impact | pilot ไม่แถม highlight เป็น component เพิ่ม |
| 6 | Flame Pillar | 64×128 / 128×256 / 128×256 | 8 เฟรม 15 fps loop + เข้า/ออกด้วย transform | กลางฐาน · upright | normal · fixed · fire | ไฟพุ่ง, ไฟตกค้าง |
| 7 | Smoke | 64² / 128² / 128² | 8 เฟรม 10 fps (loop หรือ one-shot ตาม manifest) | จุดปล่อย · upright | normal · neutral · neutral | หลัง impact, ไฟ, หิน, ฝุ่น |
| 8 | Shockwave | 128² / 256² / 256² | 1 ภาพ + สเกล/จาง · one-shot | กลาง · ground | normal (ขอบ highlight additive ได้) · neutral · ground | impact, dash, ลงพื้น |
| 9 | Glow / Spark | 32² / 64² / 64² | 1 ภาพต่อแบบ · halo ขยับด้วย transform · spark one-shot | กลาง/ปลายขีด · upright หรือ ground | additive · neutral · neutral | ทุกสกิล (อยู่ในงบ additive) |
| 10 | Ground Decal / Cracks | 128² / 256² / 256² | 1 ภาพ static + fade (TA5) | กลางรอย · ground | normal · neutral หรือ fixed · ground | ทุก impact (หมุนตาม seed ได้ ไม่หมุน hitbox) |

## 3. งบหน่วยความจำและการจองให้ Pilot (เสนอ · ไม่ใช่ผลวัด)
| ต่อเฟรม | Low | Medium | High |
|---|---|---|---|
| Meteor pilot / effect อื่น 2 ชุด / บรรยากาศ: sprites | 24 / 16+16 / 8 = 64 | 48 / 32+32 / 16 = 128 | 72 / 48+48 / 24 = 192 |
| coverage (pilot / อื่น / บรรยากาศ) | .30 / .15+.15 / .10 = .70 | .50 / .25+.25 / .10 = 1.10 | .75 / .30+.30 / .15 = 1.50 |
| additive (pilot / ที่เหลือ) | .03 / .05 | .05 / .07 | .08 / .10 |
| draw calls (pilot / ที่เหลือ) | 6 / 11 | 9 / 16 | 12 / 23 |
| atlas ของ pilot / VFX อื่น | 1 × 1024² = 4 MiB / ≤4 MiB | 2 × 1024² = 8 MiB / ≤8 MiB | 1 × 2048² = 16 MiB / ≤8 MiB |
- ยอดจองเป็น provisional ไม่รับรอง pack ลงหรือผ่านเครื่อง; คงขนาด/frames เดิมเป็นค่าตั้งต้น ไม่เพิ่มเฟรม High; pack ไม่ลงต้องลดตาม STANDARD A3 ไม่ขยายเพดานเพื่อรับภาพ
- VFX texture 8/16/24 MiB เป็นส่วนย่อย renderer รวม L/M/H 96/160/256 MiB ไม่บวกเพิ่ม; allocation ledger นับ atlas/standalone/RT/peak load จริงไม่ใช้ PNG bytes, shared allocation นับครั้งเดียวใน total
- ambient ใบไม้/ฝุ่นนับ VFX sprites/coverage/overlap/additive/draws ตามจริง; static ground/prop นับ renderer; n=200 เป็น overload ไม่ใช่ฉากผ่าน Low; gate PC≥60, iPhone/Android≥30 ทุก tier, mobile-High 60 เป็น stretch แยก; 60-second windows + p50/p95/p99/เฟรม >50/100 ms ตลอด 30 นาทีด้วย production art APPROVED; ทั้งสามเครื่อง NOT TESTED
- alpha ตกแต่งบนตัวละคร: 4 ชั้นที่เท่ากันต้องมี alpha ≤ ~0.07 ต่อชั้น จึงจะรวมไม่เกิน 0.25

## 4. Meteor Storm: component → หมวด (DES-R003 คำตอบ 5)
Meteor เป็น Ultimate, Medium/High 8 components ตลอด lifecycle ไม่ใช่ 8 ชั้นพร้อมกัน; Low ตัด ground decal + sparks เหลือ 6 คง light-pool
| Component | หมวด | Layer | หมายเหตุ |
|---|---|---|---|
| วงเวทบนพื้น | 1 Magic Circle | 1 | แยกจากเอฟเฟกต์หลัก · อยู่ตลอด action |
| อุกกาบาต | 3 Meteor | 2/4 | หลายลูก เริ่มคนละเวลา ตกตรง pulse · ระลอก 3 ใหญ่สุด |
| หางไฟ | 4 Flame Trail | 2/4 | ตัดก่อน core เมื่อเกินงบ |
| ระเบิด | 5 Explosion | 2/4 | 30 fps ตรง pulse |
| ไฟตกค้าง | 6 Flame Pillar ไม่ใช้ Fire Ring | 2/4 | [P+1,P+6) = 5 tick ≈167 ms; 8-frame/15 fps source, opacity ลดตลอด ไม่รอครบ loop ไม่มี DoT/เติมไฟ/เต้นซ้ำ/ขอบปิด; รอบสุดท้ายดับ B+24 |
| รอยพื้น | 10 Ground Decal | 1 | static + fade |
| ประกาย | 9 Glow/Spark | 4 | additive ในงบ |
| แสงกระทบสภาพแวดล้อม | 9 Glow (light-pool) | 1 | painted additive halo ไม่ใช่ dynamic relighting; คงทุก tier หนึ่ง pool เล็กต่อ pulse |
- pulse P=B+6/+12/+18 จบ B+27 damage 24/32/64 คง cooldown/resource/hitbox; head/core impact wave 1:2:3=.60:.80:1.00; meteor L=1/1/1 M=1/1/2 H=2/2/3 หนึ่งลูกหลักที่เหลือเล็กกว่า หัว wave 3 หินสามหน้าร้าวชัดทุก tier; หนักด้วยหัว/impact ไม่ใช่ white flash/ยืด hit
- peak coverage wave เป้า .45/.70/1.00 ของ reservation .30/.50/.75 ตาม tier รวมทุกชิ้นค้าง ไม่คูณงบต่อ meteor; seeded stagger launch อิสระแต่ลงตรง P; Low ลูกเดียวต่อ wave ยังเคลื่อนอิสระข้าม wave; impact area จาก pulse, hit spark เฉพาะ hit จริง
- aimed circle ศูนย์เป้าจริงรัศมี 4.5 ม.; no-aim cone ฐาน caster ทิศ facing ระยะ 4.5 ม. cosHalf .5 มุม 120°; open rune ไม่มีขอบปิด/ลาย danger, cone แตกแขนงใน sector ไม่วาดเต็มวง; full canvas cone 9×9 ม. pivot กลางที่ apex, engine mask/ตำแหน่งจาก DTO; marker ไม่วัด hit; base impact ทั้งชิ้นอยู่ใน shape ไม่พอให้ลด art/เลื่อนภายใน ไม่ขยับ hitbox
- rune [B,B+27) จางเฉพาะส่วนทับ actor ไม่หมุน footprint; P แทน meteor/trail ด้วย impact ไม่ซ้อนกัน; light-pool P ยาว 3 tick gain L/M/H=.18/.24/.30 night ×.70; decal P+3 จางถึง≤P+8; cancel ล้างทั้งหมด; overlap≤4/พิกเซล alpha ตกแต่งสะสมบน actor≤.25 ด้วย `1−Π(1−aᵢ)`; ค่า art settings ยังรอตรวจภาพจริง ถ้า residual อ่านเป็น damage field แก้ silhouette/alpha ไม่เพิ่ม damage
- หมวด 2/7/8 เป็น registered placeholders เพื่อทดสอบ reuse ไม่ต้องผลิตภาพจริงครบสิบหมวด; ห้ามเพิ่ม smoke/shockwave เป็นชิ้นที่ 9 หรือใช้แทนชิ้นใดโดยไม่มี revision ก่อน
- Fire Bolt เป็น Basic Skill 3 components ทุก tier: projectile + trail + impact; ตัด cast charge และ sparks แยกทั้งหมด ไม่ซ่อนในชิ้นอื่น; actor cast animation ยังเป็น actor

## 5. มติและสิ่งที่ยังรอ
คำตอบดีไซน์ล็อกตาม DES-R003 และ brief ทั้งสอง pilot ส่งแล้ว; OWNER-start implementation, asset APPROVED รายชิ้น, engine และคลิปเจ้าของ 16 เฟรมยังรอ; ไม่มีคลิป A/B BLOCKED แต่ตรวจ modular baseline ต่อได้; P2 ใช้ production art ที่อนุมัติ ไม่ใช้ placeholder รับ device gate
