# ความเห็น Rendering Engineer · ชุดธรรมชาติ USN + MK · 2026-12-02

> ทีม B (Claude Opus 5.5, subagent อ่านอย่างเดียว) · ไม่ได้แก้โค้ด ไม่ได้รัน build/server/เบราว์เซอร์/Blender
> ไม่ตัดสินสไตล์และไม่เลือกโมเดล (ทีม A, ADR-007) · ป้าย: **[วัดจริง]** = เปิดไฟล์ดูเอง · **[โค้ด]** = อ่านจากโค้ด · **[ประมาณการ]** = คำนวณ/คาด ยังไม่วัด
> ที่มา: `14-nature-packs-facts.md`, `01-l1-rendering-prep.md`, `src/render/{models,view,quality,envArt,roam}.ts`

## 1. ข้อเท็จจริง

### 1.1 สิ่งที่อยู่ในไฟล์ asset (ตรวจซ้ำ 3 ไฟล์ตัวอย่าง)
- [วัดจริง] `usn/.../glTF/BirchTree_1.gltf`: เปลือก = `baseColorTexture` (JPG) + `normalTexture` (PNG), `doubleSided:true` · ใบ = `alphaMode:"BLEND"`, `doubleSided:true` · attribute `POSITION, NORMAL, TEXCOORD_0` (ไม่มี COLOR_0) · **ไม่มี `baseColorFactor`** (สีมาจาก texture ล้วน)
- [วัดจริง] `megakit/.../glTF/CommonTree_1.gltf`: ทั้งเปลือกและใบ `alphaMode:"MASK"`, `alphaCutoff:0.2`, `doubleSided:true` · attribute มี `COLOR_0` + `TEXCOORD_0` · ไม่มี `baseColorFactor`
- [วัดจริง] `Grass_Common_Short.gltf` (MK): `COLOR_0` + `TEXCOORD_0`, texture เดียว `Grass.png` · sampler ทุกไฟล์ที่ดู = mag LINEAR / min LINEAR_MIPMAP_LINEAR
- [วัดจริง] โหนด: 1 โหนดต่อไฟล์ ชื่อ `CommonTree_1` / `BirchTree_1` (mesh เดียว 2 primitive) → ไม่ตรงชื่อ kit (`tree_round`, `bush`, …)

### 1.2 จุดในตัววาดที่ทำให้รายละเอียดของสองชุดนี้หาย [โค้ด]
| สิ่งที่หาย | ที่ไหน | กลไก |
|---|---|---|
| base map (`map`) | `src/render/models.ts:66` | `lambertize` สร้าง `MeshLambertMaterial` ใหม่จาก `color`/`emissive` เท่านั้น · glTF ไม่มี `baseColorFactor` → สี = ขาว (1,1,1) → **อธิบายอาการ "แผ่นขาวเหลี่ยม"** ใน `synes-handoff-3A.md` ได้ตรง |
| normal map | `models.ts:66` | ไม่คัดลอก `normalMap` |
| alpha cutout / blend ใบไม้ | `models.ts:66` | ไม่คัดลอก `alphaTest`, `transparent`, `opacity` → ใบเป็นแผ่นทึบเต็มสี่เหลี่ยม |
| double-sided | `models.ts:66` | ไม่คัดลอก `side` → เหลือ FrontSide (แผ่นใบหันหลังให้กล้องจะหายไป) |
| vertex colors (MK) | `models.ts:66`, `:119`, `:324`, `envArt.ts:327-329` | ไม่ตั้ง `vertexColors` · `bakeKit` ลบทุก attribute ยกเว้น position/normal (`:119`) · `flattenPropMerged` ลบทุกอย่างยกเว้น position/normal/aCol/aEm (`:324`) · `libTemplate` ของหญ้าใช้สี material เดียวทั้งชิ้น (`envArt.ts:327-329`) |
| **UV (`uv`)** | `models.ts:119`, `:324` | **ต่อให้คัดลอก `map` แล้ว UV ก็ถูกลบตอนรวม batch** → ต้องแก้ 2 จุดนี้ด้วย ไม่ใช่แค่ `lambertize` |
| flat shading | `models.ts:66` (`flatShading:true`), `:79` | เห็นหน้าเหลี่ยมของต้นไม้ 3–10k tris ซึ่งปั้นมาให้ใช้ normal เรียบ |
| batch ด้วย BakedLambert | `models.ts:95-97` | รวมได้เฉพาะโหนดชื่อ `/_geo(_\d+)?$/` ที่ไม่มี `map`/โปร่ง/สองด้าน → ชื่อโหนดของสองชุดนี้ไม่ตรง จึงไม่เข้า bake อยู่แล้ว |
| instance tint | `view.ts:446` (`setColorAt`) + `envArt.ts:441-446` | สีต่อต้นคูณทับทุก batch ของ env รวมถึง texture (เปลี่ยนสิ่งที่เห็น) |
| tone/fog | `view.ts:137` NeutralToneMapping, `:176` exposure ×0.95, `:140-141` hemi 1.6 / sun 2.2, `:173` Fog | ค่าทั้งหมดจูนกับสีแบน · texture sRGB จะผ่าน tone/fog ชุดเดียวกัน (ไม่ทำให้หาย แต่ผลสีจะต่างจากใน Blender) |
| ระยะมองเห็น | `view.ts:226` far = fog.far+2 (ทุ่ง 62 ม., ลาน 54 ม.) | ไม่ทำให้ texture หาย แต่ mip ไกลจะเบลอ · anisotropy ของ texture จาก glTF ไม่ได้ตั้ง (ในโค้ดตั้งเฉพาะ CanvasTexture: `view.ts:319`, `arena.ts:90`, `envArt.ts:284`) |
| near fade | `view.ts:1036-1062`, ใช้ที่ `:442` | `src.clone()` → **เก็บ `map`/`alphaTest`/`side` ไว้ได้** ถ้า material ต้นทางมีค่าเหล่านั้น · ใช้ `discard` อยู่แล้วทุก batch env |

### 1.3 สิ่งที่มีอยู่แล้วและเป็นข้อดี [โค้ด]
- ต้นไม้/หิน/พุ่มทั้งฉากเป็น `InstancedMesh` **1 draw call ต่อ (ชนิด prop × material)** ไม่ขึ้นกับจำนวนต้น (`view.ts:427-451`, `models.ts:316-336`)
- ทางเปิดชุดเสริมมีแล้ว: `?envlib=1` โหลด `env_library_v01.glb` และ override โหนดชื่อเดียวกับ kit (`main.ts:132-133`, `models.ts:142-158`) แต่ผ่าน `lambertize` + `bakeKit` (`models.ts:147`) จึงติดข้อจำกัดข้างบนทั้งหมด
- วงเตือน: `depthTest:false`, `fog:false`, `toneMapped:false` (`fx.ts:86`) + renderOrder 10 (`view.ts:720`) · ผู้เล่น renderOrder 13 (`view.ts:535`) · three เรียง transparent ตาม renderOrder ก่อนระยะ → ใบไม้ (renderOrder 0) วาดก่อนวงเตือนเสมอทั้งแบบ opaque และ transparent
- ไม่มี KTX2/Meshopt/Draco loader ใน `src/` เลย (grep ไม่พบ) · ตาราง tier: `quality.ts:9-13` (`maxPixelRatio` 1/1.5/2, เงา high เท่านั้น, `decoDensity` 0.45/0.8/1)
- ตัวนับบนเครื่องจริงมีแล้ว: `#debug` แสดง fps/tier/px/calls/tris/heap (`main.ts:296`)

### 1.4 หน่วยความจำ texture บน GPU [ประมาณการ จากเลขคณิต ไม่ได้วัด]
- ขนาด PNG/JPG บนดิสก์ไม่ใช่ขนาดบน GPU: three อัปโหลด RGBA8 ไม่บีบอัด = w×h×4 B, mip +⅓
- 2048² ≈ 21.3 MiB · 1024² ≈ 5.3 MiB · 512² ≈ 1.3 MiB
- ต้นไม้ 1 ชนิดแบบ "เปลือก 2048 + normal 2048 + ใบ 1024" ≈ **48 MiB** · ถ้าใช้ 3 ชนิดที่ไม่แชร์ texture ≈ 140 MiB → เสี่ยงบน iPhone/Android RAM ต่ำ (ไม่ทราบเพดานจริง)
- เทียบวันนี้: kit ไม่มี texture เลย (facts §4) · texture ที่มีคือ canvas พื้น `groundRes` 512/1024 (`quality.ts:10-12`) ฯลฯ

## 2. ความเห็นและข้อเสนอ

### 2.1 ตัวเลือก (effort S/M/L · ผลต่อ call/หน่วยความจำ = ประมาณการ · "เปลี่ยนภาพ?" = ใช่ → ต้องให้ทีม A ออกแบบก่อน)
| # | ตัวเลือก | Effort | draw call / หน่วยความจำ | ความเสี่ยงต่อวงเตือน | เปลี่ยนภาพ? |
|---|---|---|---|---|---|
| A | **ทาง material แยกสำหรับ asset มี texture** (`texturedize` คัดลอก `map`, `alphaTest`, `side`, `vertexColors`, flatShading ปิด) ใช้เฉพาะ root ที่โหลดผ่าน flag ใหม่ ไม่แตะ `lambertize` ของ kit · ต้องให้ `flattenPropMerged` เก็บ `uv`/`color` เมื่อ material มี map (`models.ts:324`) และไม่ผ่าน `bakeKit` | M | call: เท่าเดิมต่อชนิดถ้า 1 ชนิดใหม่แทน 1 ชนิดเดิม (2 material = 2 call ต่อชนิด) · +2 call ต่อชนิดที่เพิ่ม · +shader program ใหม่ (กระตุกเฟรมแรก, ดู `envProf.firstRender` `view.ts:672`) · หน่วยความจำตาม 1.4 | ต่ำ (renderOrder เดิมยังคุม) | ใช่ |
| B | ใบไม้ **alphaTest (cutout)** แทน BLEND ของ USN | S | 0 call · ใบอยู่ใน opaque pass, ไม่ต้องเรียง | ต่ำ | ใช่ (ขอบใบแข็งขึ้น) |
| B' | คง **BLEND** ของ USN | S | 0 call แต่ InstancedMesh เรียงทั้งก้อนไม่เรียงรายต้น → ใบซ้อนผิดลำดับระหว่างต้น/ภายในต้น · overdraw สูงบนจอมือถือ (fill-rate) · depthWrite ของใบโปร่งทำให้ใบหลังหายเป็นรู | ต่ำต่อวงเตือน แต่ผู้เล่น renderOrder 13 ยังอยู่บน | ใช่ |
| C | ลดขนาด texture ตาม tier (low 512 / med 1024 / high 2048 หรือเพดานเดียว) ทำตอน build | S–M | หน่วยความจำ ÷4 ต่อหนึ่งขั้น · ดาวน์โหลดลด · 0 call | ไม่มี | ใช่ (เบลอขึ้น) → ทีม A รับรองเพดาน |
| D | **atlas** ใบไม้/เปลือกของหลายชนิดเข้าแผ่นเดียว | M | ลด call ได้ก็ต่อเมื่อรวม geometry หลายชนิดเข้า batch เดียว (ตอนนี้ batch แยกตามชนิด prop, `view.ts:429`) → ได้น้อยถ้าไม่แก้ batching · เสี่ยง mip รั่วข้ามช่อง | ไม่มี | อาจ (ขอบ texture) |
| E | **KTX2 (Basis)** | M–L | GPU ลดราว ¼–⅛ ของ RGBA8 ตามฟอร์แมตปลายทาง [ประมาณการจากสเปกฟอร์แมต] · ต้องเพิ่ม `KTX2Loader` + ตัวถอด wasm (โค้ดภายนอก → ตรวจโค้ด/ลงทะเบียนตาม CLAUDE.md ข้อ 3) · เครื่องมือแปลง (toktx/gltf-transform) = ติดตั้งของใหม่ → เจ้าของยืนยันก่อน (ข้อ 6) | ไม่มี | มี artefact การบีบอัด → ทีม A ดูภาพเทียบ |
| F | **ตัด normal map** (มีแค่เปลือก) | S | −1 texture 2048 ต่อชนิด ≈ −21 MiB [ประมาณการ] · fragment ถูกลง | ไม่มี | ใช่ (เล็ก: ที่ระยะกล้องทุ่ง ~5–10 ม. ยังไม่ทราบว่าเห็นต่างไหม ต้องดูภาพ) |
| G | InstancedMesh | — | **มีแล้ว** (`view.ts:443`) ไม่ต้องทำใหม่ | — | ไม่ |
| H | **LOD / impostor** (ใกล้ = mesh, ไกล = แผ่น billboard หรือ mesh ตัด tris) | L | tris ลดมาก (ต้นไม้ 3–10k tris ต่อต้น × หลายสิบต้นในกำแพงป่า `roam.ts:43-80`) · call +1 ต่อชนิดต่อระดับ LOD · ต้องเลือก instance ต่อเฟรม (CPU) | ต่ำ | ใช่ |
| I | ลด tris ตอน build (decimate) ให้เข้างบ scatter | M | tris ลด, call เท่าเดิม | ไม่มี | ใช่ (ทรงเปลี่ยน) |
| J | สวิตช์ตาม tier ใน `QualitySettings` (`quality.ts:7`) เช่น `texMax`, `normalMaps`, `cutout` | S (หลังมี A) | low ปิด texture → กลับไปใช้ทางเดิม (สีแบน) ได้ | ไม่มี | ใช่ (low กับ high จะดูต่างกันมาก) |
| K | anisotropy สำหรับ texture พื้น/หิน | S | fragment เพิ่มเล็กน้อย | ไม่มี | ใช่ (คมขึ้นที่มุมเฉียง) |

### 2.2 ข้อเสนอลำดับ (เฉพาะฝั่งเทคนิค)
1. ก่อนลงมือใด ๆ: ทีม A ตอบว่าใช้ texture จริงหรือแปลงเป็นสีจุดยอด/สีแบน (สองทางนี้คนละงาน) · เพดาน texture ต่อ tier · cutout หรือ blend · normal map เก็บไหม
2. ถ้าใช้ texture: ทำ A + B + C + J หลัง flag ใหม่ (ปิด flag = พิกเซลเดิมทุกพิกเซล, ไม่แตะ `lambertize`/`bakeKit` ของ kit และ stream สุ่ม `rnd` ตาม `01-l1` §0) · E/H เป็นขั้นถัดไปเมื่อวัดแล้วว่าจำเป็น
3. ทางเลือกราคาถูกสุดฝั่ง perf: แปลง texture → สีจุดยอดใน Blender + แก้ G1 ใน `01-l1` §1.13 (เก็บ `color` ตอน bake) → ไม่มี texture บน GPU เลย แต่ **เปลี่ยนภาพมาก** และใบที่เป็นแผ่น alpha ทำแบบนี้ไม่ได้ (ทรงใบมาจาก alpha) → ทีม A ตัดสิน
4. tris: ต้นไม้ของทั้งสองชุดหนักกว่า kit 10–80 เท่าต่อต้น (facts §4: 1,256–10,104 vs 124–328) · กำแพงป่าเป็นหลายสิบต้นต่อชนิด → tris เป็นตัวเสี่ยงอันดับต้นพอ ๆ กับ texture ต้องวัดก่อนเลือก H/I

### 2.3 ความชัดของวงเตือน (สีสงวน #FF7A1A / #FF3355)
- ลำดับวาดไม่เสีย [โค้ด]: วงเตือน depthTest ปิด + renderOrder 10 (`fx.ts:86`, `view.ts:720`)
- เสี่ยงที่ **คอนทราสต์**: texture มีรายละเอียดถี่/สีหลากใต้วงทำให้วงอ่านยากกว่าพื้นสีแบน · MapleTree/ดอก/กลีบอาจมีพิกเซลโทนส้ม-แดง (**ยังไม่ได้ตรวจ** สีใน PNG) → เสนอรันตัวตรวจระยะสี RGB แบบ glb-check R13 กับพิกเซลของ texture ทุกแผ่นก่อนเข้าเกม (ตรวจได้ ไม่ตัดสิน look)
- `instanceTint` (`view.ts:446`) จะคูณสีทับ texture ด้วย → ทีม A ตัดสินว่าคงไว้ไหม

## 3. แผนวัด Before/After (ยังไม่ได้ทำ)
- **เครื่องมือเดิม:** `tools/qa/baseline.mjs` (844×390 @2x, `renderer.info`, รายการ texture/mesh/material, FPS 5 วิ) ฉาก `camp, trail, clearing, spring, boss` × `?q=low|medium|high` (ล็อก tier, `quality.ts:28-29`) · ฉาก clearing/boss มีวงเตือนอยู่บนจอ (`docs/qa/baseline-2b.md:10`) จึงใช้ตรวจความชัดได้
- **ด่านนินจา (ทุ่งป่าจริง):** `?stage=1..5` เปิดได้เฉพาะ dev server/บิลด์ `SYNES_SEYRIN_PUBLIC` (`main.ts:42`, `01-l1` §0) · กล้องทุ่งตา `(px,4.5,pz+5.5)` (`view.ts:842-848`, อ้างจาก `01-l1` §0) · จุดถ่าย: จุดเริ่ม, กลางทาง, ขอบกำแพงป่า, หน้าลานบอส · กล้องหมุน/ซูมค่าเริ่ม (camYaw 0, camZoom 1) และ `?nopull` คู่หนึ่ง
- **Before** = บิลด์ปัจจุบัน · **After** = flag ใหม่ (ยังไม่มี) โหลดชุดทดสอบที่เปลี่ยน 1 ชนิดต่อครั้ง (เช่นแทน `tree_round` อย่างเดียว) เพื่อแยกผลทีละตัวแปร
- **ตัวเลขที่ต้องจด ต่อฉาก × tier:** `info.render.calls`, `triangles` · `info.memory.textures/geometries` · จำนวน program (`info.programs.length`) · เวลาเฟรมแรก (`view.ts:670-672`, กระตุก compile) และเวลาโหลด/ไบต์ดาวน์โหลด (raw+gzip) · ผลรวม w×h×4×1.33 ของ texture ที่อัปโหลด (คำนวณจากรายการ texture) · JS heap · FPS (SwiftShader = **ค่าเทียบเท่านั้น**)
- **บนเครื่องจริง:** เปิด `#debug` (`main.ts:296`) บน Android / iPhone / PC ยืนนิ่ง 30 วิ ที่จุดเดียวกัน จด fps, px (adaptive ลด pixel ratio เมื่อ <45 fps `quality.ts:45` → จด px ด้วยเพราะ fps อาจดูดีเพราะความละเอียดลด) · ทดสอบ tier ล็อก `?q=` ด้วย
- **ความชัด:** ภาพคู่ before/after ที่มีวงเตือน + วัดคอนทราสต์ขอบวงกับพื้นหลังในภาพ · ภาพส่งทีม A ตัดสิน look

## 4. ยังไม่ทราบ / ยังไม่ได้ทดสอบ
- **ไม่ได้รันอะไรในเกมเลย** · Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ · PC: ยังไม่ได้ทดสอบ · ไม่มีตัวเลข FPS/call/หน่วยความจำของสองชุดนี้ในเกม
- ตรวจ glTF ด้วยตาเพียง 3 ไฟล์ (Birch_1, CommonTree_1, Grass_Common_Short) · ไฟล์อื่นอาจต่าง (เช่น `KHR_texture_transform`, หลาย UV) · ไม่ได้ดูพิกเซลของ PNG (สีส้ม/แดง?)
- ไม่ได้เปิด `node_modules/three` ยืนยันว่า `MeshLambertMaterial` r187 รองรับ `normalMap` ร่วมกับ `flatShading` อย่างไร และ shadow depth material ใช้ `alphaTest` ของ instanced + nearFade อย่างไร (เงาเปิดเฉพาะ high, `quality.ts:12`; ต้นไม้ castShadow `view.ts:450`)
- เพดานหน่วยความจำ GPU ของ Safari/iPhone ที่เจ้าของใช้: ไม่ทราบ
- USN 27 ชิ้นไม่มี glTF (facts §2) → ต้อง export จาก FBX/.blend (งาน pipeline, ไม่ได้ประเมินที่นี่) · `.blend` ยังไม่ได้เปิด (`Leaves_BW.png` ใช้อย่างไร)
- license QAL (ADR-015) ยังไม่ปิด · ทุกชิ้นยังเป็น T2 ไม่ APPROVED
- ขั้นถัดไปควรใช้โมเดล: **Opus** สำหรับใบขอออกแบบ/ตรวจผลภาพ · **Sonnet** สำหรับเขียน flag + ทางวัด เมื่อทีม A ตอบข้อ 2.2-1 แล้ว
