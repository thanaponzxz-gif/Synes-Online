# SYNES ONLINE: REBORN · Technical Design Document

Status: **ACCEPTED by PM (R3-T01, 2026-12-12)** as the technical baseline for R3-S01 · open questions in §7 go to team A / owner · produced by Codex gpt-6.2-astra high, reviewed by PM (Claude Opus 5.5 xhigh)

> PM acceptance notes: (1) layer numbering follows J4 and §4 here: **telegraph = Layer 5, HUD warning echo = Layer 6** (the reports "telegraph Layer 6" was a PM typo, fixed). (2) R3-S01 is a throwaway spike under `spike/reborn-s01/` on branch `reborn/spike-s01`; production adapters later follow §6 (`reborn/src/renderers/...` on `reborn/main`). (3) Spike measurement runs use a fixed input-log loop (§6) until team A answers the sample end condition in §7.


**VERIFIED · R3-T01** — ทะเบียนมอบงานให้ tech-architect / gpt-6.2-astra high แบบ NEW SESSION หลัง Backup Gate งบ Codex 5 ชม. ≤25 และให้ PM ตรวจรับตามเกณฑ์รักษา Gen-1 replay และพิกัด sim (`docs/reborn/TASK_REGISTRY.md:54–61`)

## 1. ขอบเขต simulation, server และ replay

**VERIFIED** — ทีม A ให้คง sim 30 Hz, ปรับ server แบบ ADAPT และรักษา replay ของ Gen-1 ตาม §2 ส่วน C6 กำหนดว่า **ห้ามเปลี่ยนพิกัด sim หรือ hitbox เพื่อแก้ปัญหาการแสดงผล** (`docs/reborn/REVIEW-teamA-REBORN-001.md:61–79`)

| สถานะ | ขอบเขตและหลักฐาน | ผลต่อการออกแบบ |
|---|---|---|
| VERIFIED | `shared/data/tuning.ts:2`, `shared/sim/world.ts:74–95`, `shared/sim/input.ts:5–24`, `../j1-legacy/ANSWER.md:289–291` | sim เดินทีละ 1/30 วินาที ใช้ระนาบ x,z และรัศมีโลก มี seeded RNG และทิศที่กำหนดล่วงหน้า input log v1 เก็บจำนวน tick/แกน/buttons ส่วน v2 เพิ่มคำสั่ง Auto |
| PROPOSED · REUSE | `shared/sim/`, `shared/data/`, `shared/rules/` | ให้ sim เป็นเจ้าของ movement, collision, AI, targeting, tell/hit/dodge tick และผล combat คง RNG stream และลำดับ update เดิม ห้ามอ่านเวลาจริง เรียก Math.random เพิ่ม trig หรือ import engine/DOM ในเส้นทางนี้ |
| VERIFIED | `server/index.ts:95–113`, `server/index.ts:125–133`, `shared/rules/validate.ts:73–80`, `server/loot/service.ts:228–237` | server เลือก seed และตรึง ruleset/variant/tuning ตอนเริ่ม เมื่อจบรันจึง replay log ฝั่ง farm ใช้ loadout ที่ตรึงไว้เพื่อคำนวณ payout |
| PROPOSED · ADAPT | `server/` และ run envelope | เพิ่มการเลือกชุดข้อมูล Lumen ตาม §5 ให้ server ตรวจ log ตัดสินผลและสิทธิ์รางวัลต่อไป client ส่ง input ส่วน sprite, animation, กล้องและ HUD อ่านผลเท่านั้น โหมด spike ไม่มีการจ่ายรางวัล |
| VERIFIED | `shared/sim/ruleset.ts:28–42`, `shared/sim/ruleset.ts:70–77`, `shared/sim/createWorld.ts:9–12` | มีตัวอย่างเปลี่ยนด่านโดยออก ruleset ใหม่ รุ่นที่ขาด rulesetVersion ใช้ combat-1 ส่วนค่าที่ไม่รู้จักถูกปฏิเสธ และ factory เลือก world ตาม ruleset |
| PROPOSED | สัญญา replay ของ Gen-1 | คง decoder v1/v2, default, factory, ตาราง map/tuning/hash และ fixture เก่าทุกชุด เมื่อใช้ seed, variant, loadout และ log เดิม ผลราย tick, digest และ verdict ต้องเท่าเดิม เก็บ Lumen แยกเวอร์ชัน ห้ามสร้าง golden เดิมทับเพื่อรับความต่าง |
| PROPOSED | วิธีแก้ภาพคลาด | ถ้าเท้าลอยให้แก้ pivot/trim ถ้าวงดูรีผิดให้แก้ projection ถ้าวงถูกบังให้แก้ layer/HUD โดยใช้พิกัดและรัศมีจาก tick เดิมเป็นจุดตรวจ |

## 2. สัญญา Renderer Adapter

**VERIFIED** — รายงานกำหนดให้ shell มี RAF/tick loop ชุดเดียวและส่ง view หลัง step ให้ adapter ทั้งสองแบบ ทาง sim มี actor ID, ทิศ, pose และ telegraph ที่ระบุช่องปลอดภัยได้ (`docs/reborn/REBORN-001-002-REPORT.md:328–334`, `shared/sim/world.ts:74–98`, `../j2-engine/ANSWER.md:119–121`)

**PROPOSED** — TypeScript ด้านล่างเป็นสัญญาที่ shell เรียก ชนิดข้อมูลข้ามขอบเขตเป็น immutable DTO รวมถึง array และสมาชิกซ้อนทุกชั้น ชื่อชนิดใน signature มีความหมายตาม §2–5

```ts
type Ground = Readonly<{ x: number; z: number }>
type CssPoint = Readonly<{ x: number; y: number }>
type CssRect = Readonly<{ left: number; top: number; width: number; height: number }>
type WorldView = Readonly<{
  runId: string; zoneId: string; tick: number
  actors: readonly ActorView[]; telegraphs: readonly TelegraphView[]
}>
type ViewEvent = Readonly<{ runId: string; tick: number; ordinal: number; payload: EventView }>
interface RendererAdapter {
  loadZone(manifest: SceneManifest, signal: AbortSignal): Promise<void>
  applyTick(prev: WorldView, curr: WorldView, events: readonly ViewEvent[]): void
  draw(alpha: number, dtSeconds: number, camera: CameraFrame): void
  project(ground: Ground, heightM?: number): CssPoint
  groundAt(point: CssPoint): Ground
  actorRect(actorId: number): CssRect | null
  resize(widthCss: number, heightCss: number, dpr: number): void
  setQuality(tier: 'low' | 'medium' | 'high'): void
  stats(): RenderStats
  dispose(): void
}
```

- **PROPOSED — tick และ draw** หลังทุก `step(input)` shell คัดเฉพาะ ID, x/z, facing, pose/อายุท่า, spawn/warp marker, geometry/เวลาของ telegraph และ payload ของ event ลง buffer ที่แยกจาก World เก็บ prev/curr จน draw เสร็จ รวมหลาย tick ใน RAF ได้โดยส่งทุก tick ตามลำดับ ห้าม adapter ถือ mutable sim reference หรือเรียก step เอง
- **PROPOSED — เวลา** draw ใช้ alpha ใน [0,1] ผสมตำแหน่ง actor ที่มี ID ต่อเนื่อง ขณะ spawn/warp/teleport ตั้ง prev=curr สำหรับตัวนั้น ใช้สถานะเตือนจาก curr ตรง tick เสมอ dtSeconds ใช้กับภาพตกแต่งเท่านั้น การเปลี่ยน tier หรือข้าม draw ต้องให้ replay เดิม
- **PROPOSED — event** shell ใส่ ordinal ตามลำดับ emit ภายใน tick ก่อนกรอง ส่งทุก event ครั้งเดียวต่อ consumer ใช้คีย์ (runId,tick,ordinal) กับ watermark ของ tick ที่ consume ครบแล้ว การส่งชุดเดิมซ้ำหรือ draw ซ้ำต้องไม่เริ่ม VFX/เสียงอีก seek ให้สร้าง view ใหม่ที่ tick ปลายทางโดยงด one-shot ย้อนหลัง ส่วนรันใหม่เริ่ม watermark ใหม่
- **PROPOSED — พิกัดและสถิติ** CameraFrame คือ transform และ safe rect ของเฟรมที่แสดง project/groundAt/actorRect อ่าน transform และ pose ชุดเดียวกับเฟรมนั้นใน canvas-local CSS px คืน null เมื่อไม่มี actor ให้แสดง RenderStats ระบุ draws, quads, จำนวน texture/target ที่ยังถือและ bytes โดยประมาณ ค่า backend ที่อ่านไม่ได้ให้คืน null
- **PROPOSED — lifecycle** loadZone พร้อมใช้งานเมื่อ manifest และ asset จำเป็นตรวจครบ เมื่อเปลี่ยน zone ให้ abort คำขอเก่าและทิ้งผลโหลดที่ generation ไม่ตรง เมื่อ context สูญหาย ให้ shell แสดงสถานะพักภาพ ระงับการรับ input ต่อสู้ใหม่ตามนโยบายพักของ shell และเก็บ snapshot/watermark ล่าสุด เมื่อ restore ให้สร้าง GPU resources จาก manifest, ส่ง prev=curr, วาดวงเตือนปัจจุบันก่อนเปิด input ห้าม reset seed หรือเล่น event ซ้ำ หาก restore ไม่สำเร็จให้คงสถานะพักไว้ dispose เรียกซ้ำได้และคืน listener, texture, buffer และคำขอค้าง

## 3. Projection, กล้อง และพิกัดสัมผัส

**VERIFIED** — C6 ระบุกล้อง fixed, foot anchor, q=0.65, v=0.76, Wide 1.0× / Close 1.5× พร้อม danger-fit และ portrait adaptive framing รายงานใช้ k ฐานประมาณ 40 px/ม. (`docs/reborn/REVIEW-teamA-REBORN-001.md:61–70`, `docs/reborn/REBORN-001-002-REPORT.md:335–339`)

| สถานะ | สัญญาร่วมของ Pixi, Three, HUD และ input |
|---|---|
| PROPOSED · ฉาย | x บวกไปขวา z บวกลงจอ h คือความสูงภาพหน่วยเมตร เป้ากล้อง (cx,cz) ฉายไปยัง (ox,oy) ใน CSS px ใช้ `sx = ox + k(x−cx)`, `sy = oy + k[q(z−cz)−v·h]` โดย k>0, q>0 ห้ามหมุนกล้องรอบตัวละคร |
| PROPOSED · ฐานเท้า | วาง pivot ของ **เฟรมเต็มก่อน trim** ที่ project(x,z,0) แล้วชดเชย trim offset ทุก pose และทิศ ค่า h ใช้เมื่อฉายส่วนที่สูงจากพื้น เงาและวงเตือนยึดพื้น วงรัศมี r มีรัศมีจอ (kr,kqr) |
| PROPOSED · สองระยะ | Wide สำหรับฟาร์มใช้ k≈40, Close สำหรับดูชุดใช้ k≈60 บน viewport อ้างอิงเดียวกัน ตรึงเท้าที่จุดโฟกัสขณะสลับระยะและคงสัดส่วน sprite ทั้งสองแนว |
| PROPOSED · danger-fit | สร้างกรอบพื้นรวมเท้าผู้เล่น ขอบ telegraph ที่คุกคาม และพื้นที่หลบที่เดินได้ ให้ W,H เป็นขนาด safe rect หลังหัก HUD/notch และ padding ส่วน Δx,Δz เป็นช่วงกรอบโลก ใช้ `kFit = min(W/Δx, H/(q·Δz))` ข้ามแกนที่มีช่วงศูนย์ เลือก k ที่น้อยกว่าระหว่าง k ที่ขอกับ kFit แล้วเลื่อนศูนย์ให้กรอบอยู่ครบตั้งแต่เฟรมเตือนแรก ค่อยคืน zoom หลังพ้นอันตราย |
| PROPOSED · portrait | วัด safe rect ใหม่เมื่อหมุนจอ ย้ายแผงควบคุมให้พ้นกรอบต่อสู้ แล้วคำนวณ kFit ใหม่ เช่น W=390 CSS px กับขอบเขตกว้าง 16 ม. ให้ k≤24.375 ก่อนหัก padding ยอมให้กล้องเห็นขอบฉากเมื่อ clamp ทำให้วงขาด ให้ทีม A ตรวจขนาดตัวละครที่ระยะนี้ |
| PROPOSED · inverse touch | แปลง clientX/Y เป็นพิกัดใน canvas CSS rect ใช้กล้องของภาพที่ผู้เล่นแตะ ที่ h=0 ได้ `x=cx+(sx−ox)/k`, `z=cz+(sy−oy)/(kq)` สำหรับ stick ใช้ผลต่างสองจุดในโลก ปรับความยาวตาม deadzone/ช่วงแกนแล้วจึง quantize เป็น TickInput ใช้ DPR เฉพาะ backing buffer |
| PROPOSED · จุดตรวจ | กล้องที่ (0,0), origin จอ (100,100), Wide k=40 ต้องฉายเท้าที่ (2,3) เป็น (180,178) และย้อนกลับได้ (2,3) เทียบการแตะขอบวงทั้งสองระยะ/สองแนวรวมกรณี DPR≠1 ด้วยค่าคลาดหลังฉายกลับ ≤2 CSS px |

## 4. Layer 0–6 และ Reserved Visual Language

**VERIFIED** — C4 รับลำดับ J4 และกำหนดให้วงเตือนอ่านได้ทุกเฟรม ส่วนบรรทัดงาน S01 ในรายงานใช้คำว่า “telegraph Layer 6” ตาราง J4 ตั้งเลขจาก 0 โดยให้ world telegraph อยู่ 5 และ HUD echo อยู่ 6 (`docs/reborn/REVIEW-teamA-REBORN-001.md:50–54`, `../j4-golden/ANSWER.md:71–81`, `docs/reborn/REBORN-001-002-REPORT.md:671`)

| ชั้นหลัง→หน้า | สัญญาการวาด PROPOSED ตาม C4 |
|---|---|
| 0 Ground | พื้น น้ำ และแผ่นสะพานแบบ modular อยู่บนระนาบเล่นเดียว |
| 1 Decals / shadows | รากไม้ เงานุ่มใต้เท้า และส่วนติดพื้นของ VFX ใช้ลายที่แยกจากคำเตือน |
| 2 Actors + props | รวมตัวละคร มอน NPC โคนต้นไม้ เสา หิน และส่วน VFX หลังตัวในคิวเดียว เรียง (groundBand, footZ, tieOrder, stableId) จากหลังไปหน้า แยกราวยาวตามฐาน ข้ามเฟรมแล้ว ID ที่ยืนเสมอกันต้องเรียงคงที่ |
| 3 Canopy / overhang | แยกยอดไม้ หลังคา คานซุ้มเป็นชิ้น จางเฉพาะชิ้นที่ซ้อน silhouette ขณะเท้าอยู่หลังฐานจริง การจางไม่มีผลต่อ collision |
| 4 World VFX | ประกายและส่วนหน้า effect ซ้อน actor ได้ด้วยการลด alpha เฉพาะส่วนตกแต่ง เริ่มทดลองที่ 0.25 บริเวณ silhouette เก็บขอบตัวและท่าเตรียมโจมตีให้อ่านได้ จบ day/night grade และ post-effects ของโลกที่ชั้นนี้ |
| 5 Telegraph | วาดทุกคำเตือนที่ active จาก curr tick หลัง composite โลก ขอบ รูปทรง ทิศ รูในวง และ safe gap มาจาก sim เสมอ ข้าม depth, occlusion mask, world filter และ day/night grading ทุก quality tier |
| 6 HUD + warning echo | วาง DOM ใน safe area เมื่อแผงบังให้จางแผงและวาดขอบเตือนซ้ำเฉพาะส่วนที่ทับ ด้วย transform เดียวกับชั้น 5 ให้ echo โปร่งต่อ pointer และคงรู/ช่องหลบ ห้ามใช้ echo แทนวงหลัก |

**VERIFIED** — ADR-031 บันทึก OAR 10 ที่อนุมัติสีไฟส้ม/แดง/เหลือง/ทองสำหรับ REBORN โดยแยก danger ด้วยรูปทรง ขอบ ลาย จังหวะ และชั้นภาพ พร้อมตรวจสีและขาวดำ ส่วน Gen-1 คงกฎสีเดิม (`docs/reborn/DECISION_LOG.md:21–27`)

**PROPOSED · ข้อกำหนดรับภาพ (Team A decision)**

1. บันทึกลำดับเฟรม Basic Fire Bolt และ Meteor Storm ทับวงที่มีขอบนอกและช่องปลอดภัย เพิ่มกรณี ring/cone/line, canopy, กลางวัน/กลางคืน, HUD บัง, ทั้งสองแนวจอ/ระยะและทุก tier ทำสำเนาชุดเฟรมเดียวกันเป็น greyscale โดยคง luminance
2. เทียบทุกเฟรมที่ curr tick มีคำเตือนกับเส้นอ้างอิงซึ่งฉายจาก sim รวมเฟรมแรกและเฟรมสุดท้าย ผู้ตรวจต้องชี้ด้านอันตราย ขอบ และช่องหลบได้ทั้งสองชุด เกณฑ์คือ **0 เฟรมที่ขอบหายหรือช่องหลบถูกปิด** และไม่มีเฟรมเตือนค้างหลัง sim ยุติคำเตือน เก็บ frame/tick และภาพซ้อนเมื่อพบความคลาด
3. ให้ทีม A ดูคลิปปิดชื่อสกิลทั้งสีและขาวดำ ระบุ danger กับ friendly fire VFX และทิศหลบให้ถูกทุกกรณี ตรวจว่าไฟตกแต่งไม่เลียนขอบ+ลาย+จังหวะเร่งของ warning จับชุดชั้น 5 แยกก่อน/หลังเปิด grade/mask ที่ tick และกล้องเดียวกัน พิกเซลชั้น 5 ต้องตรงกัน

## 5. ข้อมูลแผนที่ การนำเข้า และ versioning

**VERIFIED** — LevelDef ให้พื้นที่เดินเป็น union ของ circle/capsule ที่เปิดอยู่ อุปสรรคเป็นวงกลม มี gate, spawn, autoZone, trigger และ boss ที่บังคับ ส่วน paths, bounds และ model/scale/rotation ของ obstacle ระบุไว้สำหรับภาพ (`shared/data/level.ts:4–35`) เส้นทางเดิมอ่าน boss trigger จริง (`shared/sim/world.ts:816`)

| ผลจาก importer · PROPOSED | schema และผู้ใช้ |
|---|---|
| `lumen.collision.json` → sim/server | `schemaVersion, mapId, units:"m", start, roam, walkable[], obstacles[], gates[], spawns[], autoZones[], clearingTrigger, spring, pillars[], hunt?, encounter` ใช้ชนิดและความหมายจาก LevelDef โดย walkable มี `{id,type:"circle",x,z,r,gate?}` หรือ `{id,type:"capsule",ax,az,bx,bz,r,gate?}` ส่วน obstacle มี stable ID, kind, x,z,r พื้นที่เดินกับสิ่งกีดขวางเป็นคนละรายการ |
| ด่านและ encounter | gate คง id, ตำแหน่ง, ทิศ, width, startsOpen ส่วน spawn คง kind, x,z,group,pack?,lead? พร้อม ID ที่ exporter ใช้เรียง autoZone อ้าง shape ID ให้ ruleset Lumen อ่าน encounter แบบแยกชนิด เช่น `{kind:"sample",boss:null}` และปิดทางเดินโค้ด boss/finish ที่เกี่ยวข้องอย่างชัดเจน ห้ามส่ง null เข้า World เดิมหรือวาง boss ล่องหน |
| `lumen.scene.json` → renderer | SceneManifest เก็บ `schemaVersion, mapId, mapHash, projection, bounds, paths, chunkSizeM, chunks[], atlases[], objects[]` แต่ละ atlas มี content hash/format/bytes และ frame พร้อม trim, pivot, duration ส่วน object มี stableId, frame, foot(x,z), layer, groundBand, tieOrder, occluderId?, collisionId? ใช้ก้อนหินอ้าง footprint และแยกยอดไม้ออกจากลำต้น |
| สะพานตัวอย่าง | deck ชั้น 0 ใช้ capsule เชื่อมพื้นที่เดินสองฝั่ง แยกราวเป็น prop ชั้น 2 น้ำอยู่นอก walkable ห้ามสร้างวงกั้นน้ำทับสะพาน ตรวจทางข้ามด้วยรัศมี actor จริงและตรวจ spawn ทั้งหมดบนพื้นที่เปิด |

**PROPOSED — importer ตอนผลิตข้อมูล** แปลง Tiled หรือ LDtk เป็นคู่ไฟล์เดียวกัน ปล่อยให้ทีม A/ผู้ทำแผนที่เลือก editor หลังลองแก้สะพานหนึ่งชิ้นและส่งออกซ้ำ เอนจินรับเฉพาะผลลัพธ์ที่ normalize แล้ว

- **PROPOSED · Tiled** ล็อกรุ่น schema และ world grid ต้นทาง ระบุ px/ม., origin และทิศแกนให้ชัด แกะ GID flip flags ก่อนหา tileset ด้วย firstgid รวม external tileset, tile/object/group offset และ chunk origin หนึ่งครั้ง กำหนด anchor จาก metadata ปฏิเสธ transform ที่ตัวแปลงยังไม่รองรับ
- **PROPOSED · LDtk** ผูก layer/entity fields กับ stable ID และชนิด shape รวม level origin, layer offset, grid size และ pivot เป็นพิกัดเท้าในเมตร แยก IntGrid ที่ประกาศใช้กับ collision ออกจาก auto-layer ตกแต่ง ตรวจ shape รวมหลังรวม cell แล้ว
- **PROPOSED · validation** ใช้ grid ตรรกะบนระนาบ x,z ก่อนฉายภาพ กำหนด precision ของเมตรครั้งเดียวตอน export ปฏิเสธ NaN, r≤0, ID ซ้ำ, reference ขาด และ polygon/ellipse ที่แทนด้วย shape ที่รองรับไม่ได้ รายงาน source object ที่ผิด ห้ามเดารัศมีจากภาพ วาดเส้น footprint ทับฉากเพื่อตรวจเทียบ
- **VERIFIED** — fingerprint เดิม sort object keys และคงลำดับ array โดย tuning hash เป็นตัวตรวจ drift และรองรับ variant ตาม ruleset ปัจจุบัน server ตรวจ tuningHash ตอนเริ่มและ replay ด้วย ruleset ของ run (`shared/sim/ruleset.ts:103–129`, `server/index.ts:95–113`, `server/index.ts:125–126`)
- **PROPOSED · Lumen v1** ลงทะเบียน `lumen-sample-1` แยกจาก Gen-1 ให้ exporter เรียงรายการตามลำดับ sim ที่ประกาศ (order แล้ว stable ID) ก่อนเขียนไฟล์และส่งรายการ **ลำดับเดียวกัน** ให้ทุก runtime คำนวณ mapHash จาก fingerprint ของ canonical collision payload รวม spawn/gate/encounter และ schemaVersion ก่อนแนบ hash ตัวเอง การเปลี่ยน atlas อย่างเดียวเปลี่ยน asset hash แต่คง mapHash
- **PROPOSED · เริ่ม/จบรัน** server เลือก mapHash และ tuningHash ของ ruleset/variant จาก registry ของ server ตรึงทั้งคู่กับ seed และ runId แล้วส่งให้ client เทียบก่อนเปิด input ถ้าขาดชุดข้อมูลหรือ hash ผิดให้ปฏิเสธรันใหม่โดยระบุสาเหตุ เมื่อ finish ให้ replay ด้วย tuple ที่บันทึกไว้ การแก้ข้อมูลที่กระทบผลต้องออกรุ่นใหม่และยังอ่านรุ่นเดิมได้ กำหนด mapHash เฉพาะ envelope ของ Lumen เพื่อคง log Gen-1 ทั้งหมด

## 6. โครงสร้างไฟล์ แผนทดสอบ และ R3-S01

**VERIFIED** — Vite เดิมใช้ปลั๊กอิน Seyrin และเขียนลง dist บอร์ดกำหนดพื้นที่ REBORN ใน repo เดิม ส่วน R3-S01 เทียบ Pixi กับ Three บน sample 16×16 ม. ด้วย placeholder ที่ลงทะเบียน ผลใช้ประกอบการตัดสิน engine (`vite.config.ts:4–11`, `docs/reborn/README.md:49–50`, `docs/reborn/TASK_REGISTRY.md:64–75`)

| ตำแหน่งที่เสนอ · PROPOSED บน branch `reborn/main` | หน้าที่ |
|---|---|
| `reborn/index.html`, `reborn/src/main.ts` | entry ใหม่และ shell ที่เป็นเจ้าของ input/RAF/tick ตาม §2 ใช้ `shared/` จาก repo เดิม |
| `reborn/src/view/`, `reborn/src/renderers/{pixi,three}/` | DTO, projection และ adapter contract อยู่ใน view ส่วน implementation ของสอง engine แยก entry ตาม build เพื่อวัด dependency และ bundle ของแต่ละตัว |
| `reborn/maps/`, `reborn/tools/import/`, `reborn/public/lumen/` | เก็บ source map, importer และ manifest/atlas ที่ตรวจแล้วตามลำดับ ข้อมูล collision ที่ normalize แล้วให้ registry ฝั่ง sim และ server อ่าน artifact เดียวกันโดยไม่มี dependency ต่อ renderer |
| `reborn/tests/`, `reborn/vite.config.ts` | แยกผล build ที่ repo root เป็น `dist-reborn/pixi/` และ `dist-reborn/three/` ใต้ `dist-reborn/` จำกัดการล้าง output เฉพาะโฟลเดอร์ของ adapter นั้น ห้ามเปลี่ยน entry, base, deploy หรือไฟล์ที่ให้บริการ `/seyrin/` |

**VERIFIED** — golden tests มีทั้งกรณีขาด ruleset และการเทียบผล replay หลายรุ่น ส่วน server tests ตรวจ client-claimed result และ log v2 (`tests/rulesetGolden.test.ts:28–37`, `tests/ninjaGolden.test.ts:16–28`, `tests/packBaseGolden.test.ts:17–29`, `tests/server.test.ts:16–34`) J1 ระบุชุด sim/fairness/loot ที่ใช้เป็นฐานได้ (`../j1-legacy/ANSWER.md:304–308`)

| แผนทดสอบ · PROPOSED · NOT TESTED | ตัวอย่างและเกณฑ์รับ |
|---|---|
| รันของเดิมโดยไม่แก้ | ใน `tests/*.test.ts` ใช้ sim, skills, auto, autoBoss, ninja, packLeader, hymar สำหรับกติกา/fairness ใช้ rulesetGolden, ninjaGolden, packBaseGolden กับ fixture เดิม และ server, loot, lootServer, economy, economyServer สำหรับ replay และรางวัล หากพบ digest เปลี่ยนให้หาต้นเหตุโดยคง fixture เดิม |
| ใหม่ แบบไม่มี renderer/GPU | ใช้ fake adapter ตรวจลำดับ step→applyTick→draw หลาย tick ต่อ RAF, ส่ง tick ซ้ำ, seek/warp, late load และ context restore วัดจำนวน one-shot ต่อคีย์ ตรวจ world digest/log กับ headless baseline ที่ tick เดียวกันเมื่อปิดภาพหรือสลับ tier/zoom |
| ใหม่ แบบไม่มี renderer/GPU | ทดสอบ projection/inverse, foot anchor หลัง trim, stable sort, danger-fit รอบ safe rect ด้วยตัวอย่าง §3 รวม resize ก่อน touch เทียบ draw-order commands และ safe-gap geometry กับ telegraph ของ sim ปล่อยให้การอ่านภาพจริงตัดสินตาม §4 |
| ใหม่ แบบไม่มี renderer/GPU | ใช้ fixture Tiled/LDtk ที่บรรยายสะพานเดียวกัน เทียบ canonical collision bytes/mapHash, spawn order, ทางข้าม/ริมตลิ่งด้วยรัศมี actor ตรวจ mismatched hashes, รุ่นเก่าที่ขาด mapHash และ replay ของ Lumen หลังแก้เฉพาะ atlas |

**PROPOSED · R3-S01 · NOT TESTED** — ทำหลัง PM รับ T01 ตามขอบเขต OAR ใน §7 ใช้ hero 1 ตัว เดินหน้า/หลังต้นไม้ ข้ามสะพาน อ้อม footprint เข้าลานต่อสู้ หลบวงขณะซ้อน Basic Fire Bolt และ Meteor Storm ใช้ mobile HUD จริง ทดลองสองแนวจอ ทั้ง Wide และ Close เก็บภาพและ tick ตำแหน่งเดียวกัน

| ขั้น · PROPOSED · NOT TESTED | วิธีวัดและเกณฑ์เปรียบเทียบ |
|---|---|
| ตรึงคู่ทดลอง | PixiJS กับ Three.js 2D คนละ build ใช้ atlas/manifest/asset hash, ruleset/mapHash/tuningHash, seed, input log, จำนวน spawn/VFX, viewport, DPR, quality, กล้อง และลำดับเหตุการณ์เดียวกัน บันทึก build ID และสลับลำดับเครื่องมือที่เริ่มก่อน ให้เครื่องกลับสู่อุณหภูมิฐาน |
| ความถูกต้องก่อนจับเวลา | เทียบ digest และ verdict กับ headless replay ตัวเดียว ตรวจตำแหน่งเท้า ขอบวง safe gap และการบังตาม §3–4 เก็บ paired frames/คลิปสีและขาวดำ รอบบันทึกภาพแยกจากรอบวัด frame time |
| ภาระต่อเนื่อง | DES-R003: PC≥60 FPS, iPhone/Safari และ Android/Chrome≥30 ทุก tier รวม PC-Low 60/mobile-High 30; mobile-High 60 เป็น stretch target แยกไม่ใช่ gate; 30 นาทีต่อเครื่องต่อ adapter ด้วย production art APPROVED ไม่ใช้ placeholder รับ device gate; heavylock ทีละงาน เริ่ม Low แล้วรายงาน tier ที่วัด เก็บรุ่น/OS/browser/พลังงาน/อุณหภูมิต้น–ท้าย/throttling; ทั้งสามเครื่อง NOT TESTED |
| Frame / load | 60-second windows ตลอด 30 นาที + p50/p95/p99/เฟรม >50/100 ms ไม่ใช้เฉลี่ยสั้นแทน sustained; rAF pacing ไม่ใช่ GPU time; timing ปิด heatmap/readback/grid metrics; budget/capture แยกรอบ seed/tick/กล้องเดียวกัน พร้อม A/B instrumentation overhead; cold load ถึง input แรก 3 ครั้ง/warm load ระบุเครือข่าย; เกณฑ์ทดลอง p95≤17 ms PC/≤34 ms mobile บันทึกค่าที่วัดไม่ได้ |
| Memory / stress | allocation ledger atlas/standalone/RT และ peak load/หลัง unload ไม่ใช้ PNG bytes; VFX 8/16/24 MiB เป็นส่วนย่อย renderer รวม L/M/H 96/160/256 MiB ไม่บวกเพิ่ม shared allocation นับครั้งเดียว; heap เท่าที่อ่านได้; restart 5 zone transition 10 context loss/restore เทียบ baseline resources; ไม่สรุปเหตุ Three texture ค้างจาก loadZone/default textures จนหลักฐานครบ; เพิ่มมอน 8/16/32 VFX 1/3/6 ใน harness แยก n=200 เป็น overload ไม่ใช่ฉากผ่าน Low |
| VFX (DES-R003 R14–R16) | rotated/clipped quad รวมใสเป็น coverage budget; texture alpha/actor silhouette ตรวจ alpha จริง/overlap/ภาพเสี่ยงแยก; ambient ใบไม้/ฝุ่นนับ VFX sprites/coverage/overlap/additive/draws ตามจริง static ground/prop นับ renderer; total renderer กับ VFX attribution แยก batch ปน marginal delta พร้อมข้อจำกัด ไม่อ้าง VFX-only draws ตรงตัว; งบ [VFX_STANDARD §C](VFX_STANDARD.md) provisional ยอดจอง SPEC ไม่รับรอง pack ลง/ผ่านเครื่อง |
| ส่งผล | ตารางคู่ต่อเครื่องพร้อม log, digest, รูป/คลิป, ค่าใช้จ่ายด้าน atlas/import และข้อจำกัดของ backend ระบุ trade-off ให้ทีม A และเจ้าของพิจารณา OAR 9 ผล sample ใช้เลือกแนวทาง ส่วน Visual/Performance Gate ของฉากเต็มต้องมีหลักฐานของฉากนั้นเอง |

**VERIFIED** — ตัวตรวจ replay เดิมกำหนดเพดานรันละ 20 นาที (`shared/rules/validate.ts:11`) สถานะในทะเบียนของ PC, iPhone และ Android สำหรับ REBORN คือ **NOT TESTED** (`docs/reborn/CURRENT_STATUS.md:19–20`)

**PROPOSED** — วัดความร้อนและ frame time ต่อเนื่อง 30 นาทีโดยวน log สั้นที่จบได้ตาม ruleset สร้าง run ใหม่แต่ละรอบโดยคง seed/input เดิม เก็บ digest แยกรอบและคง renderer/process เดิมขณะวัด เพื่อให้เห็นทรัพยากรสะสมข้ามรัน

## 7. คำถามสำหรับทีม A และเจ้าของโครงการ

**VERIFIED** — เลขและขอบเขต OAR มาจากรายงาน §18 ซึ่งเป็นข้อเสนอ ณ วันเขียน ส่วนสถานะคำอนุมัติที่บันทึกภายหลังอยู่ในบอร์ด REBORN (`docs/reborn/REBORN-001-002-REPORT.md:763–780`, `docs/reborn/README.md:38–52`)

| ผู้ตัดสิน | ประเด็นที่ต้องตัดสินพร้อมหลักฐาน · PROPOSED |
|---|---|
| Team A decision · C6 · ANSWERED | [คำตอบ TDD ข้อ 1](TDD-teamA-open-questions-001.md): floor ชั่วคราว 64 CSS px, เป้า 80–96; ยุบแผง portrait/สถานะก่อน ย้าย HP/SP/Target HP แล้วคำนวณ safe rect ใหม่; ไม่ clamp k จนตัด danger ต้องตรวจภาพ/เครื่องจริง |
| Team A decision · C1/C4, OAR 10 · ANSWERED | [คำตอบ TDD ข้อ 2](TDD-teamA-open-questions-001.md): warning ขอบ/ลาย/จังหวะเฉพาะ Layer 5/6 แยกไฟพู่กัน; isolation pixel diff=0 และตรวจ final composite สี/ขาวดำ ขอบหาย/ช่องหลบปิด 0 เฟรม; ยังไม่ผ่าน Visual Gate |
| Team A decision · OAR 12 · ANSWERED | [คำตอบ TDD ข้อ 3](TDD-teamA-open-questions-001.md): sample จบ tick 1,800/60 วินาที เหตุผล sample_complete ไม่ใช่ปลายทาง ไม่มี boss/loot/EXP; วัดวน 30 นาทีคง renderer/process; เลือก Tiled JSON source, LDtk fallback; importer ต้องพิสูจน์ด้วยสะพานจริง ไม่อ้าง pipeline ผ่านแล้ว |
| Team A decision · VFX · ANSWERED | [DES-R003 R01–R16/คำตอบ 1–7](DES-R003-teamA-vfx-system.md), [PLAN](VFX_SYSTEM_PLAN.md), [SPEC](VFX_ASSET_SPEC.md), [BRIEF](BRIEF-RB-VFX-001-002.md); FPS ตามเครื่องทุก tier Fire Bolt 3/Meteor 8 Low 6 ground flat; OWNER-start implementation ยังรอ; REQ-R002 ตอบใน [DES-R004](DES-R004-teamA-field-bosses.md) roadmap เท่านั้น |
| ทีม A เสนอ · Owner Approval Required · OAR 9 | หลังได้ตารางคู่สามเครื่อง ควรเลือก Pixi หรือ Three 2D จากต้นทุน frame time, memory และความอ่านง่ายชุดใด? เก็บ Phaser เป็นทางสำรองตามเงื่อนไข J2 และให้ OAR 9 อยู่ HOLD จนเจ้าของตัดสิน |

| OAR | ขอบเขตที่บอร์ดบันทึก · VERIFIED |
|---|---|
| 2, 3, 4 | Backup (ก)+(ข) และ restore เสร็จแล้ว ส่วน 2(ค) push lane ยังรอเจ้าของหลังดู manifest อนุมัติ PixiJS เฉพาะ spike หลัง T01 และยืนยันเครื่องเสถียร โดยงานหนักผ่าน heavylock ทีละงาน (`docs/reborn/README.md:40–42`) |
| 5, 6, 7 | OAR 5 กฎ/เอกสาร/เลข ADR-030+ และ OAR 6 เฉพาะ (ก) ตามขอบเขตเดิม; สถานะ OAR 7 ดู [README](README.md): คำสั่งเจ้าของปัจจุบันห้าม commit/push/merge/deploy งานนี้ git read-only |
| 8, 9, 11 | เครื่องมือเสียเงิน การเลือก engine ขั้นสุดท้าย และ repo ใหม่ยัง HOLD ใช้พื้นที่ที่กำหนดบน reborn/main สำหรับแผนนี้ (`docs/reborn/README.md:46–49`) |
| 10, 12 | OAR 10 อนุมัติเฉพาะ REBORN ภายใต้การตรวจสองโหมดภาพ OAR 12 อนุมัติเฉพาะ spike 16×16 ม. และ Hero Pilot Gate 1 ที่ต้องรอ turnaround การผลิตเต็มแผนที่หรือ animation จำนวนมากอยู่นอกขอบเขตนั้น (`docs/reborn/README.md:48–52`, `docs/reborn/TASK_REGISTRY.md:68–74`, `docs/reborn/TASK_REGISTRY.md:80–84`) |
