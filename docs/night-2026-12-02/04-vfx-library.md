# N-04 · คลัง VFX ที่นำกลับมาใช้ได้ (Reusable VFX Library) · กะกลางคืน 2026-12-02

- **ผู้ทำ:** subagent VFX/Rendering Engineer (Claude Code Opus 5.5) · **อ่านอย่างเดียว** ไม่ได้แก้โค้ด ไม่ได้รัน build/dev server/เทสต์
- **ฐาน:** worktree `pm-main` ที่ `093e39f` (= `main`)
- **ขอบเขต:** สถาปัตยกรรม ต้นทุน และตัวเลือกทางเทคนิคเท่านั้น **ไม่ได้ตัดสินสี รูปทรง หรือความแรงของเอฟเฟกต์** (ADR-007) ทุกค่าดีไซน์ที่ขาดอ้างกลับไปที่ DES-022 §11
- **สถานะการทดสอบ:** ไม่ได้รันอะไรเลยในงานนี้ · ตัวเลขที่ไม่ได้อ้าง file:line เขียนว่า "ประมาณการ" · Android / iPhone: **ยังไม่ได้ทดสอบ**
- **อ่านแล้ว:** DES-022 §4, §6, §11 · PM pack ข้อ 0, 2 (C1–C13), 3, 7, 12 · DES-007 §3.4, §7, §8.4.4, §8.4.5 + `DES-007-vfx-sizes-answers.md` (F1, ข้อ 6, ข้อ 9) · DES-021 §4.2, §11 · REQ-016 · `docs/qa/vfx-research-2026-11-29.md` · `docs/qa/vfx-layered-v01/README.md`
- **โค้ดที่ตรวจครบ:** `src/render/fx.ts`, `vfx.ts`, `vfxskill.ts`, `skillfx.ts`, `vfxstyle.ts`, `quality.ts`, ส่วน VFX/telegraph ของ `view.ts` · `src/seyrin/ninjaFx.ts`, `ninjaFxCore.ts` · `src/exp/vfxLayered.ts`, `kaykitFx.ts`, ส่วน party ของ `kaykit.ts` · `src/boss/crabFxCore.ts`, `crabBoss.ts` · `src/main.ts:197-199` · `tests/ninjaFx.test.ts`, `ninjaFxAnswers.test.ts`, `kaykitFx.test.ts`, `crabFx.test.ts` · `tools/qa/ninja-fx.mjs`, `vfx-layered.mjs`, `vfx-calls.mjs`, `tele-roi.mjs`, `vfx-roi.mjs` · `tools/exp/vfx-research/*`

---

## 1) แผนที่ระบบ VFX ปัจจุบัน (ข้อเท็จจริง)

### 1.1 แกนกลางร่วม: `FxBuf` (สามเหลี่ยมสีจุดยอดแบบไดนามิก)
- `src/render/vfxskill.ts:25-53` `FxBuf`: mesh เดียวต่อ batch, จองบัฟเฟอร์ตามเพดาน (`maxTris × 9` float ตำแหน่ง + `× 12` float สี RGBA), เขียนใหม่ทุกเฟรม, อัปโหลดเฉพาะส่วนที่เขียน (`:46-49`), ซ่อนเมื่อว่าง (`:50`)
- วัสดุ: `MeshBasicMaterial({ vertexColors, transparent, depthWrite:false, depthTest, DoubleSide, fog:false, forceSinglePass:true })` (`:33`) · คอมเมนต์ในโค้ดระบุว่าไม่มี `forceSinglePass` วัตถุโปร่ง DoubleSide จะกิน 2 draw call
- **ไม่มี texture** ในระบบ VFX ของเกมเลย (ยืนยันใน REQ-016 §2 และตรงกับโค้ด) · `toneMapped` เป็นค่าเริ่ม (true) จึงผ่าน `NeutralToneMapping` ของ renderer (`view.ts:137`)
- helper ใน `vfxskill.ts`: `Facing` (`:56`), `star()` (`:66`), `glow()` (`:87`), `gem()` (`:98`), `shard()` (`:287`), `pyramid()` (`:294`)

### 1.2 ตารางระบบ
| ไฟล์ | หน้าที่ | batch / draw call | เพดาน | renderOrder / depth | ใครเรียก |
|---|---|---|---|---|---|
| `src/seyrin/ninjaFxCore.ts` | VFX ผู้เล่น `ninja-roam-1` (DES-007 §3.4) แบบไม่มีเอนจิน: trail คอมโบ `:226-243`, เข็ม `:245-258`, mark `:260-287`, จุดเข็ม `:292-300`, ประกายตีโดน §8.4.5 `:302-349`, ร่องหลบ `:352-365`, เพชร perfect `:366-374`, ขีด counter `:375-379`, shadow `:382-393`, knot `:395-411`, loom `:413-427` · ค่าทั้งหมดใน `FX` `:31-68` | เขียนลง `FxSink` (ไม่สร้าง mesh เอง) | – | – | `ninjaFx.ts` |
| `src/seyrin/ninjaFx.ts` | ห่อ core เข้าฉาก, เติม batch ใน `scene.onBeforeRender` `:61-82`, กล้อง impulse, เสียง, ตั้ง `view.fxOwner='ninja'` `:38` (ปิด spark/ring/shake เก่า) | `ninja-fx` **+1** `:29-30` · `ninja-fx-notes` **+0/+1** (เฉพาะตอนบอสจางบังผู้เล่น) `:31-32` | `MAX_TRIS 640`, `MAX_NOTE_TRIS 32` `:25` | 5 depthTest on / 8 depthTest off | `main.ts:197` (`?nfx=0` ปิด) |
| `src/exp/vfxLayered.ts` | ชั้นเพิ่ม REQ-016 "รูปแบบ 1" ทับ ninja-fx: knot `:173-219`, loom/beam/pillar `:221-278`, shadow `:280-295`, storm (สกิล 2) `:297-363`, needle/launch/impact `:365-453` · ค่าทั้งหมดใน `LFX` `:43-58` | `layered-fx` **+1** `:63-64` | `LFX.maxTris 4000` `:46` (เจ้าของสั่งขยายจาก 2600, DES-021 §11) | 4 depthTest on | `main.ts:198` (`?vfx3d=0` ปิด) ครอบ `withNinjaFx` |
| `src/exp/kaykitFx.ts` | ตารางสไตล์ต่อตัวละคร `LOOKS` `:29-71` (เซย์ริน + KayKit 6 ตัว) · `HUE` `:10` · `ground()` เปลี่ยนทองบนพื้นเป็น lumen-white `:12` · `lookOf()` `:74` | ไม่มี (เป็นข้อมูล) | – | – | `ninjaFxCore.ts:101-105`, `vfxLayered.ts:68,460` |
| `src/boss/crabFxCore.ts` | VFX บอสปู (DES-010 §4.2) แบบไม่มีเอนจิน ไม่มี random: เส้น sweep/slam `:78-87`, ผลึกตก `:92-103`, ฝุ่นพุ่ง `:131-151`, เศษเสา `:153-160`, roar `:162-170` · ตัดงบตามลำดับความสำคัญ `:171-176` · `hash01` แบบจำนวนเต็ม `:43-47` | ผ่าน `crabBoss.ts`: `crab-fx-lines` (FxBuf, Medium เท่านั้น) + `crab-fx-shards` (InstancedMesh Lambert) | `MAX_LINE_TRIS 320`, `MAX_INST 32` (`crabBoss.ts:33`) · `cap` 32/12 `:32` | 5 / 5 | `main.ts:199` (`ninja-roam-1` บน dev / บิลด์เซย์รินสาธารณะ) |
| `src/render/fx.ts` | `Particles` InstancedMesh octahedron `:8-41` (ใช้ `Math.random` `:21-22`) · `Rings` `:44-73` (**สร้าง Mesh + RingGeometry + Material ใหม่ทุกครั้ง** `:50`, ไม่ pool) · `telegraphMaterial` `:84-128` · `blobShadow` `:132` | Particles +1 เมื่อมีอนุภาค · Ring ละ 1–2 call ขณะอยู่ (`single` เป็น false เป็นค่าเริ่ม `:49`) | Particles = `q.particles` 90/160/220 (`quality.ts:11-13`) | Rings 5 / telegraph 10 depthTest off | `view.ts:503`, `:586-641` |
| `src/render/vfxskill.ts` | `SkillFxV` สกิล DES-001 (Chime/Crescent/Crystal) รุ่น `?vfx=A|B` `:112-284` | 3 FxBuf `:121` (ซ่อนเมื่อว่าง) | 320 / 420 / 520 tris | 5 | `view.ts:508` (ruleset เก่า) |
| `src/render/skillfx.ts` | `SkillFx` รุ่นเดิม `?vfx=cur` · มีคลาส `Buf` ของตัวเอง `:19-44` (ซ้ำกับ FxBuf แต่ไม่อัปโหลดแบบช่วง) | 3 mesh `:55` | 150 / 200 / 330 tris | 5 | `view.ts:506` |
| `src/render/vfx.ts` | hero foot ring shader `:23-49` · `Sparkles` Points ฉากรวม `:53-111` · `ImpactFx` ประกายตีโดนรุ่นเก่า `:119-152` | ring 1 · sparkles 1 · impact 1 (FxBuf 640) | sparkles = `particles × share` | ring 12 depth off · sparkles 3 · impact 9 depth off | `view.ts:499,510` |
| `src/render/vfxstyle.ts` | ค่า A/B ของ `?vfx` และ `FXC` palette ฝั่งเย็น `:18` · ข้อตกลงเดิม "เลี่ยง hue 320°–50° (รวม gold, blossom)" `:6-7` | – | – | – | vfx/vfxskill/view |
| telegraph | `view.ts:710-725` `makeTele`: 1 mesh/วงเตือน, สี `TELE_NORMAL 0xff7a1a / TELE_HEAVY 0xff3355` `view.ts:30` · shader `fx.ts:84-128` (unlit, `toneMapped:false`, `depthTest:false`) | 1 call/วง | – | 10 | `view.ts:621-645` (ทุก ruleset รวม `ninja-roam-1`, ใช้ `world.tele`) |

### 1.3 ลำดับการวาด (โปร่งใสทั้งหมดอยู่ใน transparent list เดียวกัน เรียงตาม renderOrder)
| renderOrder | วัตถุ | depthTest |
|---|---|---|
| 0 | Particles, Rings.arc (ไม่ได้ตั้ง) | on |
| 1–2 | น้ำ `roam.ts:122`, halo/atmos/opening `atmosphere.ts:70,107`, `arenaDeco.ts:380`, `opening.ts:225` | on |
| 3 | Sparkles `vfx.ts:106` | on |
| **4** | `layered-fx` | on |
| **5** | `ninja-fx`, crab lines/shards, SkillFx/SkillFxV, Rings.ring | on |
| 8 | `ninja-fx-notes` | **off** |
| 9 | `vfx_impact` (ruleset เก่า) | **off** |
| **10** | **วงเตือนศัตรู** | **off**, `toneMapped:false` |
| 11 | ดาวมึน ✦ สีทอง `view.ts:540` | off |
| 12 | hero foot ring `view.ts:501`, `vfx.ts:47` | off |
| 13 | โมเดลผู้เล่น (ทำเป็น transparent pass) `view.ts:535` | on |

### 1.4 ใครใช้อะไร
- **เซย์ริน (`ninja-roam-1`):** `ninja-fx` + `ninja-fx-notes` + `layered-fx` (สไตล์ `LOOKS.seyrin`)
- **KayKit 6 ตัว (ผู้เล่นเลือก):** ใช้ batch เดียวกันทั้งสอง เปลี่ยนแค่ `LOOKS[id]` ผ่าน `hero.look()` (`ninjaFx.ts:66`, `vfxLayered.ts:460`) · **เพื่อนร่วมทีม KayKit (party) ไม่วาด VFX** (`kaykit.ts:399-420` เป็นภาพตามผู้เล่น ไม่อยู่ใน sim)
- **บอสปู:** `crabFxCore` (2 batch ของตัวเอง) · **บอสเดิม (Prismback) และ ruleset เก่า:** `SkillFx`/`SkillFxV`/`StageVfx`/`Particles`/`Rings`
- **มอนเล็ก:** ไม่มี VFX เฉพาะ ใช้วงเตือน + Particles/Rings ตอนวงเตือนหมด (`view.ts:637-642`)
- ใน `ninja-roam-1` ระบบเก่าก็ถูกสร้างด้วย (`view.ts:503-510`) แต่ FxBuf ซ่อนเมื่อว่าง จึงไม่กิน call · ยังจองหน่วยความจำ (ประมาณการ: SkillFxV 1,260 tris + ImpactFx 640 tris ≈ 1,900 × 84 B ≈ 160 KB)

### 1.5 ส่วนที่ซ้ำกัน (ข้อเท็จจริง)
1. **ตัวติดตาม event ซ้ำ 2 ชุด:** `NinjaFxCore.observe` (`ninjaFxCore.ts:125-185`) กับ `withLayeredFx.afterStep` (`vfxLayered.ts:486-525`) ต่างคนต่างเก็บสถานะ knot / loom / shadow segs / needles / cancel / player-down / respawn จาก event ชุดเดียวกัน
2. **ส่วนโค้งตาม sim ซ้ำ 3 แบบ:** `arc()` (`ninjaFxCore.ts:210-224`, ไม่เรียก trig ต่อจุด), `band()` + `groundArc()` (`vfxLayered.ts:115-146`, ใช้ cos/sin) และ `drawCrescent` ใน `skillfx.ts:105` / `vfxskill.ts:219`
3. **วงแหวนบนพื้นซ้ำ:** `ring()` (`vfxLayered.ts:83`), ring ใน `drawChime` (`vfxskill.ts:200`, `skillfx.ts:90`), `band()` ของปู (`crabFxCore.ts:78`), `Rings.ring` (`fx.ts:49`)
4. **บัฟเฟอร์ซ้ำ:** `Buf` (`skillfx.ts:19`) = `FxBuf` (`vfxskill.ts:25`) แต่ไม่มีการอัปโหลดแบบช่วง · `shard()`/`pyramid()` ซ้ำทั้งสองไฟล์
5. **hash ซ้ำ 5 ตัว:** `skillfx.ts:16`, `vfxskill.ts:21`, `vfx.ts:20`, `vfxLayered.ts:34` (แบบ `Math.sin`) และ `crabFxCore.ts:43` (แบบจำนวนเต็ม)
6. **palette ซ้ำ 6 ที่:** `ninjaFx.ts:24`, `vfxLayered.ts:28`, `kaykitFx.ts:10`, `vfxstyle.ts:18`, `skillfx.ts:9`, `view.ts` `PAL` · ค่า hex ตรงกัน แต่ไม่มีแหล่งเดียว

---

## 2) ตารางองค์ประกอบนำกลับมาใช้ (ข้อเท็จจริง + สิ่งที่ต้องเพิ่ม)

> "ต้องเพิ่ม" = การเปลี่ยนในระบบเดิม ไม่ใช่ระบบใหม่ · ทุกค่าภาพ (ชั้น สี ความกว้าง อายุ) ต้องมาจากทีม A

| องค์ประกอบ | สถานะ | อยู่ที่ไหน | ถ้าขาด ต้องเพิ่มอะไรในระบบเดิม |
|---|---|---|---|
| Energy Trail | **PARTIAL** (ดาบชั้นเดียว + rim; ลูกยิง 3 ชั้น) | trail ดาบ `ninjaFxCore.ts:226-243` + `FX.trail` `:34` + `FxLook.trail` `kaykitFx.ts:17` · trail ลูกยิง 3 ชั้น `vfxLayered.ts:381-399` | DES-022 §4 "หลายชั้นตามดาบ": เพิ่มรายการชั้นใน `FxLook.trail` (หรือ `FX.trail`) แล้ววน `band()` เดิมตามจำนวนชั้น ใน batch `ninja-fx` · ค่ารอ §11 ข้อ 5 |
| Slash Arc | **EXISTS** | `arc()` `ninjaFxCore.ts:210`, `band()`/`groundArc()` `vfxLayered.ts:115,130`, `Rings.arc` `fx.ts:54` (เก่า), crescent `vfxskill.ts:219` | รวมเป็น primitive เดียว (ข้อ 5) |
| Impact Burst | **EXISTS** | ประกาย §8.4.5 `ninjaFxCore.ts:302-349`, impact ลูกยิง `vfxLayered.ts:437-452`, `ImpactFx` `vfx.ts:119` (เก่า) | ตัวคูณความแรง 1.0/1.2/1.5 ยังไม่มี: เพิ่มช่องตัวคูณใน `FX.spark` ต่อจังหวะ หลังทีม A ระบุว่าคูณอะไร (§11 ข้อ 6, C2) |
| Spark | **EXISTS** | `star()` `vfxskill.ts:66`, `glint` `vfxLayered.ts:162`, `Sparkles` Points `vfx.ts:53` (บรรยากาศ) | – |
| Magic Ring | **EXISTS** | `ring()` `vfxLayered.ts:83`, `polar()` rune `:103`, sigil loom `:226-233`, rune storm `:323-324`, `hoop()` `:164` | – |
| Shockwave | **EXISTS** | วงขยายต่อ pulse `vfxLayered.ts:239-241`, วง knot `:204-206`, wave storm `:331`, `Rings.ring` `fx.ts:49` (ไม่ pool) | – |
| Glow | **PARTIAL** | `glow()` หันกล้อง `vfxskill.ts:87`, `disc()` บนพื้น `vfxLayered.ts:93` (ปิดบน Low `:94`) | ไม่มี bloom/emissive และ DES-007 §3.4 ห้าม bloom/flash เต็มจอ → glow ทำได้แค่แผ่นโปร่งใน batch |
| Dust | **PARTIAL** | `dust()` `vfxLayered.ts:170` (เฉพาะ look นักรบเถื่อน), ฝุ่นปู instanced `crabFxCore.ts:131-151`, ฝุ่นหลบเก่า `view.ts:610` (ปิดใน `ninja-roam-1`) | ถ้าต้องใช้กับเซย์ริน: ย้าย `dust()` เป็น primitive กลาง |
| Crystal | **EXISTS** | `gem()` `vfxskill.ts:98`, `shard()`/`pyramid()` `:287,294` (ซ้ำใน `skillfx.ts:160,167`), ผลึกปู `crabFxCore.ts:96`, `leaf()` `vfxLayered.ts:148` | รวม `shard`/`pyramid` เหลือชุดเดียว |
| Elemental Particles | **PARTIAL** | ใบไม้/กลีบ `tumble()` `vfxLayered.ts:157` (สี prism), `Particles` `fx.ts:8` (`Math.random`, ไม่ deterministic) | ไม่มี emitter ที่กำหนด seed ได้ใน FxBuf: เพิ่มฟังก์ชัน "emit n ชิ้นจาก seed+index" ใช้ hash เดียว (แบบ `hash01` ของปู) · ธาตุ/สีถูกจำกัดด้วย palette |
| Ground Indicator (ฝั่งผู้เล่น) | **PARTIAL** | ร่องหลบ `ninjaFxCore.ts:352-365`, sigil loom, scar ของ knot `vfxLayered.ts:197-198`, hero ring `vfx.ts:23` · วงเตือนศัตรูแยกที่ `fx.ts:84` | DES-022 §4 "วงเวทใหญ่บนพื้นสำหรับสกิล/อัลติ" ใช้ `ring/polar/disc` เดิมได้ · ต้องเพิ่ม **การ์ดสีอัตโนมัติ** (ข้อ 3.3) เพราะเป็นจุดที่ชนวงเตือนง่ายที่สุด · สีรอทีม A (C11) |
| Afterimage | **MISSING (ห้ามตามดีไซน์)** | DES-007 §3.4: ก้าวเส้นเงา "ไม่มีสำเนาตัวละครทั้งตัว", อัลติ "ไม่ clone skinned mesh" | ถ้าทีม A เปลี่ยนใจ: ทางที่ +0 call คือ ribbon จาก socket/กระดูกบางจุดลง batch เดิม (ไม่ clone mesh) · ต้องมีดีไซน์ใหม่ก่อน |
| Meteor-style spell | **PARTIAL** | ผลึกตกของ storm `vfxLayered.ts:350-361` (ตกตรงจาก `skyY` + glint ตอนลง), ผลึกตกของปู `crabFxCore.ts:92-97` | เพิ่มพารามิเตอร์ทิศ/มุมตกในฟังก์ชันเดิม ไม่ต้องมีระบบใหม่ · ระยะและจังหวะต้องมาจาก sim (ADR-002) |
| Ultimate Burst | **EXISTS** | loom ของ core `ninjaFxCore.ts:413-427` + layered `vfxLayered.ts:221-278` (sigil, วงต่อ pulse, กลีบ, beam, `pillar` look) | – |

---

## 3) การแยก VFX ผู้เล่นออกจากวงเตือนศัตรู

### 3.1 ตอนนี้แยกอย่างไร (ข้อเท็จจริง)
- **ลำดับวาด:** VFX ผู้เล่นทั้งหมดอยู่ที่ renderOrder 4/5/8 ส่วนวงเตือนอยู่ที่ 10 และ `depthTest:false` (`view.ts:720`, `fx.ts:86`) จึงวาดทับ VFX เสมอ
- **สี:**
  - วงเตือนใช้ `0xff7a1a` / `0xff3355` (`view.ts:30`) ผ่าน shader unlit ที่ `toneMapped:false` (`fx.ts:76-86`)
  - VFX ใช้ palette (`kaykitFx.ts:10`) และไม่มีค่าสองสีนี้
  - ทองไม่ลงพื้น (`kaykitFx.ts:12`, `vfxLayered.ts:255`)
- **depth:** VFX ผู้เล่นใช้ depthTest on + depthWrite off · ตัวที่ต้องอ่านผ่านบอสที่จางย้ายไปอยู่ batch ที่ปิด depth ซึ่งวาดใต้วงเตือน (`ninjaFx.ts:5-6,47,78`)
- **เทสต์ที่มี:**
  - `ninjaFx.test.ts:233-243`: เกณฑ์หยาบ `r>0.9 && b<0.45 && g<0.6` บนสีจุดยอด
  - `kaykitFx.test.ts:16-17`: hex ต้องอยู่ใน palette และไม่ใช่สีเตือน
  - `kaykitFx.test.ts:124-149`: เทียบ **ตรงตัว** (`same`, ความคลาดเคลื่อน 1e-5 `:13`) กับสีเตือน + ไม่มีทองต่ำกว่า 0.25 ม.
  - `crabFx.test.ts:145-149`: ระยะ RGB > 0.3
  - QA เบราว์เซอร์ `tools/qa/tele-roi.mjs` (ΔE2000 ที่ขอบวงเตือน, หัวไฟล์ `:1-15`) และ `vfx-roi.mjs` (VFX ดันสีขอบไปเท่าไร, `:1-9`) วัดบน SwiftShader

### 3.2 จุดเสี่ยง (ข้อเท็จจริงจากโค้ด · ผลต่อภาพยังไม่ได้วัด)
1. **เนื้อในวงเตือนโปร่งมาก:** alpha 0.08 → 0.25 (`fx.ts:121-123`)
   - แผ่น VFX บนพื้นที่อยู่ใต้วงจะย้อมสีเนื้อในวง ได้แก่ `disc`, `ring` ที่ alpha สูงสุด 0.95 หลังคูณ `GAIN 1.5` (`vfxLayered.ts:32-33`) และ sigil อัลติ
   - `tele-roi` วัด **เฉพาะขอบ** ไม่ได้วัดเนื้อใน
2. **ทองและ blossom มี hue ใกล้สีสงวน** (คำนวณจาก hex):
   - gold #FFC857 ≈ 40° ห่างส้ม #FF7A1A (≈ 25°) ราว 15°
   - blossom #FF9EC7 ≈ 335° ห่างแดง #FF3355 (≈ 350°) ราว 15°
   - เทสต์ปัจจุบันจับไม่ได้ เพราะเทียบแบบตรงตัวหรือใช้เกณฑ์ RGB หยาบ
   - ข้อตกลงเก่าใน `vfxstyle.ts:6-7` เลี่ยงช่วงนี้ แต่ `kaykitFx.ts` และ storm ของเซย์ริน (`LOOKS.seyrin.storm.hues` มี blossom, `kaykitFx.ts:33`) ใช้อยู่แล้ว
   - **เป็นคำถามดีไซน์ของทีม A** (REQ-016 Q3 ยังไม่ได้คำตอบ)
3. **ลำแสงอัลติ:** สูง 6 ม. กว้าง 1.1 ม. alpha สูงสุด 0.7×1.5 → cap 0.95 (`vfxLayered.ts:50,259-267`)
   - วาดใต้วงเตือนก็จริง แต่ **บังตัวศัตรู/ท่าง้าง** ที่ยืนหลังลำแสงได้เกือบทึบ
   - PROJECT_SYNES ข้อ 1 ระบุว่าห้ามบังศัตรู
4. **อนุภาคสีเตือนหลังวงหมด** (`view.ts:637-642`):
   - ใน `ninja-roam-1` มอนเล็กยังมี ring + burst สีส้ม/แดงเมื่อวงเตือนหมด
   - ปูถูกตัดออกด้วย `starsAt` เท่านั้น
   - เป็นการใช้สีสงวนกับสิ่งที่ "ไม่ใช่วงเตือนที่ยังนับ" (ไม่ใช่ VFX ผู้เล่น แต่เกี่ยวกับกฎสีสงวน)
5. **การ์ดสีอยู่ที่ระดับข้อมูล ไม่ใช่สีบนจอ:**
   - VFX ผ่าน tone mapping แต่วงเตือนไม่ผ่าน (`view.ts:137` กับ `fx.ts:86`)
   - เทสต์ vitest ตรวจสีจุดยอดก่อน tone mapping และก่อน blending
6. **ยาเติม HP ใน `ninja-roam-1`:**
   - sim ส่ง `heal` (`shared/sim/ninjaWorld.ts:316`) → `view.ts:615` ยิง `Particles.burst` สี `0x8dffb0`
   - สีนี้ไม่อยู่ใน palette และอยู่นอก batch ผู้เล่น
   - กิน **+1 call** ของ InstancedMesh ขณะมีอนุภาค
7. **ลำดับที่ตั้งใจให้อยู่เหนือวงเตือน (ADR-005):** hero ring (12) และดาวมึนสีทอง (11, depth off) วาดทับวงเตือนได้

### 3.3 การ์ดป้องกันอัตโนมัติที่ทำได้ (ข้อเสนอ · ยังไม่ทำ)
- **G-1 เทสต์ hue/ΔE ของสีจุดยอด** (vitest, ไม่ใช้เบราว์เซอร์)
  - ใช้ตัวรันฉากของ `kaykitFx.test.ts:93-122` เดิม เพิ่ม `ninja-fx` และ `crab-fx-lines` ทุก look ทั้ง Medium และ Low
  - ทุกสีที่ alpha > 0 ต้องห่างจาก #FF7A1A และ #FF3355 ตามเกณฑ์ ΔE2000 หรือระยะ hue + ความอิ่มสี
  - **ตัวเลขเกณฑ์ไม่ใช่ของทีม B:** `tele-roi` ใช้ dE00 < 10 เป็นตัววัดอยู่แล้ว ให้ PM หรือทีม A เลือก
  - ถ้าใช้เกณฑ์เข้ม gold/blossom จะตก → เป็นข้อมูลให้ทีม A ตัดสิน
- **G-2 เทสต์ "ไม่มีสีเตือนบนพื้นใต้วงเตือน":** ตรวจสามเหลี่ยมที่ y < 0.25 กับสีอุ่นด้วยเกณฑ์ G-1 (ขยายจากเทสต์ "ทองไม่ลงพื้น" `kaykitFx.test.ts:137-148`)
- **G-3 ขยาย `vfx-roi.mjs` ให้วัดเนื้อในวงด้วย:** เพิ่ม mask ของ interior เทียบ N กับ NV ตามแบบที่มีอยู่แล้วใน `vfx-roi.mjs:6-7`
- **G-4 เทสต์ทะเบียน renderOrder:**
  - ไล่ `scene` หลังสร้าง (stub view แบบ `kaykitFx.test.ts:97`) แล้วตรวจว่า mesh ทุกตัวที่ชื่อขึ้นต้น `ninja-fx`, `layered-fx`, `crab-fx` มี renderOrder < 10
  - ตัวที่ depthTest off ต้อง < 10 ด้วย
- **G-5 ทะเบียน palette กลางไฟล์เดียว:**
  - `kaykitFx.ts` `HUE` เป็นแหล่งเดียว
  - เทสต์ grep ว่าไม่มี literal `0xff7a1a` / `0xff3355` นอก `view.ts:30` และไฟล์เทสต์

---

## 4) ประเมินด้านเทคนิค

| หัวข้อ | สภาพตอนนี้ (ข้อเท็จจริง) | ประเมิน / ข้อเสนอ |
|---|---|---|
| Instancing | Particles (`fx.ts:12`), ผลึกปู (`crabBoss.ts:60`), ฉาก (`arena.ts:269,286`) · VFX ผู้เล่นไม่ใช้ instancing (สร้างสามเหลี่ยมบน CPU) | instancing ของชิ้นซ้ำ (ใบไม้, glint, shard) ลดงาน CPU ได้ แต่ต้องใช้ mesh/วัสดุอีกชุด = **+1 call** ขัดกับ L3 +0 → **ไม่แนะนำสำหรับ L3** |
| Object pooling | FxBuf จองล่วงหน้า (ดี) · pool ของรายการ effect เป็น array ที่ `push`/`splice` · `Rings` สร้าง geometry และ material ใหม่ทุกครั้ง (`fx.ts:50,56`) · `ninjaFxCore` สร้าง array 3 ช่องใหม่ทุกจุด (`add()` `:72`, `col()` `:204`) | GC churn ต่อเฟรม (ประมาณการ: หลักพัน array เล็กต่อเฟรมตอนเอฟเฟกต์หนัก ยังไม่ได้วัด) · เสนอ scratch vector แบบเดียวกับ `crabBoss.ts:63` เฉพาะจุดร้อน หลังวัดด้วย profiler |
| Texture atlas | ไม่มี texture ใน VFX เลย | ต้องใช้ก็ต่อเมื่อทีม A เลือกรูปแบบ 2/3 ของ REQ-016 (ยังไม่ตอบ) · ทางที่ +0 call: วัสดุ batch เดียวมี atlas 1 แผ่น + texel ขาวสำหรับชิ้นที่ไม่ใช้ภาพ แต่ต้องแก้ FxBuf ให้มี uv (เปลี่ยนแกนกลาง, ต้องผ่าน hash test เดิม) |
| Particle batching | ทุกอย่างของผู้เล่นรวมใน 2 batch (`ninja-fx`, `layered-fx`) | **เสนอรวมเป็น batch เดียว:** วัสดุเหมือนกันทุกค่า (`vfxskill.ts:33`), ทั้งคู่ depthTest on / depthWrite off, ถ้าเขียน layered ก่อน ninja ภายในบัฟเฟอร์เดียว ลำดับ blending จะเท่าเดิม → ประมาณการ **−1 call** โดยภาพเดิม (ต้องพิสูจน์ด้วย hash/ภาพ) · ช่วยเปิดงบให้ L3 ได้ แต่ต้องแก้ hook QA `__ninjaFx.calls()` / `__layeredFx.calls()` |
| Shader reuse | FxBuf ทุกตัวใช้ MeshBasicMaterial แบบเดียวกัน (โปรแกรมเดียว) · วงเตือน 1 ShaderMaterial ต่อวง (`view.ts:716`) โค้ดเดียวกัน จึงคอมไพล์ครั้งเดียว | ดีอยู่แล้ว · การใส่ gradient/rim ของ L1 ต้องไม่แตะวัสดุ VFX |
| Overdraw | แผ่นโปร่งใหญ่: `disc` sigil/storm (Low ปิด `vfxLayered.ts:94`), ลำแสงอัลติ 6 ม. 3 ชั้น, วงเตือน (เต็มรัศมี), ลำแสงฉาก `rays` (medium/high, `quality.ts:5`) | ยังไม่มีตัววัด overdraw · เสนอ QA scene ที่สลับวัสดุ VFX เป็น additive สีคงที่ แล้วนับพิกเซลซ้อน (ทำบน SwiftShader ได้ ได้ค่าเทียบ ไม่ใช่ fps) |
| Fill-rate | `maxPixelRatio` 1 / 1.5 / 2 (`quality.ts:11-13`), `AdaptiveResolution` ลดเมื่อ < 45 fps (`quality.ts:47`) | ตัวเลขบนมือถือจริง: **ยังไม่ทราบ** (OA-10) · ลำแสงอัลติไม่ปิดบน Low (`vfxLayered.ts:242-243`, ตั้งใจ) เป็นจุดที่ควรวัดก่อน |
| Quality tiers | VFX อ่านแค่ `low` boolean · High = Medium (`skillfx.ts:54`) · reduced-motion แยก (`ninjaFx.ts:39`, `vfxLayered.ts:65`) | เสนอ mask ต่อชั้น `{low, medium, high, reduced}` ในข้อมูลสูตร (ข้อ 5-B) แทน `if (low)` กระจายในโค้ด · ค่า mask เป็นดีไซน์ (REQ-016 Q4, Q10) |
| Draw-call budget | DES-007 §3.4: VFX ผู้เล่น +5 Medium / +3 Low · DES-022 §6: L3 **+0** · ตอนนี้: `ninja-fx` +1, `layered-fx` +1, notes +0/+1 (`ninjaFx.ts:3-6`) | **ประมาณการกรณีหนัก Low:** ninja + layered + notes = +3 (ชนเพดานพอดี) และถ้ามี Particles จากยา (`view.ts:615`) จะเป็น +4 **เกิน +3** · ยังไม่ได้วัดจริง ควรวัดในฉากบอสปูตอนดื่มยาบน Low |
| งบสามเหลี่ยม L3 | `ninja-fx` เพดาน 640 (`ninjaFx.ts:25`) · trail ปัจจุบัน 2–4 tris ต่อคู่ตัวอย่าง (`ninjaFxCore.ts:232-233`), `maxSamples 48` (`:34`) · **จำนวนตัวอย่างขึ้นกับ fps** เพราะ `blade()` ถูกเรียกทุกเฟรมที่วาด (`ninjaFx.ts:67-72`) | ประมาณการ: trail 3 ชั้นที่ 60 fps ≈ 12 ตัวอย่าง × 2 tris × 3 ≈ 70 tris, ที่ 120 fps ≈ 140 · ยังไม่มีเทสต์ "demand" ของ `ninja-fx` (มีแต่ของ layered `kaykitFx.test.ts:126-135`) จึง**ไม่ทราบ headroom จริงของ 640** |

---

## 5) สถาปัตยกรรม "VFX กลาง" (ข้อเสนอ 3 ทาง)

### ทาง A · ต่อยอดในที่ (extract primitives) · ต้นทุน **S–M** · ความเสี่ยงต่ำ
**ทำอะไร**
- ย้าย helper ที่ซ้ำออกเป็นไฟล์ pure ไฟล์เดียว เช่น `src/render/fxPrim.ts` ที่ทำงานบน `FxSink` (`ninjaFxCore.ts:13`)
  - helper: `ring`, `disc`, `polar`, `arcBand`, `groundArc`, `ribbon`, `leaf`, `tumble`, `star`, `glow`, `gem`, `shard`, `pyramid`, `hoop`, `dust`
  - `hash01` ใช้ตัวเดียว
- palette ใช้ `HUE` ของ `kaykitFx.ts:10` ที่เดียว
- `skillfx.ts` `Buf` ใช้ `FxBuf` แทน

**ข้อดี**
- ไม่เปลี่ยนภาพ (ยืนยันด้วย hash เดิม: `ninja-fx` 33,284 ชิ้น และ `layered-fx` 357,510 / 172,230 ชิ้นตาม DES-021 §11)
- งานใหม่ (trail หลายชั้น, วงเวทพื้น) เรียก primitive เดิมได้ทันที
- ไม่กระทบ draw call

**ข้อเสีย**
- สถานะ event ยังซ้ำ 2 ชุด
- ค่าดีไซน์ยังกระจายใน `FX` / `LFX` / `LOOKS`

### ทาง B · สูตรสกิลแบบ data-driven + ตัวติดตาม event ตัวเดียว · ต้นทุน **M–L** · ความเสี่ยงกลาง
**ทำอะไร**
- เริ่มจากทาง A แล้วเพิ่ม `EventTrack` ตัวเดียวที่อ่าน event ของ sim ครั้งเดียว (รวม `ninjaFxCore.ts:125-185` กับ `vfxLayered.ts:486-525`)
- เพิ่ม "ตารางสูตร" ต่อสกิล หนึ่งสูตรมีหลายชั้น แต่ละชั้นมีช่องเหล่านี้:
  - `{ prim, anchor, hue, size, width, alpha, curve, fromTick, lifeTicks, count, tiers, reduced, batch, priority }`
- ตัวแปลสูตรเขียนลง batch เดิม

**ข้อดี**
- แบบฟอร์มของทีม A แมปเข้าข้อมูลได้ 1:1 (ข้อ 6)
- คำนวณงบ tris จากสูตรได้ล่วงหน้า (เทสต์ static)
- การ์ดสี G-1 ตรวจที่ข้อมูลได้
- ตัว KayKit เป็นแค่ override ของสูตร

**ข้อเสีย**
- ต้องย้ายเอฟเฟกต์ที่ผ่านการตรวจแล้ว (DES-007 F1–F8 และคำตอบรอบ 2) เข้าสูตร ซึ่งเป็นพื้นที่ regression ใหญ่
- ต้องคง hash เดิมทุกชิ้น
- เสี่ยงเปลี่ยนภาพโดยไม่ตั้งใจ ซึ่งนับเป็นการเปลี่ยนดีไซน์ (ADR-007)

### ทาง C · ไลบรารีอนุภาคภายนอก (three.quarks 0.18.0, MIT) · ต้นทุน **L** · ความเสี่ยงสูง
**ข้อดี**
- มี trail, sub-emitter และ billboard ครบ

**ข้อเสีย**
- ต้องให้เจ้าของอนุมัติการติดตั้ง (CLAUDE.md ข้อ 3, 6)
- ขนาดราว 2.0 MB ก่อน bundle (รายงาน VFX research ข้อ 8.3)
- texture ตัวอย่างติด BLOCKED
- ตัวเรนเดอร์แยก = draw call เพิ่ม **ขัด L3 +0**
- ยังไม่ได้ทดลองรัน
- ซ้ำกับระบบที่มี

### ทางที่แนะนำ
- **ตอนนี้:** ทาง A (รวมการรวม batch −1 call เป็นตัวเลือก)
- **สกิลใหม่ที่ทีม A ส่งมา:** ใช้ทาง B แบบค่อยเป็นค่อยไป สูตรใช้กับ **สกิลใหม่เท่านั้น** ส่วนของเดิมย้ายเมื่อมีเวลาและ hash ยังคงเดิม
- **ทาง C:** ไม่แนะนำจนกว่าทีม A จะต้องการความสามารถที่ระบบเดิมทำไม่ได้ (REQ-016 Q9)

---

## 6) VFX Production Pipeline: ผลิต 1 สกิลโดยไม่เขียนระบบใหม่ (ข้อเสนอ)

### 6.1 แบบฟอร์มสูตรที่ทีม A ต้องกรอก
ทีม B ไม่เติมค่าเอง ช่องที่ว่างให้ส่งกลับเป็นคำถาม

| กลุ่ม | ช่อง |
|---|---|
| ผูกกับ sim | ruleset · event ที่เริ่ม (`action-start` / `attack-pulse` / `hit` / `needle-*` / `field-*`) · ใช้ระยะ/มุม/ความกว้างจาก `tuning.ts` ตัวไหน (ห้ามตั้งเอง, ADR-002) · เมื่อ cancel / ผู้เล่นล้ม / respawn ให้ทำอย่างไร |
| ต่อชั้น (ทำซ้ำต่อชั้น) | primitive (จากรายการข้อ 2) · จุดยึด (blade sockets / ส่วนโค้งของ sim / ผิวเป้า / ราก ผู้เล่น / พื้นที่จุด) · สี (คีย์ palette เท่านั้น) · ขนาด/ความกว้าง/ความสูง (ม.) และ cap เป็น CSS px ถ้ามี (แบบ `fit()` `ninjaFxCore.ts:203`) · alpha สูงสุด + เส้นโค้ง (linear/ease) · tick เริ่ม/อายุ · จำนวนชิ้น |
| tier | ชั้นนี้มีใน Low / Medium / High หรือไม่ · reduced-motion ทำอย่างไร · ลำดับตัดเมื่อเต็มงบ (แบบ DES-007 §3.4 "ตัดเศษ → ร่องหลบ ก่อน") |
| ความแรง | ตัวคูณต่อจังหวะ และคูณช่องใด (ขนาด / ความสว่าง / จำนวน / อายุ) (§11 ข้อ 6) |
| ขอบเขต | เซย์รินอย่างเดียว หรือ KayKit ด้วย (§11 ข้อ 11) · override ต่อ look |
| งบ | draw call ที่เพิ่ม (L3 = 0) · tris สูงสุดต่อชั้น (ถ้าไม่ให้ ทีม B วัดแล้วส่งกลับ) |
| หลักฐานที่ต้องการ | tick ที่ต้องถ่าย (เช่น hit−1 / hit / hit+2 ตาม PM pack ข้อ 7) |

### 6.2 ขั้นตอน
1. **ทีม A** ส่ง DES + แบบฟอร์ม → PM ตรวจว่าครบหรือไม่ แล้วส่งคำถามกลับ (ห้ามเดาค่า)
2. **ข้อมูล:** ทีม B ใส่ค่าใน `FX` / `LFX` / `LOOKS` (ทาง A) หรือในตารางสูตร (ทาง B) หลัง flag ค่าเริ่มปิด
3. **เทสต์ vitest** (ไม่ใช้เบราว์เซอร์):
   - อยู่ในระยะ/กรวยของ sim (แบบ `ninjaFx.test.ts` "the edge stays inside the sim range")
   - cancel แล้วหายทันที
   - การ์ดสี G-1/G-2
   - demand tris ≤ เพดาน (แบบ `kaykitFx.test.ts:126-135`)
   - flag ปิดแล้ว hash เท่าเดิม
4. **preview:**
   - ในเกม: `tools/qa/ninja-fx.mjs` / `vfx-layered.mjs` (หยุด sim ที่ tick ที่ต้องการ ถ่าย before/after และนับ call ในเฟรมเดียวกัน)
   - ด้วยมือ: `?qafreeze` + `__synesQA.stepTicks`, `window.__ninjaFx.snapshot()` / `__layeredFx.snapshot()` (`ninjaFx.ts:83-91`, `vfxLayered.ts:471-480`)
   - หน้าทดลองแยกจากเกม: `tools/exp/vfx-research/` (สำหรับทดลองรูปทรงก่อนเข้าเกม ไม่ import โค้ดเกม)
5. **เทสต์งบ:**
   - `__ninjaFx.calls()` / `__layeredFx.calls()` ต้องได้ `withFx − without` เท่าเดิม (+0 สำหรับ L3)
   - `snapshot().tris` < เพดาน
   - `tele-roi` / `vfx-roi` ขอบวงเตือนไม่เพี้ยน
6. **QA อิสระ** (ไม่ใช่ผู้ทำ) → ทีม A ตรวจภาพ/คะแนน (§11 ข้อ 8) → เจ้าของอนุมัติ → วัด PC / Android / iPhone ก่อนเปิดเป็นค่าเริ่ม (OA-10)

---

## 7) Prototype Plan (ยังไม่ทำ · ต้องรออนุมัติ)

| ขั้น | ทำอะไร | ไฟล์ที่จะแตะ | เกณฑ์รับ | รออะไร |
|---|---|---|---|---|
| P0-a | การ์ดสี G-1/G-2/G-4/G-5 (เทสต์อย่างเดียว) | `tests/vfxGuard.test.ts` (ใหม่) | เทสต์ผ่านกับโค้ดตอนนี้ หรือรายงานรายการที่ตก (gold/blossom) ให้ทีม A | เกณฑ์ ΔE/hue จาก PM หรือทีม A · ไม่ต้องรอ OA-1 (ผู้เล่นมองไม่เห็น) |
| P0-b | เทสต์ demand ของ `ninja-fx` ทั้ง 7 look × Medium/Low × กรณีหนัก, fps 30/60/120 | `tests/ninjaFxAnswers.test.ts` หรือไฟล์ใหม่ | ได้ตัวเลข headroom ของ 640 | – |
| P0-c | ทาง A: extract primitive + palette ไฟล์เดียว (refactor) | `src/render/fxPrim.ts` (ใหม่), `ninjaFxCore.ts`, `vfxLayered.ts`, `vfxskill.ts`, `skillfx.ts` | hash สามเหลี่ยมเท่าเดิมทั้ง 2 batch ทุก look · `npm test` + typecheck · draw call เท่าเดิม | PM อนุมัติให้แตะโค้ด (กะนี้ห้ามแตะโค้ด) |
| P0-d (ตัวเลือก) | รวม `layered-fx` + `ninja-fx` เป็น batch เดียว | `ninjaFx.ts`, `vfxLayered.ts`, `tools/qa/ninja-fx.mjs`, `vfx-layered.mjs` | ภาพ hash/พิกเซลเท่าเดิม · calls −1 · hook QA ยังแยกนับได้ | PM ตัดสิน (perf ไม่เปลี่ยนภาพ) |
| P1 | `?feel=1` ส่วน VFX: trail หลายชั้น + ตัวคูณความแรงต่อจังหวะ ใน batch เดิม | `ninjaFxCore.ts` (`FX.trail`, trail `:226-243`, spark `:302-349`), `kaykitFx.ts` (`FxLook`), `ninjaFx.ts` (อ่าน flag), เทสต์ `ninjaFx*.test.ts`, `kaykitFx.test.ts`, `tools/qa/ninja-fx.mjs` | **+0 call** · demand ≤ 640 · flag ปิด = hash เดิม · trail หายภายในค่าที่ทีม A กำหนด · การ์ดสีผ่าน · `tele-roi` ขอบไม่เพี้ยน · ภาพ hit−1/hit/hit+2 ทุกจังหวะ · PC เท่านั้นจนกว่าจะมี OA-10 | **OA-1** + **OA-6** (ฉบับแก้ DES-007: C2, C3) + ค่าทีม A **§11 ข้อ 5** (ชั้น/สี/กว้าง/tick/อายุ), **ข้อ 6** (คูณอะไร), **ข้อ 11** (เซย์รินหรือ KayKit ด้วย, C7) |
| P2 | วงเวทพื้นสกิล/อัลติตาม DES-022 §4 ด้วย `ring`/`polar`/`disc` เดิม | `vfxLayered.ts` หรือสูตร | +0 call · G-2 ผ่าน · เนื้อในวงเตือนไม่ถูกย้อม (G-3) | OA-1 + ทีม A ยืนยันสี (C11) |

- กล้องและเสียงของ L3 ไม่อยู่ในรายงานนี้ (C1, C4, C5)
- ถ้า §11 ข้อ 11 = "เซย์รินเท่านั้น" ให้แยกด้วย `look === LOOKS.seyrin` ในจุดที่ trail วาด เพราะ KayKit ใช้ batch และโค้ดเดียวกัน (C7)

---

## 8) สิ่งที่ยังไม่ทราบ
1. fps, fill-rate และเวลา CPU ของการสร้าง FxBuf ทุกเฟรมบน Android/iPhone จริง (ทั้งหมดวัดบน PC/SwiftShader) · fps ในเบราว์เซอร์ของแอปถูกจำกัดราว 30 (PM pack ข้อ 0)
2. headroom จริงของ `ninja-fx` 640 tris เมื่อ trail หลายชั้น เพราะยังไม่มีเทสต์ demand และ trail แปรตาม fps
3. กรณีหนักบน Low เกิน +3 หรือไม่ (ninja + layered + notes + Particles จากยา) **ยังไม่ได้วัด**
4. เกณฑ์ตัวเลขของการ์ดสี (ΔE / ระยะ hue) และ gold/blossom ที่ห่างสีสงวนราว 15° ยอมรับได้หรือไม่ (ทีม A, REQ-016 Q3 ยังไม่ตอบ)
5. NeutralToneMapping ทำให้สี VFX บนจอเลื่อนเข้าใกล้สีสงวนหรือไม่ (เทสต์ตรวจก่อน tone mapping)
6. REQ-016 ยังไม่มีคำตอบทีม A (รูปแบบ 1/2/3/4) · ค่าทั้งหมดใน `LFX` และ `LOOKS` เป็นค่าชั่วคราวของทีม B ที่ PM ทีม B ตรวจแทนทีม A (`vfx-layered-v01/README.md` B1–B10, `kaykitFx.ts:6`) และยังไม่มีการตรวจย้อนหลังของทีม A
7. **ตัวเลขใน C2 ของ PM pack อาจล้าสมัย:**
   - PM pack อ้าง DES-007 §8.4.5 ว่าประกายคอมโบ 1/2 = 0.16/0.10 ม., 3 tick, 18 px
   - โค้ดใช้คำตอบรอบ 2 ข้อ 9 คือ 0.24/0.14 ม., 4 tick, 6S–18S px (`ninjaFxCore.ts:56-64`, `DES-007-vfx-sizes-answers.md` ข้อ 9)
   - ฉบับแก้ DES-007 ควรอ้างค่ารอบ 2
8. อนุภาคสีส้ม/แดงหลังวงเตือนของมอนเล็กใน `ninja-roam-1` (`view.ts:637-642`) ตั้งใจหรือไม่ (ปูถูกตัดไปแล้วตาม DES-010 F-3)
9. ลำแสงอัลติบังศัตรูมากแค่ไหนที่ 844×390 จริง (ยังไม่ได้ถ่ายภาพวัด)

**โมเดลสำหรับขั้นถัดไป (CLAUDE.md ข้อ 5.2):**
- ตรวจรายงานนี้และเลือกเกณฑ์การ์ดสี: Opus
- P0-a / P0-b / P0-c / P1 (โค้ดและเทสต์ตามค่าที่ได้): Sonnet
- ทาง B (ถ้าเลือก) ส่วนออกแบบ `EventTrack` + ตัวแปลสูตร: Opus วางแผน แล้ว Sonnet ลงมือ
