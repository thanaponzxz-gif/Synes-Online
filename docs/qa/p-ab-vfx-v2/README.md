# P-AB · VFX v2 "Prismatic Flow" (ต้นแบบหลังธง ยังไม่อนุมัติ)

**Task ID:** P-AB (Track A: เอฟเฟกต์ต่อสู้ · Track B: ภาพสกิล) + ขอบเขตเพิ่มของ PM: Kenney Asset Utilization & Premium VFX (P0) และชุด mesh CX-V ของ Codex
**สาย:** `lane/vfx-prismatic-v2` (worktree `C:/SYNES_ASSETS/_repo_worktrees/vfx-v2`) ฐาน `main` `e8322d8` · commit ในเครื่องเท่านั้น ยังไม่ push/merge
**ทำโดย:** ทีม B (Claude Opus 5.5) · 2026-12-02 · **ค่าทุกค่าเป็นข้อเสนอ "ค่าทดลอง รอทีม A"** (ADR-007) ชื่อ Prismatic Slash, Crystal Burst, Arcane Storm, Meteor Rain, Crystal Starfall, Lumen Vortex, Ultimate Signature Burst เป็นชื่อชั่วคราว
**เครื่องที่ทดสอบ:** PC เท่านั้น (Edge headless, SwiftShader) · **Android: NOT TESTED · iPhone: NOT TESTED** · ตัวเลขทั้งหมดเป็นของ SwiftShader บน PC ไม่ใช่ GPU จริงหรือมือถือ

## 1. ข้อเท็จจริง: ทำอะไรไปแล้ว

- `?fx=v2` (ruleset ninja เท่านั้น, dev server หรือบิลด์ทดสอบ Seyrin): batch ใหม่ `fx-v2` **แทน** batch `layered-fx` ของ REQ-016 จึงไม่เพิ่ม draw call ในจังหวะสกิล ตัวเดียวทำทุกชั้น: ทาง blade, ส่วนโค้งฟัน, แกนสว่าง, ประกายกระทบ, อนุภาคแตกกระจาย, แสงนุ่ม, คลื่นกระแทก, การสลายตัว (ทุกอย่างเป็น quad/ribbon ใน buffer เดียว)
  - ตีปกติ 1/2/3 ต่างกัน: ทิศฟัน (ทแยงลง / ตวัดกลับ / ทแยงหนัก), สี (lumen / violet / lavender), ความแรง 1.0 / 1.2 / 1.5 (DES-022 §4), รูปโค้งของชุด CX-V คนละชิ้น (a/b/c) งอให้พอดีกรวยของ sim · ตีที่ 3 มีเศษคริสตัล, คลื่นกระแทก, หนามผลึก, ฝุ่น, ควัน · คริมีดาว magic_03 + รอยข่วน · ศัตรูที่โดนมีวงตอบสนองที่ตัว
  - หลบ: แนวเส้นทางที่วิ่งจริง, เส้นลม, ฝุ่นจุดเริ่ม, ฝุ่นแสงสลาย · หลบเพอร์เฟกต์: ดาวคริสตัล + คลื่น
  - สกิล 1 Echo Needle: แสงตอนปล่อย, หัวเข็มตามตำแหน่ง sim, หาง, จุดกระทบ
  - สกิล 2 Chime Storm: 3 แบบสลับได้ `&storm=A|B|C` (A Prismatic Meteor Rain · B Crystal Starfall · C Arcane Storm) รัศมี 4.5 m, อายุ 96 tick, 7 คลื่นทุก 9 tick **เท่า sim เดิม** เปลี่ยนเฉพาะภาพ (ไม่ได้อนุมัติการเปลี่ยน ruleset ของสกิล 2) ชั้น: ชาร์จที่ผู้ร่าย → วงรูนหลายชั้น + เส้นขอบอ่านง่าย + กำแพงวงต่ำที่สว่างขึ้นทุกคลื่น → ของตก (อุกกาบาตคริสตัล / ดาว / สายฟ้า) → จุดตกเป็นวงคลื่น แสงวาบ เศษคริสตัล → หมอกในวง → ฝุ่นแสงตอนสลาย
  - สกิล 3 Resonant Knot: Lumen Vortex (เกลียวของชุด CX-V) ดูดเข้า → ฟันใหญ่ตามกรวยจริง + แถวหนามคริสตัลแตกตามแนวฟัน (ไม่ใช่วงบนพื้นอีกอัน)
  - อัลติ Lumen Loom: ออร่า + เกลียวขึ้นรอบตัว (buildup) → ฟัน 3 จังหวะตาม pulse ของ sim → Signature Burst (กลีบบัว, เสาแสงแคบ **เริ่มเหนือหัว 1.8 m**, เสี้ยวจันทร์วน, เศษคริสตัล, คลื่น 2 วง, แสงบนพื้นรอบ ๆ) → สลายนุ่ม **ไม่มีแฟลชเต็มจอ ไม่มีกะพริบเร็ว**
  - `&afterimage=1` (opt-in แยก): เงาร่างเป็นเส้นตามกระดูก (ไม่ clone mesh, +0 draw call) ตอนหลบและตอนอัลติ **ขัดกับ DES-007 §3.4** ดูข้อ 6
  - `&fxhooks=1`: ส่ง event `synes-fx-phase` ({effect, phase, tick, x, z}) ตามเฟส anticipation → buildup → release → peak → impact → sustain → dissipation ให้สายเสียงไปเสียบ (ยังไม่มีเสียง)
  - `&fxstyle=1` = REQ-016 แบบ 1 (mesh อย่างเดียว ไม่โหลด atlas) · `&fxkit=0` = ไม่ใช้ชุด mesh CX-V (กลับไปใช้รูปเรขาคณิตของทีม B)
- `?vfxlab=1`: ห้องทดลองแยก ไม่ใช่รอบเล่น (World ไม่ถูก step, ไม่มี /run/start, ไม่มีรางวัล) ใช้ฉาก กล้อง แสง tone mapping ของเกม มีหุ่นเป้าและ **วงเตือนสีส้มของเกมจริงวางไว้ให้เห็นว่าไม่มีอะไรทับ** เลือกได้: เอฟเฟกต์ในเกม 7 อย่าง + แนวคิด 7 อย่าง, ระดับ L/M/H, สกิล 2 A/B/C, สไตล์ 1/3, เปิด/ปิดชุด mesh, หยุด/ทีละ tick/ช้า ×0.25 และตัวเลข calls/tris/programs/textures สด · QA hook `window.__vfxLab`
- ไลบรารี (ไม่มีเอนจินใหม่): `fxV2Lib.ts` presets energy trail, slash arc, impact spark (เส้น + texture), glow, flash, particle burst, dust, smoke, shockwave, magic ring, crystal particles, falling particles, vortex, dissipation, crit star, twinkle, ground light · ทุกตัวกำหนด สี/ขนาด/หมุน/อายุ/จำนวน/opacity/frame ใน atlas/blend (additive ↔ alpha ในค่าเดียว)/billboard, ground, velocity, crystal · อนุภาคเป็นฟังก์ชันบริสุทธิ์ของ (seed, index, อายุ) ไม่มี state ต่ออนุภาค · timeline มาตรฐาน 7 เฟสต่อเอฟเฟกต์ใน `TIMELINES`
- Pooling: บันทึกเอฟเฟกต์เป็น array ขนาดคงที่ สร้างครั้งเดียว (swing 4, hit 12, dodge 3, needle 6) ไม่มี allocation ต่อการตี (มีเทสต์)
- งบต่อระดับ (ของ batch นี้เอง ค่าทดลอง รอทีม A): Low 1,400 / Medium 2,800 / High 3,600 สามเหลี่ยม, buffer จองครั้งเดียวที่ขนาด High, เกิน cap = ไม่วาด (นับ `refused`) · Low ตัดพื้นหลายชั้น, ลดอนุภาคเหลือ 0.3×, ไม่มีเศษคริสตัล
- สี: palette เย็นเท่านั้น lumen #5CF2E6, hi #C6FAF6, ขาว, violet #A78BFA, teal #2BB3A3, orchid #D395E2 + **ใหม่ 2 สี (ค่าทดลอง)** lavender #C9B8FF, deep #6B4FD8 · เทสต์ `tests/fxV2.test.ts` ไล่ **ทุกสีที่ทุกเอฟเฟกต์ปล่อยออกมาจริง** ทุกระดับ ทุกแบบ A/B/C มี/ไม่มี atlas ว่าไม่อยู่ในช่วง hue 320°–50° (กฎ vfxstyle.ts รวมทอง) และไม่เข้ากฎ r>0.9 g<0.6 b<0.45 (กฎ ninjaFx.test)
- วงเตือนยังวาดทับ: batch `fx-v2` renderOrder 4 (ใต้ ninja-fx 5 และใต้วงเตือน 10 ที่ไม่ใช้ depth test) depthWrite ปิด (มีเทสต์ + ภาพ lab)

## 2. Asset ที่ใช้ (experimental, flag-only, ยังไม่ APPROVED · ลงทะเบียนใน `docs/ASSETS.md` แล้ว)

| ไฟล์ | ที่มา | license | หมายเหตุ |
|---|---|---|---|
| `public/assets/exp/fx/vfx_prismatic_atlas_v01.png` (512², 128,170 B, SHA256 `6be5eade…4f4ce9`) | Kenney Particle Pack 1.1 zip SHA256 `b631d4b0…1d8958` 16 ไฟล์ "PNG (Black background)" ย่อ 512→256→128 เก็บเฉพาะความสว่าง (`tools/exp/fxV2/build-atlas.mjs`) รายชื่อ + SHA256 ทีละไฟล์ใน `atlas_v01.json` · ซ้ำกับ 14 แบบของ REQ-016 10 แบบ (trace_06, circle_02, circle_05, flare_01, star_07, star_09, magic_02, magic_03, twirl_02, smoke_07) เพิ่มใหม่ 6 (slash_02, slash_04, scratch_01, spark_05, dirt_01, light_01) ไม่ใช้ flame_05 / muzzle_04 (รูปไฟ) circle_03 magic_05 | CC0 1.0 | ย้อมสีในโค้ดเท่านั้น ไม่มี flame/muzzle (ห้ามสีส้ม) · โหลดเป็น map+alphaMap ของ material เดียวกัน (NoColorSpace) |
| `public/assets/exp/fx/kit/*.glb` 10 ชิ้น (884 tris, ~92 KB) | ชุด mesh CX-V v01 ของ Codex (`C:/SYNES_ASSETS/_work/vfx_mesh_kit_v01/`, `build_fx_kit.py`, Blender 5.3.0) · SHA256 ทุกไฟล์ตรงกับ `report.json` ของชุด | ของโปรเจกต์ (สคริปต์ ไม่มี asset ภายนอก) | slash_arc a/b/c, meteor_crystal, ring_wall, ground_rune_ring_segments, light_pillar, vortex_spiral, crystal_shard a/b · **ประทับลง batch เดียว** (แปลงเป็นรายการสามเหลี่ยมตอนโหลด แล้วคูณ transform บน CPU) = +0 draw call, +0 material · ไม่ใช้ ring_flat, star_quad_cross, afterimage_plane (ชุดบอกว่าต้องมี texture/shader สำหรับขอบจาง), trail_ribbon, rune_disc, shard_c |

ภาพอ้างอิงอารมณ์ `C:/SYNES_ASSETS/reference/vfx-mood-2026-12-02/` ใช้แค่ความรู้สึก ไม่ได้คัดลอกและไม่อยู่ใน repo

## 3. วิธีเปิด (dev server)

```
npx vite --port 5301 --strictPort --host 127.0.0.1
http://127.0.0.1:5301/?ruleset=ninja-roam-1&offline&autostart&seed=7&fx=v2            # ในเกม
  เพิ่มได้: &storm=B (หรือ C) · &afterimage=1 · &fxhooks=1 · &fxstyle=1 · &fxkit=0 · &placeholder · &debug
http://127.0.0.1:5301/?vfxlab=1                                                       # ห้องทดลอง (&q=low|medium|high &fx=<ชื่อ>)
node tools/qa/fx-v2.mjs http://127.0.0.1:5301 docs/qa/p-ab-vfx-v2 game medium      # ก่อน/หลัง + ตัวเลข (game|lab|ident)
```
ระดับภาพในเกมใช้ `localStorage['synes.quality']` ตามเดิม

## 4. ก่อน / หลัง (ฉากเดียวกัน seed 7, `?placeholder`, sim หยุดแล้ว step ทีละ tick ทั้งสองรอบ: input เดียวกัน → sim และกล้องเดียวกัน)

แต่ละภาพ: แถวบน = ปิดธง (เกมปกติ: ninja-fx + REQ-016 layered) · แถวล่าง = `?fx=v2` · 6 เฟรม เลขคือ tick นับจากเริ่มท่า (Medium)

| เอฟเฟกต์ | ภาพ |
|---|---|
| ตีปกติ 1-2-3 | `game-medium-combo.jpg` |
| ตีที่ 3 (finisher) | `game-medium-finisher.jpg` |
| หลบ (+ เพอร์เฟกต์) | `game-medium-dodge.jpg` |
| สกิล 1 | `game-medium-skill1.jpg` |
| สกิล 2 (แบบ A) | `game-medium-skill2.jpg` |
| สกิล 3 | `game-medium-skill3.jpg` |
| อัลติ | `game-medium-ult.jpg` |
| สกิล 2 แบบ A / B / C ใน lab (6 จังหวะ) | `lab-skill2-A.jpg`, `lab-skill2-B.jpg`, `lab-skill2-C.jpg` |
| แนวคิด 7 แบบ × Low / Medium / High | `lab-<ชื่อ>-LMH.jpg` |

## 5. ตัวเลข (SwiftShader บน PC เท่านั้น)

### 5.1 ในเกม: ปิดธง vs `?fx=v2` เฟรมเดียวกัน (เฟรมที่ฉากมี tris มากที่สุดใน 6 เฟรมของแต่ละท่า)

| ระดับ | เอฟเฟกต์ (เฟรมที่ tris มากสุด) | draw calls ปิดธง → v2 (v2 ปิด batch) | tris ทั้งฉาก ปิดธง → v2 | programs ปิดธง → v2 | textures ปิดธง → v2 | tris ของ fx-v2 (6 เฟรม) |
|---|---|---|---|---|---|---|
| low | combo | 110 → 111 (110) | 169,819 → 170,085 | 24 → 25 | 62 → 63 | 204 · 266 · 60 · 288 · 232 · 336 |
| low | finisher | 117 → 118 (117) | 169,133 → 169,365 | 26 → 27 | 62 → 63 | 12 · 232 · 246 · 374 · 404 · 70 |
| low | dodge | 113 → 114 (113) | 164,227 → 164,249 | 25 → 26 | 62 → 63 | 16 · 20 · 28 · 32 · 28 · 22 |
| low | skill1 | 106 → 106 (105) | 163,329 → 162,913 | 25 → 26 | 62 → 63 | 6 · 12 · 18 · 18 · 50 · 56 |
| low | skill2 | 109 → 109 (108) | 164,299 → 164,539 | 24 → 25 | 62 → 63 | 76 · 574 · 818 · 710 · 760 · 582 |
| low | skill3 | 106 → 105 (104) | 163,655 → 163,549 | 25 → 26 | 62 → 63 | 254 · 254 · 650 · 484 · 406 · 144 |
| low | ult | 108 → 108 (107) | 164,183 → 164,413 | 25 → 26 | 62 → 63 | 696 · 994 · 760 · 916 · 946 · 4 |
| medium | combo | 111 → 112 (111) | 184,966 → 185,306 | 25 → 26 | 63 → 64 | 248 · 340 · 90 · 384 · 300 · 864 |
| medium | finisher | 119 → 118 (117) | 185,451 → 186,486 | 27 → 27 | 63 → 64 | 30 · 300 · 314 · 1110 · 1208 · 722 |
| medium | dodge | 115 → 116 (115) | 178,509 → 178,537 | 26 → 27 | 63 → 64 | 22 · 26 · 38 · 42 · 38 · 28 |
| medium | skill1 | 107 → 107 (106) | 178,041 → 177,237 | 26 → 27 | 63 → 64 | 10 · 12 · 20 · 22 · 76 · 102 |
| medium | skill2 | 110 → 110 (109) | 179,293 → 179,297 | 25 → 26 | 63 → 64 | 98 · 894 · 1204 · 1198 · 1240 · 922 |
| medium | skill3 | 106 → 106 (105) | 178,457 → 178,453 | 26 → 27 | 63 → 64 | 292 · 294 · 1266 · 1086 · 958 · 554 |
| medium | ult | 109 → 109 (108) | 179,221 → 179,731 | 26 → 27 | 63 → 64 | 1054 · 1472 · 1280 · 1816 · 1976 · 370 |
| high | combo | 172 → 173 (172) | 344,495 → 345,649 | 33 → 34 | 65 → 66 | 272 · 380 · 106 · 438 · 346 · 1154 |
| high | finisher | 180 → 179 (178) | 344,973 → 346,458 | 35 → 35 | 65 → 66 | 44 · 346 · 368 · 1506 · 1658 · 1096 |
| high | dodge | 174 → 175 (174) | 332,607 → 332,635 | 34 → 35 | 65 → 66 | 28 · 32 · 44 · 48 · 44 · 28 |
| high | skill1 | 166 → 166 (165) | 332,139 → 331,353 | 34 → 35 | 65 → 66 | 14 · 12 · 22 · 28 · 92 · 120 |
| high | skill2 | 170 → 170 (169) | 335,967 → 336,367 | 33 → 34 | 65 → 66 | 134 · 1172 · 1670 · 1530 · 1636 · 1214 |
| high | skill3 | 165 → 165 (164) | 332,555 → 332,911 | 34 → 35 | 65 → 66 | 330 · 332 · 1626 · 1408 · 1260 · 754 |
| high | ult | 168 → 168 (167) | 333,319 → 334,499 | 34 → 35 | 65 → 66 | 1360 · 1848 · 1656 · 2398 · 2646 · 556 |

สรุป: ในจังหวะสกิลจำนวน draw call **เท่าเดิม** (batch v2 แทน batch REQ-016) · ในจังหวะตีปกติ v2 **+1 draw call** เทียบเกมปกติ เพราะ batch REQ-016 วาดเฉพาะตอนใช้สกิล (รวมเอฟเฟกต์ผู้เล่นยังไม่เกิน +3: ninja-fx +1, notes +0/+1, fx-v2 +1 ไม่ขยับเพดาน DES-007 §3.4 +5 Medium / +3 Low) · programs +1 และ textures +1 (atlas 512² ≈ 1.4 MB บน GPU รวม mipmap ประมาณการ) เมื่อ v2 เปิด

### 5.2 ห้องทดลอง: เฟรมที่หนักที่สุดของแต่ละอย่าง (สุ่มทุก tick ทั้ง loop)

| แนวคิด / เอฟเฟกต์ | Low (tris ของ fx-v2 / cap) | Medium | High | draw calls เพิ่ม |
|---|---|---|---|---|
| prismatic-slash | 236 / 1400 (tick 27) | 356 / 2800 (tick 28) | 434 / 3600 (tick 28) | +1 |
| crystal-burst | 182 / 1400 (tick 11) | 514 / 2800 (tick 11) | 742 / 3600 (tick 11) | +1 |
| arcane-storm | 584 / 1400 (tick 11) | 966 / 2800 (tick 65) | 1278 / 3600 (tick 66) | +1 |
| meteor-rain | 842 / 1400 (tick 55) | 1474 / 2800 (tick 73) | 2134 / 3600 (tick 73) | +1 |
| crystal-starfall | 706 / 1400 (tick 11) | 1870 / 2800 (tick 39) | 3106 / 3600 (tick 39) | +1 |
| lumen-vortex | 432 / 1400 (tick 39) | 784 / 2800 (tick 39) | 1036 / 3600 (tick 39) | +1 |
| signature-burst | 810 / 1400 (tick 12) | 1196 / 2800 (tick 12) | 1510 / 3600 (tick 12) | +1 |
| combo | 308 / 1400 (tick 33) | 656 / 2800 (tick 33) | 858 / 3600 (tick 33) | +1 |
| finisher | 312 / 1400 (tick 10) | 660 / 2800 (tick 10) | 862 / 3600 (tick 10) | +1 |
| dodge | 32 / 1400 (tick 9) | 50 / 2800 (tick 9) | 64 / 3600 (tick 9) | +1 |
| skill1 | 56 / 1400 (tick 10) | 98 / 2800 (tick 12) | 116 / 3600 (tick 13) | +1 |
| skill2 | 964 / 1400 (tick 64) | 1442 / 2800 (tick 37) | 1828 / 3600 (tick 37) | +1 |
| skill3 | 606 / 1400 (tick 15) | 998 / 2800 (tick 15) | 1238 / 3600 (tick 15) | +1 |
| ult | 960 / 1400 (tick 10) | 1704 / 2800 (tick 25) | 2256 / 3600 (tick 25) | +1 |

ทุกอย่างอยู่ใต้ cap ของระดับนั้น ไม่มีสามเหลี่ยมถูกตัด (`refused` 0) · ที่ใกล้ cap ที่สุด: Crystal Starfall บน High 3,106 / 3,600 (86%) · ตัวเลขดิบ `lab-numbers.json`, `game-medium-numbers.json` (Low/High ในเครื่อง ไม่ commit ภาพ)

### 5.3 ปิดธง = เกมเดิม (`ident-flags-off.json`)

เกมไม่ใส่ธง seed 7 `?qafreeze` + `Math.random` ล็อก, 10 จุดตรวจ (ก่อนกด, ตีปกติ, สกิล 3, สกิล 2) รัน branch 2 รอบ และ `main` `e8322d8` (git archive, server แยก port 5302) 2 รอบ
- draw calls, triangles, programs, textures **เท่ากันทุกจุดทั้ง 4 รอบ**
- hash ภาพ **เท่ากัน 3 จุดแรก** (ก่อนมี input) · หลังกดตี hash ต่างกัน **แม้รันบิลด์เดียวกันสองรอบ** (branch กับ branch, main กับ main) จึงเป็นความไม่ deterministic ของการวาดเดิม ไม่ได้มาจากงานนี้ และพิสูจน์ด้วยภาพแบบพิกเซลต่อพิกเซลหลังมี input ไม่ได้
- เทสต์ซอร์ส: `main.ts` ไม่มี import แบบ static ของ v2, โหลด `fxV2.ts` เฉพาะ `fx=v2` และ `vfxLab.ts` เฉพาะ `vfxlab=1` + `NINJA_OK` (บิลด์ปกติตัดทิ้ง), ไม่มีธง = `withLayeredFx` เหมือนเดิม

## 6. สถานะทีละข้อ

| ข้อ | สถานะ | หลักฐาน / หมายเหตุ |
|---|---|---|
| ตีปกติ 1/2/3 ต่างกันชัด, ตีที่ 3 หนักสุด | PASS (ภาพรอทีม A: REVIEW) | `game-medium-combo.jpg`, `-finisher.jpg`, เทสต์ |
| คริ | PASS ใน lab · ในเกม NOT TESTED (QA ไม่ได้บังคับให้คริ) | lab `finisher` |
| ศัตรูตอบสนองเมื่อโดน (วงที่ตัว) | PASS | ภาพ combo/finisher |
| หลบ / หลบเพอร์เฟกต์ | PASS (แก้บั๊กแล้ว: เดิมถูกลบระหว่างวิ่ง) | `game-medium-dodge.jpg`, เทสต์ regression |
| สกิล 1 / 2 / 3, อัลติ เอกลักษณ์ต่างกัน ไม่ใช่วงพื้นทุกอัน | PASS (REVIEW: ภาพ) | ภาพ skill1/2/3/ult |
| Meteor Storm A/B/C สลับได้ ระยะ/เวลา/จำนวนครั้งเท่า sim | PASS ใน lab · ในเกมถ่ายเฉพาะ A (`&storm=B/C` เปิดได้ ยังไม่ถ่าย) | `lab-skill2-*.jpg` |
| Signature Ultimate ไม่มีแฟลชเต็มจอ ไม่บังผู้เล่น/วงเตือน | REVIEW | ไม่มีแฟลชเต็มจอ, เสาแสงเริ่มเหนือหัว, แต่จังหวะ pulse 3 ยังมีแสงขาวรอบตัวมาก |
| afterimage แยก opt-in | PASS (ทำงาน) · ขัด DES-007 §3.4 | ตรวจในเบราว์เซอร์: tris เพิ่ม, `afterimage:true` |
| phase hooks สำหรับเสียง | PASS (event ออกครบ release→dissipation ของหลบ, anticipation→dissipation ของตี) | สคริปต์ตรวจในเครื่อง |
| `?vfxlab=1` 7 แนวคิด × L/M/H | PASS | `lab-*-LMH.jpg` |
| สีสงวน (ส้ม/แดง) ไม่ปรากฏ | PASS | `tests/fxV2.test.ts` |
| วงเตือนวาดทับ | PASS | renderOrder 4 < 10, lab มีวงส้มอ้างอิง |
| draw calls ≤ เพดาน, ไม่ยก cap เดิม | PASS ในสกิล (+0) · REVIEW ในตีปกติ/หลบ (+1 เทียบเกมปกติ, รวมยัง ≤ +3) | ข้อ 5.1 |
| pooling ไม่มี allocation ต่อการตี | PASS | เทสต์ pool คงที่หลัง 200 ครั้ง |
| ปิดธงเหมือนเดิม | PASS (calls/tris/programs/textures + ภาพก่อน input + เทสต์ซอร์ส) · ภาพหลัง input พิสูจน์ไม่ได้ (เกมเดิมไม่ deterministic) | ข้อ 5.3 |
| `npm test` / `npm run typecheck` / `npm run build` | ดูท้ายไฟล์ | |
| Android | NOT TESTED | |
| iPhone | NOT TESTED | |
| PC GPU จริง (ไม่ใช่ SwiftShader) / FPS | NOT TESTED | |

## 7. ปัญหาที่รู้ (ข้อเท็จจริง)

1. **ขัด DES-007 §3.4:** ทางฟันของ DES-007 หายใน 3 tick แต่ v2 ค้าง 3/3/5 tick หลังฟันจบ + ควันจาง · Signature Burst ค้าง ~28 tick หลัง pulse สุดท้าย · afterimage (DES-007 ห้ามสำเนาร่าง) จึงทำเป็น opt-in แยก
2. ขนาดแสงกระทบ (0.5–0.8 m) ยังไม่ได้วัดเป็น px เทียบเพดาน 18/24 px ของ DES-007 §8.4.5 น่าจะเกินบนจอใกล้
3. บนทรายสีอ่อน การบวกแสง (additive) ทำให้สีเย็นออกเหลือง-ขาว จึงเปลี่ยนชั้นพื้นของสกิล 2 เป็น alpha เกือบทั้งหมด · บนหญ้าพื้นวงยังดูเป็นสีมิ้นต์อ่อน (REVIEW)
4. v2 ใช้ palette เดียวกับทุกตัวละครที่เลือก (KayKit ด้วย) DES-022 §11 ข้อ 11 ยังเปิดอยู่
5. ของเดิมที่ไม่ใช่ v2: อนุภาคยา #8dffb0 อยู่นอก batch (+1 call), อนุภาคมอนตัวเล็กสีส้ม/แดงใน `view.ts` (ไม่ได้แตะ)
6. lab เปิดแล้วมี request 404 หนึ่งรายการใน console (ยังไม่ทราบว่าไฟล์ไหน ไม่กระทบการทำงาน)
7. ระหว่างทำ เครื่องมีโหลด CPU สูงจากเซสชันอื่น เทสต์เดิม 2 ตัว (`ninja.test`, `seyrinAnim.test`) timeout 5 s หนึ่งรอบ แล้วผ่านเมื่อรันซ้ำ (ไม่ได้ import โค้ด v2)
8. กล้องสั่น/impulse ตาม DES-022 §4 (0.5/0.75/1.5 px) ไม่ได้ทำใน v2 (ninja-fx เดิมยังทำงาน)

## 8. คำถามถึงทีม A (สิ่งที่ยังไม่ทราบ)

1. REQ-016 เลือกแบบไหน: v2 ทำเป็นแบบ 3 (mesh + texture Kenney) + ชุด mesh CX-V · `&fxstyle=1` = แบบ 1 (mesh อย่างเดียว) · แบบ 2 (texture บน quad อย่างเดียว) ไม่ได้ทำแยก
2. สกิล 2 เลือก A / B / C หรือไม่ใช้เลย
3. อายุทางฟันและ Signature Burst: ยอมให้ยาวกว่า DES-007 หรือให้ตัดกลับเป็น 3 tick
4. afterimage อนุญาตหรือไม่ (DES-007 §3.4 ห้าม)
5. +1 draw call ตอนตีปกติ (รวมยังไม่เกิน +3) รับได้ไหม หรือให้รวม batch v2 กับ ninja-fx
6. ค่าความแรง 1.0/1.2/1.5 ควรคูณอะไร (DES-022 §11 ข้อ 6): ตอนนี้คูณความกว้างขอบ แสง และจำนวนประกาย
7. อนุมัติสีใหม่ lavender #C9B8FF และ deep #6B4FD8 หรือไม่
8. cap ต่อระดับ 1,400 / 2,800 / 3,600 สามเหลี่ยม
9. ชุด mesh CX-V: ชิ้นไหนผ่าน (ใช้ 10 ชิ้น) และต้องการให้ทำ shader ขอบจางสำหรับ ring_flat/star/afterimage_plane ไหม
10. สี v2 ใช้กับตัวละคร KayKit ด้วยหรือให้แต่ละตัวมี look เอง (DES-021)

## 9. ข้อเสนอ (ยังไม่ใช่การตัดสินใจ)

- คงไว้หลังธงจนทีม A เลือกแบบ (ข้อ 8.1–8.2) แล้วค่อยรวมเป็นตัวแทน batch REQ-016 ทีละส่วน: ตีปกติ → สกิล 2 → อัลติ
- ก่อนรวมต้องทดสอบบน Android และ iPhone จริง (FPS, ความร้อน) เพราะตัวเลขนี้เป็น SwiftShader
- ให้สายเสียงเสียบที่ `synes-fx-phase`
- โมเดลขั้นถัดไป: **Opus** ตรวจผล/ตัดสินดีไซน์ร่วมกับทีม A และเขียนใบขอ · **Sonnet** ใส่ค่าที่ทีม A เลือก, ปรับ cap, งานซ้ำ · Fable ไม่จำเป็น

## 10. ไฟล์ที่เปลี่ยน

- `src/main.ts` (2 จุดหลังธง) · ใหม่: `src/exp/fxV2.ts` (batch three.js, โหลด atlas/kit, afterimage, hooks), `fxV2Prims.ts` (palette, รูปพื้นฐาน, atlas UV), `fxV2Lib.ts` (presets + timeline), `fxV2Concepts.ts` (ฟัน, กระทบ, AOE A/B/C, vortex, signature, แนวคิด), `fxV2Core.ts` (อ่าน event ของ sim, pool), `fxV2Kit.ts` (ประทับ mesh CX-V), `fxV2Script.ts` (event ของ lab/เทสต์), `vfxLab.ts`
- `tests/fxV2.test.ts` · `tools/qa/fx-v2.mjs` · `tools/exp/fxV2/build-atlas.mjs`
- `public/assets/exp/fx/vfx_prismatic_atlas_v01.png`, `public/assets/exp/fx/kit/*.glb` (10)
- `docs/ASSETS.md` (2 แถว) · `docs/qa/p-ab-vfx-v2/*`
- ไม่แตะ `shared/**`, `server/**`, hitbox, ดาเมจ, คูลดาวน์, จังหวะ, hit marker, ระยะ, ruleset


## 11. ผลตรวจก่อน commit (PC)

- `npm test`: 41 ไฟล์ 742 เทสต์ผ่าน (รวม `tests/fxV2.test.ts` 22 เทสต์)
- `npm run typecheck`: ผ่าน · `npm run build`: ผ่าน (บิลด์ปกติไม่มีโค้ด v2 แต่ไฟล์ใน `public/assets/exp/fx/` ~220 KB ถูกคัดลอกไปด้วยตามกลไก public ของ Vite โดยไม่ถูกโหลด)
- QA: `fx-v2.mjs game` Low/Medium/High 24/24 ทุกระดับ · `lab` 43/43 · `ident` 4 รอบ (ข้อ 5.3)
- `node tools/qa/lifecycle.mjs`: NOT TESTED ในสายนี้ (ไม่ได้แตะ server/รอบเล่น)
