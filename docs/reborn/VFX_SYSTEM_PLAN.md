# VFX_SYSTEM_PLAN: Modular 2D VFX System (REBORN)
Status: Team A APPROVED WITH REVISIONS (DES-R003), revisions applied; OWNER start of implementation pending
มติ: [DES-R003](DES-R003-teamA-vfx-system.md) · ห้าม commit/push/merge/deploy · asset จริง/engine/implementation ยังรอเจ้าของ
ผู้ร่าง: PM / Claude Code (Opus 5.5 xhigh, architecture) · ประเมิน technical art: Codex gpt-6.1-sol high (job `vfx-eval`, 2026-12-12)
ฐาน: `main` `2a615eb` · spike `reborn/spike-s01` `d09b225` + instrumentation ที่ยังไม่ commit · มาตรฐาน: [VFX_STANDARD](VFX_STANDARD.md) v1.0 ([DES-R002](DES-R002-teamA-vfx-standard.md))
คู่กับ: [VFX_ASSET_SPEC](VFX_ASSET_SPEC.md) · ทุกเรื่องบนเครื่องจริง: **NOT TESTED**

## 1. หลักของแผน
- **ไม่สร้างระบบซ้ำ:** Gen-1 มีชิ้นที่ไม่ผูก engine อยู่แล้ว → ADAPT มาใช้ใน 2D แทนการเขียนใหม่ (ตาราง §2)
- **sim เป็นเจ้าของผล:** VFX อ่าน event อย่างเดียว · ไม่เปลี่ยน damage, cooldown, hitbox หรือ ruleset (ADR-002, C6)
- **data-driven:** สกิลใหม่ = ไฟล์ข้อมูล + ภาพจาก library · ไม่เขียนโค้ดใหม่ต่อสกิลหรือต่ออาชีพ
- **วงเตือนชนะ:** VFX อยู่ได้เฉพาะ Layer 1 / 2 / 4 · Layer 5–6 ปฏิเสธในตัว runtime (ADR-031)

## 2. Gap Analysis (ของที่มี → ช่องว่าง)
| ความต้องการ | มีแล้ว | ช่องว่าง | งาน |
|---|---|---|---|
| Hand-painted sprite | spike: atlas + Sprite (placeholder) | ไม่มีภาพจริงและ manifest | T5, A1 |
| Modular composition | Gen-1 `fxV2Lib` (layer = data, particle = ฟังก์ชันของ seed/index/age) | output เป็นสามเหลี่ยม 3D ต้องเปลี่ยนเป็นคำสั่ง sprite 2D | T2 |
| Flipbook | Pixi `AnimatedSprite`/`Spritesheet` | เลือกเฟรมจาก tick ยังไม่มี | T2, T3 |
| Atlas / batching | Pixi batcher (แตกเมื่อเปลี่ยน blend หรือเกิน texture slot) | ไม่มี packer RGBA ทั่วไป (Gen-1 ใช้ grid ตายตัว + Playwright) | T4 |
| Additive / alpha | spike มี normal/add | รวมได้เฉพาะชิ้นติดกันที่ไม่เปลี่ยน alpha compositing/depth | T3 |
| Animated fire texture | Pixi AnimatedSprite / TilingSprite | ยังไม่มีชิ้นจริง · เริ่มจาก flipbook 15 fps ก่อน shader | T3, T6 |
| UV scrolling | Pixi TilingSprite (batch ได้บางกรณี) | ไม่มีใน spike · texture ต้องแยกนอก atlas | T6 |
| Ground decal / projection | spike `projection.ts` (ฉาย x,z เป็นวงรี) · Gen-1 ground primitives | manifest ต้องบอก `space` (ground/upright/screen) | T2, T5 |
| Staggered projectiles | **Gen-1 `fireUlt.ts` FireUltCore/rainPlan/rainSpots** (seeded, ทุกลูกตกตรง pulse) | ย้ายเข้า core ใหม่ + รับรูปทรงพื้นที่จาก DTO | T2 |
| Impact flash | Gen-1 `fxV2Core` เปิด impact เฉพาะ hit จริง | ภาพ local highlight (ห้าม full-screen) | T3 |
| Environmental glow | Gen-1 glow primitive | light-pool วาดมือ (additive) ไม่ใช่ dynamic light | T3, A1 |
| Distortion (optional) | Pixi `DisplacementFilter` | ปิดทุก tier ใน pilot ไม่เป็น dependency ของ pilot | T6 (ภายหลัง) |
| Object pooling | Gen-1 fixed records · spike Pixi pool แบบ lazy | ต้อง prewarm ตามเพดาน tier | T2, T3 |
| Depth sorting | spike stable tuple sort (Layer 2) | ชิ้น VFX ต้องได้ sort key แบบ actor | T3 |
| Timeline controller | Gen-1 `fxV2Lib` phase + `vfxLab` seek | controller กลางที่ seek ได้ + เก็บสถานะนอก adapter (restore ตอนนี้ทำ VFX ที่ค้างหาย) | T2 |
| Quality L/M/H | Gen-1 `quality.ts` · spike tier + gate | caps ตาม VFX_STANDARD §C + ลำดับตัดชิ้น | T2 |
| VFX Sandbox | Gen-1 `vfxLab` (loop, pause, +1 tick, slow, seek, วงเตือนอ้างอิง) · `fxV2Script` (event สังเคราะห์จาก tuning) | หน้า 2D บน adapter เดียวกัน + ปุ่มปรับค่า + preset | T7 |
| ตัววัด | spike instrumentation (draws, coverage, overlap, alpha, lifecycle) | ยังวัดแค่สี่เหลี่ยมตรง ไม่อ่าน alpha ของภาพ · draw/texture ยังเป็นยอดรวมทั้งฉาก | T8 |
| Event fixture ของ pilot | sim มี ult 3 pulse (tick 6/12/18, ดาเมจ 24/32/64) | **spike ตอนนี้ใช้ variant `rain` (10 beat)** ต้องเปลี่ยน fixture เป็น variant 3 pulse เดิม (ไม่แก้ tuning/sim) | T1 |

## 3. Architecture Proposal
```
sim (shared/, ไม่แก้) ─events─▶ VFX Director (engine-free) ─VfxDrawItem[]─▶ scene builder ─▶ adapter (Pixi อันดับ 1 / Three ตัวเทียบ)
                                  ▲            ▲                                                    │
                    Effect Defs (JSON)   Asset Library manifest                         metrics (perf/*) · sandbox
```
| โมดูล | หน้าที่ | ที่มา |
|---|---|---|
| **Asset Library** (`vfx/library/`) | manifest ต่อชิ้น: หมวด (10 หมวด), frames, fps, pivot, `space`, blend ที่อนุญาต, tintable, ขนาดต่อ tier, atlas page · ใช้ร่วมทุกสกิลและอาชีพด้วย ID | ใหม่ (ตาม VFX_ASSET_SPEC) |
| **Effect Definition** (`vfx/defs/*.json`) | สกิล = รายการ component: asset ID, track (เวลาเริ่ม/ยาวเป็น tick, curve ของ scale/rotation/opacity/colour), layer 1/2/4, blend, tint, emitter, ตัวแปรต่อ tier | ADAPT จาก `fxV2Lib` presets |
| **Director + Timeline** | รับ event (action-start, attack-pulse, hit, cancel) → สร้าง effect record จาก pool → ทุกเฟรมคำนวณสถานะจาก `(event, tick, alpha)` ล้วน ๆ จึง seek/replay ได้ · เฟรมของ flipbook = `floor(age × fps / 30)` | ADAPT `fxV2Core` + `fxV2Lib` |
| **Emitters** | staggered projectile, spark burst, smoke · ตำแหน่งจาก hash ของ (action, wave, index) ไม่ใช้ `Math.random` · ทุกลูกตกตรง pulse ของ sim | ADAPT `fireUlt.ts` FireUltCore/rainPlan |
| **Quality + Budget guard** | เพดาน sprites/coverage/additive/draws ต่อ tier · เกินแล้วตัดตามลำดับ VFX_STANDARD A3 · ไม่ตัดวงเตือนหรือ core impact | ADAPT `quality.ts` |
| **Draw items + sort** | `VfxDrawItem` = sprite/flipbook frame/tint/blend/`space`/layer/sort key · Layer 2 เรียงกับ actor ด้วย tuple เดิม · รวมได้เฉพาะชิ้นติดกันที่ไม่เปลี่ยน alpha compositing/depth · runtime ปฏิเสธ Layer 5–6 รวม preset นำเข้า | ขยาย spike `scene.ts` |
| **Materials** | ค่าเริ่ม: sprite batch ปกติ (normal/add) · พิเศษ: UV scroll (TilingSprite), distortion (filter, ปิดใน pilot) · นับ draw แยกและมีเพดานต่อ tier | ใหม่ ใน adapter |
| **State นอก adapter** | active records/seed/age อยู่ใน Director; seek ใช้ events≤tick ปลายทางและ suppress one-shot เสียงย้อนหลัง; duplicate draw ไม่ยิงซ้ำ; restore สร้าง active ภาพและวงเตือนก่อนเปิด input; tier/กล้องไม่เปลี่ยน sim digest/pulse tick | แก้ช่องว่างที่ Codex พบ |
| **Metrics** | ต่อ component, rotated/clipped quad รวมส่วนใส; total renderer และ VFX attribution แยก; batch ปนรายงาน marginal delta พร้อมข้อจำกัด ไม่อ้าง VFX-only draws ตรงตัว | ADAPT spike `perf/*` |

- **R01–R03:** Director/action record ชุดเดียว: ADAPT `fxV2Core` รับ event, `fxV2Lib` ประเมินภาพ, `FireUltCore/rainPlan` วาง Meteor; ห้าม core เก่าสร้าง Meteor ซ้ำ และไม่นำ triangle caps/look Gen-1 มาเป็นมาตรฐานใหม่
- **DTO (T1):** runId, actionId, tick, ordinal, visualSeed, start/pulse/hit/cancel/end, shape/centre/facing/ruleset; dedupe ด้วย event key; seed ภาพแยก sim RNG; fixture non-rain เดิม 3 pulse ไม่ซ่อน 7 beat ของ rain แล้วอ้าง parity; ไม่แก้ tuning/sim
- **Pool/guard (R04–R05):** prewarm มี hard cap และสำรอง core impact แยกของตกแต่ง; ตัด detail→decal/field รอง→จำนวน meteor รอง/ความยาว trail โดยยังเห็นหัวกระสุน footprint หลักและทุก pulse; ไม่ตัด core impact/วงเตือน ไม่แตะ sim หรือขยายเพดานเพื่อรับภาพที่ pack ไม่ลง

**ตำแหน่งโค้ด:** ต้นแบบใน spike (`spike/reborn-s01/vfx/`, `lab/`) · หลังผ่าน gate และเลือก engine (OAR 9) ย้ายชุดเดียวไป `reborn/src/vfx/`, `reborn/src/lab/`, `reborn/tools/import/` ตาม TDD §6 โดยไม่เก็บสำเนาสองชุด

## 4. VFX Sandbox
- หน้าแยกจากเกม (ไม่มี run, reward หรือ input log) ใช้ Director + adapter ตัวเดียวกับเกม · ออกแบบตาม `vfxLab`
- **แหล่ง event:** synthetic จาก `fxV2Script` (อ่าน tuning อย่างเดียว) หรือ replay event ที่บันทึกจากเกม
- **ปรับค่าแบบ real-time:** scale, rotation, opacity, color, animation speed, spawn rate, particle count, blend (เฉพาะที่อนุญาต), layer (1/2/4 เท่านั้น), glow (halo gain ไม่ใช่ bloom), impact timing (เกิน ±1 tick ขึ้นธง "ไม่ตรง sim"), duration, quality preset
- **เล่น:** replay, pause, step ทีละเฟรมของ clip และทีละ tick, slow, seek (seek ได้ผลเท่ากับการเล่นถึงจุดนั้น)
- **Preset:** JSON มีเวอร์ชัน · บันทึกใน localStorage + ดาวน์โหลด/อัปโหลดไฟล์ · ใช้ DOM ธรรมดา ไม่เพิ่ม dependency
- **R06:** ทุก control มี min/max/unit/reset; แสดง synthetic/replay และ ruleset บนจอ พร้อม per-component toggle; impact offset เกิน ±1 tick หรือ footprint/blend/layer ผิดแสดง diagnostic และห้าม export production; duration/spawn rate ไม่สร้าง hit เพิ่ม; seek/frame-step แยก tick-step
- **ตรวจ:** วงเตือนอ้างอิงเปิดตลอด, ปิด VFX ที่ tick เดียวกัน, ภาพขาวดำ, กลางวัน/กลางคืน, Wide/Close/แนวตั้ง, heatmap, แผงงบ §C, overlay pivot/trim

## 5. Pilot: Meteor Storm
- **ใช้ variant 3 pulse เดิมของ sim:** action เริ่ม tick B · ระลอก 1/2/3 ตกที่ B+6 / B+12 / B+18 · จบ B+27 · ดาเมจ 24/32/64 (ระลอกสุดท้ายแรงสุดอยู่แล้วใน sim)
- **รูปทรงพื้นที่ขึ้นกับ ruleset:** aimed circle ศูนย์เป้าจริง รัศมี 4.5 ม.; no-aim cone ฐาน caster ทิศ facing ระยะ 4.5 ม. cosHalf .5 = 120°; open rune ไม่มีขอบปิด/ลาย danger; cone แตกแขนงใน sector ไม่วาดวงเต็ม; full canvas 9×9 ม. pivot กลางที่ apex, engine mask/ตำแหน่งจาก DTO; marker ไม่ใช้วัด hit และ impact base ทั้งชิ้นต้องอยู่ใน shape
- **วงเวทบนพื้นแยกจากเอฟเฟกต์หลัก:** component ของตัวเอง (Layer 1) เริ่มตอน action-start อยู่จนจบหรือถูกยกเลิก
- **อุกกาบาตเคลื่อนที่อิสระ:** emitter จาก FireUltCore · แต่ละลูกเริ่มคนละเวลา (เหลื่อมการมองเห็น) แต่ทุกลูกของระลอกตกตรง tick ของ pulse · ระลอกสุดท้ายใหญ่สุดด้วย scale/จำนวนภายใต้ ultimate coverage
- **ระเบิด + เปลวไฟตกค้าง:** impact 8-frame/30 fps ตรง pulse; residual หมวด 6 ใช้ 8-frame/15 fps source แต่มีชีวิตเฉพาะ [P+1,P+6) = 5 tick ≈167 ms; opacity ลดตลอด ไม่รอ loop ไม่เติมไฟ/เต้นซ้ำ ไม่มี DoT/ขอบปิด; รอบท้ายดับ B+24 ก่อนจบ B+27; ถ้าอ่านเป็น damage field แก้ silhouette/alpha ไม่เพิ่มดาเมจ
- **แสงกระทบสภาพแวดล้อม:** light-pool วาดมือแบบ additive บนพื้น/ใกล้จุดตก · กลางคืนตามค่าใน VFX_STANDARD §C
- **A/B ที่เจ้าของสั่งไว้:** (A) flipbook 16 เฟรมจากภาพ GPT Image ของเจ้าของ · (B) modular ตามข้างบน · วัดเทียบ คุณภาพ ความลื่น texture memory draw calls overdraw และ mobile sustained · **รอไฟล์ 16 เฟรมจากเจ้าของ**
- **งบ:** จองตาม [VFX_ASSET_SPEC §3](VFX_ASSET_SPEC.md) (pilot ได้ sprites 37.5% และ coverage 43–50% ของงบรวม ที่เหลือให้ effect อื่น 2 ชุด + บรรยากาศ)
- **คำตอบ 1/5/6:** Fire Bolt เป็น Basic 3 components ทุก tier: projectile + trail + impact ตัด cast charge/sparks แยกทั้งหมด; Meteor 8 components ตาม SPEC §4, Low ตัด decal+sparks เหลือ 6 คง light-pool; ไม่เพิ่ม smoke/shockwave เป็นชิ้นที่ 9
- หัวหลัก/core impact wave 1:2:3 = .60:.80:1.00; จำนวน meteor L=1/1/1, M=1/1/2, H=2/2/3 (ลูกหลักหนึ่ง ที่เหลือเล็กกว่า); wave 3 คงหินสามหน้าร้าวชัดทุก tier หนักด้วยหัว/impact ไม่ใช้ white flash/ยืด hit; peak coverage wave เป้า .45/.70/1.00 ของ reservation .30/.50/.75 ตาม tier รวมทุกชิ้นค้าง ไม่คูณต่อ meteor
- stagger launch จาก seed แต่ทุกลูกใน wave ลง P; Low ลูกเดียวต่อ wave ยังเคลื่อนอิสระข้าม wave; impact area อ่าน attack-pulse, target-hit spark อ่าน hit จริง; base ทั้งชิ้นอยู่ใน shape ถ้าไม่พอลด art footprint/เลื่อนภายใน ไม่ขยับ hitbox
- rune [B,B+27) จางเฉพาะส่วนซ้อน actor ไม่หมุน footprint; ที่ P แทน meteor/trail ด้วย impact ไม่วาดทับทั้งคู่; light-pool เริ่ม P ยาว 3 tick หนึ่ง pool ต่อ pulse gain L/M/H=.18/.24/.30 night ×.70; decal เริ่ม P+3 จางจบ≤P+8; cancel ล้างทั้งหมด; overlap≤4 และ decorative alpha รวม≤.25 ด้วย `1−Π(1−aᵢ)`; ทั้งหมดเป็น pilot art settings รอตรวจภาพจริง
- ground rune/decal/light-pool วาด flat แล้ว engine ฉายครั้งเดียว q=.65/v=.76 foot anchor ตาม TDD; flame/head/trail/impact upright ที่ anchor ฉายจากโลก ไม่บีบ q; neutral เป็น grayscale shading mask คง facet มืด/midtone กว้าง/highlight ขอบ/core เล็ก/ช่องใส ไม่ bake Neutral น้ำเงิน; vertex multiply ไม่เปลี่ยนสี่โทนอิสระ งานไฟ signature ใช้ fixed TA4 Fire คง core ครีม

## 6. Performance (Mobile First)
| ค่า | วัดอย่างไร | สถานะ |
|---|---|---|
| Draw calls | total renderer และ VFX attribution; batch ปนใช้ marginal delta พร้อมข้อจำกัด | T8 |
| Texture memory | allocation ledger atlas/standalone/RT + peak load ไม่ใช้ PNG bytes; VFX 8/16/24 MiB เป็นส่วนย่อย renderer 96/160/256 MiB; shared allocation นับครั้งเดียวใน total | T4, T8 |
| Coverage / alpha | rotated/clipped quad รวมส่วนใสเป็น coverage budget; texture alpha/actor silhouette ตรวจ alpha จริง overlap และภาพเสี่ยงแยก | T8 |
| Frame time | Probe 60 วิ p50/p95/p99, เฟรม >50/100 ms | มีแล้ว |
| Memory leak | restart 5, zone transition 10, context loss/restore และ baseline resources + heap เท่าที่อ่านได้ | ยังไม่สรุปสาเหตุ Three texture ค้างจาก loadZone/default textures จนหลักฐานครบ |
| Sustained FPS | PC≥60, iPhone/Android≥30 ทุก tier รวม PC-Low/mobile-High; mobile-High 60 เป็น stretch แยก; 60-second windows + p50/p95/p99/เฟรม >50/100 ms ตลอด 30 นาที ด้วย production art APPROVED | PC/iPhone/Android **NOT TESTED** |
| Device temperature | browser ไม่มี API อ่านอุณหภูมิ → ผู้ทดสอบจดก่อน/หลัง + ดูสัญญาณ throttle จาก frame time ที่ค่อย ๆ แย่ลง | ต้องใช้คน |
- **ห้ามสรุปว่าผ่าน Mobile Performance ถ้ายังไม่ได้ทดสอบบนมือถือจริง** · Android ยังไม่เคยทดสอบเลย
- **R15–R16:** ambient particles (ใบไม้/ฝุ่น) นับ VFX sprites/coverage/overlap/additive/draws ตามจริง; static ground/prop นับ renderer; n=200 เป็น overload ไม่ใช่ฉากผ่าน Low; timing ปิด heatmap/readback/grid metrics; budget/capture แยกที่ seed/tick/กล้องเดียวกันพร้อม A/B instrumentation overhead; rAF pacing ไม่ใช่ GPU time

## 7. Governance
| ฝ่าย | รับผิดชอบ |
|---|---|
| Team A (ChatGPT) | Design Authority · art brief และ artwork ทั้งหมด · ตรวจภาพในเกม |
| Owner | ผู้มีอำนาจตัดสิน implementation, asset จริง, dependency/ค่าใช้จ่าย, engine (OAR 9); รายการเหล่านี้ยังรอ · ทดสอบมือถือ · ห้าม commit/push/merge/deploy งานนี้ |
| Claude Code | Architecture + integration (Director, adapter, scene, fixture) · PM ตรวจรับ |
| Codex | Technical art (planner, materials), asset processing, VFX tooling (packer, sandbox) ตามบรีฟที่อนุมัติ · ทีละงาน ห้ามแตก subagent |
| Independent QA | คนละ agent กับผู้ผลิตงานนั้นเสมอ |

## 8. Task Breakdown (ลำดับ · agent · model · thinking · session)
| # | งาน | Agent | Model · thinking | Session | ขึ้นกับ |
|---|---|---|---|---|---|
| T0 | OWNER-start implementation ยังรอ; ทีม A อนุมัติดีไซน์พร้อม revisions แล้ว; OAR 13 เป็นนโยบาย AI pilot เท่านั้น | ทีม A + เจ้าของ | – | – | – |
| T1 | fixture 3 pulse (variant เดิม) + DTO เพิ่ม action-start/cancel/shape/actionId | gameplay-programmer (Claude Code) | Claude Sonnet 5.5 · high | NEW `🔵 SUB · Synes · reborn-vfx` | T0 |
| T4 | Asset pipeline: slice, alpha report, PMA once, trim, pivot, extrude, shelf packer, manifest + validator · อ่าน/เขียน PNG ด้วย Canvas ใน browser ผ่าน Playwright ที่มีอยู่ (แบบ Gen-1 `tools/exp/*/build-atlas.mjs`) ส่ง RGBA ให้ packer · สำรอง: Blender ที่ติดตั้งแล้ว · dependency ใหม่ (เช่น `sharp`) = OAR 8 รอเจ้าของ | asset-pipeline (Codex) | gpt-6.1-sol · medium | NEW job | T1 |
| T5 | Asset Library manifest + placeholder ที่ลงทะเบียนของ 10 หมวด | asset-pipeline (Codex) | gpt-6.1-sol · medium | NEW job | T4 |
| T2 | VFX Director + Timeline + Emitters + Quality guard (ADAPT fxV2Core/fxV2Lib/fireUlt) | render-engineer (Claude Code) · PM ตรวจ interface | Sonnet 5.5 · high · ตรวจด้วย Opus 5.5 · xhigh | CONTINUE `reborn-vfx` | T1, T5 schema |
| T3 | integration: sprite/8-frame fire flipbook/material slot, normal/add, local impact + painted light-pool baseline ไม่มี full-screen pass; sort/pool ตาม R04 | render-engineer (Claude Code) | Sonnet 5.5 · high | CONTINUE `reborn-vfx` | T2, T5 atlas |
| T8 | Metrics ต่อ R3-V00 ตาม §6/R15–R16; QA อิสระ v-fix2 ก่อนรับ instrumentation | performance-profiler (Codex) | gpt-6.1-sol · medium | NEW job | T3, R3-V00 + QA v-fix2 |
| T7 | VFX Sandbox บน Director/adapter เดียวกัน | vfx-artist (Codex) | gpt-6.1-sol · medium | NEW job | T2, T3, T8 |
| A1 | brief ทั้ง 001/002 ส่งแล้ว: [BRIEF](BRIEF-RB-VFX-001-002.md); artwork หลัง brief/ทบทวนตัวอย่าง | ทีม A | – | – | brief ส่งแล้ว; artwork รอคิวและ review |
| P1 | ส่วน A/B ของ RB-VFX-002 หลัง 001 ขั้น 1 และ 002 baseline; ไม่มีคลิป = A/B BLOCKED แต่ตรวจ modular baseline ต่อได้ ห้ามแต่งผล | vfx-artist (Codex) ทำ · PM รวมผล | gpt-6.1-sol · high · PM Opus · xhigh | NEW job | A1 artwork, T5/T7/T8, asset APPROVED, คลิปเจ้าของ 16 เฟรม |
| P2 | PC/iPhone/Android จริง 30 นาทีต่อเครื่อง ต้อง production art APPROVED ไม่ใช้ placeholder รับ device gate | PM ผู้ผลิตหลัก + เจ้าของทดสอบมือถือ | Opus 5.5 · xhigh | CONTINUE MAIN | production 001 + production/A-B 002, T8, Q1 |
| Q1 | Independent QA ทุกขั้น (คนละ agent กับผู้ผลิต) | qa-test-engineer | Codex gpt-6.1-sol · medium ถ้าผู้ผลิตคือ Claude · Claude Sonnet 5.5 · high ถ้าผู้ผลิตคือ Codex | NEW ต่อรอบ | แต่ละ T/P |
| R1 | ส่งผลทีม A ตรวจภาพ → เจ้าของเลือก production pipeline | PM | Opus 5.5 · xhigh | CONTINUE MAIN | P2, Q1 |
| T6 | ทดลอง UV scroll/shader ขอบเขตเล็กหลัง baseline เทียบต้นทุน มี flipbook fallback; distortion ปิดทุก tier ใน pilot ไม่ขวาง pilot | render-engineer (Codex) | gpt-6.1-sol · high | NEW job ภายหลัง | T3 baseline |
- งานใน `reborn-vfx` ใช้ worktree แยกตามแผน · ห้าม commit/push/merge/deploy งานนี้ · ทุก build/วัดผลผ่าน heavylock ทีละงาน
- **บทเรียนวันนี้:** sandbox ของ Codex เขียนไฟล์ล็อกไม่ได้ → PM ต้องรัน build/verify ที่ใช้ล็อกเอง (หรือให้สิทธิ์เขียนโฟลเดอร์ล็อกในรอบถัดไป)
- **R08–R10 / [TASK_REGISTRY](TASK_REGISTRY.md):** OWNER-start → T1 → T4 → T5 → T2 → T3 → T8 → T7 → RB-VFX-001 ขั้น 1 → RB-VFX-002 ขั้น 1 → production 001 → production/A-B 002 → P2 → R1; T6 ภายหลังไม่ขวาง; Q1 หลังทุก T/ขั้น pilot รวม QA อิสระ v-fix2 ที่ค้าง; งานย่อยทั้งหมดอ้าง 001/002 ผู้ผลิตหลักหนึ่งคน/หนึ่งเซสชันตาม allocation เดิมและ QA คนละผู้ผลิต ทำทีละงานไม่แตก sub-agent
- **โควตา:** ดูสถานะล่าสุดใน handoff (ไม่เก็บตัวเลขในเอกสารนี้) · งาน Claude ช่วงโควตาใกล้เต็มให้เลื่อนไปหลังรีเซ็ต

## 9. สิ่งที่ยังไม่ทราบ / ต้องตัดสิน
- ทีม A ตอบดีไซน์ครบแล้วตาม DES-R003 คำตอบ 1–6; REQ-R002 ตอบใน [DES-R004](DES-R004-teamA-field-bosses.md) roadmap เท่านั้น ไม่เพิ่มบอสใน Golden Scene
- เจ้าของ: OWNER-start implementation, asset APPROVED รายชิ้น, engine OAR 9, ไฟล์ 16 เฟรม A/B และเวลาทดสอบเครื่องจริง; ห้าม commit/push/merge/deploy
- เทคนิค: ต้นทุน UV scroll / distortion บนมือถือ, PMA ของ decoder บน iPhone/Android, ผลจาก pack ภาพจริง → **NOT TESTED**
