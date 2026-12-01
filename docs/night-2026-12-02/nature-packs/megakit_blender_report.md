# MK-1 — Quaternius Stylized Nature MegaKit [Standard]

รายงานข้อเท็จจริงจากไฟล์ที่วัดจริง ไม่ตัดสินการเข้าสไตล์และไม่ผลิต asset สำหรับเกม ผลทั้งหมดอยู่ใน `out/`

## วิธีตรวจ

ใช้ headless Blender 5.3.0 ที่ติดตั้งอยู่แล้วใน Steam เพราะ Blender MCP `get_addon_status` และ `get_scene_info` ถูกบล็อกด้วย `MCP tool call requires approval, but approval policy is never` ไม่พบ executable ใต้ `C:/Program Files/Blender Foundation` จึงใช้ `C:/Program Files (x86)/Steam/steamapps/common/Blender/blender.exe` ตามที่พบในสคริปต์ USN-1 ไม่มีการดาวน์โหลดหรือติดตั้ง

รันทีละ FBX ด้วย `-b --factory-startup -t 2 --python-exit-code 1 -P out/audit_model.py -- <name>` และรอออกก่อนชิ้นถัดไป ไม่ส่งคำสั่งแก้ไขไปยัง Blender ของเจ้าของ ไม่บันทึก .blend หรือส่งออกโมเดล

ใช้มุมและแสงตาม USN-1: กล้อง orthographic ทิศ (1,-1,0.7), margin 1.18, Sun energy 2 มุม (25,-25,-30) องศา, world สี linear (0.18,0.18,0.18) strength 0.8, Standard view transform; EEVEE 384×384, 8 samples, 2 render threads กล่องเทา 0.45×0.30×1.70 ม. วางข้างโมเดลที่ฐานเดียวกัน กล้องปรับกรอบต่อชิ้น จึงใช้กล่องเทียบขนาด ไม่ใช้ขนาดบนหน้ากระดาษ

PIL ไม่มีใน Python ที่ใช้ จึงรวมแผ่นด้วย System.Drawing ที่มีอยู่แล้ว: 8 คอลัมน์ ช่อง 384×432, 32 โมเดลต่อแผ่น เหมือน USN-1

นับ tris ด้วย `calc_loop_triangles` ซึ่งเป็นผล triangulation ของ polygon เดิม; vertices ไม่ weld; non-manifold รวม boundary; zero-area คือพื้นที่เท่ากับศูนย์จริง (มี near-zero ≤1e-12 แยกใน JSON) วัดหลัง apply scale ในฉากชั่วคราวและใช้ world coordinates หน่วยเมตร ไม่มีการปรับขนาดให้ตรงขนาดที่คาดเดา Origin ที่ฐานใช้ tolerance 0.001 ม. และ UV นอกช่วงใช้ tolerance 1e-6

## ผลที่วัดได้

- FBX 68 โมเดล; glTF 68 คู่; tris ตรงกัน 68 คู่
- Tris มากที่สุดในชุด: TwistedTree_5 10,104; TwistedTree_3 10,089; TwistedTree_4 9,600; TwistedTree_1 9,564; TwistedTree_2 9,134 ไม่มี budget เกมให้จัดเป็นสูง/ต่ำ
- โมเดลที่มี non-manifold 48; loose vertices รวม 0; zero-area faces รวม 0
- โมเดลมี UV นอก 0–1 23 (อาจเป็น tile หรือพ้นขอบ ไม่สรุปเจตนา); custom split normals 68
- FBX/glTF tris ไม่ตรง: ไม่พบ
- normal maps (ชื่อไฟล์ลงท้าย _Normal): Bark_DeadTree_Normal.png [2048, 2048]; Bark_NormalTree_Normal.png [2048, 2048]; Bark_TwistedTree_Normal.png [2048, 2048]
- glTF alphaMode: OPAQUE 40 material records; MASK 48 material records; BLEND 0 material records (นับการปรากฏต่อโมเดล ไม่ใช่ material ที่ไม่ซ้ำ)
- ไฟล์ `*_BW*` ใน src/Textures: ไม่พบ; ไม่อนุมานหน้าที่จากชื่อ และไม่ได้เปิดไฟล์ .blend
- เวลา batch ที่วัดได้ 270.69 วินาที; SHA-256 ต้นทางก่อน/หลังตรงกัน: มี; additional Blender PID หลังจบ: []

## ตาราง geometry ต่อโมเดล

ขนาดและ min Z เป็นเมตรก่อนจัดภาพ; ดู transforms, UV min/max ทุกชั้น และรายละเอียดทุก object แบบไม่ปัดเศษใน geometry.json

| โมเดล | Obj/Mesh | Tris | Verts | Slots / ชื่อ | UV ชั้น / min → max | Vertex color | ขนาด X,Y,Z ม. | min Z ม. | glTF tris |
|---|---:|---:|---:|---|---|---|---|---:|---:|
| Bush_Common | 1/1 | 900 | 1800 | 2: Material, Leaves_TwistedTree | 1 / UVMap: 0.00049, 0.00049 → 0.99951, 0.99951 ใน 0–1 | มี | 1.91484, 1.96514, 1.58179 | -0.234695 | 900 |
| Bush_Common_Flowers | 1/1 | 1368 | 2304 | 2: Leaves_NormalTree, Flowers | 1 / UVMap: 0.00049, 0.00049 → 0.99951, 0.99951 ใน 0–1 | มี | 1.91484, 1.96514, 1.58179 | -0.234695 | 1368 |
| Clover_1 | 1/1 | 379 | 267 | 1: Leaves | 1 / UVMap: 0.611939, 0.300107 → 0.755317, 0.420096 ใน 0–1 | มี | 0.796289, 0.763886, 1.14473 | -0.0127922 | 379 |
| Clover_2 | 1/1 | 615 | 433 | 1: Leaves | 1 / UVMap: 0.611939, 0.300107 → 0.755317, 0.420096 ใน 0–1 | มี | 0.851128, 0.836634, 1.26379 | -0.00235076 | 615 |
| CommonTree_1 | 1/1 | 6265 | 6132 | 2: Bark_NormalTree, Leaves_NormalTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 11.3218 นอก 0–1 | มี | 4.31142, 4.57771, 7.26479 | -0.242772 | 6265 |
| CommonTree_2 | 1/1 | 5648 | 4950 | 2: Bark_NormalTree, Leaves_NormalTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 10.4523 นอก 0–1 | มี | 4.4643, 4.27585, 7.643 | -0.242772 | 5648 |
| CommonTree_3 | 1/1 | 3505 | 4699 | 2: Bark_NormalTree, Leaves_NormalTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 12.186 นอก 0–1 | มี | 4.06285, 4.24108, 9.42519 | -0.242772 | 3505 |
| CommonTree_4 | 1/1 | 4066 | 3306 | 2: Bark_NormalTree, Leaves_NormalTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 14.2195 นอก 0–1 | มี | 3.82553, 3.75537, 9.43838 | -0.242772 | 4066 |
| CommonTree_5 | 1/1 | 3182 | 3600 | 2: Bark_NormalTree, Leaves_NormalTree | 1 / UVMap: 0.00024, -0.99854 → 1.99854, 8.67193 นอก 0–1 | มี | 3.67117, 4.21965, 7.00624 | -0.242772 | 3182 |
| DeadTree_1 | 1/1 | 6169 | 3280 | 1: Bark_DeadTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 11.8234 นอก 0–1 | มี | 6.14894, 5.74867, 9.49548 | -0.335555 | 6169 |
| DeadTree_2 | 1/1 | 6557 | 3485 | 1: Bark_DeadTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 13.8734 นอก 0–1 | มี | 6.72962, 6.37854, 11.4882 | -0.335555 | 6557 |
| DeadTree_3 | 1/1 | 5802 | 3085 | 1: Bark_DeadTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 18.3133 นอก 0–1 | มี | 6.38757, 6.43006, 13.2804 | -0.335555 | 5802 |
| DeadTree_4 | 1/1 | 5702 | 3032 | 1: Bark_DeadTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 15.0297 นอก 0–1 | มี | 7.96094, 7.73244, 12.771 | -0.335555 | 5702 |
| DeadTree_5 | 1/1 | 5648 | 3005 | 1: Bark_DeadTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 18.1242 นอก 0–1 | มี | 8.35639, 8.41327, 16.4374 | -0.335555 | 5648 |
| Fern_1 | 1/1 | 288 | 234 | 1: Leaves | 1 / UVMap: 0.014465, 0.00592974 → 0.288543, 0.563093 ใน 0–1 | มี | 9.04619, 8.48742, 2.68878 | -0.24747 | 288 |
| Flower_3_Group | 1/1 | 755 | 549 | 2: Leaves, Flowers | 1 / UVMap: 0.0447483, 0.292569 → 0.713661, 0.959001 ใน 0–1 | มี | 1.48848, 1.59113, 2.05484 | -0.0345836 | 755 |
| Flower_3_Single | 1/1 | 285 | 213 | 2: Leaves, Flowers | 1 / UVMap: 0.0447483, 0.294333 → 0.70823, 0.959001 ใน 0–1 | มี | 0.90661, 0.877536, 2.06819 | -0.018327 | 285 |
| Flower_4_Group | 1/1 | 1690 | 1293 | 2: Leaves, Flowers | 1 / UVMap: 0.602513, 0.00214733 → 1.03098, 0.689525 นอก 0–1 | มี | 1.78053, 1.36753, 2.48677 | -0.0569976 | 1690 |
| Flower_4_Single | 1/1 | 642 | 499 | 2: Leaves, Flowers | 1 / UVMap: 0.602513, 0.00214733 → 1.03098, 0.689525 นอก 0–1 | มี | 1.07229, 0.772865, 2.41916 | -0.0304305 | 642 |
| Grass_Common_Short | 1/1 | 155 | 153 | 1: Grass | 1 / UVMap: 0.179834, 0.00953457 → 0.206064, 0.97679 ใน 0–1 | มี | 0.63887, 0.737265, 1.3341 | -0.0223852 | 155 |
| Grass_Common_Tall | 1/1 | 326 | 303 | 1: Grass | 1 / UVMap: 0.179524, 0.00631666 → 0.203498, 0.991665 ใน 0–1 | มี | 0.895089, 0.993112, 1.8727 | -0.0313623 | 326 |
| Grass_Wispy_Short | 1/1 | 494 | 434 | 1: Grass | 1 / UVMap: 0.0129266, 0.0205589 → 0.037308, 0.9773 ใน 0–1 | มี | 1.32219, 1.20974, 1.07185 | -0.0857501 | 494 |
| Grass_Wispy_Tall | 1/1 | 622 | 545 | 1: Grass | 1 / UVMap: 0.0209072, 0.0141175 → 0.0377595, 0.960642 ใน 0–1 | มี | 1.54007, 1.59372, 1.6718 | -0.0360518 | 622 |
| Mushroom_Common | 1/1 | 880 | 490 | 1: Mushrooms | 1 / UVMap: 0.234652, 0.596052 → 0.998047, 0.940566 ใน 0–1 | ไม่มี | 0.563701, 0.779113, 0.463481 | -0.0174709 | 880 |
| Mushroom_Laetiporus | 1/1 | 3216 | 1620 | 1: Mushrooms | 1 / UVMap: 0.00195312, 0.189174 → 0.965854, 0.91764 ใน 0–1 | ไม่มี | 1.36603, 1.10318, 0.766958 | -0.160225 | 3216 |
| Pebble_Round_1 | 1/1 | 136 | 70 | 1: PathRocks | 1 / Default: 0.00195312, 0.452476 → 0.865181, 0.886447 ใน 0–1 | ไม่มี | 0.500039, 0.367023, 0.0954765 | -0.00779794 | 136 |
| Pebble_Round_2 | 1/1 | 114 | 59 | 1: PathRocks | 1 / Default: 0.275373, 0.00195312 → 0.851118, 0.694678 ใน 0–1 | ไม่มี | 0.449477, 0.411059, 0.0942298 | -0.00298024 | 114 |
| Pebble_Round_3 | 1/1 | 128 | 66 | 1: PathRocks | 1 / Default: 0.00195312, 0.44588 → 0.313865, 0.855802 ใน 0–1 | ไม่มี | 0.449691, 0.48481, 0.0986224 | -0.00175304 | 128 |
| Pebble_Round_4 | 1/1 | 126 | 65 | 1: PathRocks | 1 / Default: 0.595136, 0.230325 → 0.890656, 0.872264 ใน 0–1 | ไม่มี | 0.406281, 0.452398, 0.0993986 | -0.0056319 | 126 |
| Pebble_Round_5 | 1/1 | 124 | 64 | 1: PathRocks | 1 / Default: 0.00195312, 0.263568 → 0.55129, 0.858453 ใน 0–1 | ไม่มี | 0.418593, 0.346258, 0.100827 | -0.00414587 | 124 |
| Pebble_Square_1 | 1/1 | 104 | 54 | 1: PathRocks | 1 / Default: 0.242934, 0.00195312 → 0.735859, 0.866396 ใน 0–1 | ไม่มี | 0.434637, 0.439643, 0.129931 | -0.00220223 | 104 |
| Pebble_Square_2 | 1/1 | 78 | 41 | 1: PathRocks | 1 / Default: 0.497817, 0.00195312 → 0.973927, 0.68268 ใน 0–1 | ไม่มี | 0.391096, 0.280254, 0.140444 | -0.00516429 | 78 |
| Pebble_Square_3 | 1/1 | 52 | 28 | 1: PathRocks | 1 / Default: 0.284642, 0.233741 → 0.587331, 0.98894 ใน 0–1 | ไม่มี | 0.373336, 0.318749, 0.158933 | -0.00811816 | 52 |
| Pebble_Square_4 | 1/1 | 48 | 26 | 1: PathRocks | 1 / Default: 0.127078, 0.259234 → 0.364138, 0.998047 ใน 0–1 | ไม่มี | 0.339943, 0.290826, 0.168291 | -0.0027763 | 48 |
| Pebble_Square_5 | 1/1 | 72 | 38 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.933851, 0.372852 ใน 0–1 | ไม่มี | 0.352032, 0.45044, 0.15216 | -0.00795696 | 72 |
| Pebble_Square_6 | 1/1 | 65 | 35 | 1: PathRocks | 1 / Default: 0.507085, 0.00195312 → 0.980635, 0.564686 ใน 0–1 | ไม่มี | 0.462029, 0.262922, 0.137775 | -0.0101462 | 65 |
| Petal_1 | 1/1 | 13 | 14 | 1: Flowers | 1 / UVMap: 0.543095, 0.534065 → 0.974483, 0.969841 ใน 0–1 | ไม่มี | 0.460239, 0.454962, 0.243673 | 1.18492e-06 | 13 |
| Petal_2 | 1/1 | 15 | 16 | 1: Flowers | 1 / UVMap: 0.0141248, 0.536311 → 0.461958, 0.988636 ใน 0–1 | ไม่มี | 0.673215, 0.631095, 0.236061 | 0 | 15 |
| Petal_3 | 1/1 | 15 | 16 | 1: Flowers | 1 / UVMap: 0.00606743, 0.0109016 → 0.44293, 0.431467 ใน 0–1 | ไม่มี | 0.619484, 0.606366, 0.189485 | 2.07683e-07 | 15 |
| Petal_4 | 1/1 | 30 | 25 | 1: Flowers | 1 / UVMap: 0.602513, 0.00214733 → 1.03098, 0.407427 นอก 0–1 | ไม่มี | 0.329093, 0.244452, 0.252056 | -1.3743e-07 | 30 |
| Petal_5 | 1/1 | 15 | 16 | 1: Flowers | 1 / UVMap: 0.320933, 0.292569 → 0.713661, 0.674298 ใน 0–1 | ไม่มี | 0.833963, 0.795213, 0.288772 | 0.00104375 | 15 |
| Pine_1 | 1/1 | 3947 | 2350 | 2: Bark_NormalTree, Leaves_Pine | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 9.28431 นอก 0–1 | มี | 4.9447, 4.5384, 7.31692 | -0.235089 | 3947 |
| Pine_2 | 1/1 | 3648 | 2188 | 2: Bark_NormalTree, Leaves_Pine | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 9.28431 นอก 0–1 | มี | 5.72808, 5.22121, 7.37624 | -0.235089 | 3648 |
| Pine_3 | 1/1 | 4964 | 2769 | 2: Bark_NormalTree, Leaves_Pine | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 9.28426 นอก 0–1 | มี | 3.61139, 3.9958, 7.3922 | -0.235089 | 4964 |
| Pine_4 | 1/1 | 3370 | 2228 | 2: Bark_NormalTree, Leaves_Pine | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 11.1205 นอก 0–1 | มี | 5.80202, 5.37085, 10.2364 | -0.235089 | 3370 |
| Pine_5 | 1/1 | 1646 | 1278 | 2: Bark_NormalTree, Leaves_Pine | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 10.7332 นอก 0–1 | มี | 6.42014, 6.222, 8.72381 | -0.235089 | 1646 |
| Plant_1 | 1/1 | 120 | 108 | 1: Leaves | 1 / UVMap: 0.220696, 0.552632 → 0.37008, 0.959001 ใน 0–1 | มี | 1.27339, 1.38603, 1.01357 | -0.035024 | 120 |
| Plant_1_Big | 1/1 | 360 | 324 | 1: Leaves | 1 / UVMap: 0.220696, 0.552632 → 0.37008, 0.959001 ใน 0–1 | มี | 2.89046, 3.12645, 3.75643 | -0.0560384 | 360 |
| Plant_7 | 1/1 | 48 | 54 | 1: Leaves | 1 / UVMap: 0.615812, 0.149454 → 0.742373, 0.295092 ใน 0–1 | ไม่มี | 1.04784, 0.962121, 0.249515 | 0.0791045 | 48 |
| Plant_7_Big | 1/1 | 112 | 126 | 1: Leaves | 1 / UVMap: 0.615812, 0.149454 → 0.742373, 0.295092 ใน 0–1 | ไม่มี | 1.31082, 1.36217, 0.253433 | 0.0503115 | 112 |
| Rock_Medium_1 | 1/1 | 342 | 173 | 1: Rocks | 1 / Default: 0.0733478, 0.467132 → 0.927642, 0.930241 ใน 0–1 | ไม่มี | 3.22515, 2.98914, 2.2598 | -0.271132 | 342 |
| Rock_Medium_2 | 1/1 | 244 | 124 | 1: Rocks | 1 / Default: 0.00195312, 0.00195312 → 0.844911, 0.941526 ใน 0–1 | ไม่มี | 3.04876, 2.47907, 1.89897 | -0.0508414 | 244 |
| Rock_Medium_3 | 1/1 | 522 | 263 | 1: Rocks | 1 / Default: 0.00195312, 0.0592309 → 0.755532, 0.994904 ใน 0–1 | ไม่มี | 3.42008, 3.47611, 2.31628 | -0.315644 | 522 |
| RockPath_Round_Small_1 | 1/1 | 998 | 515 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.890656, 0.886447 ใน 0–1 | ไม่มี | 1.05651, 1.47636, 0.112832 | -0.0088827 | 998 |
| RockPath_Round_Small_2 | 1/1 | 1126 | 581 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.865181, 0.886447 ใน 0–1 | ไม่มี | 1.13952, 1.35428, 0.104667 | -0.00779802 | 1126 |
| RockPath_Round_Small_3 | 1/1 | 1002 | 517 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.890656, 0.886447 ใน 0–1 | ไม่มี | 1.17903, 1.28999, 0.109273 | -0.00779805 | 1002 |
| RockPath_Round_Thin | 1/1 | 2254 | 1163 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.890656, 0.886447 ใน 0–1 | ไม่มี | 1.45735, 2.08921, 0.110337 | -0.00886218 | 2254 |
| RockPath_Round_Wide | 1/1 | 3500 | 1806 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.890656, 0.886447 ใน 0–1 | ไม่มี | 2.11061, 2.12904, 0.112832 | -0.00888264 | 3500 |
| RockPath_Square_Small_1 | 1/1 | 783 | 412 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.980635, 0.998047 ใน 0–1 | ไม่มี | 1.01888, 0.973852, 0.14987 | -0.00862282 | 783 |
| RockPath_Square_Small_2 | 1/1 | 559 | 294 | 1: PathRocks | 1 / Default: 0.242934, 0.00195312 → 0.980635, 0.866396 ใน 0–1 | ไม่มี | 0.992722, 0.966068, 0.149335 | -0.0132054 | 559 |
| RockPath_Square_Small_3 | 1/1 | 568 | 300 | 1: PathRocks | 1 / Default: 0.127078, 0.00195312 → 0.973927, 0.998047 ใน 0–1 | ไม่มี | 0.835861, 1.07629, 0.173633 | -0.00811822 | 568 |
| RockPath_Square_Thin | 1/1 | 1793 | 945 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.980635, 0.998047 ใน 0–1 | ไม่มี | 1.55988, 1.98694, 0.176348 | -0.0101462 | 1793 |
| RockPath_Square_Wide | 1/1 | 2256 | 1189 | 1: PathRocks | 1 / Default: 0.00195312, 0.00195312 → 0.980635, 0.998047 ใน 0–1 | ไม่มี | 2.05158, 1.98694, 0.176348 | -0.0101463 | 2256 |
| TwistedTree_1 | 1/1 | 9564 | 8495 | 2: Bark_TwistedTree, Leaves_TwistedTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 12.4107 นอก 0–1 | มี | 13.5158, 11.5494, 16.7255 | -0.201475 | 9564 |
| TwistedTree_2 | 1/1 | 9134 | 8257 | 2: Bark_TwistedTree, Leaves_TwistedTree | 1 / UVMap: 0.00024, -0.99854 → 1.99854, 15.4692 นอก 0–1 | มี | 10.5629, 9.20259, 18.9492 | -0.201475 | 9134 |
| TwistedTree_3 | 1/1 | 10089 | 9278 | 2: Bark_TwistedTree, Leaves_TwistedTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 12.5043 นอก 0–1 | มี | 11.3575, 11.5056, 16.0725 | -0.201475 | 10089 |
| TwistedTree_4 | 1/1 | 9600 | 9029 | 2: Bark_TwistedTree, Leaves_TwistedTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 15.2396 นอก 0–1 | มี | 10.3808, 11.2931, 18.7382 | -0.201475 | 9600 |
| TwistedTree_5 | 1/1 | 10104 | 9768 | 2: Bark_TwistedTree, Leaves_TwistedTree | 1 / UVMap: 0.00024, 0.00024 → 0.99976, 13.1952 นอก 0–1 | มี | 9.49471, 9.38703, 15.6622 | -0.201475 | 10104 |

## Topology, origin และ transform

| โมเดล | Non-manifold / boundary | Loose verts | Zero / near-zero faces | Custom normals | Origin ที่ฐาน / ΔZ ม. | Scale ก่อน apply | Rotation ก่อน apply (องศา) | Armature / animation / shape keys |
|---|---:|---:|---:|---|---|---|---|---|
| Bush_Common | 1800/1800 | 0 | 0/0 | มี | ไม่มี / -0.234695 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Bush_Common_Flowers | 2268/2268 | 0 | 0/0 | มี | ไม่มี / -0.234695 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Clover_1 | 135/135 | 0 | 0/0 | มี | ไม่มี / -0.0127922 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Clover_2 | 219/219 | 0 | 0/0 | มี | ไม่มี / -0.00235076 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| CommonTree_1 | 4029/4029 | 0 | 0/0 | มี | ไม่มี / -0.242772 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| CommonTree_2 | 2864/2864 | 0 | 0/0 | มี | ไม่มี / -0.242772 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| CommonTree_3 | 4075/4075 | 0 | 0/0 | มี | ไม่มี / -0.242772 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| CommonTree_4 | 1724/1724 | 0 | 0/0 | มี | ไม่มี / -0.242772 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| CommonTree_5 | 2702/2702 | 0 | 0/0 | มี | ไม่มี / -0.242772 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| DeadTree_1 | 295/295 | 0 | 0/0 | มี | ไม่มี / -0.335555 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| DeadTree_2 | 311/311 | 0 | 0/0 | มี | ไม่มี / -0.335555 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| DeadTree_3 | 286/286 | 0 | 0/0 | มี | ไม่มี / -0.335555 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| DeadTree_4 | 282/282 | 0 | 0/0 | มี | ไม่มี / -0.335555 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| DeadTree_5 | 280/280 | 0 | 0/0 | มี | ไม่มี / -0.335555 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Fern_1 | 162/162 | 0 | 0/0 | มี | ไม่มี / -0.24747 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Flower_3_Group | 299/299 | 0 | 0/0 | มี | ไม่มี / -0.0345836 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Flower_3_Single | 123/123 | 0 | 0/0 | มี | ไม่มี / -0.018327 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Flower_4_Group | 800/800 | 0 | 0/0 | มี | ไม่มี / -0.0569976 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Flower_4_Single | 318/318 | 0 | 0/0 | มี | ไม่มี / -0.0304305 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Grass_Common_Short | 133/133 | 0 | 0/0 | มี | ไม่มี / -0.0223852 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Grass_Common_Tall | 252/252 | 0 | 0/0 | มี | ไม่มี / -0.0313623 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Grass_Wispy_Short | 332/332 | 0 | 0/0 | มี | ไม่มี / -0.0857501 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Grass_Wispy_Tall | 416/416 | 0 | 0/0 | มี | ไม่มี / -0.0360518 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Mushroom_Common | 80/80 | 0 | 0/0 | มี | ไม่มี / -0.0174709 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Mushroom_Laetiporus | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.160225 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Round_1 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00779794 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Round_2 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00298024 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Round_3 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00175304 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Round_4 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.0056319 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Round_5 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00414587 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_1 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00220223 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_2 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00516429 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_3 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00811816 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_4 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.0027763 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_5 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00795696 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pebble_Square_6 | 3/3 | 0 | 0/0 | มี | ไม่มี / -0.0101462 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Petal_1 | 13/13 | 0 | 0/0 | มี | มี / 1.18492e-06 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Petal_2 | 15/15 | 0 | 0/0 | มี | มี / 0 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Petal_3 | 15/15 | 0 | 0/0 | มี | มี / 2.07683e-07 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Petal_4 | 18/18 | 0 | 0/0 | มี | มี / -1.3743e-07 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Petal_5 | 15/15 | 0 | 0/0 | มี | ไม่มี / 0.00104375 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pine_1 | 645/645 | 0 | 0/0 | มี | ไม่มี / -0.235089 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pine_2 | 628/628 | 0 | 0/0 | มี | ไม่มี / -0.235089 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pine_3 | 480/480 | 0 | 0/0 | มี | ไม่มี / -0.235089 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pine_4 | 930/930 | 0 | 0/0 | มี | ไม่มี / -0.235089 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Pine_5 | 802/802 | 0 | 0/0 | มี | ไม่มี / -0.235089 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Plant_1 | 84/84 | 0 | 0/0 | มี | ไม่มี / -0.035024 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Plant_1_Big | 252/252 | 0 | 0/0 | มี | ไม่มี / -0.0560384 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Plant_7 | 48/48 | 0 | 0/0 | มี | ไม่มี / 0.0791045 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Plant_7_Big | 112/112 | 0 | 0/0 | มี | ไม่มี / 0.0503115 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Rock_Medium_1 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.271132 | 1, 1, 1 | -1.61649e-05, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Rock_Medium_2 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.0508414 | 1, 1, 1 | -1.61649e-05, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| Rock_Medium_3 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.315644 | 1, 1, 1 | -1.61649e-05, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Round_Small_1 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.0088827 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Round_Small_2 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00779802 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Round_Small_3 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00779805 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Round_Thin | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00886218 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Round_Wide | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00888264 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Square_Small_1 | 3/3 | 0 | 0/0 | มี | ไม่มี / -0.00862282 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Square_Small_2 | 3/3 | 0 | 0/0 | มี | ไม่มี / -0.0132054 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Square_Small_3 | 0/0 | 0 | 0/0 | มี | ไม่มี / -0.00811822 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Square_Thin | 3/3 | 0 | 0/0 | มี | ไม่มี / -0.0101462 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| RockPath_Square_Wide | 6/6 | 0 | 0/0 | มี | ไม่มี / -0.0101463 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| TwistedTree_1 | 4990/4990 | 0 | 0/0 | มี | ไม่มี / -0.201475 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| TwistedTree_2 | 4958/4958 | 0 | 0/0 | มี | ไม่มี / -0.201475 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| TwistedTree_3 | 5687/5681 | 0 | 0/0 | มี | ไม่มี / -0.201475 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| TwistedTree_4 | 5678/5672 | 0 | 0/0 | มี | ไม่มี / -0.201475 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |
| TwistedTree_5 | 6328/6322 | 0 | 0/0 | มี | ไม่มี / -0.201475 | 1, 1, 1 | -9.33467e-06, 0, 0 | 0 / 0 objects, 0 actions / 0 |

## Material / texture

ค่า FBX เดิมอยู่ใน materials_original พร้อม node links; ค่าหลังผูกภาพอยู่ใน materials_rendered และ manual_texture_bindings การตั้งค่า surface_render_method ของ Blender เป็นผล importer ไม่ใช้ยืนยันว่า FBX ต้นฉบับเป็น clip/blend ตารางด้านล่างแสดง glTF alphaMode และ doubleSided โดยตรง MASK หมายถึง clip; alpha อ่านจาก baseColorTexture alpha

ภาพตรวจผูก texture จาก src/Textures ตาม URI ใน material ชื่อเดียวกันของ glTF และบันทึกทุกการผูกใน JSON รวม normal map และ alpha cutoff ของ MASK ในฉากชั่วคราวเท่านั้น ไม่เดาหน้าที่ *_BW ไม่แก้ FBX/glTF ไม่เชื่อม vertex color เพิ่มนอก node ของ FBX เดิม การแสดงสีจึงเป็นภาพ texture/material สำหรับตรวจ ไม่ยืนยันว่าเหมือน .blend ต้นฉบับ

| โมเดล | Material | Base color (ขนาด) | Normal (ขนาด) | Alpha | Double sided |
|---|---|---|---|---|---|
| Bush_Common | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| Bush_Common_Flowers | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| Bush_Common_Flowers | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Clover_1 | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Clover_2 | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| CommonTree_1 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| CommonTree_1 | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| CommonTree_2 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| CommonTree_2 | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| CommonTree_3 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| CommonTree_3 | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| CommonTree_4 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| CommonTree_4 | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| CommonTree_5 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| CommonTree_5 | Leaves_NormalTree | Leaves_NormalTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| DeadTree_1 | Bark_DeadTree | Bark_DeadTree.png (2048×2048) | Bark_DeadTree_Normal.png (2048×2048) | OPAQUE | มี |
| DeadTree_2 | Bark_DeadTree | Bark_DeadTree.png (2048×2048) | Bark_DeadTree_Normal.png (2048×2048) | OPAQUE | มี |
| DeadTree_3 | Bark_DeadTree | Bark_DeadTree.png (2048×2048) | Bark_DeadTree_Normal.png (2048×2048) | OPAQUE | มี |
| DeadTree_4 | Bark_DeadTree | Bark_DeadTree.png (2048×2048) | Bark_DeadTree_Normal.png (2048×2048) | OPAQUE | มี |
| DeadTree_5 | Bark_DeadTree | Bark_DeadTree.png (2048×2048) | Bark_DeadTree_Normal.png (2048×2048) | OPAQUE | มี |
| Fern_1 | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_3_Group | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_3_Group | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_3_Single | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_3_Single | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_4_Group | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_4_Group | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_4_Single | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Flower_4_Single | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Grass_Common_Short | Grass | Grass.png (512×512) | ไม่มี | OPAQUE | มี |
| Grass_Common_Tall | Grass | Grass.png (512×512) | ไม่มี | OPAQUE | มี |
| Grass_Wispy_Short | Grass | Grass.png (512×512) | ไม่มี | OPAQUE | มี |
| Grass_Wispy_Tall | Grass | Grass.png (512×512) | ไม่มี | OPAQUE | มี |
| Mushroom_Common | Mushrooms | Mushrooms.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Mushroom_Laetiporus | Mushrooms | Mushrooms.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Round_1 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Round_2 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Round_3 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Round_4 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Round_5 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_1 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_2 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_3 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_4 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_5 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Pebble_Square_6 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| Petal_1 | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Petal_2 | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Petal_3 | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Petal_4 | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Petal_5 | Flowers | Flowers.png (1008×981) | ไม่มี | MASK cutoff 0.2 | มี |
| Pine_1 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| Pine_1 | Leaves_Pine | Leaf_Pine_C.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Pine_2 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| Pine_2 | Leaves_Pine | Leaf_Pine_C.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Pine_3 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| Pine_3 | Leaves_Pine | Leaf_Pine_C.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Pine_4 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| Pine_4 | Leaves_Pine | Leaf_Pine_C.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Pine_5 | Bark_NormalTree | Bark_NormalTree.png (2048×2048) | Bark_NormalTree_Normal.png (2048×2048) | MASK cutoff 0.2 | มี |
| Pine_5 | Leaves_Pine | Leaf_Pine_C.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Plant_1 | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Plant_1_Big | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Plant_7 | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Plant_7_Big | Leaves | Leaves.png (2048×2048) | ไม่มี | MASK cutoff 0.2 | มี |
| Rock_Medium_1 | Rocks | Rocks_Diffuse.png (2048×2048) | ไม่มี | OPAQUE | มี |
| Rock_Medium_2 | Rocks | Rocks_Diffuse.png (2048×2048) | ไม่มี | OPAQUE | มี |
| Rock_Medium_3 | Rocks | Rocks_Diffuse.png (2048×2048) | ไม่มี | OPAQUE | มี |
| RockPath_Round_Small_1 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Round_Small_2 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Round_Small_3 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Round_Thin | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Round_Wide | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Square_Small_1 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Square_Small_2 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Square_Small_3 | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Square_Thin | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| RockPath_Square_Wide | PathRocks | PathRocks_Diffuse.png (1024×1024) | ไม่มี | OPAQUE | มี |
| TwistedTree_1 | Bark_TwistedTree | Bark_TwistedTree.png (2048×2048) | Bark_TwistedTree_Normal.png (2048×2048) | OPAQUE | มี |
| TwistedTree_1 | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| TwistedTree_2 | Bark_TwistedTree | Bark_TwistedTree.png (2048×2048) | Bark_TwistedTree_Normal.png (2048×2048) | OPAQUE | มี |
| TwistedTree_2 | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| TwistedTree_3 | Bark_TwistedTree | Bark_TwistedTree.png (2048×2048) | Bark_TwistedTree_Normal.png (2048×2048) | OPAQUE | มี |
| TwistedTree_3 | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| TwistedTree_4 | Bark_TwistedTree | Bark_TwistedTree.png (2048×2048) | Bark_TwistedTree_Normal.png (2048×2048) | OPAQUE | มี |
| TwistedTree_4 | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |
| TwistedTree_5 | Bark_TwistedTree | Bark_TwistedTree.png (2048×2048) | Bark_TwistedTree_Normal.png (2048×2048) | OPAQUE | มี |
| TwistedTree_5 | Leaves_TwistedTree | Leaves_TwistedTree_C.png (1024×1024) | ไม่มี | MASK cutoff 0.2 | มี |

### ภาพใน src/Textures

| ไฟล์ | ขนาด | มี alpha channel | การอ้างอิง glTF |
|---|---|---|---|
| Bark_DeadTree.png | 2048×2048 | มี | Bark_DeadTree:base_color |
| Bark_DeadTree_Normal.png | 2048×2048 | มี | Bark_DeadTree:normal |
| Bark_NormalTree.png | 2048×2048 | มี | Bark_NormalTree:base_color |
| Bark_NormalTree_Normal.png | 2048×2048 | มี | Bark_NormalTree:normal |
| Bark_TwistedTree.png | 2048×2048 | มี | Bark_TwistedTree:base_color |
| Bark_TwistedTree_Normal.png | 2048×2048 | มี | Bark_TwistedTree:normal |
| Flowers.png | 1008×981 | มี | Flowers:base_color |
| Grass.png | 512×512 | มี | Grass:base_color |
| Leaf_Pine.png | 2048×2048 | มี | ไม่พบการอ้างอิง |
| Leaf_Pine_C.png | 2048×2048 | มี | Leaves_Pine:base_color |
| Leaves.png | 2048×2048 | มี | Leaves:base_color |
| Leaves_GiantPine_C.png | 1024×1024 | มี | ไม่พบการอ้างอิง |
| Leaves_NormalTree.png | 1024×1024 | มี | ไม่พบการอ้างอิง |
| Leaves_NormalTree_C.png | 1024×1024 | มี | Leaves_NormalTree:base_color |
| Leaves_TwistedTree.png | 1024×1024 | มี | ไม่พบการอ้างอิง |
| Leaves_TwistedTree_C.png | 1024×1024 | มี | Leaves_TwistedTree:base_color |
| Mushrooms.png | 1024×1024 | ไม่มี | Mushrooms:base_color |
| PathRocks_Diffuse.png | 1024×1024 | ไม่มี | PathRocks:base_color |
| Rocks_Desert_Diffuse.png | 2048×2048 | ไม่มี | ไม่พบการอ้างอิง |
| Rocks_Diffuse.png | 2048×2048 | ไม่มี | Rocks:base_color |

### Material หลัง import FBX ก่อนผูกใหม่

ตารางนี้รวมทุก material แม้ slot อาจไม่ได้ถูกใช้โดย polygon; ชื่อภาพและสายเชื่อมเป็นสิ่งที่ importer สร้าง ไม่ยืนยัน node ต้นฉบับ .blend ขนาดภาพที่ unresolved ตอน import เป็น 0×0 ส่วนขนาดไฟล์จริงดูตารางภาพและ source_image_header ใน JSON

| โมเดล | Material | ภาพอ้างอิงเดิม | สายเชื่อม texture | Surface / blend จาก importer | Double sided |
|---|---|---|---|---|---|
| Bush_Common | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Bush_Common | Material | ไม่มี | ไม่มี | DITHERED / HASHED | มี |
| Bush_Common_Flowers | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Bush_Common_Flowers | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Clover_1 | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Clover_2 | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| CommonTree_1 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| CommonTree_1 | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| CommonTree_2 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| CommonTree_2 | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| CommonTree_3 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| CommonTree_3 | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| CommonTree_4 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| CommonTree_4 | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| CommonTree_5 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| CommonTree_5 | Leaves_NormalTree | Leaves_NormalTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| DeadTree_1 | Bark_DeadTree | Bark_DeadTree.png, Bark_DeadTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| DeadTree_2 | Bark_DeadTree | Bark_DeadTree.png, Bark_DeadTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| DeadTree_3 | Bark_DeadTree | Bark_DeadTree.png, Bark_DeadTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| DeadTree_4 | Bark_DeadTree | Bark_DeadTree.png, Bark_DeadTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| DeadTree_5 | Bark_DeadTree | Bark_DeadTree.png, Bark_DeadTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Fern_1 | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_3_Group | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_3_Group | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_3_Single | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_3_Single | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_4_Group | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_4_Group | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_4_Single | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Flower_4_Single | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Grass_Common_Short | Grass | Grass.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Grass_Common_Tall | Grass | Grass.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Grass_Wispy_Short | Grass | Grass.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Grass_Wispy_Tall | Grass | Grass.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Mushroom_Common | Mushrooms | Mushrooms.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Mushroom_Laetiporus | Mushrooms | Mushrooms.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Round_1 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Round_2 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Round_3 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Round_4 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Round_5 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_1 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_2 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_3 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_4 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_5 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pebble_Square_6 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Petal_1 | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Petal_2 | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Petal_3 | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Petal_4 | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Petal_5 | Flowers | Flowers.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pine_1 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Pine_1 | Leaves_Pine | Leaf_Pine_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pine_2 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Pine_2 | Leaves_Pine | Leaf_Pine_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pine_3 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Pine_3 | Leaves_Pine | Leaf_Pine_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pine_4 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Pine_4 | Leaves_Pine | Leaf_Pine_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Pine_5 | Bark_NormalTree | Bark_NormalTree.png, Bark_NormalTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| Pine_5 | Leaves_Pine | Leaf_Pine_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Plant_1 | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Plant_1_Big | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Plant_7 | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Plant_7_Big | Leaves | Leaves.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Rock_Medium_1 | Rocks | Rocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Rock_Medium_2 | Rocks | Rocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| Rock_Medium_3 | Rocks | Rocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Round_Small_1 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Round_Small_2 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Round_Small_3 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Round_Thin | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Round_Wide | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Square_Small_1 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Square_Small_2 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Square_Small_3 | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Square_Thin | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| RockPath_Square_Wide | PathRocks | PathRocks_Diffuse.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| TwistedTree_1 | Bark_TwistedTree | Bark_TwistedTree.png, Bark_TwistedTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| TwistedTree_1 | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| TwistedTree_2 | Bark_TwistedTree | Bark_TwistedTree.png, Bark_TwistedTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| TwistedTree_2 | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| TwistedTree_3 | Bark_TwistedTree | Bark_TwistedTree.png, Bark_TwistedTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| TwistedTree_3 | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| TwistedTree_4 | Bark_TwistedTree | Bark_TwistedTree.png, Bark_TwistedTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| TwistedTree_4 | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |
| TwistedTree_5 | Bark_TwistedTree | Bark_TwistedTree.png, Bark_TwistedTree_Normal.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color; TEX_IMAGE.Color → NORMAL_MAP.Color | DITHERED / HASHED | มี |
| TwistedTree_5 | Leaves_TwistedTree | Leaves_TwistedTree_C.png | TEX_IMAGE.Color → BSDF_PRINCIPLED.Alpha; TEX_IMAGE.Color → BSDF_PRINCIPLED.Base Color | DITHERED / HASHED | มี |

FBX UnitScaleFactor ที่อ่านได้: [1.0]
ภาพ reference และ material ที่ไม่มี texture เป็นสีคงที่ตาม importer ไม่ถือเป็น texture ขาดโดยอัตโนมัติ ค่า node Normal Map ที่ไม่มีภาพต้นทางไม่ถือว่ามี normal texture

## NOT TESTED

- ไม่เปิดไฟล์ .blend: node ต้นฉบับ, หน้าที่ภาพที่ไม่ถูกอ้างอิง และเจตนาผู้สร้างยังยืนยันไม่ได้
- ไม่ประเมินเข้าสไตล์ ไม่กำหนด triangle/texture budget ของเกม ไม่ทดสอบในเกมหรือ engine
- glTF ตรวจ accessor และ material JSON ไม่ได้ import/render glTF; ไม่เทียบตำแหน่ง vertex, UV, normals หรือภาพ pixel ต่อ pixel ระหว่างสอง format
- ไม่วัด FPS, GPU/CPU utilization, peak RAM/VRAM, mipmaps, LOD, collision, lightmap หรือคุณภาพ animation playback
- ไม่ตรวจ self-intersections, UV overlap/texel density, normal orientation ทั้งผิว หรือจำนวน pixel ที่โปร่งใส; alpha channel presence ไม่เท่ากับมี pixel โปร่งใส
- ไม่ยืนยัน FBX material source alpha mode จากค่าเริ่มต้นของ importer; ไม่อนุมานว่า boundary ของแผ่นใบไม้เป็น defect

## ไฟล์และการตรวจสอบ

`geometry.json` ข้อมูลดิบ, `thumbs/*.png` ภาพ 68 ชิ้น, `contact_sheet_01.png`–`contact_sheet_03.png`, `data/*.json`, `logs/*.log`, `runs.json`, `execution.json`, manifest SHA-256 ก่อน/หลัง และสคริปต์ทำซ้ำใน out/

ไม่มีการบันทึกงานของเจ้าของหรือใช้ generator/ตัวดึง asset ภายนอก การรัน headless ทุกครั้งสิ้นสุดก่อนเริ่มครั้งถัดไป ดูหลักฐาน exit code และ PID ใน runs.json / execution.json
