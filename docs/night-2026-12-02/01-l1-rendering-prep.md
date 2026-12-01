# N-01 · L1 Rendering Preparation สำหรับ `?look=v2` (ยังไม่ผลิต)

> Rendering Engineer (ทีม B, Claude Opus 5.5, subagent อ่านอย่างเดียว) · 2026-12-02 กะกลางคืน
> ที่มา: DES-022 §2, §6, §11 · PM pack ข้อ 0, 2, 7 · `docs/team/2026-12-02-visual-target.md` · DES-004 · `docs/art/ART_INTEGRATION_READINESS.md` · โค้ด `src/render/**`, `src/main.ts`, `src/seyrin/loader.ts`
> **ไม่ได้แก้โค้ด ไม่ได้รัน build/server/เบราว์เซอร์** ตัวเลข perf ทุกตัวในไฟล์นี้เป็น **ประมาณการ** จากการนับ geometry ในใจ ยกเว้น baseline ที่อ้างจาก PM pack ข้อ 0
> ไม่ตัดสินดีไซน์ (ADR-007): สี รูปทรง ความแรง ระยะ อยู่ในคอลัมน์ "รอทีม A" ทุกหัวข้อ

## 0. ข้อเท็จจริงพื้นฐานที่ทุกหัวข้อใช้
- three `^0.187.0` (`package.json:27`) · ไม่มี post-process/EffectComposer · tone mapping `NeutralToneMapping` (`src/render/view.ts:137`)
- กล้องทุ่ง (แนวนอน): ตา `(px, 4.5, pz+5.5)` มองไป `(px, 0.15, pz−5)` fov 48 (`view.ts:842-848`, ยืนยันซ้ำในคอมเมนต์ `view.ts:1062`)
  → ก้ม atan(4.35/10.5) ≈ **22.5°** · ขอบบนจอสูงกว่าเส้นขอฟ้า ≈ 1.5° · ซูม/หมุนของผู้เล่นหมุนรอบผู้เล่น (`view.ts:967-970`) จึงต้องมีฉากหลัง 360°
- ระยะกล้อง `camera.far = fog.far + 2` ทุกเฟรม (`view.ts:226`) · ด่าน 1 ใช้ `DEFAULT_TONE` fog 22–60 ม. (`tones.ts:172`, เลือกที่ `main.ts:81`) → far **62 ม.** ในทุ่ง, ลานบอส `ARENA_ATMOS` fog 14–52 (`atmosphere.ts:62`) → far **54 ม.**
- ฉากหลังตอนนี้ = `scene.background` สีเดียวกับหมอก (`view.ts:172`, `:222`) · พื้นนอกเขต = plane 400×400 สี `grassA` (`view.ts:333`)
- **ประมาณการพื้นที่ฉากหลังบนจอ** (คำนวณจากตัวเลขกล้องข้างบน, พื้นราบ, ไม่นับต้นไม้บัง): ฟ้าเหนือขอบฟ้า ≈ **3.5% ของความสูงจอ** (ndc 0.930→1.0), แถบพื้นที่เลย far ≈ **9%** (ndc 0.745→0.930) รวม ≈ **12–13% ≈ 50 px ที่ 844×390**
  วิธีคิด: ndc_y = tan(มุมจากแกนกล้อง)/tan(24°) · ขอบฟ้าอยู่ 22.5° เหนือแกน · พื้นที่ 62 ม. ต่ำกว่าขอบฟ้า atan(4.5/62)=4.15°
- ลานบอส: กล้องถอย/ยก (`view.ts:839-848`) ก้มได้ถึง ≈ 30° (ประมาณการจาก back=7, wide=2) → **ขอบฟ้าออกนอกจอ** · `?cam=high` ก้ม ~52° ไม่เห็นขอบฟ้าเลย
- วงเตือน: `telegraphMaterial` `depthTest:false`, `toneMapped:false`, renderOrder 10 (`fx.ts:86`, `view.ts:720`) · ของ additive เดิมใช้ renderOrder 2 (`atmosphere.ts:120`, `:157`)
- ลำดับวาด opaque ผูกกับ `material.id` และ stream สุ่ม `rnd` ที่ใช้ร่วม (`view.ts:285`, `:423-430`) → ของใหม่ต้องสร้าง material/สุ่ม **เฉพาะเมื่อเปิด flag** และใช้ `prng` ของตัวเอง (`envArt.ts:41`)
- รูปแบบต่อ shader ที่มีแล้วและนำกลับมาใช้ได้: `chain()` (`opening.ts:107-112`, ต่อ key ใน `customProgramCacheKey`), `nearFade` ที่เคารพ patch เดิม (`view.ts:1036-1060`), `BakedLambert` (`models.ts:78-88`)
- ninja-roam-1 เปิดได้เฉพาะ dev server บนเครื่อง (`seyrin/gate.ts:22-23`) หรือบิลด์ `SYNES_SEYRIN_PUBLIC` (`main.ts:35`, `:42`) · เครื่องมือถ่ายภาพเดิมเสิร์ฟ `dist/` ปกติซึ่ง **ไม่มีโค้ดนินจา**

## 1. ทีละหัวข้อ

### 1.1 Gradient sky
- **มีแล้ว:** ไม่มี · พื้นหลัง = `Color` (`view.ts:172`) · `envTone()` (`envArt.ts:35-37`) เป็นแบบอย่างการ override tone ใต้ flag
- **ทางถูกสุด:** (ก) mesh "backdrop" 1 ชิ้น: โดมครึ่งทรงกลมความละเอียดต่ำ ShaderMaterial คำนวณสีจาก `normalize(ทิศมอง).y` ใน vertex/fragment แล้วบังคับ `gl_Position.z = gl_Position.w` (อยู่ที่ระนาบ far เสมอ → **far ตัดไม่ได้**) · วาดเป็น opaque renderOrder สูง (หลังวัตถุทึบทั้งหมด) ให้ early-z ตัดพิกเซลที่ถูกบัง เหลือแรเงาเฉพาะ ~13% ของจอ
  (ข) `scene.background = CanvasTexture` ไล่สีแนวตั้ง: ง่ายกว่าแต่ผูกกับตำแหน่งจอ ไม่ผูกกับขอบฟ้า (เพี้ยนเมื่อกล้องลานบอส/`?cam=high` เปลี่ยนมุม) และวาดเต็มจอก่อนทุกอย่าง
- **perf (ประมาณการ):** (ก) +1 call ทุก tier · ~128–256 tris · fragment ต่ำ (สีจาก y เดียว, เฉพาะพิกเซลที่ไม่ถูกบัง) · (ข) +1 call, fragment ต่ำแต่เต็มจอ (overdraw 1 ชั้นทั้งจอ)
- **ความเสี่ยง:** รอยต่อขอบฟ้า: พื้นที่ระยะ far ถูกผสมเป็นสีหมอกเต็ม ฟ้าส่วนล่างต้องเท่าสีหมอกพอดี ต้องวัดพิกเซลจริง เพราะ chunk หมอกของ three ผสมหลัง tonemapping/colorspace ส่วน background ไม่ผ่าน tonemapping (ยังไม่ได้ตรวจว่าตรงกันทุกพิกเซลหรือไม่) · สีหมอกเปลี่ยนตาม `arenaWeight` (`view.ts:221`) โดมต้องรับ `uFogColor` เดียวกันทุกเฟรม · ฟ้าเห็นแค่ ~14 px ในทุ่ง จึงได้ผลน้อยกว่าที่ภาพต้นแบบสื่อ
- **รอทีม A (§11 ข้อ 1):** สีบน/ขอบฟ้า, ช่วงไล่สี, สีที่ลานบอส (§11 ข้อ 10)

### 1.2 Stylized clouds
- **มีแล้ว:** ไม่มี · แบบ billboard ใน vertex shader มีใน `makeGlowHalos` (`atmosphere.ts:79-123`)
- **ทางถูกสุด:** (ก) ก้อนเมฆทรงแบนทึบ (ไม่มี alpha) รวมเข้า **mesh backdrop เดียวกับฟ้า** วาดตามลำดับ index (painter's order ที่ระนาบ far) → +0 call เพิ่มจากฟ้า · (ข) การ์ดเมฆขอบนุ่ม alpha 8–12 ใบรวม mesh เดียว (ตามที่ visual-target #1 เสนอ) → +1 call transparent, renderOrder < 10
- **perf:** (ก) +0 call, +100–500 tris, fragment ต่ำ · (ข) +1 call, ~24 tris, fragment ต่ำ–กลาง (alpha blend แต่พื้นที่เล็กเพราะฟ้าเห็นแค่ ~3.5%) · ถ้าเลื่อนตามเวลาใช้ `view.time` ซึ่งกำหนดได้ผ่าน `stepTicks` (`main.ts:100`)
- **ความเสี่ยง:** ฟ้าในทุ่งเห็นน้อยมาก เมฆต้องอยู่ต่ำติดขอบฟ้าถึงจะเห็น (ข้อดีไซน์) · discard/alpha ใน mesh เดียวกับฟ้าทำให้บาง GPU ปิด early-z ทั้ง draw → แยก (ข) ถ้าใช้ขอบนุ่ม · ไม่ใช้สีอุ่นใกล้ส้ม (visual-target §1 "ไม่ควรทำ")
- **รอทีม A (§11 ข้อ 1):** สีเมฆ, ทรง (ทึบเหลี่ยม/นุ่ม), ความสูงบนฟ้า, เคลื่อนไหวหรือไม่

### 1.3 Distant mountains (3 ชั้น)
- **มีแล้ว:** `makeCityBackdrop` (`cityBackdrop.ts:15-72`) = primitive หลายชิ้นรวมเป็น mesh เดียว ลงสีจุดยอด +1 call (แบบที่ใช้ได้) · หน้าผาหลังลานบอสใน `arena.ts:211-214` (มีในลานอยู่แล้ว)
- **ทางถูกสุด:** (ก) แถบวงแหวน 3 ชั้น (สันเขาเป็น polyline หยัก, สร้างจาก `prng`) ใส่ **ใน mesh backdrop เดียวกับฟ้า** ที่ z=w เรียงชั้นไกล→ใกล้ตาม index → +0 call เพิ่ม · สีแต่ละชั้น = `mix(vertexColor, uFogColor, aHaze)` ให้ตามหมอกลานบอสได้
  (ข) mesh จริงที่ตามกล้องในแนวราบ รัศมี `camera.far − margin` ปรับ scale ทุกเฟรม (+1 call, มี parallax เล็กน้อยระหว่างชั้นได้)
- **perf:** (ก) 3 × ~128 ส่วน × 2 = ~770 tris, +0 call (รวมกับฟ้า) · (ข) +1 call · fragment ต่ำ (อยู่ในแถบ ~50 px)
- **ความเสี่ยง:** ถ้าวางเป็น mesh โลกจริงที่ระยะ > 60 ม. จะถูก far ตัด (ทั้งทุ่งและลาน 54 ม.) · ทั้ง 3 ชั้น + ป่าไกล ต้องแบ่งกันในแถบ ~50 px → อ่านแยกชั้นได้หรือไม่ ต้องดูภาพจริง · ไม่มีชั้นไหนเห็นในลานบอสถ้ากล้องก้ม ~30°
- **รอทีม A (§11 ข้อ 1, 2):** สี 3 ชั้น, ความสูง/ทรงสันเขา, ระยะ (มุมเหนือขอบฟ้า), เกาะลอยฟ้า (ทรง สี ขนาด ระยะ ความหมาย)

### 1.4 Forest silhouettes (ป่าไกล)
- **มีแล้ว:** กำแพงป่าจริง 2 แถว + ป่าโปร่งด้านหลัง ที่ขอบด่าน (`roam.ts:43-58`) เป็น InstancedMesh ไม่เพิ่ม call · `instanceTint` ปรับค่าต่อต้น (`envArt.ts:441-448`)
- **ทางถูกสุด:** แถบป่าหยักเป็นชั้นที่ 4 ของ mesh backdrop (ใกล้สุด) → +0 call · ไม่เพิ่มต้นไม้จริงเพราะ tris ของต้นไม้ไกลไม่คุ้ม
- **perf:** +200–500 tris, +0 call (รวม backdrop) · fragment ต่ำ
- **ความเสี่ยง:** ซ้อนกับกำแพงป่าจริงที่ขอบด่าน: ถ้าสีต่างจากต้นไม้จริงที่ถูกหมอก จะเห็นเป็น 2 ระนาบชัด
- **รอทีม A (§11 ข้อ 1):** สีป่าไกล, ความสูงแนวป่า

### 1.5 Fog adjustments
- **มีแล้ว:** ค่าใน `Tone` (`tones.ts:164`) + การผสมทุ่ง→ลาน (`view.ts:216-233`) + `envTone` ใช้แบบเดียวกันได้
- **ทางถูกสุด:** ฟังก์ชัน `lookV2Tone(t)` แบบ `envTone` เปลี่ยน `fog/fogNear/fogFar` (+ `ARENA_ATMOS` ฉบับ v2 ถ้า §11 ข้อ 10 รวมลาน) · ไม่ต้องแก้ shader
- **perf:** 0 call · แต่ **fogFar ขึ้น → `camera.far` ขึ้นตาม** (`view.ts:226`) วัตถุที่ไม่ใช่ instanced (โคม ตัวละคร ป้าย) ผ่าน frustum มากขึ้นเล็กน้อย · InstancedMesh ถูกวาดทั้ง batch อยู่แล้วจึง tris แทบไม่เปลี่ยน (ประมาณการ: 0 ถึง +2 call, tris ±0–5k)
- **ความเสี่ยง:** คอมเมนต์ `view.ts:224` ถือว่า "เลย far = สีหมอก = พื้นหลัง" ซึ่งไม่จริงเมื่อมีฟ้าไล่สี → ต้องให้ฐาน backdrop = สีหมอก · หมอกน้อยลงทำให้ขอบด่าน (x ±34, `view.ts:32`) และพื้น plane สีเดียว (`view.ts:333`) โผล่ · วงเตือนไม่โดนหมอก (`fog:false`) จึงไม่กระทบความอ่านออก
- **รอทีม A (§11 ข้อ 1, 10):** สีหมอกหลังลด, near/far ใหม่, ใช้กับลานบอสด้วยหรือไม่

### 1.6 Gradient shading
- **มีแล้ว:** HemisphereLight ให้ไล่ฟ้า/พื้นตาม normal อยู่แล้ว (`view.ts:140`, `:174`) · `vObjY` ใน `patchGlow` (`opening.ts:132-135`) คือตัวอย่างส่ง y ของวัตถุไป fragment · กอหญ้ามีสีโคน→ปลายในสีจุดยอด (`envArt.ts:382-383`)
- **ทางถูกสุด:** (ก) `chain()` ต่อ `BakedLambert` (props/ต้นไม้ instanced ผ่าน nearFade) และ `lam()` ด้วยท่อน `diffuseColor.rgb *= mix(uLow, uHigh, smoothstep(y0, y1, vObjY))` ที่ `#include <map_fragment>` หรือหลัง `diffuseColor` ถูกตั้ง (kit มี origin ที่ฐาน, `ASSET_CONTRACT` → y วัตถุ = ความสูงจากพื้น) · (ข) ปรับ hemi สี/ความแรงอย่างเดียว (0 โค้ด shader, ผลทั้งฉาก)
- **perf:** 0 call, 0 tris · fragment ต่ำ (mix + smoothstep ต่อพิกเซล) · มี shader program เพิ่มตามจำนวน cache key (BakedLambert × nearFade 2 แบบ × env) → **กระตุกตอน compile เฟรมแรก** วัดได้จาก `envProf.firstRender` (`view.ts:672`)
- **ความเสี่ยง:** ปิด flag ต้องไม่เรียก `chain()` เลย (ไม่งั้น cache key/program เปลี่ยน) · `flatShading:true` (`models.ts:21`, `:79`) ยังเห็นหน้าเหลี่ยม gradient ทับบนเหลี่ยม · DES-004 §2 สีแบน ถูกแทนเฉพาะใต้ flag (PM pack C8)
- **รอทีม A (§11 ข้อ 3):** ทิศ (ตามความสูง/ตามแสง), ความแรง, วัตถุที่ได้, ใช้กับตัวละคร/มอนหรือไม่

### 1.7 Selective rim lighting
- **มีแล้ว:** `patchHeroRim` (`opening.ts:153-166`) ท่อน rim ที่ `#include <opaque_fragment>` ใช้ `normal`, `vViewPosition`, `outgoingLight` (มีทั้งใน Lambert และ Standard)
- **ทางถูกสุด:** ยก `patchHeroRim` เป็นฟังก์ชันกลาง `patchRim(material, uniforms)` ใช้ `chain()` · เลือกวัตถุด้วยรายชื่อ material/โหนด (เซย์รินเป็น `MeshStandardMaterial` มี texture, `seyrin/loader.ts:72-76`; มอน KayKit/monlib: **ยังไม่ทราบชนิด material**)
- **perf:** 0 call, 0 tris · fragment ต่ำ–กลาง (pow + dot เฉพาะพิกเซลของวัตถุที่เลือก)
- **ความเสี่ยง:** rim บนมอนอาจแย่งสายตาจากวงเตือน · ห้ามสี rim ใกล้ #FF7A1A/#FF3355 (ตัวตรวจระยะ RGB ≥98 แบบ glb-check R13) · Seyrin มี material หลายชิ้นต่อ mesh ต้อง patch ทุกชิ้นที่ตรงกัน · L3 (`?feel=1`) ก็จะแตะ material ตัวละคร → ต้องต่อ key ให้ไม่ชนกัน
- **รอทีม A (§11 ข้อ 3):** สี/ความกว้าง rim, วัตถุที่ได้ rim, ตัวละคร/มอนหรือไม่

### 1.8 Selective emissive
- **มีแล้ว:** emissive ต่อจุดยอด `aEm` ใน `BakedLambert` (`models.ts:78-87`), `lam(color, emissive, ei)` (`models.ts:18-21`), `lambertize` เก็บ emissive (×0.8, ตัดที่ 1, `models.ts:65-66`), ผลึกเรืองแบบไม่โดนแสงใน `patchGlow` (`opening.ts:118-136`), รัศมีเรือง billboard (`atmosphere.ts:79`)
- **ทางถูกสุด:** ปรับค่า `aEm`/emissive ของชิ้นที่เลือกตอน bake (0 shader ใหม่) หรือใช้ `patchGlow` เดิมกับชิ้นที่เลือก · ถ้าต้องการ "ฟุ้ง" ใช้ halo billboard (+1 call) แทน bloom
- **perf:** ปรับค่า: 0 call · halo ในทุ่ง: +1 call, fragment กลาง (additive)
- **ความเสี่ยง:** emissive ถูกหมอกกลืน (ยกเว้นตั้ง `uGlowFogK`) · ทอง/ส้มบนพื้นห้าม (`src/exp/kaykitFx.ts:4-5`, PM pack C11)
- **รอทีม A (§11 ข้อ 3 + §1):** ชิ้นที่เรือง, สี cyan/lavender ค่าไหน, ความแรง

### 1.9 Light shafts
- **มีแล้ว:** `makeLightShafts(arena)` (`atmosphere.ts:126-160`) 3 แผ่น additive, ตำแหน่งตายตัวรอบ `SHRINE_Z` (`arena.ts:34`), สี `0xffe0a0`, `fog:false` · สร้างเมื่อ `q.rays` (`view.ts:331`; low = false, `quality.ts:10`) · แสดงเมื่อ `arenaWeight > 0.01` ความแรง `0.16 × w` (`view.ts:663`)
- **ทางถูกสุด:** เพิ่มพารามิเตอร์รายการแผ่น (ค่าเริ่ม = รายการเดิม → ลานไม่เปลี่ยนพิกเซล) แล้วสร้างชุดทุ่งเป็น mesh ที่ 2 ใต้ `?look=v2` + uniform ความแรงของตัวเอง · หรือรวมทุ่ง+ลานเป็น mesh เดียวด้วย attribute โซน (ได้ +1 call เฉพาะตอนอยู่ทุ่ง)
- **perf:** low 0 · medium/high **+1 call**, 6–12 tris · **fragment สูง** (quality.ts:5 เขียนไว้ "large overdraw"; ในทุ่งกล้องอยู่ใกล้ แผ่นสูง 15–17 ม. อาจกินพื้นที่จอมาก)
- **ความเสี่ยง:** `fog:false` → แผ่นไกลสว่างทะลุหมอก ต้องเพิ่ม fade ตามระยะใน shader · additive ทับวงเตือนไม่ได้เพราะวงเตือน renderOrder 10 วาดทีหลัง แต่ทำให้พื้นรอบวงสว่างขึ้น (คอนทราสต์ลด) ต้องวัด · สีทองซีด ≤ #FFE0A0 ห่างส้มสงวน
- **รอทีม A (§2, §11 ข้อ 1):** จุดวางในทุ่ง, จำนวน, สี/ความแรงในทุ่ง (§11 ไม่ได้ระบุลำแสงแยก)

### 1.10 Terrain color variation
- **มีแล้ว:** พื้นวาดลง canvas (`envArt.ts:108-214`: แพทช์สี, รอยหญ้า, ขอบทางหยัก, เงาสัมผัส), detail texture ต่อ 2 ม. ผ่าน `patchGroundDetail` (`envArt.ts:290-305`, **ไม่ใช้กับ low** `view.ts:321`), แคชผืนวาด (`view.ts:192-204`), ทาง worn (`view.ts:191`)
- **ทางถูกสุด:** (ก) เพิ่มชั้นสีระดับใหญ่ใน canvas ตอนวาด (0 call, 0 fragment, เพิ่มเวลา build ที่ `envProf.paint`) และใส่ `look` ใน `groundKey` (`view.ts:192`) · (ข) noise ความถี่ต่ำใน `patchGroundDetail` (0 call, fragment ต่ำ แต่ไม่มีใน low)
- **perf:** 0 call, 0 tris · (ก) build time เพิ่ม (ไม่ทราบ ms บนมือถือ) · (ข) fragment ต่ำ (พื้นคือพิกเซลส่วนใหญ่ของจอ)
- **ความเสี่ยง:** พื้นนอกเขต 400×400 สีเดียว (`view.ts:333`) จะเด่นขึ้นเมื่อลดหมอก · ปิด flag ต้องได้ canvas เดิมทุกพิกเซล (key แคช + ไม่แตะ stream สุ่ม)
- **รอทีม A (§11 ข้อ 1):** โทนพื้น/ระดับการแปรสี (DES-022 ไม่ได้ระบุชัด ต้องถาม)

### 1.11 Water quality
- **มีแล้ว:** สระ 2 จุดในด่าน 1 (`shared/data/ninjaStage.ts:49-50`) วาดลง canvas + `MeshPhongMaterial` โปร่ง 0.55 specular 1 call (`roam.ts:103-123`) · `CircleGeometry` 48 ส่วน ≈ 96 tris/สระ
- **ทางถูกสุด:** `chain()` บน Phong: fresnel (ขอบโปร่งน้อย/กลางลึก) + คลื่นจาก sin ของ xz และ `uTime` รบกวน normal → 0 call · ขอบฟองเป็นวงแหวนรวมใน geometry เดิมด้วยสีจุดยอด (0 call)
- **perf:** 0 call, +~200 tris ถ้ามีวงแหวน · fragment ต่ำ (พื้นที่สระเล็ก) · low คงของเดิมได้
- **ความเสี่ยง:** ต่ำ · น้ำโปร่ง renderOrder 1 อยู่ใต้วงเตือน · ไม่เกี่ยวสีสงวน
- **รอทีม A:** DES-022 **ไม่ได้พูดถึงน้ำ** → ต้องถามว่าอยู่ในขอบเขต L1 ไหม + สีน้ำ/ความแรงคลื่น

### 1.12 Vegetation shading
- **มีแล้ว:** ต้นไม้/พุ่ม = kit flat สีต่อชิ้น ผ่าน `BakedLambert` + `nearFade` + `instanceTint` (`view.ts:441-449`) · หญ้า/ดอก = mesh เดียว vertexColors, normal ชี้ขึ้น, ลม (`envArt.ts:372-437`, low ไม่มีลม) · ความหนาแน่นตาม tier 0.45/0.8/1 (`quality.ts:10-12`)
- **ทางถูกสุด:** ใช้ gradient shading (1.6) กับ batch ต้นไม้/พุ่ม (ไล่ทรงพุ่มบนสว่าง-ล่างเข้ม) · หญ้าปรับสีโคน/ปลายที่ `buildGrass` (0 shader) · ลมใบไม้ (visual-target #11) ต่อ vertex shader เดียวกับหญ้า แต่**เปลี่ยนสิ่งที่ผู้เล่นเห็น → ทีม A**
- **perf:** 0 call, 0 tris · fragment ต่ำ · ลมต้นไม้: vertex ต่ำ (instanced ~700 tris/ต้นตามงบ CX-4)
- **ความเสี่ยง:** ต้นไม้ใช้ `aSolid`/nearFade อยู่แล้ว (`view.ts:437-447`) patch ต้องต่อหลัง nearFade โดยไม่ทับ `prevCompile` · ต้นไม้ใหม่ของ L2 (CX-4) อาจมาเป็นสีจุดยอด → ต้อง G1 ก่อน
- **รอทีม A (§11 ข้อ 3, 4):** ทิศ/ความแรง gradient ของพืช, ทรงต้นไม้ (L2)

### 1.13 Shader compatibility
| ตระกูล material | ที่อยู่ | patch เดิม | จุดต่อที่ปลอดภัย |
|---|---|---|---|
| `BakedLambert` (props/ต้นไม้ batch) | `models.ts:78-88` | method `onBeforeCompile` แทน `diffuseColor` และ `totalEmissiveRadiance` | หลัง string ที่ถูกแทนแล้ว → ใช้ `#include <opaque_fragment>` / `<begin_vertex>` |
| nearFade clone | `view.ts:1036-1060` | เรียก `prevCompile` ก่อน, key `+nearfade(Env)` | `chain()` ต่อหลัง nearFade |
| `lam()` Lambert flat | `models.ts:18-21` | ไม่มี (แคช material ร่วม) | ต้อง clone ก่อน patch ไม่งั้นกระทบทุกที่ที่ใช้สีนั้น |
| `lambertize` Lambert | `models.ts:57-69` | ไม่มี | เหมือนข้างบน |
| พื้น | `view.ts:320-321`, `envArt.ts:290` | `map_fragment` (ไม่มีใน low) | low ต้อง patch แยก |
| หญ้า | `envArt.ts:423-435` | แทน `normal_fragment_begin`, `begin_vertex` | key `envGrass(Wind)` ต้องต่อท้าย |
| น้ำ Phong | `roam.ts:119` | ไม่มี | `opaque_fragment` |
| ShaderMaterial (halo/shaft/วงเตือน) | `atmosphere.ts`, `fx.ts:84` | เขียนเอง | ห้ามแตะวงเตือน |
| เซย์ริน `MeshStandardMaterial` + texture | `seyrin/loader.ts:72-76` | ไม่ทราบว่ามี patch อื่นหรือไม่ (ยังไม่ได้อ่าน `ninjaHero.ts` ทั้งไฟล์) | `opaque_fragment` |
| มอน KayKit/monlib | `exp/kaykit.ts`, `render/monlib.ts` | **ยังไม่ทราบชนิด material** | ต้องตรวจก่อน |

- **G1 สีจุดยอด:** `lambertize` ไม่ตั้ง `vertexColors` (`models.ts:66`) และ `bakeKit` ลบทุก attribute ยกเว้น position/normal (`models.ts:117-118`) · ทางแก้ที่เล็กสุด: ถ้า geometry มี `color` ให้คูณเข้า `aCol` ตอน bake (BakedLambert ไม่ต้องเปลี่ยน shader) และตั้ง `vertexColors` ใน `lambertize` · kit ปัจจุบัน export `vertex_color=NONE` (`ART_INTEGRATION_READINESS.md:44`) → ผลต่อ kit เดิม = 0 แต่ **ยังควรใส่หลัง flag** จนกว่ามีเทสต์ภาพยืนยัน · L1 ต้องการ G1 เฉพาะถ้าทีม A ให้ gradient แบบ bake ลงสีจุดยอด
- `opaque_fragment` มีใน three r187 และใช้อยู่แล้ว (`opening.ts:158`) · ไม่มี material ไหนใช้ `onBeforeCompile` แบบ async/multi-pass

## 2. ตาราง Performance Impact รวม (ประมาณการ · ฉากเริ่ม ninja-roam-1)
Baseline (PM pack ข้อ 0, วัดบน PC): low 105 / medium 106 / high 166 calls · 175k / 190k / 356k tris
| หัวข้อ | Low (calls / tris / frag) | Medium | High |
|---|---|---|---|
| 1.1 ฟ้า (backdrop mesh) | +1 / +0.3k / ต่ำ | +1 / +0.3k / ต่ำ | +1 / +0.3k / ต่ำ |
| 1.2 เมฆ ทึบใน backdrop (ก) · alpha (ข) | +0 (ก) / +0.5k / ต่ำ | +0 (ก) หรือ +1 (ข) / ≤0.5k / ต่ำ–กลาง | เหมือน medium |
| 1.3 ภูเขา 3 ชั้น (ใน backdrop) | +0 / +0.8k / ต่ำ | +0 / +0.8k / ต่ำ | +0 / +0.8k / ต่ำ |
| 1.4 ป่าไกล (ใน backdrop) | +0 / +0.5k / ต่ำ | +0 / +0.5k / ต่ำ | +0 / +0.5k / ต่ำ |
| เกาะลอย (ต้นแบบ, §2) | +1 / ≤4k (visual-target #3) / ต่ำ | +1 / ≤4k / ต่ำ | +1 / ≤4k / ต่ำ |
| 1.5 หมอก (far ขึ้น) | 0–+2 / ±5k / – | 0–+2 / ±5k / – | 0–+2 / ±5k / – |
| 1.6 gradient | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ |
| 1.7 rim | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ–กลาง | 0 / 0 / ต่ำ–กลาง |
| 1.8 emissive (+halo ทุ่งถ้าเลือก) | 0 (+1) / 0 / ต่ำ (กลาง) | 0 (+1) | 0 (+1) |
| 1.9 ลำแสงทุ่ง | 0 (ปิด) | +1 / +12 / **สูง** | +1 / +12 / **สูง** |
| 1.10 พื้น | 0 / 0 / – (build time) | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ |
| 1.11 น้ำ | 0 / 0 / – | 0 / +0.2k / ต่ำ | 0 / +0.2k / ต่ำ |
| 1.12 พืช | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ | 0 / 0 / ต่ำ |
| **รวม L1 (ทางถูกสุด, ไม่มี halo/เมฆ alpha)** | **+2 ถึง +4** / ≈ +6k–11k | **+3 ถึง +5** / ≈ +6k–11k | **+3 ถึง +5** / ≈ +6k–11k |
| ทางแพงสุด (เมฆ alpha + halo + far +2) | +5 | +7 | +7 |

- งบ DES-022 §6: L1+L2 ≤ +8 calls, ≤ +60k tris ที่ medium · CX-4 (L2) ประมาณ +3–5 calls (visual-target ข้อ 1 #9) และ ≤12k tris (prompt CX-4)
- **ข้อเสนอเชิงงบ:** L1 ควรตั้งเพดานตัวเอง **≤ +4 calls ที่ medium** (ฟ้า+เมฆ+ภูเขา+ป่า รวม 1 mesh, เกาะลอย 1, ลำแสง 1, สำรอง 1 ให้ far) เหลือ ≥ +4 ให้ L2 · tris ไม่ใช่ข้อจำกัด (L1 ใช้ < 20% ของ +60k)
- เพดานสัมบูรณ์ยังไม่มี (§11 ข้อ 9, PM pack C9) · ฉากเริ่มเกิน Golden Reference (60) อยู่แล้ว

## 3. ลำดับทำที่แนะนำ (หลัง OA-1 + ค่าทีม A §11 ข้อ 1, 3, 9, 10)
1. **โครง flag + เทสต์ "ปิด flag = เดิม"** ก่อนเขียนภาพใด ๆ: `look` อ่านครั้งเดียวใน View (แบบ `envArt`), ไม่สร้าง material/ไม่แตะ `rnd` เมื่อปิด (ทำได้ทันที ไม่เปลี่ยนภาพ)
2. หมอก + ฟ้า backdrop (1.5 + 1.1) คู่กัน เพราะรอยต่อขอบฟ้าขึ้นกับทั้งสอง → วัดพิกเซลรอยต่อ
3. ภูเขา 3 ชั้น + ป่าไกล + เมฆทึบ ใน mesh เดียวกัน (1.3, 1.4, 1.2ก) → ดูว่าแถบ ~50 px อ่านออกหรือไม่ แล้วส่งภาพให้ทีม A ก่อนทำต่อ
4. gradient + rim + emissive (1.6–1.8) ผ่าน `chain()` กลาง → วัด compile เฟรมแรก
5. ลำแสงทุ่ง (1.9) medium/high → วัด overdraw/fps เทียบปิด-เปิด
6. พื้น/พืช/น้ำ (1.10–1.12) เฉพาะที่ทีม A ยืนยันขอบเขต · เกาะลอยรอทีม A ออกแบบ (ห้าม CC0)
- G1 ทำคู่กับ L2 (CX-4) ไม่จำเป็นสำหรับ L1 ยกเว้นทีม A เลือก gradient แบบ bake

## 4. Test plan + การเตรียมถ่าย before/after
**เครื่องมือที่มีจริง (ตรวจในโค้ดแล้ว):**
- `?qafreeze` (`main.ts:93`) + `window.__synesQA.stepTicks(n, draw)` (`main.ts:95-100`) = เดินจำลองทีละ tick แล้ววาด 1 เฟรมด้วย dt = n × TICK (กำหนดได้ → `view.time` ของลม/เมฆ/น้ำตรงกันทุกรอบ)
- `window.__synes = { world, view, perf, ... }` (`main.ts:249`) → `view.renderer.info.render.calls/triangles`, `view.atmosW`, `view.envProf.firstRender`
- `?debug` แสดง fps/calls/tris/heap (`main.ts:294-296`) · `?q=low|medium|high` (`quality.ts:28-29`) · `?cam=high` (`view.ts:126`) · `?atmos=0`, `?rays=0`, `?glow=0`, `?env=0`, `?wind=0`
- สคริปต์ที่ใช้เป็นแม่แบบ: `tools/qa/stage1-shots.mjs` (`?offline&seed=1&q=<tier>&autostart&qafreeze`, teleport ผู้เล่น, เก็บ calls/tris ต่อภาพ), `tools/qa/perf-field.mjs` (แยกหมวด calls), `tools/qa/atmos-shots.mjs` (เทียบ before/after + ตรวจสีอุ่น)
- **ข้อจำกัด:** สคริปต์เหล่านี้เสิร์ฟ `dist/` ปกติซึ่งไม่มีนินจา → ต้องเสิร์ฟบิลด์ `SYNES_SEYRIN_PUBLIC` หรือ dev server บน loopback + `?ruleset=ninja-roam-1` (`seyrin/gate.ts:22-23`)

**ชุดทดสอบที่เสนอ:**
1. ปิด flag = เดิมทุกพิกเซล: URL เดียวกันมี/ไม่มี `?look=v2` ไม่ได้ (ต่างกันโดยตั้งใจ) → เทียบ **บิลด์ก่อนงาน vs บิลด์หลังงาน ที่ไม่มี flag** seed/tick เดียวกัน 5 ตำแหน่ง × 3 tier hash PNG ต้องเท่ากัน + `renderer.info.programs.length` เท่ากัน
2. sim parity: `git diff shared/` ว่าง + golden replay (`tests/rulesetGolden.test.ts`) ผ่าน
3. perf: calls/tris ที่ 5 ตำแหน่งของ PM pack ข้อ 7 (ค่าย, ทุ่งต่อสู้, ประตูบอส, ลานบอส, `?cam=high`) × low/medium/high ก่อน/หลัง · บันทึก `envProf.firstRender` (compile) และ `envProf.paint`
4. วงเตือน: สุ่มพิกเซลรอบวงเตือนก่อน/หลัง (คอนทราสต์ไม่ลด) + ตรวจสีทุกพิกเซลใหม่ห่าง #FF7A1A/#FF3355 ระยะ RGB ≥ 98 (แบบ atmos-shots)
5. รอยต่อขอบฟ้า: สุ่มพิกเซลแถวขอบพื้นที่ far vs ฐาน backdrop ทั้งทุ่ง (w=0) ช่วงผสม (w≈0.5) และลาน (w=1)
6. หมุน/ซูมกล้อง (`view.camYaw` 0, π/2, π และ `camZoom`) ดูว่าฉากหลังไม่มีรู
7. อุปกรณ์จริง: PC / Android / iPhone `?debug` fps ก่อนเปิดเป็นค่าเริ่ม (DES-022 §6) · **ยังไม่ได้ทดสอบ**

## 5. สิ่งที่ยังไม่ทราบ
- รอยต่อสีหมอกกับพื้นหลังตรงกันทุกพิกเซลจริงหรือไม่ (เส้นทางสี background vs fog chunk หลัง tonemapping) ต้องวัด
- ชนิด material ของมอน KayKit/monlib และเซย์รินมี patch อื่นนอก loader หรือไม่
- เวลา compile shader ที่เพิ่มบน Android/iPhone (ไม่มีข้อมูล) และ fps มือถือของฉากเริ่ม (PM pack: fps ในแอปถูกจำกัด ~30)
- overdraw จริงของลำแสงในทุ่ง (ขึ้นกับจุดวางที่ทีม A เลือก)
- ภูเขา 3 ชั้น + ป่า + เมฆ ในแถบ ~50 px อ่านแยกได้หรือไม่ · ตัวเลข 12–13% เป็นการคำนวณบนพื้นราบ ต้นไม้ขอบด่านอาจบังเพิ่ม
- จำนวน call ที่ far เพิ่มจริงเมื่อลดหมอก
- ขอบเขต: ลานบอส (§11 ข้อ 10), น้ำ (DES-022 ไม่ระบุ), ลำแสงทุ่ง (สี/จุด), เพดานสัมบูรณ์ (§11 ข้อ 9)

## 6. คำถามที่ PM ควรส่งทีม A เพิ่ม (ข้อเท็จจริงทางเทคนิค ไม่ใช่ข้อเสนอดีไซน์)
- ที่มุม 22°/48° ฉากหลังเห็นได้ราว 12–13% ของจอ (ฟ้าเพียง ~3.5%) และหายในลานบอสเมื่อกล้องถอย → ทีม A ต้องรู้ก่อนกำหนดเมฆ/ภูเขา/เกาะลอย
- เมฆแบบทึบ (ไม่เพิ่ม call) หรือขอบนุ่ม (+1 call)
- น้ำและลำแสงทุ่งอยู่ในขอบเขต L1 หรือไม่ และค่าสีของแต่ละอย่าง
