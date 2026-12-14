# SPRITE_FACTORY_RESEARCH: โรงงานผลิต Sprite (คำสั่งเจ้าของ 2026-12-12)
## Research Candidate, not Approved Architecture

> ที่มา: Codex gpt-6.1-sol high งาน `sprite-factory` 2026-12-12 ตามบรีฟ PM · ต่อยอดงานวิจัย J3 ไม่แทนที่ · ไม่อนุมัติการผลิต, เครื่องมือ, engine หรือ scope ใหม่ · QA อิสระ: ดูท้ายไฟล์
>
> **หมายเหตุ PM:** (1) เสนอให้ G1 ใช้ท่า **Walk** แทน Idle (จำนวนภาพเท่าเดิม 8 เฟรม × 2 ทิศ) เพราะท่าเดินทำให้เห็นขาสลับ เท้าไถล และชุดเพี้ยน ส่วน Idle แทบไม่ขยับจึงแยกสองวิธีไม่ออก · (2) บนมือถือระดับ Low ใช้ตัวละครสูง 128 px เท่านั้น · (3) ค้นเว็บ 2026-12-12 ไม่พบแหล่งยืนยันเกม Lantern Hearth · (4) หน้า pricing ทางการของ Codex ระบุว่าการสร้างภาพใช้โควตาแพ็กเกจเดียวกันและเปลืองกว่าข้อความราว 3–5 เท่า: https://developers.openai.com/codex/pricing

| บัตร Benchmark: Lantern Hearth | ข้อมูลภายนอกและเลขคำนวณจากข้อมูลนั้น |
|---|---|
| สถานะหลักฐาน | **External Reference / UNVERIFIED ทุกจำนวนในบัตรนี้**: คำเล่าผู้พัฒนาใน Thai Game Developers Corner ตาม `DIRECTIVE.md`; ไม่ได้ติดต่อหรือยืนยันต้นฉบับ และไม่ทราบ workflow จริง |
| ทุน / เวลา / เครื่อง | External Reference / UNVERIFIED: ประมาณ 300,000 บาท, art 80%, ประมาณ 3 เดือน, 3 เครื่อง; ไม่ทราบค่าแรงที่รวมและจำนวนชั่วโมงใช้งาน |
| ขนาดตัวละคร | External Reference / UNVERIFIED: 26 อาชีพ × 2 เพศ × 8 ทิศ × 6–8 เฟรมต่อท่าต่อทิศ → คำนวณ **2,496–3,328 เฟรมต่อ action** เมื่อรวมทุกตัว |
| ชุดหนึ่งประมาณ 20,000 ภาพ | External Reference / UNVERIFIED: 20,000 ÷ 3,328 ถึง 20,000 ÷ 2,496 = **6.01–8.01 actions**; ประมาณ 6–8 ท่า ไม่ใช่หลักฐานว่าทุกท่ามีเฟรมเท่ากันหรือไม่มีชั้นแยก |
| ปริมาณอื่น | External Reference / UNVERIFIED: มอนประมาณ 1,200 ตัว, item icons มากกว่า 15,000 แบบ, artworks/sprites รวม 100,000–200,000; ไม่ทราบว่าซ้ำกับจำนวนชุด/variants หรือไม่ |
| อัตรารายวัน | External Reference / UNVERIFIED: ประมาณ 3,000 ภาพ/วัน → 100,000–200,000 ÷ 3,000 = **33.3–66.7 วันผลิต**; ยังไม่รวมแก้/QA/วันหยุด และคำว่า “ภาพ” อาจหมายถึง cell จาก render |
| บาทต่อภาพแบบเฉลี่ยโครงการ | External Reference / UNVERIFIED: 300,000 × 80% = **240,000 บาทสำหรับ art**; หารยอดรวม 100,000–200,000 = **1.20–2.40 บาท/ภาพ** เฉพาะถ้าตัวหารครอบคลุมงาน art เดียวกัน; ไม่ใช่ราคา AI ต่อครั้งหรือราคาต่อภาพผ่าน QA |

| หลักฐานของเรา / อัตราที่คำนวณ | ผลต่อเป้า 3,000 ภาพ/วัน |
|---|---|
| **MEASURED (PM)** art-1: 11 generations/16 นาที, 5h +15 จุด, week +3 จุด; 7 ภาพเป้าหมาย มี 4 OK/3 weak จาก self-check | 41.25 calls/ชั่วโมง; OK/เป้าหมาย = 57.1%, OK/calls = 36.4%; ที่อัตราผ่านภาพนิ่งนี้ 3,000 OK ต้อง 8,250 calls/**200 ชั่วโมง** แบบลำดับเดียว; ไม่ใช่ yield ของ animation |
| **MEASURED (PM)** art-2: 5 calls/10 นาที, +6/+1 จุด; 4 views มี identity/proportion drift | 30 calls/ชั่วโมง; ไม่มี production-animation PASS ที่นับได้; “มองว่าเป็นคนเดียวกัน” ยังไม่ผ่านเกณฑ์ landmark |
| **VERIFIED / MEASURED (log)** art-3 จบแล้ว: 6 calls/10 นาที, +6/+1 จุด; 5 output ที่เลือก, hero แก้ 2 ครั้ง; ครั้งแรกโคมไปติดมือคทา | `out/provenance.json`, `out/validation.txt`, `ANSWER.md` และ `QUEUE.log` สอดคล้องกัน; self-review ยังระบุหน้า/ผม/ผ้า/โคมไหล ไม่ใช่ independent QA |
| **MEASURED → คำนวณ** รวม 22 calls/36 นาที = 36.67 calls/ชั่วโมง; week กลาง +5 จุด | 3,000 calls = **81.8 ชั่วโมง**; 3 เครื่องตลอด 24 ชั่วโมงได้ประมาณ 2,640 calls/วัน หากสเกลได้เส้นตรง; ต้อง 3.41 เครื่องตลอดวัน หรือ 10.23 เครื่องวันละ 8 ชั่วโมง ซึ่งขัดกฎ Codex ทีละงานของเรา |
| **MEASURED → ช่วงจากการปัดเศษ** week รวมประมาณ 3–7 จุด/22 calls; 5h รวม 25–29 จุด/22 calls | ใช้ art-1 แยก และ art-2→3 ช่วงต่อเนื่องเพื่อลดการนับความคลาดซ้ำ; 3,000 calls กินประมาณ **409–955 จุดของสัปดาห์** (กลาง 682) และ 3,409–3,955 จุดของหน้าต่าง 5h; ไม่ใช่กำลังผลิตบน Plus ที่ทำซ้ำได้ |
| **UNVERIFIED (PM สรุปหน้า official pricing)** image generation ใช้ plan limits ร่วมกับข้อความ และเร็วกว่า text turn ประมาณ 3–5 เท่า; API คิดราคา API | รอบนี้ห้าม network จึงไม่ยืนยันราคา/terms ซ้ำ; ไม่อนุมานบาทต่อ call จากเปอร์เซ็นต์ quota และไม่ถือ API ว่าอยู่ใน Plus |

| สมมติฐาน workflow ภายนอก **PROPOSED / NOT TESTED** | คำถามที่ควรถามผู้พัฒนา |
|---|---|
| Codex เขียนสคริปต์หมุนกล้อง/เล่นคลิป/ส่งออกจากโมเดลเดิม แล้วนับทุก cell | 3,000 คือ requests, raw outputs, unique cells, recolours หรือภาพผ่าน QA? ใช้ renderer/rig/เครื่องมืออะไร? |
| AI ทำ master/ชิ้นส่วน แล้วใช้ 2D skeleton, interpolation หรือ transforms | ต่อภาพใช้กี่ calls? สร้าง in-between อย่างไร? กี่ทิศวาดจริง กี่ทิศ mirror? วัด temporal consistency อย่างไร? |
| AI concept → 3D/rig → pre-render → paint cleanup หรือใช้ procedural batch | จำนวนคนและชั่วโมง cleanup? ได้โมเดล/คลิปจากไหน? ทุนรวมค่าแรง/เครื่อง/API/ซอฟต์แวร์หรือไม่? |
| ผสมหลายวิธี; icons กับตัวละครอาจคนละ pipeline | สิทธิ์โมเดล/weights/training data/แพ็กและสิทธิ์แจก sprite? มี sample manifest, ledger และคลิปก่อน/หลัง QA ให้ดูหรือไม่? ไม่สรุปว่า Codex เจนทุกภาพตรง ๆ |

### ฐานหลักฐานและข้อสรุปเฉพาะรอบนี้
**VERIFIED:** อ่านไฟล์ปัจจุบันบนดิสก์ซึ่งมีงานยังไม่ commit; ทำงานคนเดียว ไม่เปิด agent/process Codex เพิ่ม ไม่ใช้ network/Blender/imagegen/build/render/server/git mutation; เขียนเฉพาะโฟลเดอร์งานนี้ด้วย `apply_patch`.
**VERIFIED:** อ้างงานเดิมแทนคัดซ้ำ: J3 §5–9 (`<asset-store>/_work/reborn-2026-12-11/j3-assets/ANSWER.md`) สำหรับ inventory rig/clip, recipe, A/B/C และ pilot เดิม; [Report §8–10](REBORN-001-002-REPORT.md#8-asset-recovery-inventory) สำหรับ recovery/performance. `<asset-store>` เป็น placeholder ของคลัง ไม่ใช่ machine path; ลิงก์นี้ให้ PM resolve ตอนย้ายเอกสาร.
**PROPOSED:** ทดสอบ **3D toon → 2D เป็นตัวท้าชิงหลัก เทียบ direct AI บนฮีโร่เดียวกัน**; ไม่ใช้คำตัดสิน painted-style ของ J3 แทน cel-outline ของ [DES-R005](DES-R005-hero-flame-nomad.md). **NOT TESTED:** ยังไม่มี Flame Nomad 3D ที่พิสูจน์ว่า match; KayKit Mage เป็นเพียง technical sample.
| ลิงก์หลักฐานที่ใช้ต่อ ไม่สร้าง inventory ใหม่ | ขอบเขตที่พิสูจน์ได้ |
|---|---|
| art-1 (`<asset-store>/_work/reborn-2026-12-12/art-1/ANSWER.md`), art-2 (`<asset-store>/_work/reborn-2026-12-12/art-2/ANSWER.md`), art-3 (`<asset-store>/_work/reborn-2026-12-12/art-3/ANSWER.md`), art-3 provenance (`<asset-store>/_work/reborn-2026-12-12/art-3/out/provenance.json`), QUEUE (`<asset-store>/_work/reborn-2026-12-12/QUEUE.log`) | ภาพนิ่ง/attempts/เวลา/โควตา; ไม่ใช่ animation หรือ device acceptance |
| [Impostor](../../src/render/impostor.ts), [Knight sprites](../../src/exp/knightSprites.ts), [atlas ตัวอย่าง](../../tools/exp/fxV2/build-atlas.mjs), [Gen-1 hero002](../../tools/blender/hero002/README.md), [render sheet](../../tools/blender/render_chars.py), [tools/art](../../tools/art/) | มี static bake, VFX playback/atlas, rig/retarget และภาพตรวจ; scripts rig เริ่มจาก GLB/VRM ไม่ได้แปลงภาพเป็นโมเดลใหม่เองทั้งสาย |
| [VFX asset spec](VFX_ASSET_SPEC.md), [Asset Registry](ASSET_REGISTRY.md), [HR check](HR-R001-capability-check.md) | สัญญา alpha/layer/budget/intake และ role gaps; ไม่ใช่การอนุมัติ character factory |

### 16 หัวข้อ: reuse, ช่องว่าง และทางเลือก
| # / หัวข้อ | สิ่งที่มี **VERIFIED** (ไฟล์) | ช่องว่าง / ทางเลือก | licence / cost | คำแนะนำ **PROPOSED** |
|---|---|---|---|---|
| 1 Automated generation | `tools/blender/seyrin/build_preview.py`, `tools/blender/hero002/build_t0.py` | ไม่มี factory character batch; direct calls / render poses / hybrid | เครื่องมือเดิมไม่ใช่หลักฐานสิทธิ์ input; บริการใหม่ **Owner Approval Required** | ใช้สคริปต์เดิมเป็นแนวทาง task เล็ก ไม่เปิด mass generation |
| 2 Image-to-sprite | `<asset-store>/_work/reborn-2026-12-12/art-1/{process.ps1,image_tools.cs}`, `art-2/process.cs` | จัด canvas ได้ แต่แก้ identity ไม่ได้; cleanup / model reconstruction | ไม่เพิ่ม dependency; สิทธิ์ภาพ master **UNVERIFIED** | เก็บ raw ไม่เปลี่ยน แล้วแยก scale/offset/paint edits ใน recipe |
| 3 3D-to-2D | `src/render/impostor.ts`, `tools/blender/render_chars.py` | อันแรก static trees 8 มุม ไม่ใช่ character animation; อันหลัง contact sheet auto-fit/labels/ground | Blender ที่มี; source rights รายชิ้น | reuse กลไกกล้อง/alpha; ต้องเพิ่ม fixed framing, toon/outline และ manifest จึงใช้ผลิตได้ |
| 4 Consistency | `docs/reborn/DES-R005-hero-flame-nomad.md`, `art-2/ANSWER.md`, `art-3/ANSWER.md` | master proportion/cheek side ยังต้องรับ; image refs / fixed geometry / masks | reference/prompt ต้นทางไม่ครบ | G0 ล็อกประมาณ 2.5 หัวไม่รวมหมวก; ห้ามใช้ brief เก่าผมเงิน/3 หัวตัดสิน |
| 5 Eight directions | `src/render/impostor.ts`, `docs/reborn/REQ-R003-hero-turnaround-spec.md` | มี 4 views ที่ยัง drift; 8 จริง / 8 rigs / 3D yaw | เพิ่มทิศเพิ่ม QA/storage ไม่ใช่เพิ่มสิทธิ์ | S,SW,W,NW,N,NE,E,SE; ไม่ mirror มือขวาคทา/ซ้ายโคม/ซ้ายขนนก |
| 6 Interpolation | rig keyframes ใน `tools/blender/seyrin/build_preview.py` | ไม่มี temporal sprite interpolator; rig sampling / RIFE / วาดแก้ | RIFE ncnn port MIT ตามข้อมูล PM; weights/data **UNVERIFIED**; dependency ใหม่ **Owner Approval Required** | เริ่มจาก sampling rig; ไม่ใช้ RIFE จนพิสูจน์ว่าไม่ทำมือ/เส้น/โคมละลาย |
| 7 Atlas | `tools/exp/{fxV2,fireUlt,rockBurst}/build-atlas.mjs` | VFX grid ไม่ใช่ character trim/pivot packer; grid / trimmed multipage | reuse dependency เดิมตาม lockfile; packer ใหม่ **Owner Approval Required** | เก็บ gutter, offsets, page hash; ห้ามคัด fxV2 ที่บังคับ alpha=255 มาใช้ body |
| 8 Remove background | art-1/2/3 provenance มี alpha จากเครื่องมือในตัว | ไม่มี segmentation pipeline ที่รับรอง; native alpha / manual mask / rembg | rembg และ BiRefNet code/weights **UNVERIFIED**, ใหม่ **Owner Approval Required** | ใช้ native alpha ก่อน ไม่ key สีจนขอบหมวก/ไฟเสีย |
| 9 Alpha validation | `art-1/image_tools.cs`, `art-2/out/validation.json`, `art-3/out/validation.txt` | มี histogram/bbox ไม่ใช่ halo/PMA proof | local code; ไม่มีค่า service ใหม่ | เพิ่ม fringe/composite tests; partial alpha มากไม่ใช่ fail โดยตัวมันเอง |
| 10 Pivot/foot | `docs/reborn/BRIEF-RB-HERO-001-turnaround.md`, `TECHNICAL_DESIGN.md` | art-2 square ต่าง canvas brief เดิม; bbox normalization ซ่อนสัดส่วนเพี้ยนได้ | local metadata | G0 เลือก contract เดียว; pivot อยู่บน full canvas ไม่ recenter หลัง trim |
| 11 Retarget | `tools/blender/hero002/build_t0.py`, J3 §5, `src/exp/kaykit.ts` | Gen-1 ทำ rig/6 preview clips แล้ว แต่ไม่ใช่ rig Flame Nomad; KayKit / custom | KayKit CC0 ตาม local evidence; Hero001/002 raw rights ไม่ครบ | reuse เทคนิค mapping/retime ไม่คัด skin weights; ตรวจมือที่ถือของสองข้างใหม่ |
| 12 Batch processing | `tools/art/`, `tools/blender/boss_crab/`, art jobs scripts | scripts ผูก input/มี output สู่ repo; ไม่ idempotent ทั้งสาย | ไม่รันสคริปต์เก่าโดยตรง; dependency ใหม่ **Owner Approval Required** | adapter ไป job folder + hash inputs + atomic output; ไม่ import สคริปต์ที่มี side effects |
| 13 Visual QA | `tools/blender/seyrin/audit_pose_edges.py`, `tools/blender/render_chars.py`, art previews | ไม่มี QA temporal/semantic ครบ; numeric filters / annotated masks / คนตรวจ | เครื่องมือใหม่หรือ model QA เสียเงิน **Owner Approval Required** | automatic reject ได้; semantic/style ต้อง Team A และ inspector คนละผู้ผลิต |
| 14 Naming/metadata | `docs/reborn/ASSET_REGISTRY.md`, `VFX_ASSET_SPEC.md` | ไม่มี character frame schema ที่อนุมัติ; ขยาย intake ไม่ทำทะเบียนซ้ำ | local JSON | ใช้ asset ID/version/source hash/rights + frame contract ด้านล่าง |
| 15 Cost/token | `<asset-store>/_locks/codex-runs.mjs`, `QUEUE.log`, provenance | เปอร์เซ็นต์ปัดเศษ; tool image model/ราคาต่อรูปไม่เปิดเผย | Plus quota ร่วม; API/Spine เสียเงิน **Owner Approval Required** | วัด cost ต่อ QA-passed cell พร้อมแยกค่าแรง, plan allocation, API และ reject |
| 16 Queue/recovery | `<asset-store>/_locks/{codex-job.sh,heavylock.mjs,codex-runs.mjs}` | wrapper ตรวจต้น/ท้าย ไม่คุมทุก call; heavylock ไม่ใช่ thermal monitor | reuse ของเดิม; ไม่แก้ locks ในงานนี้ | Codex 1 job, batch สั้น, `PROGRESS.md`; ตรวจ quota/flags ซ้ำระหว่าง batch ไม่ถือ lock ว่างว่าเครื่องปลอดภัย |

### เปรียบเทียบสำหรับ Flame Nomad โดยเฉพาะ — PROPOSED / NOT TESTED
| มิติ | Direct AI ทุกเฟรม (A) | 3D toon → 2D (C) | 2D skeleton (B) | Hybrid (H) |
|---|---|---|---|---|
| Identity / style | cel-outline ทำได้ใน still แต่ drift ที่วัดพบจริง | geometry/UV คงที่; cel + dark outline มีเหตุผลจะเข้ากว่า painted benchmark เดิม แต่หน้า/ผมยังเสี่ยง | ชิ้นภาพคงสี/หน้า; รอยต่อ/บิดเส้นเมื่อ deform | 3D กำหนด pose/registration + แก้ texture/เส้นเป็นส่วนกลาง; ถ้า AI repaint ทุกเฟรมจะกลับไปเสี่ยง A |
| 8 ทิศจริง | ต้องคุม landmark ทุกภาพ | yaw 45° × 8; ข้างไกลซ่อนตาม depth จริง | ต้องมี art/rig และ near/far swaps ครบ 8 views; skeleton เดียวไม่สร้างด้านหลัง | 8 renders แล้วแก้เฉพาะบริเวณที่ผิดตาม masks |
| Body / weapon / VFX / shadow | เจนรวมถอดยากและไม่มีส่วนที่ซ่อน | แยก source collections/socket/occlusion masks ได้; runtime pilot composite body+equipment | slot/z-order สลับตามทิศ; อาจต้องหลายชิ้นอาวุธ | เก็บ body/equipment/mattes แก้ได้; VFX/ground shadow แยก reuse |
| เปลี่ยนชุด | ทำและ QA เฟรมใหม่เกือบทั้งหมด | เปลี่ยน mesh/material แล้ว rebake; rig ใช้ต่อได้ถ้า fit | slot swap ดีถ้ารูปร่างและ hidden art ครบ | geometry/UV/mask reuse; ชุดที่เปลี่ยน silhouette ยังต้อง rebake |
| Memory | atlas ตามจำนวน cell | atlas เท่ากับ A เมื่อ export contract เท่ากัน; 3D ไม่ได้ลด texture runtime เอง | runtime skeleton อาจประหยัด atlas แต่เพิ่ม CPU/mesh/draws; ถ้า bake กลับเท่า A/C | composite เท่า A/C; เปิดหลาย runtime layers เพิ่ม allocation/overdraw |
| Effort / quota | setup ต่ำ แก้ temporal สูง; image calls ตาม frames+retries | model/rig/toon setup สูง แต่ render ไม่ใช้ image quota; การคุย/โค้ดยังใช้ quota | ตัดชิ้น/วาดส่วนซ่อน/8 rigs สูง; ไม่ควรซื้อก่อน test | สูงกว่าการ bake ล้วน; จำกัด paintover ให้แก้ที่ source แล้วส่งต่อทุก frame |
| Main failure / tools | สลับมือ/ลาย/สัดส่วนแม้ภาพสวย | cloth clipping, foot slide, outline flicker, hardware; ใช้ Blender เดิม | แบน/ข้อพับแตกเมื่อหัน; Spine Essential US$69 / Pro US$379 ตาม PM วันที่ตรวจ, DragonBonesJS runtime MIT ไม่ยืนยัน editor/exporter | ขั้นแก้ภาพกลายเป็นคอขวด; dependencies ใหม่/paid tools ทุกตัว **Owner Approval Required** |

**PROPOSED:** G1 เทียบ A/C บน master เดียวและ action/directions เดียวก่อน; ถ้า C ไม่ผ่าน style หลังแก้ source ได้ 2 รอบ หรือ setup เกิน 48 ชั่วโมง ให้หยุดและทบทวน B/H. ถ้า A ผ่าน landmark/temporal ทุกเฟรมด้วย first-pass ≥80%, ไม่เกิน 24 calls และ quota/ค่าแรงต่อผ่านต่ำกว่า C อย่างชัดเจน จึงเปลี่ยนใจเลือก A; ภาพนิ่งสวยอย่างเดียวไม่พอ. อย่าลดจำนวนทิศด้วย mirror เพื่อช่วยฝ่ายใดชนะ.

### Factory 12 ขั้น — PROPOSED; ไม่ใช่คำสั่งเริ่มงาน
โมเดลย่อในตาราง: **Sol = gpt-6.1-sol**, **Opus = Claude Opus 5.5**, **Sonnet = Claude Sonnet 5.5**; Claude ทุกแถว xhigh. S คือ session แยกตามลำดับ ไม่รันพร้อมกัน; checkpoint ทั้งหมดอยู่ job folder. ตัวเลข QA เป็น proposed limits รอ Team A รับและ calibrate.
| ขั้น | Input → output | Owner: agent / model / thinking / session | Automatic check + pass limit | Checkpoint/resume | Stop rule |
|---|---|---|---|---|---|
| 1 Master approval | DES-R005 + owner sheet → approved reference ID/hash/rights | Team A / ChatGPT รุ่นและ thinking UNVERIFIED / A0; owner อนุมัติ | source hashes ครบ 100%, approval evidence ไม่ว่าง | `g0/reference.json` | ไม่มี approved master/สิทธิ์ไม่ครบ = ไม่ผลิต |
| 2 Proportion/style | master → anatomy, palette, outline/camera contract | concept-prompt-artist / Sol / high / S1; Team A รับ | body/head ตาม G0 ±2%, camera recipe hash เดียว | `g0/style.json` | ยังใช้ 3 หัว/ผมเงินจาก brief ที่ถูกแทน = fail |
| 3 Turnaround | contract + art-2/3 refs → corrected views/visibility map | concept-prompt-artist / Sol / high / CONTINUE S1 | 8 direction IDs ครบ, mirror=false, landmark mismatch 0 | `g0/views.json` | artwork role gap ตาม HR-R001 หรือแก้เกิน 2 รอบ → PM |
| 4 Animation manifest | approved pose/timing → actions/events/frame IDs | rigger-animator / Sol / high / S2; Opus/xhigh supervisor | action/frame counts ตรง, duration>0, release คลาด ≤1 tick | `plan/frames.json` | duration/hand/socket ยังไม่ล็อก |
| 5 Queue | plan + quota/flags → resumable batches | producer-pm / Opus / xhigh / MAIN; Sol/medium job ถัดไป | active Codex job ≤1; start 5h<70%; remaining cap พอ batch | `queue.json`, `PROGRESS.md` | quota reset ไม่ชัด/flags ห้ามงาน/สภาพเครื่องไม่พร้อม |
| 6 Batch production | references/rig + recipe → raw RGBA/source | rigger-animator / Sol / high / S3 (C); concept-prompt-artist / Sol / high / S3A (A ตาม task) | ≤8 frames/batch, ≤10 นาที heavy batch; output hashes ครบ | `runs/<batch>/receipt.json` | partial batch/worker failure เก็บงานแล้วหยุด; ไม่ขยาย retry cap |
| 7 Automatic QA | raw + pose masks → PASS/FAIL/review list | asset-pipeline / Sol / medium / S4 | ทุก check ตารางถัดไปผ่าน; semantic low-confidence เข้า review | `qa/raw.json` | FAIL ใดห้าม pack เป็น accepted |
| 8 Normalize | raw + fixed scale/pivot → normalized + trim offsets | asset-pipeline / Sol / medium / CONTINUE S4 | canvas/pivot ตรง 100%, contact drift ≤1 px@128 | `normalized/index.json` | ต้องยืดคนละแกน/ซ่อน drift ด้วย bbox scale = กลับ source |
| 9 Atlas/metadata | normalized+manifest → pages/JSON/hash | asset-pipeline / Sol / medium / S5 | missing/duplicate ID 0; gutter 2 px/ด้าน; memory ตาม tier | `atlas/receipt.json` | pack เกินงบ/metadata ขาด/alpha convention ไม่ตรง |
| 10 Integration | approved-for-test bundle → private adapter evidence | render-engineer / Sonnet / xhigh / ENGINE | release≤1 tick, replay digest ต่าง 0, layer 5 diff=0 | `integration/result.json` | asset/test-scope ไม่อนุมัติ; engine/sim เปลี่ยนเกิน task |
| 11 Independent QA | bundle+integration → independent verdict | asset-inspector / Opus / xhigh / QA-ART; qa-test-engineer / Sonnet / xhigh / QA-DEVICE; perf Sol/medium เก็บค่าเท่านั้นหากเคยผลิต | critical fail 0; device gate ตาม TDD; ผู้ตรวจ≠ผู้ผลิต | `qa/independent.json` | คนเดิมตรวจงานตน/ไม่มีเครื่องจริง = NOT TESTED |
| 12 Owner acceptance | Team A + QA evidence → asset decision | producer-pm / Opus / xhigh / MAIN ส่ง owner | evidence ครบ 100%, approval scope/version/hash ตรง | `approval.json`, `PROGRESS.md` | ยังไม่อนุมัติ = ไม่ใช้จริง/ไม่ขยาย factory |

**PROPOSED — layer split:** source แยก body+ชุด, staff/right socket, lantern/left socket, masks near/far และ flame emissive; ไฟคทา/โคมเป็น VFX แยกได้เมื่อ Team A ระบุ ไม่เพิ่ม skill component เอง. Pilot bake body+อุปกรณ์ทึบเป็น **composite เดียว**; เงาพื้น reusable ground ชั้น 1, actor/equipment อยู่ชั้น 2, VFX หลัง/หน้าตาม TDD ชั้น 2/4, telegraph ชั้น 5/HUD echo ชั้น 6. ไม่สร้างระบบเปลี่ยนชุด runtime ในงานนี้; R5 ยังเป็น backlog และแยก weapon render ต้อง depth mattes ไม่ใช่ปิด body แล้ว render อาวุธทะลุ.
**PROPOSED — naming:** `char_ignis_flame_nomad_<action>_<dir>_fNN_<layer>_vNN.png`; directions `s,sw,w,nw,n,ne,e,se`, actions `idle,walk,run,cast`, layer `composite/body/staff/lantern`; เก็บ rejects ที่ `raw/attempts/` ไม่ทับไฟล์เดิม. manifest `char_ignis_flame_nomad_frames_v01.json`; แนบ `.provenance.json` ตาม file rules เดิม.
**PROPOSED — frame manifest:** `schemaVersion,assetId,generation,version,referenceHash,recipeHash,sourceHash,tool/model/prompt/references/date,rightsEvidence,approvalScope,tier,bodyHeightPx,fullCanvas,pivotPx,projection(q=.65,v=.76),alphaMode=straight,directions[{id,worldVector,yaw,mirror:false}],actions[{id,durationTicks,loop,eventTicks}],frames[{id,action,dir,index,timeTicks,durationTicks,sourceSize,trimRect,trimOffset,pivotFullPx,page,atlasRect,layer,sockets,visibility,sha256,qaStatus,attemptId}]`. หน้า atlas ระบุขนาด/bytes/hash/blend; PMA แปลงครั้งเดียวใน loader ถ้าต้องใช้; pose masks ระบุ landmarks ที่ถูกบัง ไม่ย้ายของมาโชว์.
**PROPOSED — recovery:** `queue.json` เก็บ pending/running/passed/rejected + attempt cap; receipt ผูก input/recipe/output hashes; เขียน `.tmp` แล้ว rename ใน job ก่อนขึ้น complete. Resume ตรวจ hash ซ้ำเฉพาะงานค้าง ไม่เจน completed ซ้ำ; source เปลี่ยน invalidate descendants. `PROGRESS.md` มี next batch, quota/reset, known FAIL, last receipt; fresh session ต่อไฟล์นี้ ไม่ `exec resume`; checkpoint ก่อนเปลี่ยน session/ใกล้ quota เต็ม. ไม่ถือ wrapper เป็น watchdog กลางงานหรือแก้ lock ที่คนอื่นถือ.

| Automatic QA **PROPOSED / NOT TESTED** | Pass limits และข้อจำกัด |
|---|---|
| Canvas/alpha | RGBA8, dimensions ตรง manifest 100%, alpha min=0/max≥250 สำหรับ body; บริเวณขอบ canvas ว่าง ≥2 px ที่ export, bbox α>8 ไม่แตะขอบ; VFX ใช้สเปกแยก ไม่บังคับ opaque core |
| Alpha fringe/PMA | edge 0<α<255 เทียบ opaque pixel ใกล้สุดใน material mask เดียวกัน: ΔE00>12 ได้ ≤0.5% ของ edge และไม่มีแนว halo ยาว>2 px; composite บนขาว/ดำ/เขียวต้องไม่มีขอบสว่าง/มืดเกิน reference >8/255; hair/flame intentional exceptions ต้องมี mask, ไม่ auto-PASS จาก histogram |
| Foot/pivot | pivotFullPx ต่างจาก contract=0; grounded contact เทียบ pose target ≤1 px@128 /≤2 px@256; master turnaround ≤2 px; airborne/bounce ใช้ expected contact curve ไม่ตรึงเท้าผิดท่า |
| Height/proportion | turnaround master ความสูงต่าง≤2 px หลัง uniform transform; head/body/shoulder ratios ต่าง≤2% จาก approved per-view/per-pose target; animation ไม่บังคับ bbox สูงเท่ากัน เพราะหมอบ/หมวก/คทาขยับได้ |
| Palette | ใน annotated base-colour regions ไม่รวม outline/highlight/VFX: median ΔE00≤3, p95≤5 ต่อ material เทียบ master; neutral preview/colour transform เดียวกัน; ไม่ใช้ histogram ทั้งภาพตัดสินทิศหลัง |
| Landmarks | right staff/left lantern/left 2 feathers/cheek side/hat-gold pattern จำนวนและข้างถูก 100%; annotated keypoints error≤2 px@128 /4 px@256 หลัง pose projection; landmark ที่ occluded ใช้ visibility map; detector confidence<0.95 ส่งคนตรวจ ไม่เดาว่าผ่าน |
| Loop | Idle/Walk/Run wrap step ต้อง≤1.5× median adjacent-step error ของ aligned silhouette/colour และ centroid wrap คลาดจาก pose target≤1 px@128; ท่า Cast ตรวจ end/transition ไม่ใช้ loop rule; ถ้าค่า median=0 ใช้ reference transition แทนหารศูนย์ |
| Silhouette 64/128 | alpha≥128 mask เทียบ approved per-pose target: IoU≥0.85@64, ≥0.90@128; staff ที่ออกแบบให้เห็นกว้าง≥1/2 px ตามขนาด; Team A ต้องอ่านทิศ/มือ/อาวุธถูกทุก tested view ทั้งสีและขาวดำ ไม่ใช่ IoU อย่างเดียว |
| Completeness/duplicates | expected IDs ตรง manifest 100%, missing=0, duplicate ID=0; exact pixel-hash duplicate ห้ามนอกจาก declared hold; near duplicate SSIM>0.995 ส่ง review ไม่ reject อัตโนมัติ เพราะ Idle อาจเปลี่ยนน้อย; loop ไม่แถม terminal copy |
| Atlas/playback | overlap/out-of-bounds=0, extrusion/gutter≥2 px/ด้าน, pack rotation off, original pivot หลัง trim ตรง≤0.5 px; release/hit ต่าง sim≤1 tick; warning ชั้น 5 pixel diff=0 ในฉากตรวจแยก |

### Pilot เป็น gates เล็ก — ทั้งหมด PROPOSED / NOT TESTED
| Gate | ขอบเขตที่แน่นอน | Calls รวม retry: low / likely / high | Exit / stop |
|---|---|---|---|
| G0 | reuse owner master+art-2/3; รับสัดส่วน 2.5 หัวไม่รวมหมวก, cheek side, camera, palette, canvas และ visibility ของ 8 ทิศ; ยังไม่ผลิตแอนิเมชัน | **0 / 2 / 4** image corrections; ไม่ถือว่าต้องใช้ครบ | Team A+owner รับ reference/version; style/rights/anchor ไม่ลงตัวหรือ 2 รอบแก้ยังผิด → หยุด |
| G1 | **Idle 8 frames × S,E =16/สาย**, direct A 16 + C render 16 = **32 unique comparison cells**; ทั้งคู่ใช้ poses/timing/master เดียวกัน | A **16 /24 /32** calls; C **0** image calls, render attempts **16/24/32** (retry 0/8/16); ไม่ใช้ interpolation เติม A | QA critical=0 + Team A style match, loop ผ่าน; เกิน 32 calls/48 ชม. setup C/2 รอบแก้ source → หยุด; ตัดสินด้วย pass/time/cost ledger |
| G2 | ผู้ชนะเท่านั้น: **8 ทิศ ×4 actions ×8 frames =256 unique cells**; reuse G1 ผู้ชนะ 16 ที่ hash ยังตรง จึงเพิ่ม **240** ไม่ใช่ 256 | ถ้า C: image **0**, render เพิ่ม **240/300/360**; ถ้า A: imageเพิ่ม **240/360/480**; แต่ละ cell ≤2 attempts | ทุกทิศ/ท่าผ่าน QA; 256 cells ผ่านครบ + private integration/device evidence; ถ้าต้องเปลี่ยน G1 source ถือ reuse ไม่ได้ ต้อง rebaseline budget ก่อน |

**VERIFIED:** [REQ-R003](REQ-R003-hero-turnaround-spec.md), [Brief](BRIEF-RB-HERO-001-turnaround.md), [Task Registry R3-C01](TASK_REGISTRY.md) เดิมอนุมัติ Gate 1 เพียง **4 idle keys ทิศ S, ≤6 generations** และ KayKit เป็น technical comparison. G1 สองทิศของข้อเสนอนี้เกิน contract นั้น: **Owner Approval Required** สำหรับแผนที่แก้; G2/mass animation ไม่ได้รับอนุมัติโดยอัตโนมัติ. OAR 4 เคยยืนยันทำ C ผ่าน heavylock ได้ แต่สถานะเครื่องสด **UNVERIFIED**; ไม่ขอสิทธิ์เดิมซ้ำและไม่ใช้รายงานนี้เริ่ม pilot.
**PROPOSED — ขนาด:** เพื่อไม่ซ่อนปัญหา ใช้แผนอนุรักษนิยมจาก art-2: master 1024², สูงหมวกถึงฝ่าเท้า 800 px, foot=(512,944), fixed uniform scale; G0 ต้องรับก่อน เพราะต่าง brief เดิม 768×1024. “128/256” ในตารางหลักหมายถึง **ความสูงหมวกถึงเท้า**; canvas export ปัดขึ้นเป็น **164²/328²**. อาวุธต้องไม่ล้น; ถ้าใหญ่กว่านี้ต้องคำนวณใหม่ ไม่ crop. ภาพ 64/128 สำหรับ QA เป็น export เดิมที่ย่อ ไม่ใช่ generations เพิ่ม.

| Memory arithmetic (RGBA8, mip off, full-grid upper bound, PROPOSED) | สูงตัว 128: canvas164 + gutter4 → stride168 | สูงตัว256: canvas328 + gutter4 → stride332 |
|---|---|---|
| ต่อ atlas 2048² | floor(2048/168)²=144 cells/page; **16 MiB/page** | floor(2048/332)²=36 cells/page; **16 MiB/page** |
| G1 ต่อสาย 16 cells | 1 หน้า=16 MiB; สองสาย=32 MiB | 1 หน้า=16 MiB; สองสาย=32 MiB; load สอง tier พร้อมกันรวม64 MiB |
| G2 ผู้ชนะ 256 cells | **2 หน้า=32 MiB**; raw cells26.27 MiB | **8 หน้า=128 MiB**; raw cells105.06 MiB; โหลดสอง tier=160 MiB |
| เทียบ total renderer L/M/H 96/160/256 MiB และจอง VFX8/16/24 (ส่วนย่อยเดิม) | เหลือ environment/actors/targets **56/112/200 MiB** หลัง hero+VFX | **−40/16/104 MiB**; Low เกินงบแน่, Medium เหลือ16 ยังไม่พิสูจน์พอ; High ยังต้องวัด peak |
| ถ้าคำว่า128/256หมายถึง “ขนาดช่องเต็ม” แทน | stride132,225/page → **2 หน้า32 MiB** แต่ตัวสูงเพียง100 px | stride260,49/page → **6 หน้า96 MiB**, ตัวสูง200 px; รวม VFX Low104>96 MiB; ห้ามอ้างว่าได้ตัวสูง256 |
| Low แบบหน้า1024² | stride168,36/page →8 หน้า=32 MiB | stride332,9/page →29 หน้า=116 MiB; page สูงสุดถูกแต่ total ยังเกินLow |

**PROPOSED:** ตารางยังไม่รวม shadow allocation, CPU decode copies, upload staging, render targets หรือ source textures; PNG เล็กไม่ลด RGBA allocation. ไม่โหลด G1 loser/ทั้งสอง tier เมื่อวัด G2; actors ใช้ชุดเดียวกันแชร์ atlas. ถ้าแยก body/weapon เป็น atlas full-grid เพิ่มอีกชุด อาจคูณ allocation ใกล้สองเท่า; ใช้ composite pilot และนับ VFX ตาม ledger เดิม ไม่บวกงบ VFX นอก total. Trim/แยก action residency อาจช่วย แต่ห้ามถือว่าจะ pack ลงจนมี receipt จริง; ไม่เพิ่มเพดานเพื่อรับภาพ.

| Pilot budget **PROPOSED** low / likely / high | ถ้า G2 เลือก C | ถ้า G2 เลือก A |
|---|---|---|
| Image calls ทั้งโครงการ รวม G0+G1 ทั้งคู่+G2 winner | **16 /26 /36** | **256 /386 /516** |
| Quota ภาพ เป็น share ของหนึ่งสัปดาห์ | **2.2% /5.9% /11.5%** | **34.9% /87.7% /164.2%** |
| ข้อความ/โค้ด/QA Codex สำรองเพิ่ม (สมมติ ไม่ได้วัด) | **3% /6% /12%** | **3% /6% /12%** |
| Codex รวม (ภาพ+ข้อความ) | **5.2% /11.9% /23.5% ของสัปดาห์** | **37.9% /93.7% /176.2% ของสัปดาห์**; high ต้องข้ามสัปดาห์ แม้ยังไม่รวมงานอื่น |
| Wall/active production ไม่รวมคิว/reset/รอรับ | G0 **2/4/8 ชม.** + G1 ทั้งสองสาย **14/28/56** + G2 **8/16/32** = **24/48/96 ชม.** | G0/G1 เท่ากัน + G2 **12/28/56** = **28/60/120 ชม.** |
| Storage reserve เก็บ raw/rejects/source/สอง tier/atlas | **2/4/8 GiB** | **2.5/5/10 GiB**; ไม่ใช่ PNG bytes ที่วัดแล้ว |
| เพดานเสนอให้ PM จองก่อนแต่ละ gate | G0 week≤3 จุด; G1 เพิ่ม≤10; G2 เพิ่ม≤17; รวม≤30 จุด | cap เดียวกันทำ A-G2 เต็มไม่ไหว: หยุดขอทบทวนแผน/แบ่งสัปดาห์ ไม่เรียก High ว่าจะผ่าน Plus |

**PROPOSED — ที่มาประมาณ:** quota ใช้อัตราต่ำ 3/22, กลาง 5/22, สูง 7/22 จุดต่อ generation จาก measured jobs; เป็นช่วงวางแผน ไม่ใช่ confidence interval/ราคา per-image และ overhead jobs เดิมปนอยู่แล้ว จึงสำรอง text เพิ่มแบบอนุรักษนิยม. G0 image quota≈0/0.45/1.27 จุด; G1≈2.18/5.45/10.18; G2-C=0 แต่ใช้ text; G2-A≈32.73/81.82/152.73 จุด ก่อน text. ไม่ย้าย weekly budget มาปน 5h: G1 16 calls อย่างเดียวประมาณ18.2–21.1 จุด5h เทียบ task เดิม≤20 จึงต้องแบ่ง batchและวัดจริง.
**PROPOSED — ห้ามใช้ High เป็นคำอนุมัติ:** สำรอง text แยก G0=1/2/3, G1=1/2/4, G2=1/2/5 จุด รวม3/6/12. ดังนั้น High ของ G0/G1 เกิน cap ของ gate แม้ C รวมยังต่ำกว่า30; ต้องหยุดที่ cap และให้ PM นำหลักฐานทบทวนก่อน ไม่โยกงบหรือเพิ่ม retries เอง. Wall time เป็นเวลาทำงานสะสม; elapsed calendar รวม reset/คิว/มือถือ/อนุมัติยัง **UNVERIFIED** และอาจนานหลายสัปดาห์.
**PROPOSED / UNVERIFIED — เวลา:** measured image-request floor ทั้งโครงการ C≈26/43/59 นาที, A≈419/632/844 นาที ที่36/22 นาที/call; ที่เหลือเป็น model/rig/toon/cleanup/QA จึงไม่ใช่คำรับรองส่งทัน. สมมติ render receipt C เฉลี่ย10/30/120 วินาทีต่อ attempt: G1+G2=256/324/392 attempts →43 นาที/2.7 ชม./13.1 ชม.; เป็นส่วนหนึ่งของ wall ข้างบน ไม่บวกซ้ำ. ต้องวัด proof batch≤8 frames/≤10 นาทีเพื่อแทนค่าก่อน G2; slower hardware ทำให้ช่วงนี้ใช้ไม่ได้.
**PROPOSED — storage floor:** master256×1024²×4=1 GiB; normalizedสองtierรวม131.33 MiB; atlasสองtier160 MiB →ประมาณ1.285 GiB ก่อน raw AI/rejects/.blend/mattes/backups. Storage reserve เผื่อส่วนนี้โดยสมมติ raw AI≈5 MiB/call (ขนาดจริงไม่คงที่), ไม่ใช่ผลบีบอัด PNG. แยก source layers เพิ่มได้หลายเท่า; เก็บ 1 immutable raw + receipts ไม่ทำสำเนาทั้งคลังทุก batch.

| บาท **PROPOSED ตัวอย่างวางงบ ไม่ใช่ราคาบริการ** low / likely / high | C winner | A winner |
|---|---|---|
| Plus ภายใน plan: เงินเพิ่มต่อ image call | 0 บาทหากไม่ซื้อเพิ่ม; ค่า subscription ที่จัดสรร **UNVERIFIED** | เช่นเดียวกัน; ข้อจำกัดเป็น quota ไม่ได้กลายเป็นภาพฟรีไม่จำกัด |
| เผื่อกรณี API ภายหลัง: สมมติ5/15/50บาทต่อ call × calls รวม | **80/390/1,800 บาท** | **1,280/5,790/25,800 บาท** |
| ค่าแรงเชิงโอกาส สมมติ200บาท/activeชั่วโมง | **4,800/9,600/19,200 บาท** | **5,600/12,000/24,000 บาท** |
| ไฟ สมมติ0.15kW ×5บาท/kWh ×heavy8/16/32ชม. | **6/12/24 บาท** | **6/12/24 บาท**; กำลังไฟ/ชั่วโมงจริงยังไม่วัด |
| รวม scenario API+แรง+ไฟ ไม่รวมภาษี/subscription/ซื้อเครื่อง/เครื่องมือ | **4,886/10,002/21,024 บาท** | **6,886/17,802/49,824 บาท** |
| หาร256 winner cells เมื่อผ่านครบเท่านั้น | **19.09/39.07/82.13 บาทต่อผ่าน** | **26.90/69.54/194.63 บาทต่อผ่าน** |

**UNVERIFIED:** ราคา API จริงขึ้นกับรุ่น/ขนาด/quality/input images ซึ่ง tool ไม่เปิดเผยครบ; ค่า5/15/50เป็นสมมติฐาน sensitivity เท่านั้น. ใช้Plusอย่างเดียวให้หักแถว API จากยอดแล้วบวกค่า plan ที่จัดสรรตามใบเสร็จจริง; ถ้าไม่ผ่านครบห้ามหาร256. API, paid tools และ dependency ใหม่ **Owner Approval Required**; งานนี้ไม่ได้เลือกซื้อหรือเชื่อมบริการใด.
**PROPOSED — exit รวม:** 256 unique cells ที่ accepted ครบ, QA limits ผ่าน, Team A รับ style/64–128 silhouette/day-night/8 ทิศ, owner รับ asset; private integration ไม่เปลี่ยน sim/replay. ตาม [TDD](TECHNICAL_DESIGN.md) / [VFX_STANDARD](VFX_STANDARD.md) ต้อง PC≥60 FPS, Android/iPhone≥30 ทุก tier ที่รับรอง ตลอด30นาที, 60-second windows+p50/p95/p99 และ frames>50/100ms; mobile-High60 เป็น stretch. ค่า p95≤17/34ms, layer5 diff0, release≤1tick และ memory/peak อยู่ใน total; ทุกเครื่องตอนนี้ **NOT TESTED**. หากไม่มีอุปกรณ์/เครื่องไม่เสถียร รับได้เพียง art-gate ห้ามประกาศ factory/device PASS.

### Metrics ที่บันทึกได้วันนี้และช่องที่ยังว่าง
| Metric | แหล่งและสิ่งที่ทำได้แบบอ่านอย่างเดียววันนี้ | ข้อจำกัด |
|---|---|---|
| ผลิต/ผ่าน/แก้ | art-1/2/3 provenance, ANSWER, validation; 22 calls ไม่เท่ากับ22 accepted assets | มี self-review เท่านั้น; animation production passed=ยังไม่มีหลักฐาน ไม่ตีความเป็น0%ความสามารถ |
| เวลา/คอขวด | `QUEUE.log` start/end + run logs;36นาทีรวมart jobs, เฉลี่ย1.64นาที/call; art-1=4นาทีต่อ self-OK | log wall รวม cleanup/รอ; แยก tool latency/แรงคนต้อง timestamps เพิ่ม; animation bottleneck **NOT TESTED** |
| Tokens/quota | session token_count/rate_limits และตัวอ่าน `<asset-store>/_locks/codex-runs.mjs`; quota PM22callsตามตาราง | tokens ของ text/cached/output อ่านได้ถ้า log มี; image compute/model tokens ไม่เปิดครบ; ห้าม tokens≈image price; reset/งานทับช่วงทำ delta ใช้ไม่ได้ |
| บาทต่อผ่าน | ใบเสร็จ/plan allocation/API usage + independent QA count ใน ledger | วันนี้ราคา image/ค่าแรงจริงและ production-pass count ไม่มี จึง **UNVERIFIED** ไม่ใช่0บาทต่อผ่าน |
| Storage | filesystem Length + output manifest/hash; art-3/out ที่อ่านครั้งนี้19ไฟล์รวม4,915,047 bytes≈4.69MiB **MEASURED** | รวม raw/preview/scripts ไม่ใช่ runtime memory และจำนวนจะเปลี่ยนถ้างานอื่นเขียนเพิ่ม |
| Runtime memory/FPS | ตอนนี้คำนวณRGBA/pagesได้; ภายหลัง allocation ledger/stats/RAF และdevice protocolTDD | ไม่มี run ในงานนี้; browser heapไม่เท่ากับVRAM, rAFไม่ใช่GPU time; PC/Android/iPhone **NOT TESTED** |
| Temperature/throttle | ถ้ามี sensor log ที่เจ้าของส่ง/เครื่องมือที่อนุมัติแล้ว จึงบันทึก CPU/GPU/อุปกรณ์+เวลา | **browser อ่านอุณหภูมิ hardware ไม่ได้**; ไม่ใช้ FPSตก/พัดลมดังแทน°C; รอบนี้ไม่มี telemetry สด ไม่ติดตั้ง sensor |

**PROPOSED — ledger หนึ่งแถว:** `runId|gate|batch|producer/model/effort/session|input+recipeHash|action/dir/frame/layer|attempt|calls|producedUnique|qaPass/rework/reject|qaReviewer|start/end/wall/activeSeconds|textTokens/cached/output/imageTokens(null)|q5Start/end/reset|weekStart/end/reset|costTHB/source|sourceBytes/atlasBytes|allocatedRGBA/peakBytes|device/OS/browser/build/tier/DPR|FPS/p50/p95/p99/stalls|CPU°C/GPU°C/device°C(null)|bottleneck|receipt|nextBatch`. ค่า null ต้องมีเหตุผล; ใช้ paired quota snapshots ของ job เดียว ไม่เฉลี่ยข้าม reset.

### ความเสี่ยงและสิ่งที่ directive ยังทำไม่ได้จริง
| ความเสี่ยง | ข้อจำกัดที่ต้องยอมรับ / stop **PROPOSED** |
|---|---|
| Quota/scale | 3,000 direct AI/day ใช้ไม่ได้กับ Plus/ทีละงานจากอัตราที่มี; A-G2 likelyกินเกือบหนึ่งสัปดาห์และ highเกินสัปดาห์. `QUEUE.log` เริ่มงานวิจัยที่5h69%; wrapper ปกติห้ามเริ่มjobใหม่ที่≥70 ไม่ใช่เครดิตเหลือให้เริ่มpilot |
| Hardware | Report บันทึกไฟดับ/เครื่องร้อน/LDPlayerเป็นประวัติ ไม่ใช่การวัดวันนี้; ไม่มี CPU/GPU/RAM/อุณหภูมิสดที่รับรอง. heavylockเป็นmutex ไม่ได้คุมความร้อนหรือหยุด child ตามค่า°C; ต้อง owner-confirm stable, ตรวจflagsและlog sensorที่มี ก่อนheavy batch; warning/shutdown/throttleหรือbatchเกินเวลาให้หยุด ไม่รันยาวข้ามคืน |
| Rights | master tool/prompt/termsยังไม่ครบ; Gen-1ผ่านท่าไม่ได้แปลว่าแจก derivatives ได้. ตรวจ service terms/GLB/texture/rig/clip/weights แยกสิทธิ์ใช้เกมกับแจกraw; code MITไม่อนุมัติweights/data; rembg/BiRefNet/Spine/DragonBones editorยังไม่เคลียร์ในรอบออฟไลน์ |
| Style/automation | toonดูมีโอกาสเข้ากว่าpainted แต่ไม่ได้พิสูจน์ว่า match; automatic landmarks/IoU/ΔEต้องมี annotated target และยังไม่มีimplementation. ขอ factoryที่ตรวจความถูกต้องเชิงศิลป์ได้100%เองตอนนี้ไม่สมจริง; QAมนุษย์และ Team Aยังจำเป็น |
| Memory/storage | 256สูงตัวครบ8ทิศ4ท่าแบบfull residencyไม่ผ่านLow; Mediumเหลือพื้นที่น้อยมาก. ทุก outfit/speciesใหม่คูณชุดภาพ; instancesแชร์ได้แต่คนละskinไม่ฟรี. ต้องวัดtrim/residencyหรือเลือกระดับเล็กก่อน ไม่อ้างPNGbytes/จำนวนเครื่องช่วยVRAMมือถือ |
| Scope/authority | factory12ขั้นมีงานengineering/role extensions ที่ยังไม่อนุมัติ; G2และระบบlayered/outfitsไม่อยู่Gate1เดิม. งานวิจัยนี้ไม่เลือกengine/ไม่แต่งตั้งcharacter-sprite-artist/ไม่แทรกR3งาน active; check Task Registryก่อนdispatch |
| Unknowns | workflow/นับภาพ/ต้นทุนLantern Hearthจริง, master anatomy/elevationที่รับแล้ว, source3Dของheroใหม่, toonshader/outlineที่เสถียร, first-pass animation yield, render秒/frame, pack efficiency, phoneRAM/thermal และราคาAPIจริงล้วนยังเปิด |

### Agent split ตามทะเบียนปัจจุบัน — แผนลำดับงานเท่านั้น
| ลำดับ / agent เดิม | model / thinking / session ที่เสนอ | หน้าที่และขอบเขต |
|---|---|---|
| 0 producer-pm / tech-scout / license-legal-checker | PM Opus/xhigh/MAIN; scout+licence Sol/medium/NEW-RESEARCH ทีละjob | PMจัดtask/caps/approval; technical research+rights dossier ไม่เพิ่มตำแหน่ง; rightsที่ต้องnetworkรอtaskอนุญาต |
| 1 Team A + concept-prompt-artist | Team A ChatGPT รุ่น/thinking UNVERIFIED/A0; Codex Sol/high/S1 | รับmaster/brief, เตรียมrefภายใต้task; ไม่ให้prompt roleรับผิดชอบวาดแก้ทุกเฟรมโดยเงียบ ๆ |
| 2 rigger-animator + asset-pipeline | Claude supervisor Opus/xhigh/RIG; producer Codex Sol/high/S2–S3; cleanup Sol/medium/S4–S5 | rig/retarget/toonบวกframecontractที่ต้องขยายหน้าที่; ตาม [HR-R001](HR-R001-capability-check.md) **Owner Approval Required — OAR 6** ไม่ถือว่าแต่งตั้งแล้ว |
| 3 render-engineer | Claude Sonnet/xhigh/ENGINE หลัง bundle พร้อม | integration/playback/statsตามtask; engineเลือกยังHOLD; ไม่ให้Codexผลิตassetพร้อมงานengineeringอีกjob |
| 4 asset-inspector / qa-test-engineer / performance-profiler / mobile-qa | inspector Opus/xhigh/NEW-QA-ART; QA Claude Sonnet/xhigh/NEW-QA; perf Codex Sol/medium/NEW-QA-PERF; mobile Claude Sonnet/xhigh/NEW-DEVICE+ownerถือเครื่อง | inspector/QAไม่ใช่ผู้ผลิต; Codexที่เคยผลิตเก็บperfได้แต่ไม่ออกindependent verdict; Claudeอิสระตรวจข้อมูล/ทำซ้ำตามจำเป็น; ผลมือถือมาจากอุปกรณ์จริง |
| 5 producer-pm → Team A → owner | Opus/xhigh/CONTINUE MAIN; Team A A0; ownerผู้ตัดสิน | รวมหลักฐาน/ตัดสินสายและasset version; doc-keeperใช้Sol/medium/NEW-DOCเฉพาะPMมอบ ไม่แต่งตั้งagentใหม่ |

**VERIFIED:** [REBORN router](AGENT_REGISTRY.md) เป็นDRAFT และ [ทะเบียนทีม](../team/AGENT_REGISTRY.md) เป็นฐานรุ่น/effort; รายการเดิมบางtaskเขียนSonnet high แต่ policyเจ้าของกำหนดClaude xhigh จึงใช้xhighในข้อเสนอ. Codexทุกjobที่เสนอนี้ **gpt-6.1-sol ทีละงาน**; รอบวิจัยปัจจุบันคนเดียวรับความรู้หลายบทบาท ไม่ใช่แต่งตั้งหรือเรียกคนเหล่านั้น. OAR6ส่วนปรับทะเบียนให้ตรงไฟล์ไม่เท่ากับอนุมัติตำแหน่งใหม่/ขยายหน้าที่; independent QAไม่เคยเป็นproducerของชิ้นที่ตรวจ.
**PROPOSED:** session ใหม่หรือเปลี่ยนชื่อ role อย่างเดียวไม่ทำให้ QA เป็นอิสระ. ถ้า Claude ผู้จะตรวจเคยผลิต integration ให้เปลี่ยนผู้ตรวจส่วนนั้นเป็น Codex ที่ไม่ได้ผลิต integration; ถ้าไม่มีผู้ตรวจที่ไม่เกี่ยวกับการผลิต ให้คงสถานะรอ QA ไม่เซ็นรับเอง.

### เพิ่มโดย PM หลัง QA (2026-12-12 20:05)
- **QA อิสระ (Codex gpt-6.1-sol medium คนละงานกับผู้เขียน): PASS** ไม่พบ BLOCKER/MAJOR/MINOR · คำนวณเลขซ้ำตรงทั้งหมด · ไม่ใช่การอนุมัติแผนหรือผลอุปกรณ์
- **MEASURED ใหม่:** รวมงานวาด 5 ชุด (art-1 ถึง art-5) = 34 ครั้งสร้างภาพ, 57 นาที, โควตารายสัปดาห์ +7 จุด → ประมาณ 0.2 จุดต่อครั้ง หรือราว 490 ครั้งต่อสัปดาห์ (ใกล้ค่ากลางเดิม 5/22) · ตารางงบด้านบนไม่เปลี่ยน
- **หลักฐานตรงต่อคำถาม G0 (art-5, วัดโดยผู้ผลิต ยังไม่ใช่ QA อิสระ):** ฮีโร่ครบ 8 ทิศแล้วในฐานะ reference แต่ความสูงหัวรวมหมวกเทียบทิศ S คลาด SW −1.1%, W −2.9%, NW −2.6%, N −2.6%, NE −7.6%, E −6.1%, SE −7.1% · เกณฑ์ที่เสนอคือ ±2% จึง **ผ่าน 1 จาก 7 ทิศ** · ชุดนี้ใช้ดูหน้าตาได้ แต่**ยังใช้เป็น Master Reference ที่ล็อกไม่ได้** และห้ามใช้เป็น production sprite
- ความหมายต่อแผน: ภาพ AI แยกวาดทีละมุมทำสัดส่วนคงที่ได้ยากแม้เป็นท่ายืนนิ่ง สนับสนุนให้ G1 ทดสอบสาย 3D → 2D จริงจัง แต่ยังไม่พิสูจน์ว่า 3D จะเหมือนภาพต้นฉบับ

### บันทึก G0 (2026-12-12, OAR 14 อนุมัติ G0–G1)
- ผลิต: ชีตท่ากางแขน 4 มุมในภาพเดียว (3 ครั้งสร้างภาพ, 28 นาที, +2 จุดของสัปดาห์ อยู่ในเพดาน ≤3) + แผน Walk 8 เฟรม
- **ผู้ผลิตตัดสิน NOT READY** เพราะเทียบกับสัญญา "2.5 หัว" ตามข้อความบนภาพ · แต่ไดอะแกรมในภาพเดียวกันวัดได้ ~2.2 หัว ข้อความกับภาพจึงขัดกัน
- **PM วัดเทียบกับภาพ Front ของเจ้าของโดยตรง** (สัดส่วนจากยอดหมวกถึงพื้น, ภาพเจ้าของ → ท่ากางแขน): คาง 50.6% → 50.7% · เข็มขัด 69.8% → 69.6% · ชายเสื้อ 85.7% → 84.0% · ความกว้างหัวที่เห็น 42.0% → 41.5% · ปีกหมวก 70.2% → 67.6% · คางของมุมหน้ากับซ้ายต่างกัน 0.1%
- **ข้อเสนอ PM:** ให้ภาพที่เจ้าของเลือกเป็นตัวตัดสินสัดส่วน ไม่ใช่ข้อความ 2.5 หัว · **เจ้าของรับแล้ว 2026-12-12 ("ใช้ได้")** → G0 ผ่าน
- เปลี่ยนแผน G1: ไกด์ท่าเดินแบบเส้นอ่านขาไม่ชัด จึงให้ทำสาย 3D ก่อน แล้วใช้ท่าจาก rig เป็นไกด์ให้สาย AI เพื่อให้สองวิธีใช้ท่าเดียวกันจริง

### บันทึก G1 (2026-12-12 ค่ำ): ต้นแบบสาย 3D→2D บนโมเดลจริง
- เจ้าของดู GIF เดิน/ร่าย/ยืน เทียบท่าเก่าแล้วตอบ **"ถูกทางแล้ว ทำต่อไม่ต้องรอโควต้า"** (ทิศทางเท่านั้น ยังไม่ใช่การรับคุณภาพหรืออนุมัติ asset)
- MEASURED: เดิน 8 ทิศ × 18 ภาพ = 144 ภาพ ใช้ CPU 1 เธรด 15.4 วินาที (~0.11 วินาที/ภาพ ที่ความสูงตัว 165 px) ไม่ใช้การ์ดจอ ไม่ใช้โควตาสร้างภาพ
- หน้าตาและเครื่องแต่งกายมาจากโมเดลเดียวกันทุกทิศ · เทียบกับภาพ AI 8 ทิศรอบก่อนที่สัดส่วนหัวเพี้ยนถึง 7.6%
- ข้อจำกัด: ยังไม่มีกระดูกจริง (แบ่งน้ำหนักตามตำแหน่ง), คทา/ตะเกียงชั่วคราว, ทีม A ยังไม่ตัดสิน, ไม่ใช่ G2
