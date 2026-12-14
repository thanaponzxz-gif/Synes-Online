# VFX_STANDARD: SYNES — Prismatic Painted VFX Standard v1.0
Status: **Team A APPROVED WITH REVISIONS** ([DES-R002](DES-R002-teamA-vfx-standard.md), revised by [DES-R003](DES-R003-teamA-vfx-system.md), revisions applied, 2026-12-12) · Generation: REBORN only
ผู้ร่าง: PM ทีม B (Claude Opus 5.5 xhigh) · ทีม A อนุมัติดีไซน์; OWNER-start implementation, asset จริงรายชิ้น, ค่าใช้จ่าย, engine ยังรอ · ห้าม commit/push/merge/deploy
ฐาน: `main` `2a615eb` · spike `reborn/spike-s01` `d09b225` · ยังไม่ commit (เจ้าของสั่ง 2026-12-12)

**ใช้เอกสารนี้อย่างไร:** แบ่งเป็น 3 กลุ่มตามที่ทีม A สั่ง
- **A. APPROVED DESIGN** = มติดีไซน์ที่ล็อกแล้วสำหรับ Pilot; เริ่ม implementation ยังรอ OWNER-start
- **B. OWNER APPROVAL REQUIRED** = ห้ามทำจนเจ้าของอนุมัติ
- **C. PROVISIONAL TECHNICAL BUDGET** = ค่าตั้งต้นของ Pilot ยังไม่ใช่ Accepted Device Limits จนกว่าจะมีผลเครื่องจริง

ขอบเขต: เฉพาะ REBORN · ไม่แก้กฎ Gen-1 ย้อนหลัง (PROJECT_SYNES §2, ADR-005, `ASSET_PIPELINE.md` ยังใช้กับ Gen-1 ตามเดิม) · ทำได้เฉพาะในขอบเขต Pilot ที่เจ้าของอนุมัติ (OAR 12)

---
## A. APPROVED DESIGN

### A1. หลักการ (DES-R002 TA1)
1. **ภาพวาดมือ 2D (hand-painted sprite) เป็นองค์ประกอบหลัก** · particle และ geometry เป็นส่วนเสริมเท่านั้น
2. **sim เป็นเจ้าของผล:** VFX อ่าน event อย่างเดียว ห้ามใช้ VFX animation ตัดสิน damage หรือ hitbox (ADR-002, C6, TA5)
3. **วงเตือนชนะทุกอย่าง** ทุก tier ทุกเฟรม ([ADR-031](DECISION_LOG.md#adr-031--reserved-visual-language-c1), C1, C4)
4. **Placeholder ทดสอบระบบได้ แต่ไม่ผ่าน Visual Gate** · ทุก VFX ต้องวัดบนเครื่องจริง ผลจาก SwiftShader/PC อย่างเดียวรับรองไม่ได้
5. รักษา ADR-002, ADR-007, ADR-031 และ C1–C6 ([ART_BIBLE](ART_BIBLE.md))

### A2. ความเชื่อมกับ ADR-031 (Reserved Visual Language)
- REBORN ใช้ไฟส้ม/แดง/เหลือง/ทองได้ วงเตือนต่างจาก VFX ด้วย**รูปทรง เส้นขอบ ลาย จังหวะ และลำดับชั้น** ไม่ใช่ด้วยสีสงวน
- ทุกข้อในมาตรฐานนี้อยู่ใต้ ADR-031: palette (A6) ใช้สีใดก็ได้ แต่ห้ามสร้างภาษาภาพของวงเตือน · ตรวจภาพสีและขาวดำทุกครั้ง (A10)
- Gen-1 ยังสงวน #FF7A1A / #FF3355 ตาม ADR-005 เดิม ไม่เปลี่ยน

### A3. องค์ประกอบสกิล (DES-R002 TA6 + ร่าง §3)
| ระดับ | components (นับตลอด lifecycle) |
|---|---|
| Normal Attack | 1–2 |
| Basic Skill | 2–3 |
| Advanced Skill | 3–5 |
| Ultimate | 5–8 |
| Boss Signature | 6–10 |
- ช่วงของสกิล: cast → travel → impact → residue/fade · ชิ้นติดพื้นอยู่ Layer 1, ชิ้นหลังตัวเรียงกับ actor ใน Layer 2, ชิ้นหน้าตัวอยู่ Layer 4 · **VFX ห้ามอยู่ Layer 5–6** ([TDD §4](TECHNICAL_DESIGN.md))
- ซ้อนพร้อมกัน≤4 ชั้นต่อพิกเซล; ลด detail→decal/field รอง→จำนวน meteor รอง/ความยาว trail; ห้ามตัด core impact ต้องเห็นหัวกระสุน footprint หลักและทุก pulse ไม่แตะวงเตือน/sim ไม่ขยายเพดานเพื่อรับภาพที่ pack ไม่ลง (DES-R003 R05)
- Signature Art ของ Ultimate และ Boss Signature ต้องมีเอกลักษณ์ **ห้ามเปลี่ยนแค่สีจากสกิลเดิม** · reuse neutral assets (sparks, smoke, impact, decals) ได้
- classification ของ skill แยกจาก quality tier: Fire Bolt = Basic Skill **3 components ทุก tier: projectile + trail + impact** ตัด cast charge และ sparks แยกทั้งหมด ไม่ซ่อนใน component อื่น; ท่าร่าย actor ยังเป็น actor
- Meteor = Ultimate 8 components: rune, meteor, trail, impact, residual flame, decal, sparks, environment light; Low ตัด decal+sparks เหลือ 6 คง light-pool; ไม่ใช่ 8 ชั้นซ้อนกัน ห้ามแถม smoke/shockwave เป็นชิ้นที่ 9 หรือใช้แทนโดยไม่มี revision

### A4. วิธีผลิต (DES-R002 TA2 ส่วนดีไซน์)
- **Pipeline (TA2, 10 ขั้น):** Team A Brief → Image Generation (GPT Image หรือเครื่องมือที่ได้รับอนุญาต) → Provenance → Asset Cleanup → Alpha/Pivot/Trim → Atlas → Animation Manifest → Integration → QA → Team A + Owner Approval
- ค่าเริ่มต้น: **ภาพเดี่ยวคุณภาพสูง + Transform Animation** (ตำแหน่ง, หมุน, สเกล, alpha, tint, UV)
- ใช้ **Flipbook** เมื่อรูปทรงต้องเปลี่ยนตามเวลา (ระเบิด เปลว ควัน)
- ห้ามคัดลอกงานศิลป์ ชื่อ หรือสไตล์เฉพาะของเกมอ้างอิง (รวมถึงใน prompt)
- นโยบาย AI production อนุมัติเฉพาะ RB-VFX-001/002 ตาม ADR-035 แล้ว ไม่ต้องขอซ้ำในขอบเขตนั้น; asset จริงยังต้อง APPROVED รายชิ้นและ implementation รอ OWNER-start (ดู B1)

### A4.1 สไตล์การลงสี
- **สไตล์การลงสีของ VFX (เจ้าของเลือก 2026-12-12: "ใช้แบบ B"):** แถบสีเรียบขอบคมแบบเดียวกับไฟบนคทาของฮีโร่ ([DES-R005](DES-R005-hero-flame-nomad.md)) · วัตถุทึบเช่นหินมีเส้นขอบเข้มบาง · เปลวไฟล้วนไม่มีเส้นขอบเข้ม · รอยพู่กันน้อยมาก · รูปทรงและ palette ตาม DES-R003/TA4 ไม่เปลี่ยน · เป็นการเลือกสไตล์ ไม่ใช่การอนุมัติไฟล์รายชิ้น (ADR-006)

### A5. Blend (DES-R002 TA3)
- **Normal blend เป็นหลัก** · additive ได้เฉพาะ **Core Glow, Halo, Spark, Impact Highlight**
- ห้าม additive ใน Layer 5–6 · ไม่มี full-screen bloom และ full-screen white flash ใน Golden Scene
- กลางคืน: ลดความเข้ม additive (ค่าทดลองอยู่ใน §C)

### A6. Master Element Palette (DES-R002 TA4: Shadow / Main / Highlight / Core)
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
- เป็นฐานการผลิต Pilot ไม่ใช่ข้อห้ามใช้สีอื่น · ทีม B ไม่ตั้ง hex เพิ่มเอง
- **Tint/reuse:** neutral source เป็น grayscale shading mask ไม่ bake TA4 Neutral น้ำเงิน ไม่ใช่ flat white silhouette; เก็บ facet มืด/midtone กว้าง/highlight ขอบ/core เล็ก/ช่องใส; vertex multiply คง value แต่เปลี่ยนสี่โทนอิสระไม่ได้ งานไฟ signature fixed TA4 Fire คง core ครีม; ทำ reuse IDs

### A7. Animation (DES-R002 TA5)
| FPS | ใช้กับ (ค่าเริ่มต้น) | tick ต่อเฟรม (sim 30 Hz) |
|---|---|---|
| 30 | Core Impact, Lightning Strike, Meteor Impact | 1 |
| 15 | Slash, Fireball, Explosion, Flame Loop, Meteor Trail, Phoenix Spirit, Ice Shatter | 2 |
| 10 | Smoke, Healing Aura, Magic Circle | 3 |
| 7.5 | Dust · Environmental Magic 7.5–10 | 4 (3) |
| – | Ground Decal: Static + Fade | – |
- เวลาของ VFX นับจาก **tick ของ event** ไม่ใช่นาฬิกา (replay ได้ภาพเดิม) · ใช้ transform และ interpolation เมื่อเหมาะสม
- Hit marker คลาดจาก tick โดนของ sim ได้ไม่เกิน **1 tick**
- Meteor P=B+6/+12/+18 จบ B+27 damage 24/32/64 ไม่แก้ cooldown/resource/hitbox; residual หมวด 6 ไม่ใช่ Fire Ring, source 8-frame/15 fps เล่นเฉพาะ [P+1,P+6)=5 tick≈167 ms opacity ลดตลอด ไม่รอ loop/ยืดเวลา ไม่มี DoT/ขอบปิด/เติมไฟ/เต้นซ้ำ; รอบท้ายดับ B+24 ถ้าอ่านเป็น damage field แก้ silhouette/alpha
- หัวหลัก/core impact wave 1:2:3=.60:.80:1.00; meteor L=1/1/1 M=1/1/2 H=2/2/3 หนึ่งลูกหลัก ที่เหลือเล็กกว่า; wave 3 หินสามหน้าร้าวทุก tier หนักด้วยหัว/impact ไม่ใช่ white flash/ยืด hit; peak coverage wave .45/.70/1.00 ของ pilot reservation .30/.50/.75 ตาม tier รวมทุกชิ้นค้าง ไม่คูณต่อ meteor
- stagger launch จาก seed แต่ทุกลูกใน wave ลง P; impact area อ่าน pulse และ target-hit spark อ่าน hit จริง; rune [B,B+27) ไม่หมุน footprint จางเฉพาะส่วนทับ actor; ที่ P แทน meteor/trail ด้วย impact ไม่ซ้อนกัน; light-pool P ยาว 3 tick gain L/M/H=.18/.24/.30 night×.70 หนึ่ง pool ต่อ pulse; decal P+3 จางจบ≤P+8; cancel ล้างทั้งหมด; ค่าเหล่านี้เป็น pilot art settings รอตรวจภาพจริง

### A8. เทคนิคการผลิตและ runtime (ร่างเดิม §4, §6, §8, §10 · TA1 รับเป็นฐาน)
- **ไฟล์:** straight RGBA PNG → cleanup คง RGB/soft alpha → PMA ครั้งเดียวใน loader; ห้าม alpha dilation ปิดรู/พื้นดำใน atlas/recenter ทีละเฟรม; full canvas/pivot ร่วมทุกเฟรมพร้อม trimOffset; ชื่อ `vfx_<ธาตุ>_<skill-or-shared>_<piece>_vNN.png` + `.provenance.json` หมวดอยู่ manifest; ลงทะเบียนตาม [ASSET_REGISTRY](ASSET_REGISTRY.md)
- **Manifest (R11):** schemaVersion, assetId/category, provenance/hash, tier, fullCanvas, trimOffset, pivotPx, frames/fps/loop/durationTicks, space/sourceProjection, allowedLayer/blend/tintMode, atlas allocation, reuse IDs, role/core/decor priority; ขนาดโลกแยกจาก canvas resolution
- **Projection (R12):** pilot ground source orthographic `sourceProjection: flat` rune/decal/light-pool engine ฉายครั้งเดียว q=.65/v=.76 foot anchor ตาม TDD; ไม่ bake ellipse; flame/head/trail/impact upright ภาพตั้งไม่บีบ q ที่ anchor ฉายจากโลก
- **Flipbook:** กริดช่องเท่ากัน ≤16 เฟรมต่อชุด · one-shot หรือ loop ที่ต่อเนียน
- **Atlas:** VFX atlas 1 ชุดต่อโซนต่อ tier หน้า Low≤1024² M/H≤2048²; mipmaps off, Linear/ClampToEdge, gutter/extrude 2 px + UV inset, no rotation pack รอบแรก; คงขนาด/frames ตั้งต้น ไม่เพิ่มเฟรม High; หมวด 2/7/8 registered placeholders เพื่อ reuse ไม่ต้องผลิตภาพจริงครบสิบหมวด
- **Batching:** รวมเฉพาะชิ้นติดกันที่ไม่เปลี่ยน alpha compositing/depth; Layer 2 ใช้ tuple actor เดิม; runtime ปฏิเสธ VFX Layer 5–6 แม้ preset นำเข้า; tint vertex และ shader/filter แยกนับตามการวาดจริง
- **UV scroll/dissolve:** texture ที่ต้อง wrap เป็นไฟล์แยกนอก atlas · แต่ละชั้นแตก batch · Low พร้อมกันได้ไม่เกิน 2 ชั้น · ถ้า flipbook ถูกกว่าให้ใช้ flipbook · วิธีทำขึ้นกับ engine ต้องวัดใน spike
- **Object pooling:** prewarm hard cap ตาม tier สำรอง core impact แยกจากของตกแต่ง; ไม่ new object/texture ใน frame loop; ถึงเพดานตัดตาม A3 ไม่ตัดวงเตือน/core impact; active records/seed/age อยู่นอก adapter restore สร้างภาพ active และวงเตือนก่อนเปิด input ไม่ยิง event/เสียงซ้ำ
- **Baseline:** sprite + flipbook + material/shader slot; normal/add, 8-frame fire flipbook, local impact/painted light-pool ใน T3 ไม่มี full-screen pass; T6 ทดลอง UV scroll/shader เล็กหลัง baseline พร้อม flipbook fallback; distortion ปิดทุก tier ใน pilot ไม่ขวาง gate
- **ลดเมื่อเครื่องร้อน** (p95 >34 ms นาน 10 วิ): FX ตกแต่ง → DPR → บรรยากาศ · ห้ามลด sim, วงเตือน และมอนฝั่งกติกา ([report §10](REBORN-001-002-REPORT.md))

### A9. แยก VFX ออกจาก hitbox (ล็อก C6 + TA5)
- sim ตัดสินการโดนและดาเมจ · VFX อ่าน event (ตำแหน่ง, รูปทรง/รัศมี, ทิศ, tick) · ห้ามแก้ sim/hitbox เพื่อแก้ภาพ
- รูปทรงหลักของท่าที่ทำดาเมจต้องอยู่ในพื้นที่โดนจริง · ส่วนที่เกินเป็นชั้นตกแต่งตามงบ alpha (มาจาก DES-045 §6)
- ประกายโดนขึ้นเฉพาะจุดที่โดนจริง (มาจาก REVIEW Gen-1 r2 B5)
- Meteor rune แยก component: aimed circle ศูนย์เป้าจริงรัศมี 4.5 ม.; no-aim cone ฐาน caster ทิศ facing ระยะ 4.5 ม. cosHalf .5=120°; open rune ไม่มีขอบปิด/ลาย danger, cone แตกแขนงใน sector ไม่วาดเต็มวง; full canvas 9×9 ม. pivot กลางที่ apex engine mask/ตำแหน่งจาก DTO ไม่ใช้ marker วัด hit; impact base ทั้งชิ้นอยู่ใน shape ไม่พอให้ลด art/เลื่อนภายใน ไม่ขยับ hitbox

### A10. ความชัดของวงเตือนและสกิล (ล็อก C1, C4, ADR-031 + QA corrections)
- วงเตือนวาด Layer 5 บนสุด ไม่ถูก mask/grade · มี HUD echo Layer 6 · **หาย 0 เฟรม**
- VFX ฝ่ายผู้เล่นห้ามใช้ขอบ ลาย หรือจังหวะเร่งของวงเตือน · **ห้ามบดบังท่า windup** (หัว เท้า อาวุธของตัวที่กำลังง้าง) · แกนโดนของสกิลตัวเองต้องมองเห็น

---
## B. OWNER APPROVAL REQUIRED
| # | เรื่อง | สถานะ |
|---|---|---|
| B1 | **นโยบายใช้ภาพ AI เป็น production asset ของ REBORN** (TA2) | **อนุมัติเฉพาะ Pilot RB-VFX-001/002** (OAR 13, เจ้าของ 2026-12-12) · [ADR-035](DECISION_LOG.md) · สกิลอื่นยังไม่อนุมัติ |
| B2 | asset VFX จริงทุกชิ้น (APPROVED ก่อนใช้, ADR-006) | รอ asset จาก brief ทีม A |
| B3 | dependency ใหม่ / ค่าใช้จ่าย / เครื่องมือเสียเงิน | OAR 8 HOLD · มาตรฐานนี้ไม่ต้องการ dependency ใหม่ |
| B4 | engine ขั้นสุดท้าย | OAR 9 HOLD (S01 เป็น discovery เท่านั้น) |
| B5 | ขยายไปผลิตทุกสกิล | ห้ามก่อนผ่าน Pilot Gate (RB-VFX-001/002) |

---
## C. PROVISIONAL TECHNICAL BUDGET (DES-R002 TA7 · ไม่ใช่ Accepted Device Limits)
| ค่า (ต่อเฟรม) | Low | Medium | High |
|---|---|---|---|
| VFX sprites | 64 | 128 | 192 |
| VFX coverage (พื้นที่ quad ÷ จอ) | 0.70 | 1.10 | 1.50 |
| Ultimate coverage (ต่อครั้ง) | 0.35 | 0.55 | 0.80 |
| Additive coverage | 0.08 | 0.12 | 0.18 |
| VFX overlap ต่อพิกเซล | ≤4 | ≤4 | ≤4 |
| Decorative cumulative alpha บน actor | ≤0.25 | ≤0.25 | ≤0.25 |
| VFX texture memory | 8 MiB | 16 MiB | 24 MiB |
| VFX draw calls | 17 | 25 | 35 |
| Night additive intensity | 70% ของกลางวัน (ทุก tier) | | |
- **วิธีนับ (R14–R15):** rotated/clipped quad รวมส่วนใสเป็น coverage budget; texture alpha/actor silhouette ตรวจ alpha จริง overlap และภาพเสี่ยงแยก; cumulative alpha=`1−Π(1−aᵢ)`; ambient particles ใบไม้/ฝุ่นนับ VFX sprites/coverage/overlap/additive/draws ตามจริงแม้ชื่อ environment; static ground/prop นับ renderer; n=200 เป็น overload ไม่ใช่ฉากผ่าน Low
- **Texture ledger:** allocation จริง atlas/standalone/RT และ peak load ไม่ใช้ PNG bytes; VFX 8/16/24 MiB เป็นส่วนย่อย renderer รวม 96/160/256 MiB ไม่บวกเพิ่ม; shared allocation นับครั้งเดียวใน total; รายงาน total renderer/VFX attribution แยก batch ปนใช้ marginal delta พร้อมข้อจำกัด ไม่อ้าง VFX-only draws ตรงตัว; ทุกงบ provisional ยอดจอง SPEC ไม่รับรอง pack ลง/ผ่านเครื่อง
- **FPS gate (DES-R003 แทน QA12):** PC≥60, iPhone/Android≥30 ทุก tier รวม PC-Low 60/mobile-High 30; mobile-High 60 เป็น stretch แยก ไม่ใช่ gate; 60-second windows + p50/p95/p99/เฟรม >50/100 ms ตลอด 30 นาทีด้วย production art APPROVED ห้ามใช้เฉลี่ยสั้นแทน sustained; PC/iPhone/Android NOT TESTED
- **R16:** timing ปิด heatmap/readback/grid metrics; budget/capture แยกที่ seed/tick/กล้องเดียวกันพร้อม A/B instrumentation overhead; rAF pacing ไม่ใช่ GPU time; restart 5, zone transition 10, context loss/restore เทียบ baseline resources; ไม่สรุปเหตุ Three texture ค้างจาก loadZone/default textures จนหลักฐานครบ
- **เครื่องมือวัด:** S01 instrumentation (R3-V00 ใน [Task Registry](TASK_REGISTRY.md)) รายงาน draws, sprites, coverage, additive, ult, overlap heatmap, alpha บน actor และ lifecycle ทุก 60 วิ

---
## D. เกณฑ์รับ VFX 1 ชิ้น (รวม QA corrections 1–12 ของ DES-R002)
1. มีบรีฟทีม A + provenance + สิทธิ์ครบ + ลงทะเบียน · asset จริงได้ APPROVED จากเจ้าของ
2. อยู่ใน atlas ของ tier, pivot/trim ถูก, PMA ไม่ซ้ำ (ขอบไม่ดำและไม่เป็นเส้นสว่าง)
3. ชั้นและ blend ตาม A3/A5 · ไม่อยู่ Layer 5–6 · components ตามระดับ A3
4. flipbook fps ตาม A7 · hit marker ตรง tick ±1 · footprint ภาพตรงรูปทรง sim (QA 5)
5. **Layer 5 isolation:** จับที่ tick และกล้องเดียวกันแบบเปิด/ปิด VFX พิกเซล Layer 5 ต้องตรงกัน (QA 1)
6. ภาพรวมสุดท้ายผ่านทั้งภาพสีและขาวดำ · วงเตือนหาย 0 เฟรม · ไม่บดบัง windup (QA 2–4)
7. alpha สะสมบน actor ≤ งบ · overdraw heatmap ≤4 (QA 6–7)
8. pool และ resource กลับเท่า baseline หลัง restart 5 รอบ, chunk transition 10 รอบ และ context restore (QA 8–9)
9. งบ C ผ่านในฉากหนัก: มอน 15 ตัว + VFX หลัก 3 ชุด รวมอัลติ 1 ชุด + วงเตือนบอสทับ
10. PC≥60, iPhone/Android≥30 ทุก tier แยกเครื่อง sustained 30 นาทีด้วย production art APPROVED; mobile-High 60 เป็น stretch แยก; รายงาน 60-second windows + p50/p95/p99/เฟรม >50/100 ms ตาม C (DES-R003 R14)
11. ทีม A ตรวจภาพในเกม · placeholder ไม่นับผ่าน Visual Gate

---
## E. ความสอดคล้องกับเอกสารอื่น (PM ตรวจ 2026-12-12)
| เอกสาร | ผล |
|---|---|
| [ART_BIBLE](ART_BIBLE.md) C1/C4/C5/C6 | สอดคล้อง · C4 alpha 0.25 = A10/C (นับแบบสะสม) · C5 ธาตุ → A6 ให้ hex แล้ว · เพิ่มลิงก์มาที่นี่ |
| [TECHNICAL_DESIGN](TECHNICAL_DESIGN.md) §4 Layer 0–6 | สอดคล้อง · Layer 4 ได้ day/night grade → additive กลางคืน 70% (A5) · Layer 5 ไม่ถูก grade |
| TECHNICAL_DESIGN §6 metrics | เพิ่มค่าของ VFX (C) เป็นรายการวัด · ไม่เปลี่ยนสัญญา adapter |
| [QA_STANDARDS](QA_STANDARDS.md) | สอดคล้อง · "งบยังไม่ใช่ accepted limits" ตรงกับ C · เพิ่ม D เป็นเกณฑ์ VFX |
| QA_STANDARDS Performance Gate + TDD §6 ภาระต่อเนื่อง | DES-R003 ตอบแล้ว ใช้ตามอุปกรณ์ทุก tier ตาม C; Probe/REGISTRY ต้องใช้เกณฑ์เดียวกัน การแก้โค้ด Probe ยังรอ OWNER-start |
| report §9.3 | ถูกแทนด้วย TA3/TA7: additive ขยายเป็น 4 ชนิด · "particle" เปลี่ยนเป็น "VFX sprites" |
| Gen-1 (`ASSET_PIPELINE.md` §2, ADR-005, DES-045) | ไม่แก้ · DES-045/REVIEW r2 ใช้เป็นที่มาของบางข้อ (ระบุไว้แล้ว) |
