# N-02 · Asset Catalog สำหรับงานฉาก L2 (CX-4)

- **ผู้ทำ:** Asset Librarian (อ่านอย่างเดียว) กะกลางคืน 2026-12-02 · ไม่ได้แก้ asset, ไม่ดาวน์โหลด, ไม่แตก zip ลงดิสก์ (อ่านรายชื่อ license และ JSON ของ glTF ผ่าน `python -I zipfile` ในหน่วยความจำ), ไม่รัน Blender
- **วิธีนับ tris:** นับจาก accessor `indices` (หรือ `POSITION` ถ้าไม่มี index) ของ primitive โหมด triangles ใน glTF/GLB จริง · ตัวเลขเป็นช่วง min–max ต่อไฟล์ · **ไม่ได้นับ** ของที่เป็น FBX/OBJ (ใช้ไฟล์ glTF/GLB แทน)
- **ขอบเขต:** ทุกแพ็ก/ไฟล์ environment ที่พบใน `C:/SYNES_ASSETS` และ `public/assets/**` · ช่อง "Style" ใส่เฉพาะข้อเท็จจริง · **ไม่ได้ตัดสินความสวย/ความเข้าสไตล์ (รอทีม A ทุกแพ็ก)**
- ระดับ ADR-018: T1 ทดลอง · T2 เสนอใช้ (ต้องทีม A + QA อิสระ + เจ้าของ APPROVED รายชิ้น) · T3 รอตรวจสิทธิ์ · T4 ห้ามใช้ในเกม (ตาม `docs/art/ASSET_LIBRARY_STATUS.md`)
- **Approval status: ไม่มี asset environment ภายนอกชิ้นใดได้ APPROVED รายชิ้น** (ASSET_LIBRARY_STATUS ระบุชัดว่าเป็นการจัดระดับ ไม่ใช่การอนุมัติชิ้น) · ไม่มีไฟล์ asset ภายนอกกลุ่ม environment ใน `public/assets/` (ตรวจแล้ว: มีแค่ `synes_kit.glb`, `spire_shrine_B.glb`, `kaykit/` (ตัวละคร/ท่า/อาวุธ), `monlib/` (มอนสเตอร์), `ui/`)

---

## 1. แหล่งที่มีทั้งหมด (ระดับแพ็ก)

| # | แหล่ง | ตำแหน่ง | ผู้สร้าง | License (ไฟล์) | ZIP SHA256 (เต็ม) | ระดับ | ไฟล์ model ที่ใช้ได้ตรง ๆ |
|---|---|---|---|---|---|---|---|
| P1 | **Kenney Nature Kit 2.1** | `C:/SYNES_ASSETS/kenney_nature-kit.zip` (10,537,521 B) | Kenney | CC0: `License.txt` ใน zip (สำเนา `ASSET_LIBRARY/Licenses/Kenney/kenney_nature-kit__LICENSE.txt`) | `FA7974A0D342BFE63C38664BA9F8EC1A4AAB8EA25F099BDC56870E33588C4D9D` (คำนวณซ้ำวันนี้ ตรงกับ ASSET_LIBRARY_REPORT, LICENSES.md และ prefix ใน STATUS) | T2 | 329 `.glb` (+ fbx/obj/dae/stl อย่างละ 329) |
| P2 | **Quaternius Stylized Nature MegaKit [Standard]** (68 จาก 116 โมเดล) | `C:/SYNES_ASSETS/Stylized Nature MegaKit[Standard].zip` (104,088,529 B) | Quaternius | CC0: `License_Standard.txt` ใน zip | `298F6732B872E4CF7B30E6E7ABF9641C7F6DC6B326DF37AC089533ED7E3D58C9` (คำนวณซ้ำวันนี้ ตรง) | T2 | 68 `.gltf` + `.bin` + PNG texture (มี fbx/obj ด้วย) |
| P3 | **KayKit Forest Nature Pack 1.0** | `ASSET_LIBRARY/Environments/KayKit/KayKit_Forest_Nature_Pack_1.0_FREE.zip` (6,435,630 B) | Kay Lousberg | CC0: `License.txt` (สำเนา `Licenses/KayKit/KayKit_Forest_Nature_Pack_1.0_FREE__LICENSE.txt`) | `2EE83E63BB7695F2D884EC27DDF6FCE020789A452E7D5C5B0BBDFC4F6EA1FC8C` | T2 | 105 `.gltf` + `.bin` |
| P4 | **KayKit Dungeon Asset Pack 1.1** | `ASSET_LIBRARY/Environments/KayKit/KayKit_Dungeon_Pack_1.1_FREE.zip` (32,868,755 B) | Kay Lousberg | CC0: `License.txt` | `6ACB859D1AEFAE074F937D1E6F13656A7312B2BDB6D9F1232EBDADE8D93D6A1C` | T2 | 211 `.gltf` + `.bin` |
| P5 | **KayKit RPG Tools Bits 1.0** | `ASSET_LIBRARY/Props/KayKit/KayKit_RPGToolsBits_1.0_FREE.zip` (3,885,168 B) | Kay Lousberg | CC0: `License.txt` | `A17C2A54DF93D525E90D960BAF3C68638DEFB4F424E204CEEAD6EA1F89E9C7DD` | T2 | 49 `.gltf` |
| P6 | KayKit Fantasy Weapons Bits 1.0 (พร็อพอาวุธ ไม่ใช่ environment) | `ASSET_LIBRARY/Props/KayKit/KayKit_FantasyWeaponsBits_1.0_FREE.zip` | Kay Lousberg | CC0: `License.txt` | `1017144F85A994F405B731BEFA71CED360F5B60ED0B9C00C72E711C1633CE2D2` | T2 | 31 `.gltf` (อาวุธ 31 ชิ้น ใช้ตกแต่งค่ายได้เฉพาะชั้นวางอาวุธ) |
| P7 | **คลังที่แปลงแล้ว "Synes environment library" v01** (160 ไฟล์ `syn_*.glb`) | `C:/SYNES_ASSETS/SYNES_OUTPUT/library/` (+ `manifest/asset_manifest.json`, `manifest/LICENSES.md`, `manifest/reserved_colour_check.json`) | สายงาน Local Art (derived จาก P1 + P2) | manifest ระบุ `CC0-1.0` ต่อไฟล์ (derived จาก P1/P2, ยืนยัน license ต้นทางใน `manifest/LICENSES.md`) | ไม่ได้คำนวณ SHA ของ GLB รายไฟล์ (SHA ของ zip ต้นทาง = P1/P2) | **ไม่มีในตาราง ADR-018** | 160 `.glb` |
| P8 | **คลัง v02 (lab candidate)** (71 ไฟล์ GLB + atlas) | `C:/SYNES_ASSETS/SYNES_OUTPUT/library_v02_synes/` | สายงาน Local Art (derived จาก P1 + P2) | manifest ระบุ `status: LAB ONLY - not approved for the game` · license CC0-1.0 | atlas: `syn_atlas_opaque.jpg` SHA256 `67E03592…49F05C`, `syn_atlas_cutout.png` SHA256 `4F3793E7…65109A` (จาก manifest) | **ไม่มีในตาราง ADR-018** | 71 `.glb` |
| P9 | **`public/assets/models/synes_kit.glb`** (อยู่ใน build ของ `main`) | `public/assets/models/synes_kit.glb` (646,964 B) | ทีม Synes · สคริปต์ `tools/blender/build_kit.py` (procedural) | เป็นของโปรเจกต์ (ASSETS.md) | n/a | ไม่เข้าข่าย ADR-018 (ไม่ใช่ที่ดาวน์โหลด) · placeholder ที่ใช้งานอยู่ | 39 mesh node (นับได้) |
| P10 | `public/assets/models/spire_shrine_B.glb` (เกมไม่โหลด ตาม ASSETS.md) | ใน repo (56,020 B) | ทีม Synes (procedural) | เป็นของโปรเจกต์ | n/a | ไม่เข้าข่าย | 2 node |
| P11 | `env_library_v01.glb` (R5 pilot) | **ไม่อยู่ใน `main`** · branch `art/env-r5-pilot` `839c9c0` · ไฟล์ข้างสคริปต์ที่ `C:/SYNES_ASSETS/SYNES_OUTPUT/r5/pilot_fix1/blender/` | ทีม Synes (procedural) | เป็นของโปรเจกต์ (ผล AUD-1 ใช้ตามนั้น ไม่ตรวจซ้ำ) | ไฟล์ `876f1aad5f0d4926f6e7d6b3d5717b91bbf548eb0a776cf64579edca39a3d3fb` · 361,000 B | ไม่เข้าข่าย · placeholder ยังไม่ APPROVED, QA ภาพรอบ 5 FAIL | 8 node (104–1,376 tris ตาม AUD-1) |
| — | Poly Haven nature (110 รายการ) | ไม่ได้ดาวน์โหลด | Poly Haven | CC0 ตามนโยบายเว็บ (ENV_ASSET_LIBRARY §1) | n/a | ไม่มีไฟล์ | บันทึกใน ENV_ASSET_LIBRARY ว่าไม่เหมาะ (ต้นไม้ 0.3–7.8 ล้าน tris) |

**ไม่ใช่ environment แต่อยู่ในเครื่อง (ไม่ลงรายการ):** KayKit Adventurers/Skeletons/Character Animations, Quaternius Universal Animation Library, Vefects Zap VFX (EULA, T4), Ovani Sound (T3), Hero 001 (T3) · ไม่เกี่ยวกับ L2

---

## 2. รายละเอียดแพ็กดิบ (ระดับกลุ่มไฟล์)

### P1 Kenney Nature Kit 2.1 · 329 GLB · ไม่มี texture
- **Texture/Material:** GLB ไม่มี image เลย (images=0 ทุกไฟล์) · 23 ชื่อ material ใช้ร่วม (`grass`, `dirt`, `stone`, `leafsGreen`, `woodBark`, `water`, `colorRed` ฯลฯ) เป็นค่า `baseColorFactor` ล้วน · ไฟล์ละ 1–6 material
- **ขนาด:** GLB 1,576–56,228 B/ไฟล์ · รวม 3,034,380 B (329 ไฟล์) · zip ทั้งก้อน 29.4 MB ไม่บีบ (รวมรูปไอโซเมตริก)
- **Preview:** มี · `Preview.png`, `Sample.png` ที่ราก zip + `Isometric/*.png` (1,317 ไฟล์) + `Side/*.png` (323 ไฟล์) ใน zip เดียวกัน (ยังไม่เปิดดูภาพ) · ภาพ contact sheet ของเวอร์ชันแปลงแล้ว: `C:/SYNES_ASSETS/SYNES_OUTPUT/previews/_contact/*.png`
- **Style (ข้อเท็จจริง):** low-poly · ไม่มี texture (flat color) · ตรวจ `baseColorFactor` ทั้ง 329 ไฟล์ด้วยกฎ reserved-colour (hue ±15° ของ #FF7A1A/#FF3355, S≥0.6, V≥0.5): **ไม่พบ** · ค่าที่ใกล้แดงที่สุดคือ `colorRedDark` ≈ #E17E83 (tent_detailed*) และ `colorRed` ≈ #F09197 (ดอกไม้แดง) ซึ่งสีอิ่มตัวต่ำกว่าเกณฑ์ · ความเข้ากับสไตล์: **รอทีม A**

| กลุ่ม (หมวด L2) | จำนวนไฟล์ | tris ต่อชิ้น | ตัวอย่างชื่อ |
|---|---|---|---|
| Trees | 61 `tree_*` (+ `cactus` 2, `tree_palm*`) | 50–456 | `tree_default`(114), `tree_oak`(196), `tree_pineTallA`(78), `tree_detailed`(402), `tree_fat`(50), `tree_thin_dark`(456) |
| Bushes / plants | 8 `plant_*` + 2 `lily_*` + 1 `hanging_moss` | 16–104 | `plant_bush`(32), `plant_bushDetailed`(104), `lily_large`(86) |
| Rocks | 30 `rock_*` + 30 `stone_*` (ชุดซ้ำกัน tris เท่ากันทุกคู่ที่ตรวจ) | 16–172 | `rock_largeA`(80), `rock_tallB`(172), `rock_smallA`(16) |
| Grass | 4 `grass*` | 36–224 | `grass`(132), `grass_large`(224), `grass_leafs`(36) |
| Flowers | 9 `flower_*` + 6 `mushroom_*` | flower 76–154 · mushroom 48–144 | `flower_purpleA`(76), `flower_yellowB`(154), `mushroom_redGroup`(144) |
| Terrain | `ground_*` 29 (path 14, river 14, grass 1) + `platform_*` 3 + `cliff_*` 56 | ground 2–128 · cliff 8–245 · platform 186–192 | `ground_pathStraight`(62), `ground_grass`(2), `cliff_block_rock`(12), `cliff_steps_rock`(219) |
| Water | `ground_river*` 14 · `cliff_waterfall*` 4 · `lily_*` 2 · `canoe` 2 (+paddle) | 8–200 | `ground_riverStraight`(62), `cliff_waterfall_rock`(34), `canoe`(200) · material ชื่อ `water` ใน 18 ไฟล์ (สีเรียบ ไม่มี shader น้ำ) |
| Camp props | `tent_*` 4 · `campfire_*` 4 · `log*` 4 · `stump_*` 7 · `path_stone*`/`path_wood*` 7 · `sign` 1 · `pot_*` 2 | tent 220–232 · campfire 108–264 · log 96–310 · stump 44–120 · path 36–164 | `tent_smallOpen`(224), `campfire_stones`(264), `log_stackLarge`(310), `path_stoneCircle`(164) |
| Fences | 12 `fence_*` | 44–524 | `fence_simple`(64), `fence_gate`(524) |
| Bridges | 16 `bridge_*` | 52–360 | `bridge_wood`(220), `bridge_stone`(252), `bridge_stoneRound`(360) |
| Ruins | `statue_*` 6 | 38–196 | `statue_column`(122), `statue_columnDamaged`(108), `statue_obelisk`(38), `statue_ring`(76) |
| Buildings | **ไม่มี** | — | (มีแค่ `tent_*` และ `bed*`) |
| อื่น ๆ (ไม่อยู่ในหมวด L2) | `crops_*`/`crop_*` 21, `bed*` 2 | — | ฟาร์ม/เตียง |

### P2 Quaternius Stylized Nature MegaKit [Standard] · 68 โมเดล
- **Texture/Material:** 21 PNG ใน `Textures/` (และสำเนาใน `glTF/`) · ต้นไม้ใช้ bark diffuse + normal 3.8–5.7 MB/แผ่น และใบไม้ · ไฟล์ละ 1–2 material, 1–3 image · มี `COLOR_0` (vertex color) ในกลุ่มต้นไม้/หญ้า/ดอก/พุ่มไม้ ส่วนกลุ่ม Pebble/Rock/RockPath/Mushroom/Plant_7 ไม่มี
- **ขนาด:** zip 104 MB (แตกแล้ว 122 MB รวมทุกฟอร์แมต) · โฟลเดอร์ `glTF/` (gltf+bin) รวม 10.8 MB ไม่นับ texture · `.bin` 0.5–812 KB/ไฟล์
- **Preview:** มี · `Preview_1.jpg`–`Preview_4.jpg` ที่ราก zip (ยังไม่เปิดดูภาพ) · เวอร์ชันแปลงแล้ว: `SYNES_OUTPUT/previews/<หมวด>/syn_*.png`
- **Style (ข้อเท็จจริง):** มี texture + normal map (ต่างจาก Kenney ที่ไม่มี) · ต้นไม้ใบเป็นแผ่น cutout (card) · ไม่ได้ตรวจสีส้ม/แดงจาก texture · ความเข้ากับสไตล์: **รอทีม A**
- **ระดับ:** T2 · **หมายเหตุ AUD-1:** ไม่มีชิ้นใดอยู่ใน `env_library_v01.glb` (ดู §5 ข้อ 3 เรื่องที่ยังมีสำเนาแปลงแล้วใน lab)

| กลุ่ม | จำนวน | tris | ตัวอย่าง |
|---|---|---|---|
| Trees (CommonTree, Pine, TwistedTree, DeadTree) | 20 | 1,646–10,104 (CommonTree 3,182–6,265 · Pine 1,646–4,964 · Twisted 9,134–10,104 · Dead 5,648–6,557) | `CommonTree_1`(6,265), `Pine_5`(1,646), `TwistedTree_3`(10,089) · **ทั้ง 20 ชิ้นเกินงบต้นไม้ 1,500 tris ที่ ENV_ASSET_LIBRARY ใช้เป็นเกณฑ์** |
| Bushes | 2 | 900–1,368 | `Bush_Common`(900), `Bush_Common_Flowers`(1,368) |
| Plants/Fern/Clover | 7 | 48–615 | `Fern_1`(288), `Clover_2`(615), `Plant_1_Big`(360) |
| Grass | 4 | 155–622 | `Grass_Common_Short`(155), `Grass_Wispy_Tall`(622) · **งบหญ้า ≤120 ใน ENV_ASSET_LIBRARY: ทั้ง 4 ชิ้นเกิน** |
| Flowers / Petal | 4 + 5 | flower 285–1,690 · petal 13–30 | `Flower_3_Group`(755), `Flower_4_Group`(1,690) |
| Mushrooms | 2 | 880–3,216 | `Mushroom_Common`(880), `Mushroom_Laetiporus`(3,216) |
| Rocks / Pebbles | 3 + 11 | rock 244–522 · pebble 48–136 | `Rock_Medium_3`(522), `Pebble_Round_1`(136) |
| Path stones ("หินปูทาง") | 10 `RockPath_*` | 559–3,500 | `RockPath_Square_Small_2`(559), `RockPath_Round_Wide`(3,500) |
| Terrain / Water / Camp props / Buildings / Ruins / Bridges / Crystals | **ไม่มี** | — | — |

### P3 KayKit Forest Nature Pack 1.0 · 105 glTF
- **Texture/Material:** 1 material + 1 image/ไฟล์ · atlas เดียว `forest_texture.png` 48,679 B (palette atlas) · ไม่มี vertex color
- **ขนาด:** glTF+bin รวม 1,556,274 B · `.bin` 0.66–71 KB · gltf ~3 KB/ไฟล์ · zip 6.4 MB
- **Preview:** มี · `contents.png` (778,609 B), `Samples/Forest_Nature_Pack_sample1.png` (710,472 B) ใน zip (ยังไม่เปิดดูภาพ)
- **Style (ข้อเท็จจริง):** low-poly · ใช้ palette atlas เดียว · ไม่ได้ตรวจสีส้ม/แดงจาก atlas · ความเข้ากับสไตล์: **รอทีม A** · ชื่อไฟล์ลงท้าย `_Color1` ตลอด (ฟรีมีแค่สีชุดเดียว ชื่อทำให้เดาได้ว่ามีสีอื่นในแพ็กจ่ายเงิน ไม่ได้ตรวจ)

| กลุ่ม | จำนวน | tris | ตัวอย่าง |
|---|---|---|---|
| Trees | 14 `Tree_*` + 6 `Tree_Bare_*` | 324–2,228 | `Tree_1_A_Color1`(530), `Tree_3_C_Color1`(2,228), `Tree_Bare_1_A_Color1`(324) |
| Bushes | 22 | 44–984 | `Bush_2_A_Color1`(44), `Bush_1_G_Color1`(984) |
| Grass | 20 (รวมแบบ `Singlesided` และ `Mesh`) | 14–528 | `Grass_1_A_Color1`(44), `Grass_2_D_Color1`(528) |
| Rocks | 43 | 12–529 | `Rock_1_A_Color1`(48), `Rock_2_A_Color1`(12), `Rock_1_K_Color1`(529) |
| Flowers/Terrain/Water/Camp/Buildings/Ruins/Bridges/Crystals | **ไม่มี** | — | — |

### P4 KayKit Dungeon Asset Pack 1.1 · 211 glTF (พร็อพในอาคาร)
- **Texture/Material:** 1 material + 1 image/ไฟล์ · atlas `dungeon_texture.png` (ใน `Assets/gltf` และ `Assets/textures`)
- **ขนาด:** glTF+bin รวม 5,893,121 B · `.bin` 1.4–191 KB · zip 32.9 MB
- **Preview:** มี · `contents.png` (977,865 B), `Samples/Dungeon_sample1–12.png`, `Dungeon_sample_big.png` ใน zip **(ระวัง: `extra_content1/2.png`, `extra_textures.png`, `source_content.png` ใน Samples แสดงเนื้อหาของแพ็กที่จ่ายเงิน ไม่ได้อยู่ในไฟล์ฟรี)**
- **Style (ข้อเท็จจริง):** low-poly · palette atlas · ไม่ได้ตรวจสีส้ม/แดง · ชื่อ banner มีสี `red`/`yellow`/... (ชื่อไฟล์เท่านั้น ไม่ได้ตรวจค่าสีจริง) · ความเข้ากับสไตล์: **รอทีม A**

| กลุ่ม (หมวด L2) | จำนวน | tris | ตัวอย่าง |
|---|---|---|---|
| Camp props: ธง/แบนเนอร์ | 42 `banner_*` (ผนังแขวน แบบ plain/patternA–C/shield/thin/triple × 6 สี) | 83–639 | `banner_blue`(97), `banner_shield_red`(639) · **ไม่มีธงบนเสา** |
| Camp props: ลัง/ถัง/หีบ | `box_*` 4, `crates_stacked` 1, `chest*` 2, `barrel*` 4, `keg*` 2, `trunk_*` 9 | 148–2,173 | `box_large`(188), `crates_stacked`(1,331), `barrel_large`(561) |
| Camp props: ไฟ/แสง | `torch*` 3, `candle*` 6 | 66–278 | `torch_lit`(270), `torch_mounted`(278) |
| Ruins / Buildings (ภายใน) | `wall*` 32 (รวม `wall_broken`, `wall_cracked`, `wall_doorway*`), `pillar*` 2, `column` 1, `rubble_*` 2, `stairs*` 15 | wall 196–2,010 · stairs 54–2,537 | `wall_broken`(784), `rubble_large`(788), `pillar`(136) |
| Terrain | `floor_*` 34 (dirt/tile/wood/foundation, มี `*_weeds`) | 20–772 | `floor_dirt_large`(104), `floor_tile_small_weeds_A`(589) |
| อื่น ๆ | table 14, chair/stool, bed 3, shelf 4, bottle 8, plate 5, coin 4, key 3, `sword_shield*` 3, ceiling | 12–3,499 | เฟอร์นิเจอร์ในอาคาร |
| Trees/Bushes/Grass/Flowers/Water/Bridges/Crystals | **ไม่มี** | — | — |

### P5 KayKit RPG Tools Bits 1.0 · 49 glTF
- **Texture:** `tools_bits_texture.png` 28,269 B + `blueprint/map/map_empty` · **ขนาด** glTF+bin 1,116,851 B · **Preview** `contents.png` 569,800 B
- **หมวด L2 ที่เกี่ยว:** **ตะเกียง** `lantern` (772 tris, gltf 7,255 B), `torch`/`torch_burnt` (474), `bucket_metal` (466), `rope_bundle_A/B` (1,248 / 826), `shovel` (810), `pickaxe` (508), `anvil` (316) · ที่เหลือเป็นเครื่องมือช่าง (ค้อน, ประแจ, ปากกา ฯลฯ) ไม่ใช่ฉากกลางแจ้ง
- **Style:** low-poly + palette atlas · ไม่ได้ตรวจสีส้ม/แดง · **รอทีม A**

### P6 KayKit Fantasy Weapons Bits 1.0 · 31 glTF · tris 64–2,368 (`bow_B_withString` 2,368, `arrow_A` 64) · atlas `weapons_bits_texture.png` 17,508 B · preview `contents.png` 396,705 B · ใช้กับ "ชั้นวางอาวุธ" ได้เท่านั้น (ASSET_LIBRARY_STATUS: ห้ามแทนอาวุธเอกลักษณ์) · **รอทีม A**

---

## 3. ของที่แปลงแล้วและของในโปรเจกต์

### P7 / P8 คลัง `syn_*.glb` (แปลงจาก P1 + P2) · อยู่นอก repo
- **ตำแหน่ง:** `C:/SYNES_ASSETS/SYNES_OUTPUT/library/` (v01, 160 ไฟล์, GLB รวม 5.21 MB, tris 2–2,448) · `.../library_v02_synes/` (v02, 71 ไฟล์, GLB รวม 3,851,012 B + atlas 417,528 B)
- **Preview:** มี · ภาพรายชิ้น `SYNES_OUTPUT/previews/<หมวด>/syn_*.png` + contact sheet `previews/_contact/contact_<หมวด>.png` 17 แผ่น + `previews/scene_meadow.png` (ยังไม่เปิดดูภาพ)
- **Material/Texture:** v01 ส่วน Kenney ใช้ palette 64×64 (material `syn_palette`) · ส่วน Quaternius ใช้ texture 256–512 px · v02 รวมเป็น atlas 2 แผ่น (jpg 1024×512 + png 1024×1024)
- **Style (ข้อเท็จจริง):** manifest ระบุ `reserved_colour_check`: `flagged_assets: []` (ใช้กฎ hue ±15°, S≥0.6, V≥0.5 บน texture/ภาพ preview) · ขนาดต่อไฟล์ 1.7–285 KB (v01) · v02 แจ้งในเอกสารส่งต่อว่าต้นไม้ใบเป็น "แผ่นขาวเหลี่ยม" และ 1,386–2,448 tris เกินงบ scatter 350 (`SYNES_OUTPUT/library_v02_synes/synes-handoff-3A.md`) · ความเข้ากับสไตล์: **รอทีม A**
- **ระดับ ADR-018:** **ยังไม่ได้จัดระดับ** (ไม่อยู่ใน ASSET_LIBRARY_STATUS หรือ ASSETS.md) · v02 manifest เขียน "LAB ONLY - not approved for the game" · ถ้าจัดตามต้นทางจะเป็น T2 (P1/P2) แต่ต้องให้ PM ยืนยัน
- **Approval:** ยังไม่ APPROVED

| หมวด | v01 จำนวน | tris | file KB | ที่มา (จำนวน) | ตัวอย่าง |
|---|---|---|---|---|---|
| tree | 25 | 50–2,448 | 4.9–245.8 | Kenney 13 / Quaternius 12 | `syn_tree_round`(114), `syn_tree_common_1`(1,468), `syn_tree_twisted_1`(2,448) |
| bush | 8 | 16–490 | 3.2–285.4 | K 6 / Q 2 | `syn_bush_round`, `syn_bush_common` |
| plant | 8 | 44–192 | 3.7–78.8 | K 3 / Q 5 | `syn_plant_lily_large`, `syn_plant_clover` |
| grass | 6 | 36–200 | 4.4–15.4 | K 3 / Q 3 | `syn_grass_tuft`, `syn_grass_common_short` |
| flower | 12 | 13–196 | 6.3–143.0 | K 6 / Q 6 | `syn_flower_violet_a`, `syn_flower_blossom_a` |
| mushroom | 6 | 48–294 | 5.1–23.7 | K 4 / Q 2 | `syn_mushroom_blossom_group` |
| rock | 14 | 16–490 | 2.6–75.8 | K 11 / Q 3 | `syn_rock_earth_large_a` |
| pebble | 5 | 52–136 | 52.4–58.6 | Q 5 | `syn_pebble_round_1` |
| ground (ทาง/พื้น) | 16 | 2–294 | 1.7–59.8 | K 12 / Q 4 | `syn_ground_path_straight`(62), `syn_ground_cobble_round_1`(294), `syn_ground_stepping_stone`(136) |
| river (น้ำ) | 8 | 40–128 | 3.7–7.7 | K 8 | `syn_river_straight`(62) |
| cliff | 15 | 12–245 | 2.3–15.7 | K 15 | `syn_cliff_waterfall`(68) |
| bridge | 6 | 52–360 | 4.6–20.7 | K 6 | `syn_bridge_wood`(220) |
| fence | 7 | 44–240 | 4.1–14.3 | K 7 | `syn_fence_planks`(96) |
| camp | 10 | 32–264 | 3.9–15.9 | K 10 | `syn_camp_tent_closed`(228), `syn_camp_tent_open`(232), `syn_camp_tent_small_closed`(220), `syn_camp_tent_small_open`(224), `syn_camp_fire_logs`(112), `syn_camp_fire_stones`(264), `syn_camp_fire_planks`(108), `syn_camp_pot_large`(68), `syn_camp_canoe`(200), `syn_camp_paddle`(32) |
| ruin | 5 | 38–140 | 4.1–9.9 | K 5 | `syn_ruin_column`(122), `syn_ruin_obelisk`(38), `syn_ruin_ring`(76) |
| log / stump | 8 | 56–200 | 4.9–12.5 | K 8 | `syn_log_stack`(184), `syn_log_stump_old`(120) |
| sign | 1 | 44 | 4.3 | K 1 | `syn_sign_post` |

### P9 `synes_kit.glb` (ของโปรเจกต์ บน `main`) · procedural · ไม่มี texture (images=0) · 28 material · generator Blender I/O v5.3.43
- นับ mesh node ได้ 39 ตัว (รวม 17,137 tris) · ที่ตรงหมวด L2:

| หมวด | node (tris) |
|---|---|
| Trees | `tree_pine`(124), `tree_round`(304), `tree_round_b`(328) |
| Bushes / flowers | `bush`(144), `flower_patch`(146), `mushroom_glow`(138) |
| Rocks | `rock_a`(125), `rock_b`(117) |
| Camp props | `tent`(164), `campfire`(296) + `campfire_flame`(60), `lantern_post`(194), `banner`(190), `fence`(188), `signpost`(246) |
| Buildings | `house_a`(946), `house_b`(476), `market_stall`(670), `shop_counter`(554), `weapon_rack`(502), `fountain`(346) |
| Ruins | `ruin_arch`(634), `ruin_column`(304), `ruin_arch_shrine`(930) |
| Crystals | `crystal_cluster`(128), `crystal_pillar`(220), `crystal_spire`(219), `crystal_gate`(610) |
| Water | `lumen_spring`(352) |

- **Approval:** ตาม ASSETS.md เจ้าของอนุมัติ 2026-11-21 เฉพาะ `hero`, `prismback`, `crystal_pillar` · ชิ้นอื่นเป็น placeholder ที่ใช้อยู่ (มติ ข-2) ไม่มีการอนุมัติรายชิ้น
- **Style:** ไม่มี texture · ASSET_CONTRACT ห้ามใช้ส้ม/แดงบนโมเดล · **ไม่ได้ตรวจสีจริงในไฟล์รอบนี้**
- `spire_shrine_B.glb` (56,020 B): `crystal_spire`(256), `ruin_arch_shrine`(1,062) · ตัวเลือก B เกมไม่โหลด
- `env_library_v01.glb` (P11): ไม่นับซ้ำ ใช้ผล AUD-1 (8 node, ไม่มี texture, material เดียว `syn_env` สีจุดยอด)

**Preview ของ P9–P11 ใน repo:** `docs/qa/models-old-vs-new-{hero,prismback,crystal_pillar}.png` · `docs/qa/spire-shrine-v01/blender-preview-AB.png` · `docs/qa/env-art-v01/`, `docs/qa/arena-v01/` · `docs/qa/env-assets-v01/before/*.jpg` · `docs/qa/cam-high-2026-12-01/s5-1-camp-{high,low}.jpg` (ภาพค่ายในเกมปัจจุบัน) · ไม่มี preview รายชิ้นของ `synes_kit.glb`

---

## 4. สรุปตามหมวดที่ขอ (ของพร้อมเสนอใช้ตาม license ทั้งหมด = T2 ต้องผ่านทีม A + QA + APPROVED)

| หมวด | มีของ (ที่มาหลัก) | หมายเหตุข้อเท็จจริง |
|---|---|---|
| **Trees** | P1 (61, 50–456 tris) · P3 (20, 324–2,228) · P2 (20, 1,646–10,104) · P7/P8 แปลงแล้ว (25 / 9) | P2 เกินงบ 1,500 ทุกชิ้น · P7 ลดแล้วเหลือ 1,386–2,448 (Q) · ของโปรเจกต์ 3 |
| **Bushes** | P1 (`plant_bush*` 6) · P3 (22) · P2 (2) · P7 (8) | |
| **Rocks** | P1 (60 รวมซ้ำ) · P3 (43) · P2 (3 + 11 pebble) · P7 (14+5) | |
| **Grass** | P1 (4) · P3 (20) · P2 (4, เกินงบ 120) · P7 (6) | |
| **Flowers** | P1 (9) · P2 (4 + 5 petal) · P7 (12) | P3 ไม่มีดอกไม้ |
| **Terrain** | P1 (`ground_*`, `cliff_*` 56, `platform_*` 3) · P4 (`floor_*` 34 ในอาคาร) · P7 (ground 16, cliff 15) | ไม่มี heightmap/terrain mesh/texture พื้นแยก |
| **Water** | P1 (`ground_river*` 14, `cliff_waterfall*` 4, `lily_*` 2) · P7 river 8 · ของโปรเจกต์ `lumen_spring` | เป็นสี material `water` เรียบ ไม่มี shader น้ำ/แอนิเมชันน้ำ |
| **Camp: เต็นท์** | P1 `tent_*` 4 (220–232) · P7 camp 4 | |
| **Camp: ตะเกียง** | P5 `lantern`(772), `torch`(474) · P4 `torch*` 3 · ของโปรเจกต์ `lantern_post`(194) | ตะเกียงตั้งพื้น/แขวน แบบกลางแจ้ง: ไม่มีจริงในแพ็กภายนอก (มี `lantern` เดี่ยวใน P5 ที่ยังไม่ได้ดูภาพ) |
| **Camp: ธง** | P4 `banner_*` 42 (ผนังแขวน) · ของโปรเจกต์ `banner`(190) | **ไม่มีธงเสา/ธงปักพื้น** · DES-022 §3 กำหนดว่าธงและ landmark ของโลกต้องเป็นต้นฉบับ |
| **Camp: ลัง** | P4 `box_*`, `crates_stacked`, `chest*`, `barrel*`, `keg*` | ทรงในอาคาร/ดันเจี้ยน ไม่ได้ตรวจความเข้ากับค่ายกลางแจ้ง |
| **Camp: ขอนไม้** | P1 `log*` 4 + `stump_*` 7 · P7 log 8 | |
| **Camp: กองไฟ** | P1 `campfire_*` 4 · P7 3 · ของโปรเจกต์ `campfire` + `campfire_flame` | ไม่มี VFX ไฟในแพ็ก |
| **Camp: หินปูทาง** | P1 `path_stone*` 4 + `ground_path*` 14 · P2 `RockPath_*` 10 (559–3,500) · P7 ground/pebble | |
| **Buildings** | P4 ผนัง/บันได (ภายใน) · ของโปรเจกต์ `house_a/b`, `market_stall` | ไม่มีอาคารภายนอกจากแพ็กภายนอก |
| **Ruins** | P1 `statue_*` 6 · P4 `wall_broken`, `rubble_*`, `pillar` · P7 ruin 5 · ของโปรเจกต์ `ruin_arch*`, `ruin_column` | |
| **Bridges** | P1 `bridge_*` 16 · P7 6 | ไม่มีใน P2/P3/P4 |
| **Crystals** | **ไม่มีจากแพ็กภายนอกเลย** · ของโปรเจกต์ `crystal_*` 4 node | |

### (ก) หมวดที่ของพร้อมเสนอใช้ตาม license (ผ่านเฉพาะด้านสิทธิ์ ยังไม่ผ่านทีม A/QA/เจ้าของ)
Trees, Bushes, Rocks, Grass, Flowers, Terrain (พื้น/หน้าผา), Water (กระเบื้องแม่น้ำ/น้ำตก), Camp (เต็นท์, กองไฟ, ขอนไม้, หินปูทาง, ลัง/ถัง จากดันเจี้ยน, ธง/แบนเนอร์ผนัง), Bridges, Ruins (บางส่วน), Fences · ทุกแพ็กข้างบนมีไฟล์ license CC0 ที่อ่านจริงจากใน zip แล้ว

### (ข) ช่องว่าง (ไม่พบจากแพ็กภายนอกเลย)
- **Crystals** · ไม่มีเลย (มีแต่ procedural ของโปรเจกต์)
- **ธงบนเสา / ธงปักพื้น** (มีแค่แบนเนอร์ผนังจาก P4 + `banner` procedural)
- **อาคารภายนอก (บ้าน, ร้านค้า)** จากแพ็กภายนอก
- **ตะเกียงตั้งพื้น/ราว** กลางแจ้ง (มี `lantern` 1 ชิ้นใน P5 และคบไฟ)
- **พื้นผิวน้ำ/shader น้ำ**, ฟองน้ำตก, หมอก
- **terrain mesh/heightmap/ground texture** และ rune stone/landmark เฉพาะ Synes
- เต็นท์/สะพานไม่ใช่ช่องว่าง (มี P1 tent 4 และ bridge 16) ต่างจากที่คาดไว้ในใบงาน

---

## 5. (ค) license ที่ไม่ชัดหรือขัดกันในเอกสาร

1. **`public/assets/models/monlib/License.txt`** (ไม่ใช่ environment แต่ผู้ใช้ขอ): หัวไฟล์เขียน "Ultimate Platformer Pack by @Quaternius" แต่ไฟล์ในโฟลเดอร์คือ 13 ตัวจาก "Ultimate Monsters" · เนื้อหาเขียน CC0 1.0 · audit 2026-11-29 ก็จดความไม่ตรงนี้ไว้ · TERRAVIA จดว่ามี "Quaternius Asset License (QAL)" ใหม่กว่าและยอมรับเมื่อ repo เป็น private แต่ **repo Synes เป็น Public** · ยังไม่มีใครเปิดหน้าเว็บตรวจ QAL (ADR-015 ข้อ "ยังไม่ได้ตัดสิน") · ผลต่อ L2: ถ้า QAL ใช้กับแพ็ก Quaternius ทุกชุด จะกระทบ P2 MegaKit ด้วย (ยังไม่ทราบ)
2. **ไฟล์ raw บอสปู** `mon_boss_crab_raw_v01.glb` (SHA256 `05b6130b…2ce2d` จาก manifest): manifest เขียน `originStatus: "Owner supplied raw; source service/license unknown"` · `mon_boss_crab_v03.glb` ที่ได้จากไฟล์นี้อยู่ที่ `C:/SYNES_ASSETS/seyrin/public-build-source/` (นอก repo) · ผล: license ไม่ทราบ ยังเป็น OA-4 ของเจ้าของ · ไม่ใช่ environment
3. **ASSET_LIBRARY_STATUS แถว MegaKit (แก้โดย AUD-1)**: เอกสารเขียนว่า "ไม่ได้อยู่ใน pilot R5" ถูกต้องสำหรับ `env_library_v01.glb` · แต่ **มีสำเนาที่แปลงจาก MegaKit อยู่จริงใน P7/P8** (ต้นไม้ Quaternius 12 ชิ้นใน v01, 9 ชิ้นใน v02 และ atlas จากใบไม้/หิน/เห็ดของ MegaKit) · ข้อความ "ยังไม่มีชิ้นใดของชุดนี้ในเกม" ยังถูก (ไม่มีใน `public/`) แต่ไม่พูดถึงคลัง lab นอก repo เลย
4. **ASSET_LIBRARY_STATUS แถว Kenney** ยังเขียน "อยู่ใน lab R5 แล้ว (ทะเบียน ENV_LICENSE_REGISTER_v02)" · ไฟล์ `ENV_LICENSE_REGISTER_v02.md` **ไม่อยู่ใน `main`** และไม่พบที่ `origin/art/env-polish` (ตรวจด้วย `git cat-file`; ไม่ได้ตรวจ branch `docs/env-cc0-adr011` ที่ STATUS อ้างถึง) · ตาม AUD-1 ไฟล์ R5 pilot เป็น procedural ทั้งหมด จึงควรตรวจว่า "lab R5" หมายถึงคลัง `SYNES_OUTPUT/lab` (ใช้ P8) หรืออย่างอื่น
5. **`docs/art/ENV_ASSET_LIBRARY.md` ล้าสมัย**: ยังเขียนว่าสถานะ "ติด ยังไม่มีไฟล์ asset ภายนอก", "License ข้างใน zip ยังไม่ได้อ่าน", "ยังไม่มี `tools/blender/build_env_library.py`" ทั้งที่ zip ทั้งสองอยู่ในเครื่องและอ่าน license แล้ว (LICENSES.md 2026-11-23, STATUS 2026-11-25) และสคริปต์ `build_env_library.py` อยู่ใน `main` ตาม AUD-1
6. **P7/P8 ไม่มีที่ลงทะเบียน**: ASSETS.md ไม่มีแถว (ไม่อยู่ใน build) · ADR-018 ต้องการ "บันทึก SHA256 ของไฟล์ต้นทางที่ใช้ + ลงทะเบียนใน ASSETS.md ก่อน merge" · `manifest/source_originals_sha256.json` (SHA ของไฟล์ต้นทางที่แปลง) มี แต่ไม่ได้ตรวจเทียบ
7. **ASSETS.md แถว `synes_kit.glb`** ตัวเลข "30 asset, 15,604 tris, 579.4 KB" ไม่ตรงไฟล์จริงบน `main` วันนี้ (646,964 B, 39 mesh node, รวม 17,137 tris ตามนับ) · และไฟล์บน `main` มี node `crystal_spire`, `ruin_arch_shrine` และ hero/prismback tris ตรงกับ "ตัวเลือก A" (hero 2,162, boss 2,732 = 1182+810+170 และ 750+80+894+1008) ทั้งที่ ASSETS.md เขียนว่าเป็นของ branch `exp/stage1-chars` / `exp/stage1-spire-shrine` เท่านั้น ("ยังไม่อนุมัติ")
8. KayKit Dungeon `License.txt` ลงวันที่สร้าง "16/07/2026" · ไม่ทำให้สิทธิ์เปลี่ยน (CC0 ชัดเจน) บันทึกไว้เฉยๆ
9. License ที่ **ชัดและตรงกัน** (ไม่มีข้อขัด): Kenney, MegaKit, KayKit ทั้ง 4 แพ็ก เขียน CC0 1.0 ตรงกับ ASSET_LIBRARY_STATUS, ASSET_LIBRARY_REPORT และ LICENSES.md

## 6. (ง) สิ่งที่ยังไม่ทราบ
- ความเข้ากับสไตล์ Prismatic Fantasy V2 ของทุกแพ็ก (รอทีม A) และไม่ได้เปิดดูภาพ preview ใดเลยในรอบนี้ (ระบุ path เท่านั้น)
- สี texture/atlas ของ P2, P3, P4, P5 ว่ามีส้ม/แดงตามกฎสงวนหรือไม่ (ตรวจได้แค่ P1 จากค่า material และ P7/P8 จากรายงานของ manifest)
- QAL ของ Quaternius มีผลกับ MegaKit หรือไม่ (ข้อ 1)
- ผลรันซ้ำของ `build_library.py` ว่าได้ GLB เดิมหรือไม่ · SHA ของ GLB `syn_*` รายไฟล์
- ใครได้รับมอบหมายให้ลงทะเบียน P7/P8 และจะจัดระดับ ADR-018 อย่างไร
- perf จริงของชิ้นใดบนมือถือ (ไม่มีการวัดในรอบนี้) · งบ tris ต่อชิ้นของ L2 ที่ทีม A กำหนด (ใช้เกณฑ์ใน ENV_ASSET_LIBRARY §1 เป็นเกณฑ์เทียบเท่านั้น: ต้นไม้ ≤1,500, หิน ≤400, หญ้า ≤120)
- สำเนา Kenney/MegaKit แบบแตกไฟล์ที่ `SYNES_OUTPUT/source_originals/` (3.7 MB และ 48 MB) ยังอยู่ในเครื่อง (นอก git) · ไม่ได้ตรวจว่า `.gitignore` ครอบคลุมหรือไม่
- ไม่ได้อ่าน `ASSET_LIBRARY_REPORT.md` ทั้งไฟล์ (อ่านเฉพาะบรรทัดที่เกี่ยวข้องกับ environment)
