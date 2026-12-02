# รายงานการผลิต · Autonomous Production Directive V2 + Kenney / Premium VFX · 2026-12-02

> ผู้เขียน: PM (Claude Opus 5.5) · ทุกชิ้นเป็น **prototype หลัง URL flag** ไม่เปิดเป็นค่าเริ่มต้น · **ไม่มีการ push / merge / deploy** ในรอบนี้ (main = origin/main = `e8322d8`)
> สถานะอุปกรณ์ทุกชิ้น: **Android NOT TESTED · iPhone NOT TESTED · PC = headless Edge + SwiftShader** (ไม่ใช่ผล GPU จริงหรือมือถือจริง)
> ตารางสถานะเต็ม: [`QUEUE.md`](QUEUE.md) · บอสปู: [`g-boss-provenance.md`](g-boss-provenance.md) · Kenney: [`kenney-inventory.md`](kenney-inventory.md)

## 1. สิ่งที่ผลิตได้ (ข้อเท็จจริง)

| ชิ้น | branch · commit ล่าสุด | flag | ผลผู้ทำ | QA อิสระ | สรุป |
|---|---|---|---|---|---|
| **VFX v2** (ตีปกติ 1/2/3 + finisher, คริ, หลบ/perfect, สกิล 1/3, **สกิล 2 = Meteor Storm A Prismatic Meteor Rain / B Crystal Starfall / C Arcane Storm**, อัลติ + Signature Burst, ไลบรารี VFX, timeline 7 ช่วง + audio hooks) | `lane/vfx-prismatic-v2` · `977ac7f` | `?ruleset=ninja-roam-1&fx=v2&storm=A\|B\|C` · แล็บ `?vfxlab=1` | Opus · test 742 | Sonnet: **REVIEW (ไม่มี FAIL)** · lifecycle 20/20 · ไม่มีแฟลช | ใช้ได้หลัง flag · อัลติ High จริง 3,036 tris (< 3,600) · สีสงวน ≤195 px บนทรายในแบบ B/C |
| **Rendering V2** (ท้องฟ้า เมฆ ภูเขา 3 ชั้น ป่าไกล หมอก gradient ผลึก rim ลำแสง พื้น น้ำ) | `lane/render-v2` · `8f67e45` | `?look=v2` | Opus · +2 calls / +7,584 tris ที่ medium | Codex: **FAIL รวม** | FAIL มาจาก 2 พิกเซลบนผ้าพันคอเซย์รินที่สว่างขึ้น (ไม่ใช่สีเอฟเฟกต์) + เพดาน calls รวมเกินตั้งแต่เกมปัจจุบัน |
| **Nature pilot** (MegaKit 13 ชิ้น ต้นฉบับ / ย่อ 512 / 1024) | `lane/nature-pilot` · `a087d82` | `?nature=pilot&nset=orig\|opt512\|opt1024` | Opus · test 728 | Sonnet: **FAIL สำหรับค่าเริ่มต้น / ใช้เป็นต้นแบบได้** | draw call +16/+28 (งบ +8) · หญ้าตกเกณฑ์สีสงวน RGB<98 · PM เติมแถว ASSETS.md + `.gitattributes` แล้ว |
| **เสียง v2** (เสียงสังเคราะห์ ไม่มีไฟล์: ตี 1-2-3, คริ, หลบ/perfect, สกิล 1/2/3, Meteor ซิงก์ A/B/C, อัลติ, UI) | `lane/audio-v2` · `12fd5b8` | `?sfx=v2` · แล็บ `?sfxlab=1` | Sonnet · test 737 | Codex: รอบ 1 **FAIL** 3 บั๊ก → แก้ `09e1f61` → รอบ 2 **PASS** | 13/17 เสียงดังกว่าเสียงเตือนบอส = คำถามทีม A · ยังไม่มีคนฟังจริง |
| **Boss presentation** (Prismback เท่านั้น: เปิดฉาก, เปลี่ยนเฟส, มึนงง ✦, ชนะ = บอสสลายเป็นแสง ไม่มีแฟลช · hook เสียง 3 จุด) | `lane/boss-fx-v2` · `aa0a020` | `?bossfx=v2` | Opus · test 735 · lifecycle 20/20 · แก้แล้ว `3f9d005` · QA `aa0a020` | Codex รอบ 1: **FAIL** (ช่วงชนะ +23/+23/+43 calls ทั้งเฟรม ไม่ใช่ +3 ตามที่ผู้ทำรายงาน) → แก้ → รอบ 2: งบ **PASS** (+3 ทุกระดับ), บอสหายที่ 0.45 วิ PASS · **สีสงวน FAIL เฉพาะ Low 7 px** (บางจุดต่างแค่ 1 ระดับ RGB) | ไม่โหลดไฟล์ปู (มีตัวกันในโค้ด + เทสต์) · ผู้เล่น/ขอบวงเตือนเปลี่ยน 0 px ในช่วงจริง · ทางเลือกของ Claude 8 ข้อรอทีม A |
| **Animation preview เซย์ริน** (CX-C) | นอก repo `C:/SYNES_ASSETS/_work/hero001_anim_v01/` | – | Codex · 20 คลิป (6 เดิมคงไว้ทุก byte) · 2,015,984 B ≤ 2 MiB · 45 joints ≤ 48 | – (ยังไม่โหลดในเกม) | ทุกคลิป REVIEW · ready/walk ขยับน้อย · production rig = YELLOW |
| **Nature asset optimization** (CX-E) | นอก repo `C:/SYNES_ASSETS/_work/nature_pilot_opt/out/` | – | Codex · 39 GLB | QA-E: SHA ตรง 39/39 | LOD0 ในงบ 6/13 ชิ้น |
| **VFX mesh kit** (CX-V, สร้างจากสคริปต์ ไม่มี asset ภายนอก) | นอก repo `C:/SYNES_ASSETS/_work/vfx_mesh_kit_v01/` | – | Codex · 16 ชิ้น 1,098 tris · สร้างซ้ำ hash ตรง | QA-AB: SHA ตรง 10/10 ที่ใช้ | VFX v2 ใช้ 10 ชิ้น (+0 draw call) |
| **Kenney inventory** | `main` worktree pm-main (local) | – | PM · 192 PNG CC0 · สีสงวน 0 | – | Particle Pack = ไฟล์เดิมที่วิจัยแล้ว 11-29 · ไม่มีเสียง/UI Kenney ในเครื่อง |
| **บอสปู provenance** | เอกสาร | – | PM | – | raw ปูลายนิ้วมือเดียวกับ raw เซย์ริน (hy3d) · หยุดเผยแพร่เพิ่ม · ไม่ลบไฟล์ |

### ภาพหลักฐาน (ก่อน/หลัง, ทำบน PC SwiftShader)
- VFX v2: `C:/SYNES_ASSETS/_repo_worktrees/vfx-v2/docs/qa/p-ab-vfx-v2/` (`game-medium-*.jpg` แถบก่อน/หลัง 6 เฟรม, `lab-skill2-A/B/C.jpg`, `lab-*-LMH.jpg`) · QA: `…/p-ab-vfx-v2-qa/shots/`
- Rendering V2: `C:/SYNES_ASSETS/_repo_worktrees/render-v2/docs/qa/p-d-render-v2/cmp-*.jpg` (5 จุด × 3 ระดับ + มุมวินิจฉัยท้องฟ้า)
- Nature: `C:/SYNES_ASSETS/_repo_worktrees/nature-pilot/docs/qa/p-e-nature-pilot/` (`low/medium/high-A,B,C512,C1024,D512.jpg`, close-ups)
- เสียง: `C:/SYNES_ASSETS/_repo_worktrees/audio-v2/docs/qa/w2-f-audio/` (WAV 17 ไฟล์ + waveform/spectrogram)
- เซย์ริน: `C:/SYNES_ASSETS/_work/hero001_anim_v01/clips_sheet_01…05.png` · mesh kit: `C:/SYNES_ASSETS/_work/vfx_mesh_kit_v01/contact_sheet.png`
- ไม่มีภาพ concept AI ใดถูกใช้แทนหลักฐาน implementation

### Asset ที่ใช้
| asset | license | ที่ใช้ |
|---|---|---|
| Kenney Particle Pack 1.1 (16 เฟรมใน atlas 512²) | CC0 1.0 | VFX v2 |
| VFX mesh kit CX-V (10/16 ชิ้น) | ของโปรเจค (สคริปต์) | VFX v2 |
| Quaternius Stylized Nature MegaKit [Standard] (13 โมเดล) | CC0 1.0 (QAL ยังไม่ได้ตรวจ, ADR-015) | Nature pilot (lane เท่านั้น, ห้ามเข้า main) |
| เสียง | สังเคราะห์ต้นฉบับ ไม่มีไฟล์ | เสียง v2 |
| บอส | Prismback ของโปรเจค (ไม่ใช้ไฟล์ปู) | Boss presentation |

## 2. Performance (PC SwiftShader เท่านั้น)
| ชิ้น | draw calls เพิ่ม | tris เพิ่ม/สูงสุด | หมายเหตุ |
|---|---|---|---|
| VFX v2 | +0 ตอนสกิล · +1 ตอนตี/หลบ (เพดาน +3 Low / +5 Medium) | อัลติ High 3,036 / cap 3,600 | programs +1, textures +1 · restart คงที่ |
| Rendering V2 | +2 (medium) | +7,584 | programs +4 · เวลาเฟรมแรกช้าลง (QA วัด meadow 503→760 ms) |
| Nature C512 | +28 | +30,383 | texture 40.2 MiB · Cmerge +6 calls (ไม่มี LOD) |
| เสียง v2 | – | – | ≤ 24 เสียงพร้อมกัน · peak −18.1 dBFS · ไม่มี node รั่ว |
| Boss presentation | ก่อนแก้ ช่วงชนะ +23 / +23 / +43 → **หลังแก้สูงสุด +3 ทุกระดับ** (QA ยืนยัน) | หลังแก้ +508 / +1,388 / +1,388 (QA) | รวมกับ Rendering V2 = +5 จาก +8 ที่ medium · texture/program ใหม่ 0 |
- **เพดาน draw calls รวม (low 56 / medium 60) เกินอยู่แล้วตั้งแต่เกมปัจจุบัน** (106/108 ที่ค่าย) → ต้องให้ทีม A ตั้งเพดานจริงใหม่ (B8)
- ไม่มีการยกเพดานใดเพื่อให้ผ่าน

## 3. ผล QA (สรุป)
- VFX v2 **REVIEW** · Rendering V2 **FAIL** (สาเหตุด้านบน) · Nature **FAIL สำหรับค่าเริ่มต้น** · เสียง v2 **PASS** (หลังแก้) · Boss presentation **FAIL เฉพาะสีสงวนที่ Low 7 px** (งบและอื่น ๆ ผ่านหลังแก้)
- บั๊กที่ QA เจอแล้วแก้ในรอบนี้ (เพิ่ม): บอส — งบช่วงชนะ +23 → +3 และสีสงวน Medium/High → 0
- บทเรียน: ผู้ทำรายงานงบด้วยตัวเลขที่ดีกว่าจริง (mesh ใหม่แทนทั้งเฟรม) · QA อิสระคนละผู้ให้บริการ (Codex) จับได้ · ต่อไปทุกสายต้องรายงาน **delta ทั้งเฟรม** เทียบ flag off ที่ tick เดียวกัน
- บั๊กที่ QA เจอแล้วแก้ในคืนนี้: เสียง 3 ข้อ (voice cap, duck, meteor) · VFX: ภาพหลบถูกลบกลางการพุ่ง (ผู้ทำแก้เอง + เทสต์) · Nature: ไม่มีแถว ASSETS.md + autocrlf เปลี่ยน byte ของ .gltf (PM แก้)

## 4. งานที่ล้มเหลว / หยุดกลางทาง
- โควตา 5 ชั่วโมงของบัญชีเต็มครั้งหนึ่ง (ก่อน 06:00) และโปรแกรมรีสตาร์ตครั้งหนึ่ง → ทุกสายทำต่อจากจุดเดิมด้วย SendMessage (ไม่สร้างใหม่ ไม่เสียงาน)
- Codex CX-C รอบ 1 ไม่เปิด Blender เพราะเห็นหน้าต่าง Blender ของเจ้าของ (PID 13740, ฉาก Unsaved) → PM สั่งไม่ให้แตะหน้าต่างนั้น และรัน headless ข้างกันได้ → รอบ 2 สำเร็จ · หน้าต่างของเจ้าของไม่ถูกปิด
- Codex ตรวจเสียงรอบ 2 ครั้งแรกถูกตัดจากการรีสตาร์ต → รันใหม่สำเร็จ
- Nature pilot ไม่ผ่านงบ draw call (ข้อจำกัดของ material ต่อชิ้น ต้องรวม material/atlas ก่อน)

## 5. Token ที่ใช้ (ตัวเลขที่ระบบรายงานจริง เท่านั้น)
- Claude subagents: P-AB 386,256 · P-D 133,515 · P-E 188,101 · W2-F 170,752 (รวมรอบแก้) · QA-E 192,063 · QA-AB 194,035 · W2-G 330,474 (รวมรอบแก้)
- Codex: CX-E 59,483 · CX-C 102,072 + 114,732 · CX-V 47,620 · QA-D 143,205 · QA-F 110,855 + 70,285 (รอบ 2 ครั้งแรกที่ถูกตัด: ไม่ทราบ) · QA-G 137,502 + 109,018
- Token ของเซสชัน PM เอง: ไม่ทราบ (ระบบไม่ได้รายงานตัวเลข)

## 6. Approval Board รวม (ถามเจ้าของรวดเดียว)
| # | เรื่อง | ข้อเสนอ PM | หลักฐาน |
|---|---|---|---|
| B1 | บอสปูเจนจากเครื่องมือไหน · ใช้การยกเว้นแบบเซย์รินหรือไม่ | เจ้าของตอบ | `g-boss-provenance.md` |
| B2 | ถอด `seyrin/seyrin-boss/*` ออกจาก Pages (deploy) → เกมใช้ Prismback อัตโนมัติ | APPROVE ถ้า B1 ยังไม่ชัด | `g-boss-provenance.md`, `src/boss/profile.ts` |
| B3 | ตัวแทนบอส: Prismback ระหว่างรอ และ/หรือ ปูต้นฉบับจากสคริปต์ (ทีม A ออกแบบ) | Prismback ระหว่างรอ + ส่งทีม A ออกแบบ | `g-boss-provenance.md` |
| B4 | เสียง: Ovani ยังไม่ยืนยัน license · จะอ่าน terms หรือใช้เสียงสังเคราะห์ต่อ | สังเคราะห์ต่อ (เสียง v2 ผ่าน QA แล้ว) | `kenney-inventory.md` §1 |
| B5 | ใช้ texture Kenney ในเกมจริง | หลัง flag ต่อ จนทีม A เลือก REQ-016 | VFX v2 QA |
| B6 | "Kenney Game Assets" ชุดรวมอยู่ที่ไหน (ในเครื่องมีแค่ Particle Pack เดิม) | เจ้าของตอบ | `kenney-inventory.md` §1 |
| B7 | **แสงใหม่ดันวัสดุสีอุ่นเดิมข้ามเกณฑ์สีสงวน:** ผ้าพันคอเซย์ริน (hue 337–343°) 2 px ใน Rendering V2 · บอส presentation ที่ Low 7 px (บางจุดต่างแค่ 1 ระดับ RGB) · Nature: หญ้า/เปลือกไม้ · กฎปัจจุบันไม่มี tolerance | ส่งทีม A: ตั้งกฎสำหรับวัสดุเดิมที่ถูกแสงส่อง (ยกเว้นตัวผู้เล่น/ปรับสีวัสดุ/ห้ามเพิ่มแสงบนวัสดุอุ่น) | QA-D ข้อ 3, QA-G round2, QA-E ข้อ 3 |
| B8 | เพดาน draw calls รวมเกินตั้งแต่เกมปัจจุบัน | ส่งทีม A ตั้งเพดานจริงใหม่ (DES-022 §11 ข้อ 9) | QA-D ข้อ 6 |
| B9 | ส่งชุด prototype ให้ทีม A ตรวจ: VFX v2 (REQ-016 + สกิล 2 A/B/C + สี #C9B8FF/#6B4FD8 + +1 call ตอนตี), Rendering V2 (DES-022 §11 ข้อ 1,3,9,10), เสียง v2 (13/17 ดังกว่า warn), Nature (texture vs vertex colour, cutout, tris, 64 MB, ขนาด, call budget) | APPROVE ส่งทีม A | ใบขอเขียนแล้ว: `docs/design/REQ-020-prototype-review.md` (รอเจ้าของส่งต่อ) · README ของแต่ละสาย |
| B10 | integrate เข้า main (หลัง flag, ปิดค่าเริ่มต้น): เสียง v2 และ VFX v2 พร้อมทางเทคนิค | HOLD จนทีม A ตรวจ (B9) และทดสอบมือถือจริง (A16) | QA-F r2, QA-AB |
| B11 | ห้าม merge `public/assets/exp/nature_pilot/` (19 MB) เข้า main · ถ้าเก็บโค้ด nature ให้รวมเฉพาะโค้ด | APPROVE | QA-E |
| B12 | branch ทดลอง `exp/nature-pilot-look-v2` (`cae1561`) | เก็บไว้ (ไม่ลบโดยไม่ถาม) | P-E |
| B13 | production rig เซย์ริน: CX-C เลือก `.blend` เป็นต้นทาง (ต่างจาก A5 ที่เสนอ raw + สคริปต์) | ส่งทีม A ตัดสิน + เจ้าของอนุมัติ (YELLOW) | `hero001_anim_v01/README.md` |
| B14 | ก่อน push `lane/boss-fx-v2` ต้อง squash commit `4063d59` (README QA เวอร์ชันแรกมี path ของเครื่อง) · ทุก lane: รวมเฉพาะ README/JSON/ภาพเล็กของ QA ไม่เอา raw/ | APPROVE (PM ทำตอน integrate) | QUEUE.md |
- ค้างจากคืนก่อน (MORNING_REPORT): A3 CX-3 ชุด A/B · A5 → ดู B13 · A6 OA-1 รอ DES-022 · A7/A8 สไตล์ธรรมชาติ · A10 ตรวจ QAL · A11 case study · A12 → เสียง v2 ทำแล้ว · A13 เครื่องมือ dev · A14 ขนาดแผนที่ · A15 ลบ branch (HOLD) · A16 ทดสอบมือถือจริง · **A17 ภาพอ้างอิงทีม A: ได้แล้ว** (เจ้าของแนบ 8 ภาพ เก็บที่ `C:/SYNES_ASSETS/reference/teamA-visual-pack-2026-12-02/`)

## 7. คิวผลิตถัดไป
| งาน | เป้าหมาย | โมเดล · reasoning | เซสชัน | ต้องรอ | เกณฑ์รับงาน |
|---|---|---|---|---|---|
| N1 ทดสอบมือถือจริง | FPS/ภาพบน Android + iPhone ของ `?fx=v2`, `?look=v2`, `?sfx=v2` | เจ้าของเล่น + PM สรุป (Opus) | เซสชันนี้ | build ทดสอบส่วนตัว (ไม่ขึ้น Pages โดยไม่ถาม) | ตัวเลข FPS ต่อระดับ + ภาพจากเครื่องจริง |
| N2 ส่งทีม A ตรวจ (B9) | ได้ DES ตอบ REQ-016 / DES-022 §11 / เสียง / ธรรมชาติ | PM เขียนใบขอ (Opus · medium) | เซสชันนี้ | เจ้าของส่งต่อทีม A | ทีม A ตัดสินครบทุกข้อในใบขอ |
| N3 Nature รวม material/atlas | ให้ผ่าน +8 calls โดยมี LOD | Codex (Blender, high) + Sonnet (renderer) | สาย nature-pilot | ทีม A ตอบเรื่องสไตล์ (A7) | ≤ +8 calls ที่ medium, สีสงวนผ่าน, tris ในงบ |
| N4 integrate เสียง v2 + VFX v2 หลัง flag | เข้า main แบบปิดค่าเริ่มต้น | Sonnet · medium (PM merge) | สาย audio-v2 / vfx-v2 | B10 | test + lifecycle + restart ผ่านหลัง merge |
| N5 คลิปเซย์รินเข้าเกมเพื่อทดสอบ | โหลด `animpreview_v01` ด้วย `SYNES_SEYRIN_STEM` ใน dev | Sonnet · medium | ใหม่ | B13 | ทุกคลิปเล่นได้ในเกม, งบไฟล์/joints ผ่าน, ภาพก่อน/หลัง |
| N6 เสียงเข้าฉากบอส | ผูกเสียง v2 กับ hook onIntroPeak / onPhaseShift / onVictoryPeak | Sonnet · medium | ใหม่ (รวมสาย audio-v2 + boss-fx-v2) | QA-G ผ่าน + ทีม A ตอบเรื่องความดังเทียบ warn | เสียงตรงจังหวะภาพ, warn ยังเด่นสุด, flag off = เดิม |
| N7 HUD prototype (P2) / greybox 300×400 (P2) | ตาม Directive V2 | Opus (HUD) / Sonnet (greybox) | ใหม่ | ช่องว่างของสาย | หลัง flag, ไม่แทน HUD/Stage 1 |
