# VFX Research 2026-11-29: ทรัพยากรฟรี, license และตัวอย่างประกอบชั้น 3 รูปแบบ

**ผู้ทำ:** ทีม B (Claude Code, Fable 5.2) · **วันที่อ่านหน้าเว็บและไฟล์ทั้งหมด:** 2026-11-29
**ใบขอออกแบบที่คู่กัน:** `docs/design/REQ-016-vfx-layered-style.md`
**ผลของงานนี้:** ยังไม่มีอะไรเข้าเกม ไม่ได้ติดตั้ง package ไม่ได้ดาวน์โหลดไฟล์ ไม่ได้ซื้อ ไม่ได้สมัครบัญชี

## 0. คำสั่งของเจ้าของ (2026-11-29, ยกคำมาตรง ๆ)
> ปรับข้อกำหนด VFX Research ของ Synes Online ดังนี้
> - Budget สำหรับ VFX Asset = 0 บาท
> - ห้ามซื้อ Asset จาก Quarks Marketplace
> - ศึกษา Source Code และ Examples ฟรีจาก https://github.com/Alchemist0823/three.quarks
> - ศึกษาตัวอย่างจาก https://demo.quarks.art/
> - สำรวจ https://kenney.nl/assets/particle-pack
> - สำรวจ Asset ฟรีจาก https://itch.io/game-assets/free/tag-cc0/tag-vfx
> - ตรวจสอบ PixelFX และ Asset Library ที่เรามีอยู่ก่อนแล้ว
> - ให้ความสำคัญกับ Stylized 3D VFX มากกว่า Pixel Art
> - ตรวจสอบ License ของ Code, Texture และ Asset แยกกันทุกชิ้น
> - ทดลองประกอบ VFX หลายชั้นด้วยทรัพยากรฟรี
> - เสนอ Reference และตัวอย่างเคลื่อนไหว 3 รูปแบบให้ Team A เลือก
> - ห้ามติดตั้งเข้าเกมหลักก่อนอนุมัติ
> - ปฏิบัติตามกฎเหล็กของโปรเจกต์ทั้งหมด

ระหว่างทำ เจ้าของส่งภาพอ้างอิง 4 ใบในแชต (ไม่มีข้อความประกอบ): **Windleaf Blessing**, **Prismatic Wind Slash**, **Astral Bloom Cataclysm**, **Petalstep Rush** ทุกใบเขียนธีม "Prismatic Windleaf Forest" และมีหัวข้อแยกชั้น VFX

## 1. สรุปผล

| หัวข้อ | ผล | หลักฐาน |
|---|---|---|
| ข้อกำหนด VFX Research ฉบับก่อนใน repo | **ไม่พบ** | ค้นคำ "VFX Research", "quarks", "PixelFX" ใน `docs/`, `src/`, `AGENTS.md`, `.agents/`, `.codex/` ของ checkout หลักและ worktree `free-roam`, `seyrin-engine` ไม่มีผลลัพธ์ |
| PixelFX | เจ้าของยืนยัน 2026-11-29: "PixelFX" = **PVFX Foundry** (nerijs) · license **PASS** (CC0) แต่เป็น Pixel Art 2D ทั้งชุด · **ยังไม่มีไฟล์ในเครื่อง** | ข้อ 3.5, แถว L16 / L16d |
| Asset Library ที่มีอยู่ | ตรวจแล้ว (ข้อ 2) | `ASSET_LIBRARY_REPORT.md` + ไฟล์ license ในแต่ละชุด |
| three.quarks (โค้ด) | license **PASS** (MIT) · ทดลองรันจริง **NOT TESTED** | ข้อ 3.1 |
| ตัวอย่างของ three.quarks (texture, JSON, glb) | **BLOCKED** ไม่มีข้อความ license แยก | ข้อ 3.1 |
| demo.quarks.art | อ่านหน้าแรกแล้ว · ใช้เป็นภาพอ้างอิงการเคลื่อนไหวเท่านั้น | ข้อ 3.2 |
| Quarks Marketplace | **ไม่ใช้** (ของมีราคา, เจ้าของห้าม) | ข้อ 3.2 |
| Kenney Particle Pack | license **PASS** (CC0) · มีไฟล์ในเครื่องอยู่แล้ว | ข้อ 3.3 |
| รายการ CC0 + VFX บน itch.io | **BLOCKED** หน้าเว็บตอบ HTTP 403 (หน้าตรวจบอต) | ข้อ 3.4 |
| ทดลองประกอบหลายชั้น 3 รูปแบบ + รูปแบบ 4 (PVFX Foundry) | **PASS บน PC** · Android **NOT TESTED** · iPhone **NOT TESTED** | ข้อ 4, `docs/qa/vfx-research/` |
| สีแดง #FF3355 / ส้ม #FF7A1A | ไม่มีในโค้ด · ภาพนิ่ง 24 ไฟล์: 0 พิกเซลใกล้สองสีนี้ (**PASS** เฉพาะภาพนิ่ง) · sheet ของ PVFX 7 ชุดมีสีใกล้ส้มจึงไม่ใช้ | ข้อ 5.1, 5.2 |
| เข้าเกมหลัก | **ไม่ได้ทำ** | ไม่มีไฟล์ใน `src/`, `shared/`, `public/` ถูกแก้ |

## 2. ของที่มีอยู่แล้ว (ข้อเท็จจริง)

### 2.1 VFX ที่เกมมีอยู่ (branch `claude/seyrin-engine-0af27e`, `5ab6ff6`)
- `src/seyrin/ninjaFxCore.ts` (410 บรรทัด) + `ninjaFx.ts`: VFX ของเซย์รินตาม DES-007 §3.4 วาดเป็นสามเหลี่ยมสีจาก event ของ sim รวมเป็น 1 batch (+1 draw call) ทุกระยะและเวลามาจาก `tuning.ts`
- `src/render/fx.ts`, `vfx.ts`, `vfxskill.ts`, `skillfx.ts`, `vfxstyle.ts`: อนุภาค InstancedMesh, วงแหวน, ประกายแบบ `Points` 1 draw call (รูปดาวคำนวณใน shader), วัสดุวงเตือน
- **ทั้งหมดเป็นโค้ดของโปรเจกต์ ไม่มีไฟล์ texture และไม่มีไลบรารีอนุภาคภายนอก**
- `vfxstyle.ts` บันทึกข้อตกลงเดิมของ stage 1: เอฟเฟกต์ใช้สีฝั่งเย็นเท่านั้น (lumen / violet / teal / orchid) และเลี่ยงแถบสีอุ่น hue 320°–50° **รวม gold และ blossom** เพื่อไม่ให้ใกล้วงเตือน
- เพดานของ DES-007 §3.4: VFX ผู้เล่นเพิ่มได้ไม่เกิน +5 draw calls (Medium) / +3 (Low)

### 2.2 Asset Library `C:\SYNES_ASSETS\ASSET_LIBRARY\`
- โฟลเดอร์ `VFX\` มี 1 ชุด: **Vefects Zap VFX for Godot 1.0.3** (zip 21,537,676 bytes)
- ชุดอื่นในคลังเป็นตัวละคร แอนิเมชัน ฉาก ของประกอบ และเสียง ไม่ใช่ VFX

### 2.3 ชุด VFX อื่นที่พบในเครื่อง (อยู่ในโฟลเดอร์ของ TERRAVIA: `%USERPROFILE%\TERRAVIA\assets\packs\`)
อ่านอย่างเดียว ไม่ได้แก้ไฟล์ของ TERRAVIA

| ชุด | สิ่งที่อยู่ในชุด | ขนาด zip |
|---|---|---:|
| `kenney_particle_pack` | PNG 512×512 ขาวดำ 80 แบบ × 2 ชุด (พื้นโปร่ง / พื้นดำ) + ชุดหมุน + ตัวอย่าง Unity | 15,001,764 bytes |
| `binbun_battle_fx` (Battle FX รุ่นฟรี) | shader Godot 9 ไฟล์ (slash, swing, claw, shield, shards ฯลฯ), สคริปต์ `.gd` 4, ฉาก `.tscn` 6 (preset ว่าง) | 1,009,313 bytes |
| `binbun_hit_fx` (Stylized Hit FX รุ่นฟรี) | shader Godot 8 ไฟล์ (flare, four_point_star, impact_core, impact_slash, spiral_dust, streaks ฯลฯ), ฉาก 6 | 40,460 bytes |
| `binbun_loot_vfx` (Loot VFX) | shader Godot 4 ไฟล์, ฉาก 12, ไอคอน | 60,904 bytes |

- ชุดของ Binbun เป็น **VFX 3D แบบ stylized ที่สร้างด้วย shader ของ Godot** ไม่ใช่ Pixel Art และไม่ใช่ texture สำเร็จรูป three.js อ่านไฟล์ `.gdshader` / `.tscn` โดยตรงไม่ได้
- ไม่พบชุด Pixel Art VFX ในเครื่อง

## 3. แหล่งภายนอกที่สำรวจ (ข้อเท็จจริง)

### 3.1 three.quarks
- repo: https://github.com/Alchemist0823/three.quarks · ไฟล์ `LICENSE`: **MIT License, "Copyright (c) 2019 Forrest Sun"**
- `packages/three.quarks/package.json` และ npm registry (`npm view`, อ่านข้อมูลอย่างเดียว): รุ่น **0.18.0**, license MIT, `peerDependencies: three >=0.182.0` (เกมใช้ r187 อยู่ในช่วง), ต้องมี `quarks.core` (0.18.0, MIT, ไม่มี dependency ต่อ)
- ขนาดแตกไฟล์: three.quarks 1,327,765 bytes + quarks.core 714,917 bytes · ขนาดหลัง bundle ในเกม: **ยังไม่ทราบ**
- ความสามารถตาม README: batch renderer (WebGL และ WebGPU), อนุภาคแบบ billboard / stretched billboard / mesh / trail, emitter ทรงจุด ทรงกลม ครึ่งทรงกลม กรวย วงกลม ผิว mesh และ grid, behavior สี/ขนาด/หมุนตามอายุ แรง การโคจร texture sheet และ sub-emitter, โหลดเอฟเฟกต์จาก JSON ด้วย `QuarksLoader`
- ตัวอย่างอยู่ที่ `packages/quarks.examples/` (17 demo เช่น `explosionDemo`, `trailDemo`, `subEmitterDemo`, `softParticleDemo`, `muzzleFlashDemo`, `turbulenceDemo`)
  - `trailDemo.js`: ระบบอนุภาค 1 ชุด ใช้ `ConeEmitter`, `RenderMode.Trail`, `SizeOverLife`, `ColorOverLife`, `ApplyForce`, `ApplyCollision` และ `textures/texture1.png` (แผ่น 10×10)
  - `explosionDemo.js`: โหลด `ps.json` ที่ชื่อเอฟเฟกต์เขียนว่า "explosion (Unity Exported)"
- **โฟลเดอร์ `public/textures/` (13 ไฟล์ + โฟลเดอร์ `cube/`) และ `public/` (`ps.json`, `AcidBoiling.json`, `subEmitter2.json`, `leave.glb`) ไม่มีไฟล์ license, เครดิต หรือ readme** ชื่อไฟล์ 3 ไฟล์ขึ้นต้นด้วย "cfxr" และ JSON ระบุว่า export จาก Unity จึงเป็นไปได้ว่าไฟล์เหล่านี้มาจากที่อื่น (เป็นข้อสังเกต ไม่มีหลักฐานยืนยันที่มา)
- ตัวแก้ไขบนเว็บ https://quarks.art/create: แผน Free เขียนว่า export เป็น JSON ไม่ได้ · แผน Starter 12 USD ต่อเดือนจึง export ได้

### 3.2 demo.quarks.art และ quarks.art
- https://demo.quarks.art/ มี 4 หน้า: Vanilla Three.js, WebGPU, Benchmark, React Three Fiber · **ไม่มีข้อความ license หรือเครดิตของ asset บนหน้านี้**
- https://quarks.art/store (Marketplace): ทั้ง 24 รายการในหน้า 1 ติดราคา 3 USD ไม่มีรายการที่เขียนว่าฟรี · ไม่พบข้อความ license ของ asset ที่ขาย
- Terms of Service ของ quarks.art (ฉบับ 1.0, แก้ล่าสุด 2024-06-25) ให้สิทธิ์ใช้เว็บไซต์ "solely for your own personal, noncommercial use"
- ทีม B ไม่ได้เปิดหน้ารายการสินค้า ไม่ได้สมัคร และไม่ได้ดาวน์โหลด

### 3.3 Kenney Particle Pack
- https://kenney.nl/assets/particle-pack: license บนหน้าเขียนว่า **"Creative Commons CC0"** · 80 ไฟล์ ขนาด 512×512 · แท็ก particle, shader, vfx · ดาวน์โหลดได้โดยไม่ต้องจ่าย (มีปุ่มข้ามการบริจาค)
- https://kenney.nl/support: "all game assets on the asset pages are public domain licensed (CC0)" และไม่บังคับเครดิต
- สำเนาในเครื่อง: `License.txt` ในชุดเขียนว่า "Particle Pack (1.1) … License (Creative Commons Zero, CC0)" · zip SHA256 `b631d4b07f7002549fdcf155f01141ad482f79f3440e4e301eed49ce5f1d8958`
- หน้าเว็บแสดงรุ่น 1.0 (ออกปี 2018) แต่ไฟล์ในเครื่องเขียน 1.1: **ยังไม่ทราบ**ว่าต่างกันอย่างไร
- เนื้อหา: วงแหวน จุดนุ่ม ดาว 4 แฉก แสงแฟลร์ รอยฟันโค้ง เส้นแสง ควัน วงเวท ประกายไฟ ทั้งหมดเป็นภาพขาวดำนุ่ม ใช้ย้อมสีและซ้อนแบบ additive ได้ ไม่ใช่ Pixel Art

### 3.4 itch.io (CC0 + VFX)
- https://itch.io/game-assets/free/tag-cc0/tag-vfx ตอบ **HTTP 403** พร้อมหน้าตรวจบอต ("Just a moment...") ทั้งจากเครื่องมืออ่านเว็บและเบราว์เซอร์ในแอป ทีม B ไม่ข้ามการตรวจนี้ จึง**ไม่ได้รายการจากหน้านี้เลย**
- หน้าที่เปิดได้ (ของผู้ทำที่มีชุดอยู่ในเครื่องแล้ว):
  - https://binbun3d.itch.io/battle-fx: "Asset license: Creative Commons Zero v1.0 Universal" · ดาวน์โหลดแบบตั้งราคาเอง รุ่นเต็มต้องจ่าย 3.49 USD ขึ้นไป
  - https://binbun3d.itch.io/loot-vfx: "Asset license: Creative Commons Zero v1.0 Universal" · ไฟล์เสริมต้องจ่าย 0.50 USD ขึ้นไป
  - หน้ารวมของ Binbun3D มีชุดอื่นอีกหลายชุด (Explosion FX, Hit FX, Beam, Portal, Magic Projectiles ฯลฯ) บางชุดติดราคา 2.99 USD · ยังไม่ได้อ่าน license ทีละหน้า
- แท็ก "cc0" บน itch.io ผู้อัปโหลดเป็นคนใส่เอง จึงยังไม่ใช่หลักฐาน license ต้องอ่านช่อง "Asset license" หรือไฟล์ในชุดทีละรายการ

### 3.5 PixelFX (ค้นรอบ 2 ตามคำสั่งเจ้าของ "ให้ทีมหามาให้ได้")
- **ในเครื่อง:** ไม่มีไฟล์หรือโฟลเดอร์ที่ชื่อมีคำว่า pixel…fx ในไดรฟ์ C: ทั้งไดรฟ์ (เครื่องมีไดรฟ์เดียว) · ไม่มีใน branch ใดของ repo · ไม่มีในเอกสารของ TERRAVIA, ความจำของ Claude, bookmark ของ Chrome/Edge · ประวัติแชต Claude ทุกเซสชัน (รวมที่ archive) มีคำนี้เฉพาะในคำสั่งของเจ้าของวันนี้
- **ร่องรอยเดียวที่พบ:** ในประวัติของ Codex วันที่ 2026-11-24 มีรายการแชตของ ChatGPT ชื่อ **"รีวิว PixelFX"** (แก้ล่าสุด 2026-11-22 12:54 UTC, เป็นแชต ChatGPT ธรรมดา ไม่ได้อยู่ในโปรเจกต์) เนื้อหาของแชตไม่อยู่ในเครื่อง ทีม B ไม่ได้เปิดบัญชี ChatGPT ของเจ้าของ
- **ใน repo มีชื่อใกล้เคียงตัวเดียว:** PixelLab ใน `docs/knowledge/TOOL_REGISTRY.md` สถานะ REJECTED เพราะเป็นเครื่องมือ Pixel Art 2D
- **บนเว็บไม่มีสินค้าชื่อ "PixelFX" ตรงตัว** ตัวที่ชื่อใกล้ที่สุดอยู่ในแถว L16a–L16e ของตารางข้อ 4 ทุกตัวที่อ่านได้เป็น **Pixel Art 2D** ไม่ใช่ Stylized 3D
- **ดาวน์โหลดแล้ว** (เจ้าของสั่ง "ดาวน์โหลดเลย" 2026-11-29): `PVFX-Foundry-1.2.0.zip` 29,630,787 bytes SHA256 `d9a76984f2db41a82738fcbe761a4dc933f15fef7b01473976b464bb721438ef` เก็บนอก repo · ในชุดมีแค่ PNG, JSON, Markdown, ข้อความ และ checksum ไม่มีไฟล์โปรแกรม · แต่ละเอฟเฟกต์มี 2 ระดับสี (`lit` = สีเต็มมีแสง additive, `strict` = จานสีจำกัด alpha 0/1) × 2 แบบจัดแผ่น (`grid`, `packed`) + `manifest.json` บอกเวลาแต่ละเฟรมและจุด pivot · `PROVENANCE.json` ระบุว่าวาดจากโปรแกรมเอฟเฟกต์ใน repo `arcanite24/pixel-vfx-studio` ด้วยชุดเครื่องมือ **pixelfx** (MIT, L20)
- **คำตอบ:** เจ้าของยืนยัน 2026-11-29: "PixelFX" = **PVFX Foundry** (nerijs) (https://nerijs.itch.io/pvfx-foundry) · 253 เอฟเฟกต์ sprite Pixel Art, `PVFX-Foundry-1.2.0.zip` 28 MB, "The sprite sheets and metadata are CC0 1.0", ติดแท็ก AI Assisted · ไม่มีในเครื่อง · ยังไม่ได้ดาวน์โหลด (ต้องให้เจ้าของยืนยันก่อน)
- **ที่มาของคำสั่ง (เจ้าของวางในแชต 2026-11-29 หลังค้นรอบ 2):** เป็นคำตอบของ ChatGPT ที่มี prompt คำสั่งนี้คำต่อคำ (แนะนำให้ส่ง Claude Code PM รุ่น Sonnet High) คำตอบนั้น**ไม่ได้อธิบายว่า PixelFX คืออะไร** เขียนแค่ว่าเป็นของ "ที่เรามีอยู่ก่อนแล้ว" ส่วนรายการแหล่งฟรีในคำตอบมี Kenney Particle Pack, three.quarks, PVFX Foundry (L16d) และ Magic FX 16 Animated Sprites (L19)
  - เจ้าของยืนยันแล้วว่าคือ PVFX Foundry · แชต "รีวิว PixelFX" (2026-11-22) เป็นคนละแชตกับคำตอบนี้และยังไม่ได้อ่าน (เบราว์เซอร์ของแอปยังไม่ได้ลงชื่อเข้า ChatGPT)

## 4. ตาราง license (แยกโค้ด / texture / asset)

ผล: **PASS** = อ่านข้อความ license จริงแล้วและใช้ได้ภายใต้งบ 0 บาทกับ repo สาธารณะ · **FAIL** = ใช้ไม่ได้ · **BLOCKED** = หาหลักฐานไม่ได้ · ทุกแถวอ่านเมื่อ 2026-11-29

| # | ชิ้น | ประเภท | license ตามหลักฐาน | หลักฐาน | ผล | หมายเหตุ |
|---|---|---|---|---|---|---|
| L1 | three.js r187 | โค้ด | MIT | ลงทะเบียนแล้วใน `docs/ASSETS.md` | PASS | ใช้อยู่ในเกม |
| L2 | three.quarks 0.18.0 | โค้ด | MIT, © 2019 Forrest Sun | `LICENSE` ใน repo + ช่อง license ของ npm | PASS | ยังไม่ติดตั้ง ต้องให้เจ้าของยืนยันก่อน (CLAUDE.md ข้อ 3, 6) |
| L3 | quarks.core 0.18.0 | โค้ด | MIT | ช่อง license ของ npm | PASS | dependency ของ L2 |
| L4 | โค้ดตัวอย่าง `packages/quarks.examples/*.js` | โค้ด | MIT ของ repo (ไม่มีไฟล์ license แยกในโฟลเดอร์) | `LICENSE` ที่ราก repo | PASS | ใช้อ่านเป็นแนวทางเขียนโค้ด |
| L5 | texture ตัวอย่าง `quarks.examples/public/textures/*` (13 ไฟล์) | texture | ไม่มีข้อความ | ไม่มีไฟล์ license/เครดิตในโฟลเดอร์ | **BLOCKED** | ชื่อ "cfxr …" ชี้ว่าอาจมาจากที่อื่น ห้ามนำมาใช้ |
| L6 | เอฟเฟกต์ตัวอย่าง `ps.json`, `AcidBoiling.json`, `subEmitter2.json`, `leave.glb` | asset | ไม่มีข้อความ | เหมือน L5 | **BLOCKED** | `ps.json` เขียนว่า export จาก Unity |
| L7 | เอฟเฟกต์ใน demo.quarks.art | asset | ไม่มีข้อความบนหน้า | หน้าแรกของ demo | **BLOCKED** | ดูเป็นภาพอ้างอิงได้ ห้ามคัดลอกไฟล์ |
| L8 | Quarks Marketplace | asset | ไม่พบ license ของสินค้า · ราคา 3 USD ต่อรายการ | quarks.art/store | **FAIL** | เจ้าของห้ามซื้อ และเกินงบ 0 บาท |
| L9 | ตัวแก้ไข quarks.art/create | เครื่องมือ | แผน Free export JSON ไม่ได้ | หน้าราคา quarks.art | **FAIL** | ต้องจ่าย 12 USD/เดือนจึงได้ไฟล์ |
| L10 | Kenney Particle Pack | texture | CC0 1.0 | `License.txt` ในชุด + หน้า kenney.nl | PASS | ไฟล์อยู่ในโฟลเดอร์ TERRAVIA ดูข้อ 7 ข้อ 3 |
| L11 | Binbun3D Battle FX (รุ่นฟรี) | shader + สคริปต์ Godot | CC0 1.0 | `license.txt` ในชุด + หน้า itch | PASS | ใช้ตรง ๆ ใน three.js ไม่ได้ ต้องเขียนใหม่เป็น GLSL |
| L12 | Binbun3D Stylized Hit FX (รุ่นฟรี) | shader Godot | CC0 1.0 | `license.txt` ในชุด | PASS | เหมือน L11 · ยังไม่ได้อ่านหน้า itch ของชุดนี้ |
| L13 | Binbun3D Loot VFX | shader Godot | CC0 1.0 | หน้า itch (ในชุดที่แตกไว้ไม่มีไฟล์ license) | PASS | เหมือน L11 |
| L14 | Vefects Zap VFX for Godot 1.0.3 | texture + mesh + shader + เสียง | EULA เฉพาะ: ห้ามแจกแยกและห้ามอัปโหลดขึ้น repo สาธารณะ | `Licenses\Vefects\…__LICENSE.txt` | **FAIL** | repo ของ Synes เป็นสาธารณะ |
| L15 | รายการ CC0 + VFX บน itch.io | asset | ไม่ทราบ | HTTP 403 | **BLOCKED** | ต้องให้เจ้าของเปิดหน้าเอง |
| L16 | PixelFX = PVFX Foundry (เจ้าของยืนยัน 2026-11-29) | ดูแถว L16d | ดูแถว L16d | ยืนยันชื่อจากเจ้าของในแชต | ดู L16d | ไม่ใช่ชุดที่ "มีอยู่แล้ว" ในเครื่อง: ค้นทั้งไดรฟ์ C: ไม่พบ |
| L16a | Pixel Fx Designer (CodeManu) | เครื่องมือ Windows/macOS ทำเอฟเฟกต์ Pixel Art ออกเป็น sprite sheet / GIF | ราคา 9.97 USD ขึ้นไป (ลดจาก 19.95) · มีรุ่น demo 132 MB · ไม่พบข้อความ license ของผลงานที่ทำด้วยเครื่องมือ | https://codemanu.itch.io/particle-fx-designer | **FAIL** | มีราคา เกินงบ 0 บาท · เป็น Pixel Art |
| L16b | Free Pixel Effects Pack (CodeManu) | sprite Pixel Art 20 เอฟเฟกต์ 100×100 px (zip 1.4 MB) | ข้อความบนหน้า "public domain asset" แต่ช่อง Asset license เขียน CC BY 4.0 (ขัดกัน) | https://codemanu.itch.io/pixelart-effect-pack | **BLOCKED** | license สองที่ไม่ตรงกัน · เป็น Pixel Art |
| L16c | PixelFX Piper | เครื่องมือบนเว็บ ใส่เอฟเฟกต์ให้ภาพ Pixel Art ออกเป็น sprite sheet | ฟรี รับบริจาค · ไม่พบเงื่อนไขของผลงานที่สร้าง | https://www.producthunt.com/posts/pixelfx-piper (ยังไม่ได้อ่าน pixelfx-piper.com) | **BLOCKED** | เป็น Pixel Art |
| L16d | **PVFX Foundry 1.2.0 (nerijs) = PixelFX ที่เจ้าของหมายถึง** | sprite Pixel Art 253 เอฟเฟกต์, PNG 1,472 + JSON 2,813 ไฟล์ (zip 29,630,787 bytes) | `LICENSE.txt` ในชุด: CC0 1.0 **เฉพาะ** `effects/**/sprite-sheet.png`, `manifest.json`, `legacy/`, `pack.json` และเอกสาร · ไม่ครอบคลุมโปรแกรม Pixel VFX Studio, ซอร์สเอฟเฟกต์ และชื่อ/เครื่องหมายการค้า (ซึ่งไม่ได้อยู่ในชุด) · หน้า itch ติดแท็ก AI Assisted | ไฟล์ในชุด (ดาวน์โหลด 2026-11-29 ตามที่เจ้าของสั่ง, SHA256 `d9a76984…1438ef`) + https://nerijs.itch.io/pvfx-foundry | PASS | ไม่มีไฟล์โปรแกรมในชุด · ไฟล์ zip และไฟล์ที่แตกอยู่นอก repo · ภาพ 3 ชุดมีสีใกล้ส้มเตือน (ข้อ 5.1) |
| L16e | "pixel fx pack" บน OpenGameArt | ไม่ทราบ | ไม่ทราบ | https://opengameart.org/content/pixel-fx-pack ตอบ HTTP 403 | **BLOCKED** | |
| L19 | Magic FX: 16 Animated Sprites (1.snipper) | sprite 2D 16 เอฟเฟกต์เวท × 6 เฟรม ช่อง 128×128 + atlas JSON | คำอธิบายบนหน้าเขียน "License: CC0 1.0" · ไม่มีช่อง Asset license · ติดแท็ก AI Assisted (Graphics) | https://1snipper.itch.io/magic-fx-16-animated-sprites-cc0 | **BLOCKED** | หน้าเขียนว่า "This asset pack is currently unavailable" ดาวน์โหลดไม่ได้ · เป็น 2D ไม่ใช่ 3D |
| L20 | ชุดเครื่องมือ pixelfx (ที่ PVFX Foundry ใช้วาด) | โค้ด | MIT, © 2026 Patch, © 2026 Hugo Duprez | `THIRD_PARTY_NOTICES.txt` ในชุด · https://github.com/patch-gg/pixelfx commit `a841596` | PASS (ตามข้อความในชุด) | ไม่ได้อยู่ในชุด ระบุเป็นเครดิตเท่านั้น · ชื่อ "pixelfx" ตรงกับคำว่า PixelFX ของเจ้าของ · ยังไม่ได้อ่าน repo นี้ |
| L17 | โค้ดหน้าทดลอง `tools/exp/vfx-research/` (shader, เรขาคณิต, texture ที่วาดด้วย canvas) | โค้ด + texture | ของโปรเจกต์ | ทีม B เขียนเองในรอบนี้ | PASS | ไม่ได้คัดลอกโค้ดจาก L2–L4, L11–L13 |
| L18 | ภาพอ้างอิง 4 ใบของเจ้าของ | ภาพอ้างอิง | ไม่ทราบที่มาและเครื่องมือที่สร้าง | ได้รับในแชต 2026-11-29 | **BLOCKED** | ยังไม่มีไฟล์ใน repo |

## 5. การทดลองประกอบหลายชั้น

**ที่อยู่:** โค้ด `tools/exp/vfx-research/` (นอก `src/`) · ผลลัพธ์ `docs/qa/vfx-research/` (คลิป 9, ภาพคีย์เฟรม 9, ภาพแยกชั้น 9, ภาพนิ่ง 9, `stats.json`)

**เอฟเฟกต์ 3 แบบ** ทำตามหัวข้อแยกชั้นในภาพอ้างอิงของเจ้าของ (เป็นการอ่านภาพของทีม B เพื่อทดสอบเทคนิค ไม่ใช่ดีไซน์):

| ชื่อในหน้าทดลอง | ภาพอ้างอิง | ชั้น | ความยาว |
|---|---|---|---:|
| `slash` | Prismatic Wind Slash | core-arc, wind-trail, crystal-leaves, particles, ground, impact | 2.2 วินาที |
| `bless` | Windleaf Blessing | aura-ring, particles, rune-circle, sparkle, healing-wave | 2.9 วินาที |
| `bloom` | Astral Bloom Cataclysm | magic-sigil, crystal-bloom, light-beam, shockwave, debris-particles | 4.7 วินาที |

Petalstep Rush ยังไม่ได้ทำเป็นตัวอย่าง

**วิธีประกอบชั้น 3 รูปแบบ** (ตัวเลือกที่ส่งให้ทีม A):

| รูปแบบ | วิธีทำ | ทรัพยากรภายนอก | ภาพที่ได้ |
|---|---|---|---|
| **1: Mesh + shader** | ใบไม้ ผลึก กลีบ และดาวเป็น mesh เหลี่ยมไล่สี · วงเวทและแถบลมคำนวณใน shader | ไม่มี | ขอบคม เป็นเหลี่ยม ลายเส้นชัด |
| **2: Texture CC0 ซ้อนชั้น** | แผ่น quad หันเข้ากล้อง ย้อมสี ซ้อนแบบ additive · วงเวทและคลื่นใช้ภาพของ Kenney | Kenney Particle Pack 12 ไฟล์ | นุ่ม ฟุ้ง ขอบละลาย รายละเอียดตามภาพสำเร็จรูป |
| **3: ผสม** | รูปทรงหลักเป็น mesh เหลี่ยม + วงเวทจาก shader · แสงฟุ้ง ดาว และผิวลมใช้ภาพของ Kenney | Kenney Particle Pack 8 ไฟล์ | รูปทรงคม มีแสงนุ่มล้อม |

ตัวอย่างเคลื่อนไหว: `docs/qa/vfx-research/<fx>-style<1|2|3>.webm` (960×540, 30 เฟรมต่อวินาที)
ภาพคีย์เฟรม 5 จังหวะ: `<fx>-style<n>-keys.png` · ภาพแยกทีละชั้น: `<fx>-style<n>-layers.png` · ภาพนิ่ง: `<fx>-style<n>-peak.png`

**ตัวเลขจากหน้าทดลอง** (PC, 960×540, ณ เวลาของภาพนิ่ง · นับรวมพื้น 1 และตัวแทนตัวละคร 1–2 draw calls):

| เอฟเฟกต์ | รูปแบบ 1 | รูปแบบ 2 | รูปแบบ 3 |
|---|---|---|---|
| `slash` (draw calls / tris) | 19 / 2,230 | 19 / 1,246 | 19 / 1,438 |
| `bless` | 15 / 1,700 | 16 / 1,174 | 16 / 1,174 |
| `bloom` | 20 / 1,816 | 21 / 954 | 21 / 1,194 |

- ตัวเลขนี้เป็นของหน้าทดลองที่ยังไม่ได้รวม batch · ชั้นหนึ่งใช้ 1–3 draw calls · เกินเพดาน +5 / +3 ของ DES-007 §3.4 ทุกแบบ
- ขนาด texture ที่รูปแบบ 2 และ 3 ต้องโหลด: ไฟล์ละ 512×512 · น้ำหนักรวมหลังย่อหรือรวมเป็น atlas **ยังไม่ทราบ**

### 5.1 รูปแบบ 4: PVFX Foundry ("PixelFX") วางในฉาก 3D เดียวกัน
- หน้า `tools/exp/vfx-research/pvfx.html` วาง sprite sheet ของชุด (`lit/grid`) เป็นแผ่นหันเข้ากล้อง ใช้สี เฟรม และเวลาตามที่ชุดให้มา กรองแบบ nearest ไม่ย้อมสีใหม่ · กล้อง พื้น และตัวแทนตัวละครเหมือนรูปแบบ 1–3
- ทีม B เลือก sheet ที่ใกล้ภาพอ้างอิงเพื่อเทียบเท่านั้น (ไม่ใช่ดีไซน์): slash = `arcane/arcane-cast`, `melee/quickdraw-slash`, `wind/wind-blade`, `melee/spin-slash` · bless = `arcane/magic-circle`, `nature/bloom-heal`, `holy/regen-aura`, `wind/whirlwind` · bloom = `arcane/magic-circle`, `arcane/gravity-well`, `arcane/time-stop`, `arcane/dispel`
- **ตรวจสีด้วยสคริปต์** (`color-check.mjs`: พิกเซลที่ห่างจาก #FF7A1A หรือ #FF3355 ไม่เกิน 60 ในระยะ RGB): `holy/sanctuary` 9,091 พิกเซล, `holy/divine-beam` 1,921, `holy/resurrect` 1,331, `holy/holy-nova` 752, `holy/purify` 495, `nature/pollen-drift` 486, `nature/leaf-storm` 166 ใกล้สีส้มเตือน **จึงไม่ใช้ในตัวอย่าง** · sheet ทั้ง 12 ที่ใช้มี 0 พิกเซลใกล้ส้มหรือแดง · ชุดนี้มีอีก 253 เอฟเฟกต์ที่ยังไม่ได้ตรวจสี
- ผล: `<fx>-style4.webm`, `-keys.png`, `-layers.png`, `-peak.png`, `stats-style4.json` ใน `docs/qa/vfx-research/`
- draw calls / tris ณ ภาพนิ่ง (รวมพื้นและตัวแทน): slash 9 / 420, bless 10 / 244, bloom 6 / 236 · sheet ละ 1 texture (384×128 ถึง 1152×576)
- ภาพที่ได้: เม็ด pixel ใหญ่และขอบแข็งเมื่อขยายบนจอ 960×540 เพราะ sheet วาดไว้ที่ 48–144 px ต่อเฟรม · เป็นแผ่นแบนหันเข้ากล้อง ไม่มีความลึกแบบ 3D

### 5.2 ตรวจสีภาพนิ่งทุกรูปแบบ
ภาพ `-peak.png` และ `-keys.png` ทั้ง 24 ไฟล์ (รูปแบบ 1–4): **0 พิกเซลใกล้ #FF7A1A และ 0 พิกเซลใกล้ #FF3355** · ยังมีพิกเซลในแถบสีอุ่น (hue 320°–50°) ที่ `vfxstyle.ts` เลี่ยง: มากสุด bless รูปแบบ 4 (996 จาก 518,400) และรูปแบบ 1 (217) มาจาก blossom, gold และสีของชุด PVFX · ตรวจเฉพาะภาพนิ่ง ไม่ได้ตรวจทุกเฟรมของคลิป

## 6. สถานะการทดสอบ

| รายการ | PC | Android | iPhone |
|---|---|---|---|
| หน้าทดลองวาดได้ครบ 12 ชุด (3 เอฟเฟกต์ × 4 รูปแบบ) | **PASS** Edge 158 headless, ANGLE D3D11, GeForce RTX 3060 Ti, ไม่มี error ของหน้า (มีเพียง 404 ของ favicon) | NOT TESTED | NOT TESTED |
| คลิปเล่นได้จนจบ | **PASS** ตรวจ `slash-style3.webm`: 960×540, 75 เฟรม, 2.5 วินาที · อีก 8 คลิปอัดด้วยสคริปต์เดียวกัน ยังไม่ได้เปิดตรวจทีละไฟล์ | NOT TESTED | NOT TESTED |
| เวลาเฟรม / FPS | NOT TESTED | NOT TESTED | NOT TESTED |
| three.quarks รันกับ r187 | NOT TESTED (ยังไม่ได้ติดตั้ง) | NOT TESTED | NOT TESTED |
| ตรวจด้วยตาคนว่าไม่บังวงเตือน / HUD | NOT TESTED (หน้าทดลองไม่มีวงเตือนและ HUD) | NOT TESTED | NOT TESTED |
| เทสต์ของเกม (`npm test`, typecheck, lifecycle) | ไม่ได้รัน: งานนี้ไม่ได้แก้ `src/`, `shared/` หรือ `public/` | | |

## 7. สิ่งที่ยังไม่ทราบ
1. **PixelFX:** ตอบแล้ว = PVFX Foundry (เจ้าของยืนยัน 2026-11-29) · ยังไม่ทราบ: จะใช้กับ Synes หรือไม่ เพราะเป็น Pixel Art ขณะที่คำสั่งให้เน้น Stylized 3D (ให้ทีม A ตัดสินใน REQ-016)
2. **รายการ CC0 + VFX บน itch.io:** หน้ารายการเปิดไม่ได้ (403)
3. **ใช้ชุดที่เก็บในโฟลเดอร์ TERRAVIA กับ Synes ได้หรือไม่:** Kenney Particle Pack และชุดของ Binbun อยู่ใต้ `TERRAVIA\assets\packs\` · ADR-015 จดคำถามเดียวกันไว้ว่ายังไม่ได้ตัดสิน
4. **ไฟล์ CC0 ที่ย่อหรือรวมเป็น atlas แล้ววางใน `public/` ของ repo สาธารณะได้หรือไม่:** CC0 อนุญาตตามข้อความ license แต่กฎโปรเจกต์ห้าม commit ไฟล์ต้นทางของชุด ยังไม่มีมติเรื่องไฟล์ที่แปลงแล้วสำหรับ VFX
5. **ที่มาของภาพอ้างอิง 4 ใบ** (ใครสร้าง ใช้เครื่องมือใด) และภาพเหล่านี้เป็นทิศทางที่ทีม A รับรองแล้วหรือยัง
6. **สี:** ภาพอ้างอิงใช้ชมพู ทอง และผ้าพันคอสีแดง ขณะที่ข้อตกลงเดิมใน `vfxstyle.ts` เลี่ยง gold และ blossom ในเอฟเฟกต์ · ตัวอย่างทดลองใช้ blossom #FF9EC7 และ gold #FFC857 ตามภาพอ้างอิง
7. **ขนาด bundle และเวลาเฟรมของ three.quarks** บนมือถือ
8. **รุ่นของ Kenney Particle Pack:** หน้าเว็บ 1.0 ไฟล์ในเครื่อง 1.1
9. **FPS บน Android / iPhone** ของทุกรูปแบบ

## 8. ข้อเสนอของทีม B (ด้านเทคนิคและขั้นตอนเท่านั้น ดีไซน์เป็นของทีม A)
1. ส่ง REQ-016 พร้อมคลิป 9 ไฟล์ให้ทีม A เลือกรูปแบบประกอบชั้น เมื่อ Codex กลับมาใช้ได้ (หลัง 2026-12-01 22:33)
2. ขอให้เจ้าของเปิดหน้า itch.io เองในเบราว์เซอร์แล้วส่งลิงก์รายการที่สนใจ ทีม B จะอ่านช่อง "Asset license" ทีละหน้า
3. ถ้าทีม A ต้องการอนุภาคจำนวนมาก trail หรือ sub-emitter: ขอเจ้าของยืนยันการติดตั้ง `three.quarks@0.18.0` + `quarks.core@0.18.0` (MIT, รวมราว 2.0 MB ก่อน bundle) **บน branch ทดลองเท่านั้น** เพื่อวัดขนาด bundle และเวลาเฟรม ก่อนตัดสินว่าจะใช้ไลบรารีหรือเขียนเองต่อ
4. ไม่ใช้ texture, JSON และ glb จากตัวอย่างของ three.quarks จนกว่าจะมีหลักฐาน license (L5–L7)
5. ถ้าเลือกรูปแบบ 2 หรือ 3: รวม texture ที่ใช้เป็น atlas 1 แผ่น ลงทะเบียนใน `docs/ASSETS.md` และให้เจ้าของ APPROVED ก่อนเข้าเกม (CLAUDE.md ข้อ 5.2, 6)
6. งานเข้าเกมทุกชิ้นต้องรวมเป็น batch ให้อยู่ในเพดาน draw calls ของ DES-007 §3.4 และวัดบนมือถือจริง

**โมเดลสำหรับขั้นถัดไป (CLAUDE.md ข้อ 5.2):** ตรวจผลและเขียนคำถามต่อ = Opus · นำเข้าเกมตามดีไซน์ = Sonnet · เจ้าของสั่งใช้ Fable 5.2 ถึง 2026-11-30
