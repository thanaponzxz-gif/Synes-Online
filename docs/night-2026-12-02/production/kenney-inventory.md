# Kenney: ตรวจไฟล์จริง + ปรึกษาทีม + แปลงเป็นงานผลิต · 2026-12-02 (PM · Opus 5.5)

> คำสั่งเจ้าของ: "KENNEY ASSET UTILIZATION & PREMIUM VFX PRODUCTION" (P0) · ตรวจไฟล์จริงก่อน ห้ามดาวน์โหลดซ้ำ
> ไม่ได้ดาวน์โหลดอะไรเพิ่ม · ไม่ได้ลบไฟล์ใด · ไฟล์ใน Downloads ยังอยู่ที่เดิม (คัดลอกไปคลังเท่านั้น)

## 1. ข้อเท็จจริง: ไฟล์ Kenney ที่มีจริงในเครื่อง
ค้นใน Downloads, Desktop, Documents และ `C:/SYNES_ASSETS` (ลึก 4 ชั้น, ชื่อ `*kenney*`, `*game assets*`)

| ชุด | ที่อยู่ | SHA256 | license | สถานะ |
|---|---|---|---|---|
| **Particle Pack 1.1** | `Downloads/kenney_particle-pack.zip` (15,001,764 B, 2026-12-02 04:28) → คัดลอกไป `C:/SYNES_ASSETS/kenney_particle-pack.zip` · แตกที่ `C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/src` | `b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958` | CC0 1.0 (`License.txt` ในชุด, คัดลอกไว้ที่ `ASSET_LIBRARY/Licenses/Kenney/kenney_particle-pack__LICENSE.txt`) | **ไม่ใช่ของใหม่:** SHA เดียวกับชุดที่วิจัยไปแล้ว 2026-11-29 (REQ-016, `docs/qa/vfx-research-2026-11-29.md`, แถวใน `docs/ASSETS.md`) |
| Nature Kit | `C:/SYNES_ASSETS/kenney_nature-kit.zip` | (ลงทะเบียนแล้ว) | CC0 | มีอยู่แล้ว ใช้ในคลังทดลอง v01/v02 |
| "Kenney Game Assets" (ชุดรวม) | **ไม่พบไฟล์** | – | – | ดู Approval Board B6 |

**ประเภทที่ไม่พบไฟล์ Kenney เลย:** เสียง (SFX), UI, ไอคอน, ฟอนต์, โมเดล 3D ชุดใหม่, ของประกอบชุดใหม่, sprite sheet แบบหลายเฟรม, gradient
→ งานเสียงและ UI ในคืนนี้จึงใช้ของต้นฉบับของโปรเจค (เสียงสังเคราะห์, UI วาดด้วยโค้ด) ไม่ใช้ Kenney

## 2. Particle Pack: สิ่งที่อยู่ในชุด (วัดจากไฟล์)
- PNG 192 ไฟล์ ขนาด 512×512 ทั้งหมด = 96 แบบพื้นโปร่ง + 96 แบบพื้นดำ (แต่ละชุดมี 80 แบบหลัก + 16 แบบหมุน 90°) + `Preview.png` + ตัวอย่าง Unity (ไม่ได้แตก)
- **ขาวดำทั้งหมด** (ความอิ่มสีสูงสุด 0.175) → ย้อมสีด้วย `material.color` ได้ · **พิกเซลสีสงวน (ส้ม #FF7A1A / แดง #FF3355 ±15°) = 0 ทุกไฟล์**
- ไฟล์ซ้ำทุก byte: **0** (คู่พื้นดำ/พื้นโปร่งเป็นรูปเดียวกันแต่คนละไฟล์ บันทึกเป็น `variantTwin`)
- จำนวนต่อชุด (พื้นโปร่ง): trail 14 · smoke 10 · fire 10 · burst 10 · spark (สายฟ้า) 9 · star 9 · ring 5 · magic 5 · slash 5 · glow 4 · pattern 4 · dust 3 · decal 3 · vortex 3 · shape 2
- Contact sheet: [`kenney/contact_sheet_transparent.jpg`](kenney/contact_sheet_transparent.jpg) · Manifest ค้นได้: [`kenney/manifest.csv`](kenney/manifest.csv) (ฉบับเต็มพร้อม SHA/bbox/coverage: `C:/SYNES_ASSETS/_work/kenney_particle_2026-12-02/out/manifest.json`)
- ช่องในตาราง: id, ประเภท, การใช้ที่แนะนำ, แบบ (โปร่ง/ดำ), หมุน, ขนาด, ชนิด PNG, byte, สัดส่วนพื้นที่ที่มีภาพ, ความอิ่มสี, พิกเซลสีสงวน, ไฟล์ซ้ำ, path · license และที่มาอยู่ใน JSON

## 3. ของที่โปรเจคมีอยู่แล้ว (ต้องใช้ต่อ ไม่สร้างใหม่)
- `tools/exp/vfx-research/` หน้าทดลอง VFX หลายชั้น 3 รูปแบบ + รูปแบบ 4 ใช้ Kenney 14 จาก 80 แบบ (อ่านไฟล์จากเครื่อง PNG ไม่อยู่ใน repo) · คลิป/ภาพ `docs/qa/vfx-research/`
- **REQ-016 (เลือกรูปแบบประกอบชั้น) ยังรอทีม A ตอบ** → ทุก prototype คืนนี้เป็น "ตัวเลือกให้ทีม A" ไม่ใช่สไตล์ที่ตัดสินแล้ว
- โค้ด VFX ของเกม: `src/render/fx.ts`, `vfx.ts`, `vfxskill.ts`, `skillfx.ts`, `vfxstyle.ts`, `src/seyrin/ninjaFx*.ts`
- ข้อจำกัดในโค้ด/ดีไซน์: `vfxstyle.ts` ใช้สีโทนเย็นเท่านั้น เลี่ยงช่วง hue 320°–50° (รวมทอง) · DES-007 §3.4 VFX ผู้เล่น ≤ +5 draw calls (Medium) / +3 (Low)

## 4. ปรึกษาทีม (PM สรุปรวมตามบทบาท ไม่ได้แยก agent ต่อบทบาท เพราะมีชุดใหม่เพียงชุดเดียวและซ้ำกับที่วิจัยแล้ว)
| บทบาท | ใช้ Kenney ทำอะไร | ความเสี่ยง / เงื่อนไข | แปลงเป็นงาน |
|---|---|---|---|
| VFX Specialist | slash/scratch = ใบดาบ, trace = แสงลาก/แสงตก, circle = วงช็อกเวฟ, star/magic = ดาวคริต/วงกลุ่มดาว, twirl = กระแสวน, smoke/dirt = จางหาย | ใช้เป็นวัตถุดิบหลายชั้น ไม่ใช้ภาพเดี่ยว | P-AB (a)–(d) |
| Technical Artist | atlas ขาวดำ 1 แผ่น ≤ 1024² จาก ≤ 16 ภาพ (ย่อเหลือ 128–256 px) | ห้ามคัดลอกทั้ง 192 ไฟล์เข้า repo | P-AB ข้อ 1 |
| Combat Designer | ตีปกติ 3 จังหวะต้องต่างกัน, finisher/สกิล/AOE/อัลติแยกกันออก | ห้ามแตะ hitbox/ดาเมจ/คูลดาวน์/ระยะ/จำนวนครั้งโดน | P-AB (a)–(c) |
| Animation Specialist | จังหวะ VFX ผูกกับคลิปเดิม (Combat Feel V2) | คลิปใหม่ของ CX-C ยังไม่ผ่านตรวจ จึงยังไม่ผูก | หลัง CX-C + QA |
| Rendering Engineer | additive (พื้นดำ) สำหรับแสง, alpha (พื้นโปร่ง) สำหรับควัน/ฝุ่น | overdraw บนมือถือจากแผ่นใหญ่ซ้อนกัน | P-AB ข้อ 6 |
| Sound Designer | **ไม่มีเสียง Kenney ในเครื่อง** · Ovani ยังไม่ยืนยัน license · Vefects แจกต่อแยกไฟล์ไม่ได้ | ใช้เสียงสังเคราะห์ต้นฉบับ ผูกกับช่วงของ timeline | W2-F |
| UI Engineer | ไม่มี UI Kenney · `symbol_01` (หัวใจ) ใช้เป็นเอฟเฟกต์ฟื้นพลังได้ | ห้ามเปลี่ยน HUD จริงโดยไม่มีเจ้าของอนุมัติ | W2-J (P2) |
| Performance Engineer | วัด calls/อนุภาค/tris/fill/หน่วยความจำ texture ต่อระดับ L/M/H | ห้ามขยับเพดาน · PC/SwiftShader ไม่ใช่ผลมือถือ | QA-AB |
| Independent QA | ตรวจภาพก่อน/หลัง, สีสงวน, วงเตือนบอสไม่ถูกบัง, ไม่มีแฟลชเต็มจอ | QA ต้องไม่ใช่ผู้ทำ (Sonnet) | QA-AB |
| HR Agent | ใช้ของที่มีก่อน: Kenney particle + โค้ด VFX เดิม + หน้า vfx-research · ไม่มีงานที่ต้องหาไฟล์ใหม่ | คิวเสียง/UI ใช้ของต้นฉบับ | อัปเดต `QUEUE.md` |

## 5. ที่ทำแล้วคืนนี้
- ส่งข้อมูลให้สาย P-AB (VFX) ที่กำลังทำงาน: path ของ Kenney + manifest + contact sheet, กฎย้อมสี, atlas, ไลบรารี VFX 14 ชนิด, มาตรฐาน timeline 7 ช่วง, ลำดับงาน (ตีปกติ V2 → สกิล 1/2/3 + อัลติ → Meteor Storm 3 แบบ A Prismatic Meteor Rain / B Crystal Starfall / C Arcane Storm → Signature Ultimate), ภาพอ้างอิง, เพดาน L/M/H, หลักฐานที่ต้องส่ง และให้ต่อยอด REQ-016 กับหน้า vfx-research ที่มีอยู่
- ภาพอ้างอิง VFX 20 ภาพจากแชตของเจ้าของ เก็บที่ `C:/SYNES_ASSETS/reference/vfx-mood-2026-12-02/` (เป็นงานของบุคคลอื่น ใช้เป็นแรงบันดาลใจเท่านั้น ไม่ commit)

## 6. ยังไม่ทราบ
- เจ้าของตั้งใจโหลด "Kenney Game Assets" ชุดรวมหรือไม่ (บนเครื่องมีแค่ Particle Pack ซึ่งเป็นไฟล์เดิม)
- ประสิทธิภาพของ texture ชุดนี้บนมือถือจริง: **Android / iPhone ยังไม่ได้ทดสอบ**
