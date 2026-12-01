# Monster Asset Audit · Synes Online · 2026-11-29

- **ผู้ทำ:** ทีม B (Claude Fable 5.2) ตามบรีฟเจ้าของ "SYNES ONLINE — Monster Asset Audit"
- **ขอบเขต:** สำรวจและรายงานเท่านั้น · ไม่ได้ซื้อหรือดาวน์โหลดอะไร · ไม่ได้นำ asset เข้าเกม · ไม่ได้แก้โค้ดเกม, `shared/`, `public/` · ไม่ได้ push / merge / deploy · ไม่ได้เขียนหรือแก้ไฟล์ใดในโฟลเดอร์ TERRAVIA (อ่านอย่างเดียว)
- **ทีม A เป็น Design Authority:** คะแนน "ความสวยงาม" และ "ความเข้ากับ Art Direction" ในเอกสารนี้เป็นความเห็นของทีม B จากภาพ render รอทีม A ตัดสิน · หมวด 8 เป็นข้อเสนอทั้งหมด
- โมเดลต้นทางและ texture ของทุกชุดไม่ได้คัดลอกเข้า repo · ใน repo มีเฉพาะรายงานนี้กับ Contact Sheet (ภาพ render ย่อ)

## 0. สถานะตามบรีฟข้อ 1–8

| ข้อ | งาน | สถานะ | หลักฐาน / หมายเหตุ |
|---|---|---|---|
| 1 | ตรวจ asset ทุกชุดในเครื่อง | **PASS** | สแกนไดรฟ์ C ทั้งไดรฟ์ (เครื่องมีไดรฟ์เดียว) หาไฟล์ `.glb .gltf .fbx .blend .unitypackage .uasset .vrm .dae` ได้ 3,208 ไฟล์ + เปิดรายการไฟล์ใน zip ทุกไฟล์ของ `Downloads` และ `C:\SYNES_ASSETS` · ที่ไม่ได้ค้นอยู่ในหมวด 1 |
| 2 | ค้นหา Monster / Creature / Enemy / Golem / Slime / Beast / Forest Spirit | **PASS** | พบชุดมอนสเตอร์ 2 ชุด (Quaternius Ultimate Monsters 50 ตัว, KayKit Skeletons 4 ตัว) + ไฟล์ AI gen 3 ไฟล์ · **ไม่พบ** Golem ตัวใหญ่, Beast สี่ขา หรือ Forest Spirit สำเร็จรูปที่มี rig |
| 3 | License และสิทธิ์ดัดแปลง/ใช้ในเกม | **PASS** สำหรับชุดที่มีไฟล์ license · **BLOCKED** สำหรับไฟล์เดี่ยว | ชุดหลักเป็น CC0 ตามไฟล์ `License.txt` ในชุด · ไฟล์เดี่ยว AI gen ไม่มีหลักฐานสิทธิ์ · **การใช้ในเกมติดนโยบาย** (หมวด 3.3) |
| 4 | Rig / Skeleton / Animation / Texture / Polygon / Engine | **PASS** (ข้อมูลไฟล์ + โหลดใน three.js r187 บน PC แบบแยก หมวด 11) · **NOT TESTED** (ในเกมจริง, Android, iPhone) | อ่านจากไฟล์จริงทุกตัวด้วยสคริปต์อ่าน glTF + Blender 5.3 headless · ยังไม่ได้โหลดในเกม เพราะบรีฟห้าม integrate |
| 5 | คะแนนเต็ม 100 | **PASS** | 65 โมเดล หมวด 5 |
| 6 | Contact Sheet | **PASS** | 4 แผ่น 68 โมเดล ใน `docs/qa/monster-audit/` เป็นภาพ render จากไฟล์จริง |
| 7 | คัด 10–15 ตัว | **PASS** | 13 ตัว + 2 ตัวพิเศษที่ติดเงื่อนไข หมวด 7 |
| 8 | ข้อเสนอปรับ Texture / Material / สี / VFX | **PASS** (เป็นข้อเสนอ) · **BLOCKED** (เอกสารอ้างอิง) | ไม่พบคำว่า "Prismatic Windleaf Forest" ในเอกสารใดของ repo ทุก branch และใน `C:\SYNES_ASSETS` · ข้อเสนออิง DES-003, DES-004 และ PROJECT_SYNES ข้อ 2 แทน |

## 1. ตำแหน่งที่ค้น

**ค้นแล้ว**
- ไดรฟ์ C ทั้งไดรฟ์ ด้วยนามสกุลไฟล์ข้างต้น (รวม `Downloads`, `Documents`, `Desktop`, `AppData`, `Program Files`, Steam, ถังขยะ)
- รายการไฟล์ภายใน zip ทุกไฟล์ใน `%USERPROFILE%\Downloads` และ `C:\SYNES_ASSETS` (ไม่แตกไฟล์ ยกเว้นโมเดลตัวละคร KayKit ที่แตกไปโฟลเดอร์ชั่วคราวนอก repo เพื่อ render)
- `C:\SYNES_ASSETS\ASSET_LIBRARY\` พร้อม `ASSET_LIBRARY_REPORT.md` และ `MANIFEST_copied.csv` ของวันที่ 2026-11-25
- `assets/_inbox/` ของ repo: มีไฟล์บอสปู `mon_boss_crab_*`, ฮีโร่ `char_hero001_*` / `char_hero002_*` และ UI ไม่มีมอน Stage 1

**ไม่ได้ค้น**
- ภายในไฟล์ `.rar` (มี 1 ไฟล์ 3.7 GB เป็นโปรแกรมคาราโอเกะ ดูจากชื่อโฟลเดอร์ที่แตกแล้ว)
- ไฟล์ `.obj` เดี่ยว ๆ และ zip ที่อยู่นอก `Downloads` กับ `C:\SYNES_ASSETS`
- คลาวด์ (Google Drive, บัญชี Meshy / Tripo / Hunyuan3D) และไดรฟ์ภายนอก
- ไม่พบไฟล์ `.uasset` ของ Unreal และไม่พบ Unity project · พบ `.unitypackage` 1 ไฟล์ (Kenney Particle Pack ไม่ใช่มอนสเตอร์)

## 2. ชุด asset ที่พบ

| # | ชุด | ตำแหน่ง | มอนสเตอร์ | License (หลักฐาน) |
|---|---|---|---|---|
| 1 | **Quaternius Ultimate Monsters** | `%USERPROFILE%\TERRAVIA\assets\packs\quaternius_ultimate_monsters\` (zip 46,576,830 B + โฟลเดอร์ `unpacked`) | **50 ตัว** (Big 16, Blob 17, Flying 17) มี `.gltf` `.fbx` `.obj` `.blend` | CC0 1.0 (`unpacked\Ultimate Monsters\License.txt`) |
| 2 | **KayKit Character Pack: Skeletons 1.1** | `C:\SYNES_ASSETS\ASSET_LIBRARY\Characters\KayKit\KayKit_Skeletons_1.1_FREE.zip` | **4 ตัว** + อาวุธ 13 ชิ้น + ท่า Rig_Medium 26 clip | CC0 (`License.txt` ใน zip) |
| 3 | KayKit Adventurers 2.0 | `…\Characters\KayKit\KayKit_Adventurers_2.0_FREE.zip` | 0 (มนุษย์ 6 ตัว) | CC0 (`License.txt` ใน zip) |
| 4 | KayKit Character Animations 1.1 | `…\Animations\KayKit\` และที่แตกแล้วใน `C:\SYNES_ASSETS\ANIMATION_PILOT\KayKit_Rig_Medium\` | 0 (หุ่น Mannequin 2 ตัว + ท่า) | CC0 (`License.txt`) |
| 5 | Quaternius Universal Animation Library | `…\Animations\Quaternius\` | 0 (ท่าอย่างเดียว) | CC0 (`License.txt`) |
| 6 | KayKit Dungeon 1.1 / Forest Nature 1.0 / Weapons Bits / RPG Tools Bits | `…\Environments\KayKit\`, `…\Props\KayKit\` (มีสำเนาแตกแล้วใน TERRAVIA 2 ชุด) | 0 | CC0 (`License.txt`) |
| 7 | Kenney Nature Kit 2.1 · Quaternius Stylized Nature MegaKit | `C:\SYNES_ASSETS\*.zip` | 0 (มีเห็ดเป็นพร็อพ ไม่มี rig) | CC0 (`License.txt` / `License_Standard.txt`) |
| 8 | Vefects Zap VFX · Ovani Sound FX · Binbun FX 3 ชุด · Kenney UI/เสียง | `…\VFX\`, `…\Audio\`, `%USERPROFILE%\TERRAVIA\assets\packs\` | 0 | Vefects: EULA เฉพาะ ห้ามแจกต่อแบบแยกไฟล์ · Ovani: ยังไม่ยืนยัน · Binbun และ Kenney: CC0 ตามไฟล์ license ในชุด |
| 9 | ไฟล์ GLB/VRM เดี่ยวใน `%USERPROFILE%\Downloads` 14 ไฟล์ | `Downloads\` | 3 ไฟล์เป็นสัตว์/มอน (หมวด 4.3) ที่เหลือเป็นตัวละคร | ไม่มีไฟล์ license · ไม่ทราบ |
| 10 | ของที่ติดมากับ plugin Godot | `Downloads\Cogito-1.2.0.zip` (`bear.glb` 134 tris เป็นตุ๊กตาเฟอร์นิเจอร์), `proton_scatter` (`mushrooms.glb` พร็อพ) | 0 | ไม่ได้ตรวจ ไม่เกี่ยวกับงานนี้ |

มอน Stage 1 ที่เกมใช้อยู่ตอนนี้ (พัฟแคป, ธอร์นลิง) อยู่ใน `public/assets/models/synes_kit.glb` ทำจากสคริปต์ Blender ของโปรเจคเอง ไม่อยู่ในขอบเขตของการสำรวจนี้

## 3. License และสิทธิ์

### 3.1 สิ่งที่อ่านจากไฟล์จริง
- **Quaternius Ultimate Monsters:** `License.txt` เขียนว่า "CC0 1.0 Universal (CC0 1.0) Public Domain Dedication" · หัวไฟล์เขียนชื่อชุดว่า "Ultimate Platformer Pack by @Quaternius" ซึ่งไม่ตรงกับชื่อชุดนี้ · SHA256 ของ zip = `99F05A4A…B0F329` ตรงกับที่ TERRAVIA จดไว้
- **KayKit Skeletons 1.1 / Adventurers 2.0 / Character Animations 1.1:** `License.txt` เขียนว่า "License: (Creative Commons Zero, CC0) … free to use in personal, educational and commercial projects" ไม่บังคับเครดิต
- CC0 อนุญาตให้ดัดแปลง ใช้เชิงพาณิชย์ และแจกต่อได้ โดยไม่ต้องให้เครดิต

### 3.2 สิ่งที่ยังไม่ทราบ
- เอกสารของ TERRAVIA (`docs/decisions/2026-11-18-free-assets-for-vs1.md` แถว D3) จดว่าหน้าเว็บ Quaternius แสดง "Quaternius Asset License (QAL)" ที่ใหม่กว่าด้วย และยอมรับ "ตราบที่ repo เป็น private" · **repo ของ Synes เป็น Public** · รอบนี้ไม่ได้เปิดหน้าเว็บตรวจ จึงไม่ทราบว่า QAL มีผลกับไฟล์ชุดนี้หรือไม่
- ไฟล์เดี่ยว `f3e847ab…glb`, `aca1a3fe…glb`, `de562a4c…glb` (2026-11-25 ถึง 11-28): header บอกแค่ "Khronos glTF Blender I/O v4.0.43" ไม่มีชื่อเครื่องมือที่เจน ไม่มีไฟล์ license · ไม่ทราบว่าเจนจากบริการใดและแผนใด
- `grab3d-cozy-character.glb`: ในไฟล์เขียนเองว่า `CC0-1.0, grab3d.com` ไม่มีหลักฐานอื่น

### 3.3 ข้อขัดกับนโยบายของโปรเจค (ข้อเท็จจริง)
- **เลข ADR-012 ซ้ำกัน 2 ฉบับ:** บน `art/env-polish` คือ "นโยบายใช้ asset ที่ดาวน์โหลดแล้ว (CC0)" สถานะ APPROVED 2026-11-25 · บน `lane/free-roam` คือ "เดินอิสระทั้งทุ่ง = ruleset `roam-1`" 2026-11-27 · ทั้งสองยังไม่ได้รวมกัน
- **ADR-012 ฉบับ CC0** จัด "โมเดลตัวละคร ศัตรู บอส สำเร็จรูปแบบไฟล์ดิบ" เป็น **T4 ในเกม (ห้ามใช้) · T1 ทดลองแบบแยกได้** และระบุ KayKit Skeletons เป็น T4 โดยตรง ด้วยเหตุผล "ศัตรูต้องเป็นต้นฉบับ" (PROJECT_SYNES ข้อ 1)
- **ADR-010** เขียนว่า asset CC0 ใช้ได้เฉพาะ environment ทั่วไป ส่วน "ตัวละคร ศัตรู บอส UI เสียง ยังต้องเป็นต้นฉบับ"
- ผล: มอนสเตอร์ทุกตัวในรายงานนี้ **นำเข้าเกมจริงไม่ได้ภายใต้กฎปัจจุบัน** จนกว่าเจ้าของจะตัดสินให้ยกเว้นหรือแก้ ADR · การทดลองแบบแยกในเครื่อง (T1) ทำได้
- ชุด Quaternius อยู่ในโฟลเดอร์ของ TERRAVIA และ TERRAVIA ใช้ 5 ตัวในเกมอยู่แล้ว (Demon, Dino, GreenBlob, Mushnub, MushroomKing ใน `client/assets/monsters/quaternius/`) · PROJECT_SYNES ข้อ 1 กำหนดให้ Synes แยกจาก TERRAVIA โดยเด็ดขาด

## 4. ข้อมูลเทคนิคจากไฟล์จริง

### 4.1 Quaternius Ultimate Monsters (50 ตัว)

| หมวด | จำนวน | tris | กระดูก | ท่าในไฟล์ | draw calls | ขนาดไฟล์ `.gltf` |
|---|---:|---|---|---|---|---|
| Big (ยืนสองขา) | 16 | 5,016–8,284 | 43 (Bunny 49) | 14: Idle, Walk, Run, Punch, Weapon, HitReact, Death, Jump, Jump_Idle, Jump_Land, Duck, Wave, Yes, No | 1–2 | 1.15–1.42 MB |
| Blob (ก้อน/หัว) | 17 | 1,030–4,888 | 4 | 9: Idle, Walk, Bite_Front, HitRecieve, Death, Jump, Dance, Yes, No | 1–3 | 121–305 KB |
| Flying (บิน) | 17 | 2,280–7,440 | 13 (บางตัว 38–46) | 8: Flying_Idle, Fast_Flying, Headbutt, Punch, HitReact, Death, Yes, No · **Flying/Demon มีแค่ 1 ท่า** | 1–3 | 290–968 KB |

- รูปแบบ: glTF 2.0 ไฟล์เดียว buffer และ texture ฝังในไฟล์ · ไม่มี `extensionsUsed` / `extensionsRequired` · attribute: POSITION, NORMAL, TEXCOORD_0, JOINTS_0, WEIGHTS_0 · export จาก Khronos glTF Blender I/O v1.7.33
- Texture: ทั้ง 50 ตัวใช้ **atlas สีเดียวกัน** `Atlas_Monsters.png` 1024×1024 ขนาด 9,007 B · material เดียวชื่อ `Atlas` (metallic 0) · ไม่มี normal map หรือ emissive
- ขนาดตัวในไฟล์ 1.8–5.5 หน่วย · มอนในเกมมีรัศมีชน 0.50–0.55 (`shared/data/ninjaStage.ts`) จึงต้องย่อ
- มีไฟล์ต้นทาง `.blend` ครบทุกตัว
- ภาพ render ของหมวด Flying เห็นปีกข้างเดียวในท่าพัก · ไม่ทราบว่าเป็นท่าพักของไฟล์หรือ mesh ขาด

### 4.2 KayKit Skeletons 1.1 (4 ตัว) และ Adventurers 2.0 (6 ตัว)

| โมเดล | tris | กระดูก | ท่าในไฟล์ตัวละคร | draw calls | texture |
|---|---:|---:|---:|---:|---|
| Skeleton_Minion / Warrior / Rogue / Mage | 5,288 / 5,934 / 5,278 / 4,588 | 23 | 0 | 9–10 | PNG 1024×1024 17 KB (ใช้ร่วม 4 ตัว) |
| Barbarian / Knight / Mage / Ranger / Rogue / Rogue_Hooded | 5,800–8,900 | 23 | 0 | 7–9 | PNG 1024×1024 13–15 KB ต่อตัว |

- ท่าอยู่แยกไฟล์: `Rig_Medium_General.glb` 15 clip (Idle_A/B, Hit_A/B, Death_A/B, Spawn_Ground …) และ `Rig_Medium_MovementBasic.glb` 11 clip (Walking_A/B/C, Running_A/B, Jump_*) · ท่าโจมตีอยู่ในชุด Character Animations 1.1 (`Rig_Medium_CombatMelee.glb`)
- **ยังไม่ได้ทดสอบ** ว่า clip จากไฟล์ท่าเล่นกับตัวละคร 23 กระดูกได้ตรงโดยไม่ต้องแก้ (หุ่น Mannequin ในชุดท่ามี 21 กระดูก)
- แต่ละตัวแยกเป็น 7–10 mesh (แขน ขา หัว หมวก ผ้าคลุม) จึงใช้ 7–10 draw calls ต่อตัว

### 4.3 ไฟล์เดี่ยวใน Downloads

| ไฟล์ | คืออะไร (จากภาพ render) | tris | กระดูก / ท่า | texture | ที่มาที่จดไว้ |
|---|---|---:|---|---|---|
| `f3e847abad29353e5fc88c877dda6aba.glb` (46.6 MB, 2026-11-28) | สัตว์สี่ขาเกราะหิน หลังมีผลึกม่วง | 50,008 | ไม่มี / ไม่มี | PNG 4096² ×3 รวม 45 MB | ไม่พบในเอกสาร |
| `aca1a3fe6792e4aa7c5204a4642af417.glb` (45.4 MB, 2026-11-25) | ชีตตัวละครหลายมุมของภูตเขากวางถือไม้เท้า อยู่ใน mesh เดียว | 48,762 | ไม่มี / ไม่มี | PNG 4096² ×3 รวม 44 MB | REQ-007: "ตัวละครอื่น ไม่เกี่ยวกับใบนี้" |
| `de562a4cac56a542f95a53aa665d383a.glb` (43.2 MB, 2026-11-28) | ปูผลึก | 49,934 | ไม่มี / ไม่มี | PNG 4096² ×3 รวม 42 MB | REQ-010: ไฟล์ที่เจ้าของแนบ ต้นทางของบอสปู |
| `4a34cf838cba93de51031c7b5117ad74.glb` | นินจาผมเงิน (ตัวผู้เล่น) | 49,982 | ไม่มี | 4096² ×3 | ไม่ใช่มอนสเตอร์ |
| `c9ca59b6…glb`, `8329890252317737768.vrm` | ชีตนินจา (Hero 001), ตัวละคร VRM (REQ-011) | 49,244 / 30,393 | ไม่มี / 113 กระดูก | 4096² | ไม่ใช่มอนสเตอร์ · ไม่ได้ render |
| `9.glb`, `14.glb`, `26.glb`, `93fe43ce…glb`, `Meshy_AI_Chibi_Figure_…glb` | ตัวละคร chibi 5 ตัว (หมอผีหน้ากากกะโหลก, หญิงผ้าโพกหัวถืองู, เสือทหาร, คนชุดดำ, เด็กหญิงผมขาว) | 426,804–1,498,318 | ไม่มี | 2048²–4096² | 4 ไฟล์มีสำเนาใน `TERRAVIA\assets\references\owner_3d_2026-11-18\` · render แล้วแต่ไม่ใส่ใน repo เพราะเป็นของอ้างอิงฝั่ง TERRAVIA |
| `astronaut-in-spacesuit.glb` | ตามชื่อไฟล์ | 800,000 | ไม่มี | JPEG 4096² ×3 | ไม่ได้ render |
| `grab3d-cozy-character.glb` | ตัวละครมนุษย์สวมมงกุฎ | 13,410 | 19 / 5 ท่า | ไม่มี (25 material) | ไม่ใช่มอนสเตอร์ |

### 4.4 ความเข้ากันได้กับเอนจินปัจจุบัน
- **ข้อเท็จจริง:** เกมใช้ three.js r187 และมีโค้ดโหลด glTF แบบมีกระดูกกับเล่นท่าอยู่แล้ว (`GLTFLoader`, `SkinnedMesh`, `AnimationMixer` ใน `src/seyrin/loader.ts` และ `src/render/models.ts`)
- **ข้อเท็จจริง:** ไฟล์ Quaternius และ KayKit เป็น glTF 2.0 มาตรฐาน ไม่ต้องใช้ decoder (ไม่มี Draco / Meshopt / KTX2)
- **NOT TESTED:** การโหลดในเกมจริง, การ clone หลายตัวพร้อมกัน, FPS และ draw calls บน Android / iPhone / PC · บรีฟห้ามนำเข้าเกมก่อนอนุมัติ
- **ข้อเท็จจริง:** ไฟล์ AI gen ทั้ง 3 ไฟล์ใช้ `KHR_materials_specular` (ไม่บังคับ) และหนักเกินเกมมือถือถ้าใช้ตามสภาพ (50k tris, texture 42–45 MB ต่อไฟล์)

## 5. คะแนนรายตัว (เต็ม 100)

**เกณฑ์ที่ใช้**
- **ความสวยงาม 30** และ **ความเข้ากับ Art Direction 25:** ความเห็นของทีม B จากภาพ render ใน Contact Sheet · AD เทียบกับ palette ใน PROJECT_SYNES ข้อ 2 (lumen, violet, blossom, gold, teal), แนว "low-poly สว่างนุ่ม + แสงเรืองจากผลึก" ของ DES-004 และกฎสีสงวน (แดง #FF3355 / ส้ม #FF7A1A ใช้กับวงเตือนเท่านั้น) · ตัวที่สีหลักเป็นแดงหรือส้ม ตัวที่อิงวัฒนธรรมจริง และตัวที่ซ้ำตัวตนกับเซย์ริน ได้คะแนน AD ต่ำ
- **Animation Readiness 20:** คิดจากท่าที่มีในไฟล์ · Big 19 (มี Idle/Walk/Run/โจมตี 2 แบบ/โดนตี/ตาย) · Blob 18 · Flying 17 · ตัวที่มีท่าเดียว 4 · KayKit 14 (ท่าครบแต่อยู่แยกไฟล์ ยังไม่ได้ทดสอบการรวม) · ไม่มีกระดูก 0–1
- **Mobile Performance 15:** คิดจากตัวเลขในไฟล์ เริ่ม 15 แล้วหักตาม tris (>2,000 / 3,500 / 5,000 / 7,000 หักขั้นละ 1), กระดูก (>8 หัก 1, >30 หักเพิ่ม 2) และ draw calls มากกว่า 1 (หัก 1) · KayKit และไฟล์เดี่ยวให้คะแนนด้วยมือตามหลักเดียวกัน · **ไม่ใช่ผลวัด FPS**
- **ความง่ายในการปรับแต่ง 10:** Quaternius 9 (atlas สีเดียว 9 KB, material เดียว, มี `.blend`) · KayKit 8 · AI gen 2–3 (สีอบลง texture 4K ต้อง retopo และทำ rig ใหม่)

| # | ชุด | โมเดล | tris | กระดูก | ท่า | draw | สวย /30 | AD /25 | ท่า /20 | มือถือ /15 | ปรับ /10 | **รวม** | เหตุผลด้านภาพ (ความเห็นทีม B) |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 1 | Quaternius Ultimate Monsters | Blob/Mushnub | 1,248 | 4 | 9 | 1 | 22 | 22 | 18 | 15 | 9 | **86** | เห็ดหมวก teal ตรง palette และตรงบทของพัฟแคป |
| 2 | Quaternius Ultimate Monsters | Blob/Mushnub_Evolved | 3,072 | 4 | 9 | 3 | 23 | 21 | 18 | 13 | 9 | **84** | เห็ดหนามทอง หมวก teal + gold เป็นร่างแกร่งของตัวบน |
| 3 | Quaternius Ultimate Monsters | Blob/GreenSpikyBlob | 4,888 | 4 | 9 | 2 | 21 | 19 | 18 | 12 | 9 | **79** | ก้อนหนามเทา ใกล้บทของธอร์นลิง |
| 4 | Quaternius Ultimate Monsters | Big/MushroomKing | 6,044 | 43 | 14 | 2 | 22 | 20 | 19 | 8 | 9 | **78** | เห็ดหมวก teal ถือกระบอง ต่อจากพัฟแคปเป็นตัวหัวหน้าได้ |
| 5 | Quaternius Ultimate Monsters | Blob/Alien | 2,616 | 4 | 9 | 2 | 20 | 18 | 18 | 13 | 9 | **78** | หัวม่วง หนวดเขียวม้วน อ่านเป็นหน่อพืช/ภูตเถาวัลย์ |
| 6 | Quaternius Ultimate Monsters | Blob/GreenBlob | 1,520 | 4 | 9 | 2 | 18 | 17 | 18 | 14 | 9 | **76** | ก้อนเขียวตาเดียว เป็นสไลม์ป่าได้ตรง ๆ |
| 7 | Quaternius Ultimate Monsters | Flying/Hywirl | 3,296 | 38 | 8 | 1 | 21 | 18 | 17 | 11 | 9 | **76** | ม่วง violet ทั้งตัว ใกล้ palette มากที่สุดในหมวดบิน |
| 8 | Quaternius Ultimate Monsters | Big/Alien | 7,676 | 43 | 14 | 1 | 21 | 17 | 19 | 8 | 9 | **74** | ม่วง+เขียว มีหนวดคล้ายเถาวัลย์ อ่านเป็นภูตป่าได้ |
| 9 | Quaternius Ultimate Monsters | Flying/Armabee_Evolved | 3,200 | 13 | 8 | 1 | 20 | 15 | 17 | 13 | 9 | **74** | ผึ้งตัวใหญ่ อ้าปาก |
| 10 | Quaternius Ultimate Monsters | Flying/Armabee | 2,280 | 13 | 8 | 1 | 19 | 15 | 17 | 13 | 9 | **73** | ผึ้งเหลืองดำ แมลงป่า |
| 11 | Quaternius Ultimate Monsters | Flying/Goleling | 3,696 | 13 | 8 | 1 | 19 | 16 | 17 | 12 | 9 | **73** | ตัวเขียวมะกอก ปีกค้างคาว ชื่อ/รูปเป็นโกเลมจิ๋ว |
| 12 | Quaternius Ultimate Monsters | Flying/Goleling_Evolved | 5,864 | 13 | 8 | 1 | 20 | 16 | 17 | 11 | 9 | **73** | มีมงกุฎ gold อ้าปาก |
| 13 | Quaternius Ultimate Monsters | Blob/PinkBlob | 1,030 | 4 | 9 | 2 | 16 | 15 | 18 | 14 | 9 | **72** | สไลม์ชมพูเข้ม ปรับเป็น blossom ได้ รูปทรงเรียบมาก |
| 14 | Quaternius Ultimate Monsters | Blob/Wizard | 1,674 | 4 | 9 | 2 | 19 | 12 | 18 | 14 | 9 | **72** | หมวกพ่อมดม่วงเขียว |
| 15 | Quaternius Ultimate Monsters | Flying/Ghost | 3,192 | 38 | 8 | 1 | 20 | 15 | 17 | 11 | 9 | **72** | เงาม่วงดำ หูแหลม เป็นภูตมืดได้ |
| 16 | Quaternius Ultimate Monsters | Flying/Glub | 2,528 | 13 | 8 | 1 | 18 | 15 | 17 | 13 | 9 | **72** | ตัวกลมน้ำเงินเข้ม เรียบ |
| 17 | Quaternius Ultimate Monsters | Flying/Glub_Evolved | 4,452 | 13 | 8 | 1 | 18 | 14 | 17 | 12 | 9 | **70** | สองหัวซ้อน |
| 18 | Quaternius Ultimate Monsters | Big/Frog | 5,016 | 43 | 14 | 1 | 18 | 14 | 19 | 9 | 9 | **69** | กบเหลืองทอง ใกล้ gold ของ palette อยู่ริมน้ำได้ |
| 19 | Quaternius Ultimate Monsters | Blob/Orc | 2,296 | 4 | 9 | 1 | 18 | 10 | 18 | 14 | 9 | **69** | หัวออร์ก ผลึกฟ้าบนหัว |
| 20 | Quaternius Ultimate Monsters | Blob/Yeti | 2,136 | 4 | 9 | 1 | 18 | 10 | 18 | 14 | 9 | **69** | ธีมหิมะ |
| 21 | Quaternius Ultimate Monsters | Blob/Fish | 3,346 | 4 | 9 | 3 | 18 | 10 | 18 | 13 | 9 | **68** | ครีบส้ม ธีมน้ำ |
| 22 | Quaternius Ultimate Monsters | Blob/Pigeon | 2,184 | 4 | 9 | 1 | 17 | 10 | 18 | 14 | 9 | **68** | นกม่วง ปากส้ม |
| 23 | Quaternius Ultimate Monsters | Big/Bunny | 8,284 | 49 | 14 | 2 | 19 | 13 | 19 | 7 | 9 | **67** | กระต่ายถือแครอต น่ารักแต่ไม่มีผลึก/แสง |
| 24 | Quaternius Ultimate Monsters | Big/Fish | 6,854 | 43 | 14 | 1 | 19 | 11 | 19 | 9 | 9 | **67** | ปลา teal ครีบส้ม ครีบส้มชนสีสงวน ธีมน้ำ |
| 25 | Quaternius Ultimate Monsters | Big/Yeti | 6,094 | 43 | 14 | 1 | 19 | 11 | 19 | 9 | 9 | **67** | เยติขาวฟ้า ธีมหิมะ |
| 26 | Quaternius Ultimate Monsters | Blob/Birb | 3,164 | 4 | 9 | 1 | 16 | 9 | 18 | 14 | 9 | **66** | ปากแดง |
| 27 | Quaternius Ultimate Monsters | Flying/Alpaking | 2,508 | 13 | 8 | 1 | 17 | 10 | 17 | 13 | 9 | **66** | สีกากี/เหลือง |
| 28 | Quaternius Ultimate Monsters | Flying/Alpaking_Evolved | 4,684 | 13 | 8 | 1 | 18 | 10 | 17 | 12 | 9 | **66** | สามหัว เหลือง |
| 29 | Quaternius Ultimate Monsters | Flying/Ghost_Skull | 3,146 | 38 | 8 | 1 | 19 | 10 | 17 | 11 | 9 | **66** | หน้ากะโหลก โทนสุสาน |
| 30 | Quaternius Ultimate Monsters | Big/BlueDemon | 5,800 | 43 | 14 | 1 | 18 | 10 | 19 | 9 | 9 | **65** | ถือไม้เบสบอล มุกตลกสมัยใหม่ |
| 31 | Quaternius Ultimate Monsters | Big/Monkroose | 5,824 | 43 | 14 | 1 | 17 | 11 | 19 | 9 | 9 | **65** | เขียว+ส้มน้ำตาล |
| 32 | Quaternius Ultimate Monsters | Big/Orc | 7,344 | 43 | 14 | 2 | 20 | 10 | 19 | 7 | 9 | **65** | ออร์กถือกระบองหนาม แฟนตาซีทั่วไป ไม่ใช่โลกแสง |
| 33 | Quaternius Ultimate Monsters | Blob/Cactoro | 2,388 | 4 | 9 | 2 | 18 | 7 | 18 | 13 | 9 | **65** | ซอมเบรโร |
| 34 | Quaternius Ultimate Monsters | Blob/Cat | 1,772 | 4 | 9 | 1 | 17 | 6 | 18 | 15 | 9 | **65** | แมวส้ม สัตว์เลี้ยง สีส้มใกล้สีสงวน |
| 35 | Quaternius Ultimate Monsters | Big/Cactoro | 6,398 | 43 | 14 | 1 | 19 | 8 | 19 | 9 | 9 | **64** | กระบองเพชรหมวกซอมเบรโร อิงวัฒนธรรมจริง + ทะเลทราย |
| 36 | Quaternius Ultimate Monsters | Big/Dino | 5,414 | 43 | 14 | 1 | 17 | 10 | 19 | 9 | 9 | **64** | ม่วงแดง รูปทรงทั่วไป |
| 37 | Quaternius Ultimate Monsters | Flying/Pigeon | 3,512 | 13 | 8 | 1 | 17 | 9 | 17 | 12 | 9 | **64** | ปากส้ม |
| 38 | Quaternius Ultimate Monsters | Flying/Squidle | 4,880 | 43 | 8 | 1 | 19 | 9 | 17 | 10 | 9 | **64** | แดงม่วง ปีก teal |
| 39 | Quaternius Ultimate Monsters | Big/Birb | 5,704 | 43 | 14 | 1 | 17 | 9 | 19 | 9 | 9 | **63** | นกน้ำเงินปากแดง ปากแดงชนสีสงวน |
| 40 | Quaternius Ultimate Monsters | Blob/Chicken | 2,904 | 4 | 9 | 1 | 17 | 5 | 18 | 14 | 9 | **63** | ไก่ หงอนแดง |
| 41 | Quaternius Ultimate Monsters | Blob/Dog | 1,392 | 4 | 9 | 1 | 16 | 5 | 18 | 15 | 9 | **63** | หมา สัตว์เลี้ยง |
| 42 | Quaternius Ultimate Monsters | Flying/Dragon | 4,562 | 13 | 8 | 1 | 18 | 7 | 17 | 12 | 9 | **63** | ส้มน้ำตาล ใกล้สีสงวน |
| 43 | Quaternius Ultimate Monsters | Big/Orc_Skull | 7,364 | 43 | 14 | 2 | 19 | 8 | 19 | 7 | 9 | **62** | ออร์กหน้ากากกะโหลก |
| 44 | Quaternius Ultimate Monsters | Blob/Ninja | 2,160 | 4 | 9 | 1 | 17 | 3 | 18 | 14 | 9 | **61** | ซ้ำตัวตนกับเซย์ริน |
| 45 | Quaternius Ultimate Monsters | Flying/Dragon_Evolved | 7,440 | 46 | 8 | 1 | 20 | 7 | 17 | 8 | 9 | **61** | ส้มน้ำตาล ใกล้สีสงวน |
| 46 | KayKit Skeletons 1.1 | Skeleton_Minion | 5,288 | 23 | 0 | 9 | 22 | 8 | 14 | 9 | 8 | **61** | โครงกระดูก โทนสุสาน ผ้าส้มน้ำตาล |
| 47 | KayKit Skeletons 1.1 | Skeleton_Warrior | 5,934 | 23 | 0 | 10 | 23 | 8 | 14 | 8 | 8 | **61** | หมวกเขา ผ้าแดงเลือดหมู |
| 48 | Quaternius Ultimate Monsters | Big/Tribal | 6,620 | 43 | 14 | 1 | 18 | 5 | 19 | 9 | 9 | **60** | หน้ากากชนเผ่า แดง/ส้ม + อิงวัฒนธรรมจริง |
| 49 | KayKit Skeletons 1.1 | Skeleton_Mage | 4,588 | 23 | 0 | 9 | 22 | 7 | 14 | 9 | 8 | **60** | หมวกพ่อมดแดงเข้ม |
| 50 | Quaternius Ultimate Monsters | Big/Demon | 6,712 | 43 | 14 | 2 | 19 | 4 | 19 | 8 | 9 | **59** | ตัวแดงทั้งตัว ชนสีสงวนของวงเตือน |
| 51 | KayKit Skeletons 1.1 | Skeleton_Rogue | 5,278 | 23 | 0 | 10 | 22 | 7 | 14 | 8 | 8 | **59** | ฮู้ดแดงเข้ม |
| 52 | KayKit Adventurers 2.0 | Mage | 6,668 | 23 | 0 | 8 | 22 | 7 | 14 | 8 | 8 | **59** | มนุษย์ หมวกม่วงน้ำเงิน |
| 53 | KayKit Adventurers 2.0 | Rogue_Hooded | 7,185 | 23 | 0 | 8 | 22 | 8 | 14 | 7 | 8 | **59** | มนุษย์ ฮู้ดเขียว อ่านเป็นโจรป่าได้ |
| 54 | Quaternius Ultimate Monsters | Big/Ninja | 5,964 | 43 | 14 | 1 | 18 | 3 | 19 | 9 | 9 | **58** | นินจาดำ ซ้ำตัวตนกับเซย์ริน |
| 55 | KayKit Adventurers 2.0 | Knight | 5,800 | 23 | 0 | 9 | 22 | 6 | 14 | 8 | 8 | **58** | มนุษย์ ผ้าคลุมแดง |
| 56 | KayKit Adventurers 2.0 | Rogue | 7,562 | 23 | 0 | 7 | 22 | 7 | 14 | 7 | 8 | **58** | มนุษย์ ชุดเขียว |
| 57 | Quaternius Ultimate Monsters | Flying/Tribal | 5,252 | 38 | 8 | 1 | 18 | 4 | 17 | 9 | 9 | **57** | หน้ากากชนเผ่า แดง/ส้ม |
| 58 | KayKit Adventurers 2.0 | Barbarian | 7,123 | 23 | 0 | 7 | 22 | 6 | 14 | 7 | 8 | **57** | มนุษย์ ไม่ใช่มอนสเตอร์ ใช้ได้แค่เป็นโจร/นักรบศัตรู |
| 59 | KayKit Adventurers 2.0 | Ranger | 8,900 | 23 | 0 | 8 | 22 | 7 | 14 | 6 | 8 | **57** | มนุษย์ ผ้าคลุมฟ้า |
| 60 | ไฟล์เดี่ยว (AI gen) | f3e847ab… (สัตว์เกราะหลังผลึกม่วง) | 50,008 | 0 | 0 | 1 | 28 | 24 | 1 | 1 | 3 | **57** | ตรงโลกผลึกที่สุด แต่ไม่มีกระดูก ไม่มีท่า 50k tris texture 4K×3 |
| 61 | ไฟล์เดี่ยว (AI gen) | de562a4c… (ปูผลึก) | 49,934 | 0 | 0 | 1 | 28 | 24 | 1 | 1 | 3 | **57** | ต้นทางของบอสปู mon_boss_crab ที่ใช้อยู่แล้ว ไม่ใช่ตัวเลือกใหม่ |
| 62 | ไฟล์เดี่ยว (AI gen) | aca1a3fe… (ภูตเขากวาง ชีตหลายมุม) | 48,762 | 0 | 0 | 1 | 25 | 22 | 0 | 1 | 2 | **50** | เป็นชีตหลายตัวใน mesh เดียว ต้องแยกชิ้นก่อน ไม่มีกระดูก |
| 63 | Quaternius Ultimate Monsters | Flying/Demon | 4,784 | 43 | 1 | 3 | 18 | 4 | 4 | 9 | 9 | **44** | ตัวแดง ชนสีสงวน |
| 64 | ไฟล์เดี่ยว (grab3d) | grab3d-cozy-character | 13,410 | 19 | 5 | 25 | 15 | 4 | 12 | 3 | 4 | **38** | ตัวละครมนุษย์สวมมงกุฎ ไม่ใช่มอนสเตอร์ · 25 draw calls |

ตำแหน่งไฟล์: Quaternius = `%USERPROFILE%\TERRAVIA\assets\packs\quaternius_ultimate_monsters\unpacked\Ultimate Monsters\<หมวด>\glTF\<ชื่อ>.gltf` · KayKit Skeletons = `characters/gltf/<ชื่อ>.glb` ใน zip · KayKit Adventurers = `Characters/gltf/<ชื่อ>.glb` ใน zip · ไฟล์เดี่ยว = `%USERPROFILE%\Downloads\`

## 6. Contact Sheet

ภาพ render จากไฟล์โมเดลจริงทุกภาพ (Blender 5.3 headless, Workbench, 448 px ต่อภาพ, ท่าพักของไฟล์) ใต้ภาพมีชื่อ, tris / กระดูก / จำนวนท่า และตำแหน่งไฟล์

| แผ่น | เนื้อหา | ไฟล์ |
|---|---|---|
| 1 | Quaternius Big 16 ตัว | `docs/qa/monster-audit/sheet-1-quaternius-big.png` |
| 2 | Quaternius Blob 17 ตัว | `docs/qa/monster-audit/sheet-2-quaternius-blob.png` |
| 3 | Quaternius Flying 17 ตัว | `docs/qa/monster-audit/sheet-3-quaternius-flying.png` |
| 4 | KayKit Skeletons 4, Adventurers 6, Mannequin, grab3d, ของติด plugin 2 · ภาพของไฟล์ AI gen 4 ไฟล์ถูกถอดออกจาก repo (ดู 11.5) ฉบับเต็มอยู่นอก repo ที่ `C:\SYNES_ASSETS\SYNES_OUTPUT\monster_audit_private\` | `docs/qa/monster-audit/sheet-4-kaykit-and-loose.png` |

![Big](monster-audit/sheet-1-quaternius-big.png)
![Blob](monster-audit/sheet-2-quaternius-blob.png)
![Flying](monster-audit/sheet-3-quaternius-flying.png)
![KayKit and loose](monster-audit/sheet-4-kaykit-and-loose.png)

## 7. รายชื่อที่คัดเลือกให้ทีม A และเจ้าของพิจารณา (13 + 2)

เรียงตามคะแนนรวม · "บทที่เสนอ" เป็นข้อเสนอของทีม B ไม่ใช่ดีไซน์ · ทุกตัวมาจาก Quaternius Ultimate Monsters (CC0 ตาม `License.txt`)

| # | โมเดล | คะแนน | tris / กระดูก / ท่า | บทที่เสนอ |
|---:|---|---:|---|---|
| 1 | Blob/Mushnub | 86 | 1,248 / 4 / 9 | มอนพื้นฐานของทุ่ง (บทเดียวกับพัฟแคป) |
| 2 | Blob/Mushnub_Evolved | 84 | 3,072 / 4 / 9 | ร่างแกร่งของตัวที่ 1 |
| 3 | Blob/GreenSpikyBlob | 79 | 4,888 / 4 / 9 | มอนหนาม (บทเดียวกับธอร์นลิง) |
| 4 | Big/MushroomKing | 78 | 6,044 / 43 / 14 | ตัวหัวหน้าฝูงก่อนถึงบอส |
| 5 | Blob/Alien | 78 | 2,616 / 4 / 9 | หน่อเถาวัลย์ / ภูตพืช |
| 6 | Blob/GreenBlob | 76 | 1,520 / 4 / 9 | สไลม์ป่า |
| 7 | Flying/Hywirl | 76 | 3,296 / 38 / 8 | ภูตบินสี violet |
| 8 | Big/Alien | 74 | 7,676 / 43 / 14 | ตัวใหญ่สายเถาวัลย์ |
| 9 | Flying/Armabee_Evolved | 74 | 3,200 / 13 / 8 | แมลงบินตัวใหญ่ |
| 10 | Flying/Armabee | 73 | 2,280 / 13 / 8 | แมลงบินตัวเล็ก (มาเป็นฝูง) |
| 11 | Flying/Goleling | 73 | 3,696 / 13 / 8 | โกเลมจิ๋วบิน (ตัวเดียวในคลังที่ใกล้คำว่า Golem) |
| 12 | Blob/PinkBlob | 72 | 1,030 / 4 / 9 | สไลม์สี blossom ตัวเบาที่สุดในชุด |
| 13 | Flying/Ghost | 72 | 3,192 / 38 / 8 | ภูตเงาในป่าทึบ |

ตัวที่คะแนนเท่ากันแต่ไม่ได้คัด: Flying/Goleling_Evolved 73 (ซ้ำกับ #11), Blob/Wizard 72 (หมวกพ่อมดไม่ใช่สัตว์ป่า), Flying/Glub 72 (รูปทรงเรียบเกินไป)

**ตัวพิเศษ 2 ตัว (ภาพตรงโลกผลึกที่สุด แต่ติดเงื่อนไข)**

| โมเดล | คะแนนตามสภาพ | ทำไมน่าสนใจ | สิ่งที่ติด |
|---|---:|---|---|
| `f3e847ab…glb` สัตว์เกราะหลังผลึกม่วง | 57 | รูปทรงและสีเข้าชุดกับบอสปูผลึก เป็น Beast ตัวเดียวในเครื่อง | **BLOCKED:** ไม่ทราบที่มาและสิทธิ์ · ไม่มีกระดูก ไม่มีท่า · 50,008 tris · texture 45 MB |
| `aca1a3fe…glb` ภูตเขากวาง | 50 | เป็น Forest Spirit ตัวเดียวในเครื่อง | **BLOCKED:** ไม่ทราบที่มาและสิทธิ์ · เป็นชีตหลายมุมใน mesh เดียว · ไม่มีกระดูก ไม่มีท่า |

KayKit Skeletons ไม่ได้คัด: ภาพสวย (22–23/30) แต่เป็นโครงกระดูกโทนสุสานกับผ้าแดง ไม่เข้ากับป่าแสง และ ADR-012 ฉบับ CC0 ระบุเป็น T4 ไว้แล้ว

## 8. ข้อเสนอการปรับให้เข้ากับ Prismatic Windleaf Forest

> **ทั้งหมดในหมวดนี้เป็นข้อเสนอของทีม B รอทีม A ตัดสิน** ยังไม่ได้ทำ ไม่ได้ทดลอง และไม่ใช่ดีไซน์
> เนื่องจากไม่พบเอกสารที่นิยาม "Prismatic Windleaf Forest" ข้อเสนอจึงอิง DES-003, DES-004 และ palette ใน PROJECT_SYNES ข้อ 2

**รักษา Rig เดิม**
- ไม่แตะ mesh, กระดูก, skin weight และ clip ของ Quaternius เลย ปรับเฉพาะ texture, material และของที่แปะเพิ่ม ท่า 8–14 clip จะใช้ได้เหมือนเดิม
- ย่อขนาดที่ node ราก ไม่ apply scale ลงกระดูก

**Texture และสี**
- ทั้ง 50 ตัวใช้ atlas สี 1024×1024 แผ่นเดียว (9 KB) การเปลี่ยนสีทำได้ด้วยการทำ atlas ฉบับ Synes แผ่นเดียว หรือเลื่อน UV ไปช่องสีใหม่ โดยไม่แก้ mesh
- ย้ายสีหลักเข้า palette: หมวกเห็ด → teal #2BB3A3 / lumen #5CF2E6 · ลำตัว → stone #B9B4C7 · จุดเด่น → gold #FFC857 และ blossom #FF9EC7 · เงาและส่วนมืด → violet #A78BFA โทนเข้ม
- ตัดสีแดงและส้มออกจากทุกตัว (ลิ้น ปาก ครีบ หงอน) เพื่อไม่ชนสีสงวนของวงเตือน

**Material**
- คง material เดียวต่อ 1 ตัว และใช้ atlas ร่วมกันทั้งชุด เพื่อให้มอนชนิดเดียวกัน batch ได้
- เพิ่มแสงเรือง (emissive) สี lumen ที่ตา จุดบนหมวกเห็ด หรือหนาม ผ่าน atlas emissive แผ่นเล็กอีก 1 แผ่น ให้เข้ากับ "แสงเรืองจากผลึก" ของ DES-004
- ใช้ shading แบบเดียวกับชุดโมเดลปัจจุบัน (roughness สูง ไม่มี metal) เพื่อให้เข้ากับตัวละครและฉาก

**ของที่แปะเพิ่มโดยไม่แก้ Rig**
- ผลึกซายน์ชิ้นเล็กแปะเป็นลูกของกระดูกหัวหรือหลัง (ไม่ skin) เพื่อผูกมอนเข้ากับโลกผลึกและบอสปู
- ใบไม้หรือกลีบที่ปลิวตามลมแปะกับกระดูกหัว สำหรับคำว่า "Windleaf"

**VFX**
- halo additive สี lumen ใต้ตัวหรือรอบผลึก แบบเดียวกับ halo ผลึกที่มีอยู่ใน `src/render/atmosphere.ts`
- อนุภาคสปอร์หรือใบไม้ตอนโดนตีและตอนตาย ใช้สี blossom / lumen
- จังหวะก่อนโจมตีให้ผลึกหรือดวงตาสว่างขึ้น ส่วนวงเตือนบนพื้นใช้สีส้ม/แดงตามระบบเดิมเท่านั้น

**ลำดับงานที่เสนอ** (ทุกขั้นต้องผ่านการอนุมัติก่อน)
1. เจ้าของตัดสินเรื่องนโยบายในหมวด 9 ข้อ 1–3
2. ทีม A เลือกตัวจากหมวด 7 และเขียนบรีฟสี / ผลึก / VFX (ADR-007)
3. ทดลองแบบ T1 ในเครื่อง 1 ตัว (เสนอ Blob/Mushnub) พร้อมภาพเทียบในเกมและผล perf บน Android / iPhone / PC
4. QA อิสระ + เจ้าของ APPROVED ทีละตัว

## 9. สิ่งที่ยังไม่ทราบและต้องให้เจ้าของหรือทีม A ตัดสิน

1. **มอนสเตอร์สำเร็จรูปเข้าเกมได้หรือไม่:** ADR-010 และ ADR-012 ฉบับ CC0 กำหนดให้ศัตรูเป็นต้นฉบับ (ไฟล์ดิบ = T4) บรีฟนี้ขอให้คัดมอนจากคลัง จึงต้องมีคำตัดสินของเจ้าของว่าจะยกเว้น, แก้ ADR หรือใช้คลังเป็นแค่ตัวอ้างอิง
2. **เลข ADR-012 ซ้ำ:** ต้องเปลี่ยนเลขฉบับใดฉบับหนึ่งเมื่อรวม branch
3. **ใช้ชุดเดียวกับ TERRAVIA ได้หรือไม่:** ชุด Quaternius เก็บอยู่ในโฟลเดอร์ TERRAVIA และ TERRAVIA ใช้ 5 ตัวอยู่แล้ว ถ้าจะใช้กับ Synes ต้องทำสำเนาเข้า `C:\SYNES_ASSETS\ASSET_LIBRARY\` (ยังไม่ได้ทำ) และต้องตัดสินว่าขัดกฎ "แยกจาก TERRAVIA" หรือไม่
4. **QAL ของ Quaternius:** ไม่ทราบว่ามีผลกับชุดนี้ใน repo สาธารณะหรือไม่ ต้องเปิดหน้าเว็บของชุดตรวจ
5. **ที่มาและสิทธิ์ของ `f3e847ab…glb` และ `aca1a3fe…glb`:** ไม่ทราบว่าเจนจากบริการใดและแผนใด
6. **นิยามของ "Prismatic Windleaf Forest":** ไม่พบในเอกสาร ไม่ทราบว่าเป็นชื่อใหม่ของด่าน Stage 1 หรือมีเอกสารอยู่นอกเครื่องนี้
7. **perf ในเกมจริง:** ไม่ทราบ FPS และ draw calls เมื่อมีมอนมีกระดูกหลายตัวพร้อมกัน · Android / iPhone / PC ยังไม่ได้ทดสอบทั้งหมด
8. **ท่าของ KayKit กับตัวละคร 23 กระดูก:** ยังไม่ได้ทดสอบ
9. **ปีกของหมวด Flying:** ภาพ render ท่าพักเห็นปีกข้างเดียว ยังไม่ได้เปิดดูท่า `Flying_Idle`

## 10. วิธีทำซ้ำ

- สแกนไฟล์: `dir /s /b /a-d C:\*.glb C:\*.gltf C:\*.fbx C:\*.blend C:\*.unitypackage C:\*.uasset C:\*.vrm C:\*.dae`
- ข้อมูลไฟล์: สคริปต์ Node อ่าน JSON ของ glTF/GLB (นับ tris จาก accessor, จำนวน joint ของ skin, ชื่อและความยาว clip, ขนาด texture จาก header)
- ภาพ: `blender.exe --background --factory-startup --disable-autoexec --python render_one.py -- <ไฟล์> <ภาพ> 448` ทีละไฟล์ (ไฟล์ละ 7–20 วินาที) · Blender 5.3.0
- สคริปต์อยู่ในโฟลเดอร์ชั่วคราวของเซสชัน ไม่ได้ commit · ไฟล์ที่แตกจาก zip อยู่ในโฟลเดอร์ชั่วคราวเช่นกัน
- ขั้นถัดไปควรใช้โมเดล: ทีม A (Codex) ตัดสินสไตล์และเขียนบรีฟ · Opus ตรวจรับและเขียนใบขอออกแบบ · Sonnet ทำการทดลอง T1 และวัด perf

## 11. งานต่อหลังเจ้าของสั่ง "ให้ทีมลุยหน้าต่อ" (2026-11-29)

ทำเฉพาะงานที่ไม่ต้องรอคำตัดสินเรื่องกฎ "ศัตรูต้องเป็นต้นฉบับ" · ยังไม่ได้นำ asset เข้าเกม ไม่ได้แก้โค้ดเกม ไม่ได้ push

**11.1 License บนหน้าเว็บ Quaternius (เปิดอ่าน 2026-11-29) · ปิดข้อ 4 ของหมวด 9 ได้บางส่วน**
- หน้าชุด `quaternius.com/packs/ultimatemonsters.html` แสดง "License CC0" ตรงกับ `License.txt` ในชุด
- หน้า `quaternius.com/license.html` คือ "Quaternius Asset License (QAL) v1.0" ปรับล่าสุด 8/28/2026: ใช้ ดัดแปลง และใส่ในเกมเชิงพาณิชย์ได้ ไม่ต้องให้เครดิต · ห้ามแจกต่อหรือขายตัว asset แบบแยกไฟล์ แม้ดัดแปลงแล้ว · ข้อ 7: ฉบับที่มีผลคือฉบับ ณ เวลาที่ได้ asset มา
- **ยังไม่ทราบ:** หน้าเว็บไม่ได้เขียนว่าชุดใดอยู่ใต้ QAL และชุดใดยังเป็น CC0 · ทั้งสองกรณีอนุญาตให้ใช้ในเกมได้ ส่วนที่ต่างกันคือการวางไฟล์ต้นทางใน repo สาธารณะ ซึ่งรายงานนี้ไม่ได้ทำ

**11.2 ทดสอบโหลดแบบแยกในเครื่อง (T1) · PC เท่านั้น**
- วิธี: หน้า HTML ชั่วคราวนอก repo, three.js r187 จาก `node_modules`, เสิร์ฟไฟล์จากโฟลเดอร์ชุดโดยตรงผ่าน `127.0.0.1` (อ่านอย่างเดียว) · canvas 844×390 · Chrome 156 ในแอป, WebGL2, RTX 3060 Ti
- ย่อโมเดลให้กว้าง 1.1 หน่วย (ใกล้รัศมีชน 0.55 ของมอนปัจจุบัน) ที่ node ราก

| การทดสอบ | ผล |
|---|---|
| โหลด 13 ตัวที่คัดไว้ด้วย `GLTFLoader` | **PASS** ทุกตัว ไม่มี error · 10–62 ms ต่อไฟล์ · ได้ `MeshStandardMaterial` |
| `SkeletonUtils.clone` + `AnimationMixer` เล่น Walk / Flying_Idle | **PASS** ทุกตัว |
| 13 ตัวพร้อมกัน | 20 draw calls · 43,758 tris · เฉลี่ย 1.57 ms, p95 1.70 ms ต่อเฟรม |
| Blob/Mushnub ×30 | 30 draw calls · 37,440 tris · เฉลี่ย 0.47 ms, p95 1.0 ms |
| Big/MushroomKing ×10 | 20 draw calls · 60,440 tris · เฉลี่ย 0.68 ms, p95 1.4 ms |
| Flying/Hywirl ×10 | 10 draw calls · 32,960 tris · เฉลี่ย 0.46 ms, p95 1.0 ms |
| Android / iPhone | **NOT TESTED** |
| ในเกมจริง (ร่วมกับฉาก ตัวละคร VFX) | **NOT TESTED** |

- เวลาต่อเฟรมคือ CPU ของการอัปเดตท่า + `render` + `gl.finish` ในหน้าทดสอบเปล่า ไม่ใช่ FPS ของเกม และใช้แทนมือถือไม่ได้
- มอนแต่ละตัวใช้ 1 draw call ต่อ mesh (Mushnub 1, MushroomKing 2) มอนมีกระดูกรวม batch กันไม่ได้ จำนวน draw calls จึงเพิ่มตามจำนวนตัว

**11.3 ใบขอออกแบบถึงทีม A**
- `docs/design/REQ-014-stage1-monsters-from-library.md` (Q1–Q9 + 3 เรื่องที่รอเจ้าของ) · Codex ติดลิมิตถึง 2026-12-01 22:33 จึงยังไม่ได้ส่ง

**11.4 คำตัดสินของเจ้าของ (2026-11-29)**
- ต่อข้อ 1 ของหมวด 9 เจ้าของตอบ "ยกเว้นได้" → ADR-015: มอนสเตอร์ทั่วไปจากชุด CC0 ใช้ในเกมได้ โดยทีม A ยังออกแบบก่อนและเจ้าของ APPROVED ทีละชิ้น · หมวด 3.3 จึงเป็นสถานะก่อนคำตัดสิน

**11.5 แก้ไข: ถอดภาพไฟล์ AI gen ออกจาก Contact Sheet แผ่น 4**
- แผ่น 4 ฉบับแรก (commit `b6ae695`) มีภาพย่อของไฟล์ `de562a4c…` (ต้นทางบอสปู), `4a34cf83…` (นินจา), `f3e847ab…` และ `aca1a3fe…` · `.gitignore` ของ repo มีกฎเจ้าของว่าต้นทางของ Hero 001 และบอสปูรวมทั้งภาพ render ต้องไม่ขึ้น repo สาธารณะ จึงเป็นข้อผิดพลาดของทีม B
- commit `b6ae695` ถูก push ขึ้น `origin/lane/free-roam` แล้วพร้อมกับ commit ของเซสชันอื่น (`fe3c30f`) ภาพฉบับแรกจึงยังอยู่ในประวัติของ branch บน GitHub · การลบออกจากประวัติต้อง force-push ซึ่งรอเจ้าของตัดสิน
- แผ่น 4 ปัจจุบันไม่มีภาพทั้ง 4 ไฟล์ · ฉบับเต็มและแผ่นตัวละคร chibi 5 ตัวเก็บนอก repo
