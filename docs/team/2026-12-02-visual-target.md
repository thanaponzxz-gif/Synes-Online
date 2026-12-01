# ประชุมทีม: ภาพสวยแบบภาพต้นแบบ + ท่าแบบคลิป · 2026-12-02

> **เจ้าของสั่ง:**
> - "สามารถภาพสวยได้อย่างงี้มั้ย เปรียบเทียบและหาวิธี ตอนนี้ Codex กลับมาแล้ว และเชื่อมต่อ mcp blender แล้ว" (แนบภาพ)
> - ส่งคลิป Genshin attack animations 2 คลิปพร้อมข้อความ "นี้คือต้นแบบที่ฉันอยากได้ ถามทีม"
>
> **ผู้เข้าร่วม** (subagent ของ PM, อ่านอย่างเดียว):
> - หัวหน้า Rendering & Performance (Sonnet 5.5)
> - หัวหน้า Environment Art & Asset Pipeline (Opus 5.5)
> - หัวหน้า Character Animation & Combat VFX (Opus 5.5)
>
> ตำแหน่งที่เกี่ยวกับภาพใช้ Opus ตามกฎเจ้าของ 2026-11-21 ที่ห้ามใช้ Sonnet ออกแบบกราฟิก
> PM (Opus 5.5) ตรวจข้ออ้างหลักในโค้ดซ้ำแล้ว ใบขอถึงทีม A อยู่ที่ `docs/design/REQ-019-visual-target.md`

## 0. คำตอบสั้น
- **ฉาก: ทำได้เป็นส่วนใหญ่** บนเบราว์เซอร์มือถือ
  - ทำได้: ท้องฟ้า เมฆ ภูเขาไกล ลำแสง การปรับสี ความหนาแน่นของพืช และพร็อพในค่าย
  - draw calls เพิ่มประมาณ +5 ถึง +12 ต่อฉาก
  - ทำ 1:1 บนมือถือไม่ได้: แสงฟุ้งและเงานุ่มแบบภาพวาดของ AI เพราะต้องใช้ post-process เต็มรูปแบบ
- **ท่า: ต้องทำ 3 ส่วนพร้อมกัน**
  - ท่าจริง (Codex 6.1+)
  - ระบบฝั่งเกม (Claude): เส้นแสงตามดาบ, ค้างท่า, กล้อง, เสียง
  - ดีไซน์ (ทีม A) เพราะบางข้อถูกล็อกไว้ใน DES-007 เช่น hit-stop = 0 ms
- **ภาพต้นแบบ** คือภาพจอเกมของเราที่ถูกแต่งด้วย AI
  - องค์ประกอบตรงกับฉากเริ่มที่มุมกล้องปกติ ภาพเกมจริงจากมุมเดียวกันอยู่ที่ `visual-target-2026-12-02/current-default-cam-mage.jpg`
  - ตัวเลข debug ในภาพ (calls 165, tris 350k) ตรงกับที่ PM วัดเองบน PC (167, 351k) → **PC ของเจ้าของได้ 174 fps ที่ tier high** เป็นตัวเลขของบิลด์ตอนนี้
  - **ไม่เก็บไฟล์ภาพต้นแบบใน repo** เพราะมีแท็บและบุ๊กมาร์กส่วนตัว

## 1. ฉาก: เกมตอนนี้เทียบกับภาพต้นแบบ
**ข้อเท็จจริงในโค้ด** (PM ตรวจซ้ำแล้ว):
- ไม่มี post-process เลย (ไม่มี EffectComposer)
- ท้องฟ้าเป็นสีเดียวกับหมอก (`src/render/view.ts:172`)
- แสงมี HemisphereLight + DirectionalLight 1 ดวง (`view.ts:140-141`)
- วัสดุเป็น Lambert แบบ flat shading ตอนโหลดทิ้ง texture, UV และ alpha (`src/render/models.ts`)
- ลำแสง (`makeLightShafts`) มีแล้ว แต่ใช้เฉพาะลานบอส
- ความหนาแน่นตาม tier: low 0.45 / medium 0.8 / high 1 (`src/render/quality.ts:11-13`)
- กล้องปกติก้มราว 22° · ภาพชุด `docs/qa/cam-high-*` ใช้ `?cam=high` ซึ่งก้มราว 52°

| # | ช่องว่าง | วิธีที่เป็นไปได้ | perf | งาน | ผู้ทำ · gate |
|---|---|---|---|---|---|
| 1 | ท้องฟ้าไล่สี + เมฆ | gradient dome หรือ CanvasTexture + การ์ดเมฆ 8–12 ใบรวมเป็น mesh เดียว | +1–2 calls | S–M | Claude Sonnet · ทีม A เลือกสี/ทรง |
| 2 | ภูเขาไกล + แนวป่าไกล | แถบ silhouette 2–3 ชั้น ลงสีจุดยอด (แบบ `cityBackdrop.ts`) ไม่ให้ระยะตัดกล้อง (`view.ts:226`) ตัด | +1 | M | Claude · ทีม A ออกแบบรูปทรง |
| 3 | เกาะลอย + ปราสาท + วงแหวนแสง | โมเดลต้นฉบับ หรือภาพ billboard | +1, ≤4k tris | M | **ทีม A ออกแบบ (เป็นตัวตนของโลก) ห้ามใช้ CC0** |
| 4 | แสงอุ่น + ลำแสงในทุ่ง | ใช้ `makeLightShafts` ซ้ำ + ปรับสีหมอกให้ไกลแล้วฟ้าขึ้น | +1, overdraw สูง | S | medium/high เท่านั้น · ทีม A |
| 5 | ต้นไม้หลายทรงเป็นกอ | KayKit Forest (bake เป็นสีจุดยอด) หรือ Codex ปั้นใหม่ | 1 call/ชนิด, ≤700 tris/ต้น | M | Codex Sol · ทีม A + license + เจ้าของ APPROVED |
| 6 | ไล่เฉดนุ่มแทนสีแบน | gradient + ขอบแสงใน material เดิมผ่าน `onBeforeCompile` | 0 call | S–M | Claude · **ทีม A เลือกสไตล์** |
| 7 | ดอกไม้หนาแน่น + กลีบปลิว | เพิ่มชนิดในหญ้า/ดอกไม้เดิม + particle | +1, +10–30k tris | S–M | Claude · ทีม A |
| 8 | หินแผ่นบนทาง | `RockPath`/`path_stone` ปรับสี หรือวาดลงพื้น | 0–1 | S | ทีม A |
| 9 | ชุดค่าย: เต็นท์ ลัง ตะเกียง ธง กองไฟ ขอนไม้ | Kenney Nature + KayKit Dungeon ปรับสี + Codex | +3–5 | M | Codex Sol · ลายธงต้องเป็นต้นฉบับ |
| 10 | การปรับสีต่อด่าน | ค่าใน `Tone` (exposure, สี) ไม่ใช้ LUT | 0 | S | ทีม A เลือกสี |
| 11 | ลมที่ใบไม้ | ต่อยอดลมของหญ้า | 0 call | S–M | Claude |

**ไม่ควรทำบนมือถือ:**
- post-process เต็มรูปทุก tier · bloom จริงเปิดได้แค่ high หลังวัดแล้วไหว
- god rays แบบ raymarch, SSAO, DOF, MSAA เต็มจอ
- เงาจริงใน medium/low
- ใช้ส้มหรือแดงในท้องฟ้า/พระอาทิตย์ตก

**มุมกล้อง:**
- ถ้าลดมุมก้มลงอีก (15–18°) แบบภาพต้นแบบ ต้องวาดของไกลเพิ่มมาก และวงเตือนบนพื้นจะดูแคบลง ซึ่งขัด ADR-005
- ทีม B จึงเสนอให้คงมุมเดิม แล้วเพิ่มฉากหลังเฉพาะส่วนที่เห็นที่ขอบบนจอ
- ทีม A ตัดสิน

## 2. ท่า: ความรู้สึกแบบคลิปมาจากอะไร และเรามีอะไร
ทีมไม่ได้เปิดคลิป (ห้ามออกเน็ต) ข้อนี้จึงเขียนจากหลักการทั่วไปของท่าแนวนี้ ไม่ได้ถอดเฟรมจากคลิป

| องค์ประกอบ | ตอนนี้ (PM ตรวจซ้ำแล้ว) | ผู้ทำ | งาน |
|---|---|---|---|
| ท่าเตรียมสั้น → ปะทะ → ค้าง → follow-through | `attack_02` ใช้ท่า `attack_01` แทน (`src/seyrin/standIns.ts:12`) · ตีโดนที่ tick 5/5/9 (`shared/data/tuning.ts:92`) | ทีม A → Codex 6.1+ | M (3 คลิป) |
| ค้างท่าตอนโดน (hit-stop) | ล็อกไว้ 0 ms ใน DES-007 §8.4.4 | ทีม A ตัดสิน → Claude ทำแบบภาพล้วน | S |
| กล้องกระตุกจังหวะหนัก | คอมโบ 1/2 = 0 px, คอมโบ 3 ≈ 1 px (`src/seyrin/camImpulse.ts`) | ทีม A → Claude | S |
| เส้นแสงตามดาบ / smear | แถบ lumen สั้น ไม่มีแกนสว่าง ไม่มี glow (`src/seyrin/ninjaFxCore.ts`) | Claude (โค้ด) หรือ Codex Sol (mesh) | S–M |
| ศัตรูตอบสนอง | มอนคลังเล่นท่าโดน · มอนจาก Blender ไม่มี | ทีม A → Claude | S |
| เสียงฟิ้ว + เสียงปะทะต่อจังหวะ | ruleset นินจาไม่ส่ง event `swing` จึงไม่มีเสียงฟิ้ว | ทีม A → Claude (เสียงสังเคราะห์) | S |
| ท่าตั้งการ์ด + ผ้าพลิ้ว | `ready` ใช้ `idle` แทน · ผ้านิ่ง | Codex 6.1+ + Claude | M + M |
| จังหวะที่ 4 / ก้าวพุ่ง | ต้องแก้ sim = ruleset ใหม่ | ทีม A | L |

**งบ:** บน tier low เอฟเฟกต์ของนินจาใกล้เพดาน draw call แล้ว ของใหม่ต้องอยู่ใน batch เดิม

## 3. ข้อเสนอของ PM: ชิ้นทดลอง 3 ชิ้น
ทุกชิ้นอยู่หลัง URL flag ค่าเริ่มปิด และวัดผลแบบ before/after จากมุมเดียวกัน (calls / tris / ภาพ)
ไม่ขึ้นเป็นค่าเริ่มต้นจนกว่าทีม A ตรวจและเจ้าของอนุมัติ

| ชิ้น | ผู้ทำ | ขึ้นกับ | ขนาด |
|---|---|---|---|
| **L1 ฟ้า + ฉากไกล + สี + ลำแสงในทุ่ง** (`?look=v2`) | Claude Sonnet | ทีม A ตอบ REQ-019 ข้อ 1–4, 6 | M |
| **L2 ชุดฉากค่าย** `env_camp_v01.glb` (CX-4) | Codex Sol → Claude นำเข้า | ทีม A ตอบข้อ 4, 5, 7 · เจ้าของวาง prompt | M |
| **L3 คอมโบ 3 จังหวะของเซย์ริน** (`?feel=1`, ไม่แตะ sim) | Codex 6.1+ (CX-5) + Claude | ทีม A ตอบข้อ 8 · เจ้าของยืนยันไฟล์ rig | M–L |

**เกณฑ์ผ่าน** (ตั้งต้น ทีม A/PM ปรับได้):
- L1 + L2 รวมกัน: calls ไม่เกิน +8 และ tris ไม่เกิน +60k ที่ tier medium
- L3: draw calls ไม่เพิ่ม และเทสต์ tick ผ่าน
- ทุกชิ้นต้องมีตัวเลข FPS จากมือถือจริงก่อนเปิดเป็นค่าเริ่ม

**ทำได้ทันทีโดยไม่ต้องรอดีไซน์** (ผู้เล่นไม่เห็นผล):
- เครื่องมือถ่ายภาพ before/after
- เทสต์ tick ของคอมโบ
- เพิ่ม stage ส่งมอบใน `src/seyrin/spec.ts` ให้ไฟล์ท่าชุดใหม่ผ่านตัวตรวจ

## 4. Prompt สำหรับ Codex (เจ้าของวางเมื่อ gate ครบ)
### 4.1 CX-4 · Codex Sol · ชุดฉากค่าย (เริ่มหลังทีม A ตอบ REQ-019 ข้อ 4, 5, 7)
```
งาน CX-4 (Synes Online): ทำ env_camp_v01.glb ชุดพร็อพ/ฉากของลานค่ายจุดเกิด ตาม DES ที่ทีม A (ChatGPT) ตอบ REQ-019
คุณคือ Codex Sol ฝ่ายผลิต ห้ามออกแบบเอง ถ้า DES ไม่ระบุเรื่องใดให้หยุดแล้วถาม PM
อ่านก่อน: AGENTS.md, CLAUDE.md ข้อ 0/5.2/6, docs/DECISIONS.md ADR-007/010/013/017/018, docs/design/REQ-019-visual-target.md,
DES ที่ตอบ REQ-019, docs/art/ASSET_CONTRACT.md, docs/art/kit_report.md
ทำงานใน C:/SYNES_ASSETS/look_v2_camp/ (.blend, สคริปต์, preview) · ส่งเฉพาะผลลัพธ์ไปที่ assets/_inbox/env_camp_v01/
ห้าม: แก้ไฟล์อื่นใน repo, git add/commit/merge/push, ขึ้น Pages, ใช้ search_assets / import_asset / generate_3d, บริการที่มีค่าใช้จ่าย
node (ชื่อตรงตัว) แทนของเดิม: tree_round, tree_round_b, tree_pine, bush, rock_a, flower_patch, tent, lantern_post, banner, campfire
node ใหม่: crate, log, path_stone
สเปก: 1 node = 1 mesh ที่ root, origin กลางฐาน, minY≈0, หน่วยเมตร, ขนาดใกล้ kit_report.md (ต้นไม้สูง 3.4–4.1 ม.)
ไม่มี texture: ถ้าต้นทางใช้ atlas ให้ bake เป็น COLOR_0 หรือสี material ตาม DES · material ≤2 ต่อ node · ห้าม Draco/meshopt/KTX2
งบ tris: ต้นไม้ ≤700 · พุ่ม/หิน ≤250 · ดอกไม้/หินแผ่น ≤120 · เต็นท์ ≤1,200 · กองไฟ ≤500 · ตะเกียง ≤400 · ธง ≤300 · ลัง ≤200
ทั้งไฟล์ ≤12k tris และ ≤600 KB · ห้ามสีใกล้ #FF7A1A และ #FF3355 (ระยะ RGB ≥98)
แหล่งที่ใช้ได้: สร้างเอง หรือแพ็ก CC0 ที่ตรวจ license แล้วใน C:/SYNES_ASSETS (ASSET_LIBRARY/Environments/KayKit, ASSET_LIBRARY/Props/KayKit,
kenney_nature-kit.zip, "Stylized Nature MegaKit[Standard].zip") · ลายธงและเต็นท์ต้องเป็นต้นฉบับ
ส่งงาน: ภาพ preview ที่มุมกล้องปกติของเกม (ตาสูง ~4.5 ม. ถอยหลัง ~5.5 ม. จากผู้เล่น ก้ม ~22°, fov 48) + มุมสูง (?cam=high ก้ม ~52°)
+ ภาพเรียงทุกชิ้น · ผลของ node tools/qa/glb-check.mjs <glb> --max-tris 12000 --max-bytes 614400 --json C:/SYNES_ASSETS/look_v2_camp/check.json
· README.md ตาราง node | tris | แหล่ง/ไฟล์ต้นทาง | license | SHA256 zip | สิ่งที่ปรับ · รายงานภาษาไทยแยกข้อเท็จจริง/ข้อเสนอ/ไม่ทราบ ·
Android/iPhone/PC: ยังไม่ได้ทดสอบ
```

### 4.2 CX-5 · Codex 6.1+ · คอมโบ 3 จังหวะของเซย์ริน (เริ่มหลังเจ้าของยืนยันไฟล์ rig + ทีม A ตอบ REQ-019 ข้อ 8 + PM เพิ่ม stage)
```
งาน CX-5 (Synes Online): คีย์คอมโบตีปกติ 3 จังหวะของเซย์รินตาม DES ที่ทีม A ตอบ REQ-019 ข้อ 8
คุณคือ Animator/Rigger (Codex 6.1+, reasoning high, ADR-013) คีย์ท่าตามดีไซน์ ห้ามออกแบบเอง
เริ่มได้เมื่อ (ก) เจ้าของยืนยันเป็นข้อความว่าใช้ rig ไฟล์ไหน (ข) มี DES ของทีม A (ค) PM แจ้ง stage ใน src/seyrin/spec.ts แล้ว ขาดข้อใดให้หยุดแล้วถาม PM
อ่านก่อน: CLAUDE.md ข้อ 0, 5.2, 6 · docs/DECISIONS.md ADR-002/007/013/014 · DES-007 §8.2–8.4 · DES-009 §3.2, §4 · DES ที่ตอบ REQ-019 ·
src/seyrin/spec.ts · shared/data/tuning.ts (NINJA.combo.steps) · src/seyrin/mixerDriver.ts · src/seyrin/inspect.ts · src/seyrin/animPlan.ts
ห้าม: commit/push/merge หรือแก้ไฟล์ใน repo (วางไฟล์ได้เฉพาะใน inbox) · ใช้ mocap/ท่า/asset จากภายนอก (ห้าม import_asset, search_assets,
generate_3d) · ลอกหรือแกะท่าจากเกมอื่นหรือคลิปอ้างอิง · บริการที่มีค่าใช้จ่าย · ทำงานนอก repo ที่ C:/SYNES_ASSETS/work/seyrin-combo/
Rig: ใช้เฉพาะไฟล์ที่เจ้าของยืนยัน ห้ามเปลี่ยนชื่อ ลำดับ หรือ rest pose ของกระดูก ห้ามแก้ mesh/skin/texture
1) คีย์ attack_01/02/03 ที่ 30 fps: ยาว 11/12/18 tick, hit ที่ 5/5/9, poseHolds ตาม DES (เดิม [[5,6]]/[[5,6]]/[[9,10]])
   ถ้า spec.ts กับ tuning.ts ไม่ตรงกันให้หยุด
2) ที่ tick hit ใบดาบอยู่ท่าปะทะ ความเร็วปลายดาบสูงสุดก่อน hit · ท่า tick สุดท้ายของจังหวะ N ต่อเข้า tick 0 ของจังหวะ N+1 ได้ใน blend 1 tick
3) root: translation 0, rotation คงที่, scale 1 · pelvis เลื่อนแนวราบ ≤0.06 ม. · ห้าม key ที่ weapon_katana, socket_*, anchor_* และกระดูกผ้า
4) คัดลอกคลิปเดิมที่ไม่ได้แก้ไว้ครบ · ไฟล์เดียว ≤2 MiB, joints ≤48, ฝัง texture เดิม · manifest stage ตามที่ PM แจ้ง
ส่งที่ assets/_inbox/seyrin_combo_v01/ ทุกชื่อไฟล์ต้องมี "hero001" (.gitignore ซ่อนเฉพาะชื่อแบบนี้ และ repo เป็น Public)
รัน git check-ignore -v กับทุกไฟล์ก่อนวาง ถ้าไฟล์ไหนไม่ถูก ignore ให้หยุดแล้วแจ้ง PM ห้ามแก้ .gitignore
- char_hero001_ninja_combo_v01.glb + char_hero001_ninja_combo_v01.manifest.json
- char_hero001_ninja_combo_provenance_v01.md: รุ่น Blender/MCP/Codex, วันที่, SHA-256 ต้นทางและผลลัพธ์, คำยืนยันว่าคีย์ด้วยมือตาม DES,
  ตาราง clip/ticks/markers/poseHolds, คำถามถึงทีม A สำหรับจุดที่ DES ไม่ระบุ (ห้ามตัดสินเอง)
- qa_hero001_combo_<clip>_k<NN>_v01.png ที่ tick 0, hit−2, hit, hit+1, end−1 ของทุกคลิป
รายงานภาษาไทย แยกข้อเท็จจริง/ข้อเสนอ/ไม่ทราบ · Android/iPhone/PC: ยังไม่ได้ทดสอบ
```

## 5. สิ่งที่ยังไม่ทราบ
- FPS บนมือถือจริง (iPhone ไม่มีตัวเลข, Android ยังไม่เคยทดสอบ) ทุกตัวเลขข้างบนมาจาก PC หรือ SwiftShader
- จำนวนต้นไม้จริงในด่าน 1 ทั้งด่าน จึงยังประเมิน tris รวมของต้นไม้ใหม่ไม่ได้
- ไฟล์ `char_hero001_ninja_preview_v01` ใช้ทำ rig จริงได้หรือไม่ และมี `.blend` ต้นฉบับหรือไม่
- ที่มาของ `env_library_v01.glb` บน `art/env-r5-pilot` ขัดกันเอง: commit เขียนว่า procedural แต่ `docs/art/ASSET_LIBRARY_STATUS.md` เขียนว่ามี MegaKit
- จำนวนเฟรม hit-stop และแรงกล้องในคลิปอ้างอิง (ไม่ได้ถอดเฟรม)
