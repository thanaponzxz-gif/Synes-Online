# USN-1 — Quaternius Ultimate Stylized Nature (May 2022)

รายงานข้อเท็จจริงจากไฟล์ใน `src/` เท่านั้น ไม่ประเมินการเข้าสไตล์และไม่ผลิต asset สำหรับเกม ผลทุกไฟล์อยู่ใน `out/`

## วิธีและขอบเขต

ใช้ **headless Blender 5.3.0** จาก Steam ที่ติดตั้งอยู่แล้ว เนื่องจาก Blender MCP `get_addon_status` และ `get_scene_info` ถูกบล็อกด้วยข้อความ `MCP tool call requires approval, but approval policy is never` ไม่ได้ส่งคำสั่งแก้ไข scene ไปยัง Blender ที่เจ้าของเปิดอยู่ ไม่พบ `C:/Program Files/Blender Foundation` จึงใช้ executable ที่พบจากโปรเซส Blender ของเจ้าของ

นำเข้า FBX ทีละโมเดลในโปรเซสใหม่ด้วย `-b --factory-startup -t 2 --python-exit-code 1 -P out/audit_model.py -- <name>` รอโปรเซสออกก่อนเริ่มไฟล์ถัดไป ไม่มีการบันทึก .blend หรือส่งออกโมเดล ใช้ EEVEE 384×384, 8 samples, 2 CPU render threads แสง Sun energy 2 มุมคงที่และ world เทากลางเหมือนกันทุกภาพ กล้อง orthographic ทิศ (1,-1,0.7) และปรับระยะกรอบให้เห็นโมเดลพร้อมกล่อง 0.45×0.30×1.70 ม. กล่องวางข้างโมเดลที่ระดับฐานเดียวกัน ภาพแต่ละช่องจึงมี framing ต่างกัน; ใช้กล่องอ้างอิงขนาด ไม่เทียบขนาดด้วย pixel ข้ามช่อง

จำนวน tris นับจาก `calc_loop_triangles` เทียบเท่าการ triangulate polygons; vertices นับตามข้อมูลนำเข้า ไม่ weld ขอบ non-manifold รวม boundary/open edges ของแผ่นใบไม้ ไม่ได้หมายความว่าเสียทุกเส้น UV “tile” หมายถึงมีค่าพ้น [0,1] เกิน tolerance 1e-6 ขนาดใช้ world-space vertices หลัง apply object scale ในข้อมูลชั่วคราว; หน่วย scene 1 Blender unit = 1 ม. ใช้ตัวแปลงหน่วย FBX ค่าเริ่มต้น ไม่มีการปรับขนาดให้ตรงค่าที่คาดเดา Origin ฐานใช้ tolerance 0.001 ม. Rotation เล็กระดับ floating point แสดงใน JSON และไม่ถูกตีความว่าเป็นปัญหา

ตรวจ FBX 63 โมเดล, glTF 36 โมเดล, texture ใน src/Textures 21 ไฟล์ ข้อมูลละเอียดต่อ object/material/UV layer อยู่ใน `geometry.json` และ `data/*.json`

## ข้อค้นพบที่วัดได้

- Tris มากที่สุดในชุด: NormalTree_1 8,520; NormalTree_2 8,084; BirchTree_2 7,660; NormalTree_3 7,096; BirchTree_3 6,818 ไม่มี triangle budget ของเกม จึงไม่จัดประเภทสูง/ต่ำ
- FBX/glTF triangles ตรงกัน 35 จาก 36 คู่; ตรวจด้วย accessor counts ของ glTF ไม่ได้นำเข้า glTF พร้อม FBX
- คู่ที่ triangles ไม่ตรง: BirchTree_1: FBX 4598, glTF 4596
- ไม่มี glTF 27 ชิ้น: NormalTree_1, NormalTree_2, NormalTree_3, NormalTree_4, NormalTree_5, PalmTree_1, PalmTree_2, PalmTree_3, PalmTree_4, PalmTree_5, Petals_1, Petals_2, Petals_3, Petals_4, PineTree_1, PineTree_2, PineTree_3, PineTree_4, PineTree_5, Plant_1, Plant_2, Plant_Flowers, Rock_1, Rock_2, Rock_3, Rock_4, Rock_5
- มีขอบ non-manifold 57 โมเดล; loose vertices รวม 4; หน้าพื้นที่ศูนย์รวม 0
- โมเดลที่มี loose vertices: Bush_Large: 1; Bush_Large_Flowers: 1; Bush_Small: 1; Bush_Small_Flowers: 1
- `Grass_Large.fbx` ไม่มี material slot และไม่มี UV ในต้นฉบับ ภาพ thumbnail ใช้ UV ที่มีอยู่ใน glTF ชื่อเดียวกัน จับคู่ทุก vertex ด้วย world position ≤1e-6 ม. และปฏิเสธกรณี UV กำกวม จากนั้นเพิ่ม material `Grass` และผูก `src/Textures/Grass.png` เฉพาะในข้อมูลชั่วคราวสำหรับภาพตรวจ รายงาน geometry ยังคงค่าเดิม 0 slots / 0 UV ไม่ได้ส่งออกหรือผลิต asset ใหม่
- มี UV พ้น 0–1 45 โมเดล; มี custom split normals 63 โมเดล
- FBX raw texture/video records รวม 0; material ที่ยังไม่มีภาพหลังผูกสำหรับเรนเดอร์ 0
- normal texture ที่พบใน src/Textures: BirchTree_Bark_Normal.png [2048, 2048]; MapleTree_Bark_Normal.png [2048, 2048]; NormalTree_Bark_Normal.png [2048, 2048]; PalmTree_Trunk_Normal.png [2048, 2048]; PineTree_Bark_Normal.png [2048, 2048]
- Alpha mode และ double-sided จาก glTF เป็นค่าที่เขียนใน glTF โดยตรง ส่วน FBX material settings หลัง import อาจเป็นค่าเริ่มต้นของ importer จึงไม่สรุปว่า source FBX ใช้ blend/clip ตามค่านั้น ดูตาราง material แยกด้านล่าง
- ภาพ contact sheet ผูก base color ด้วยชื่อ material ตรงกับชื่อ PNG (ข้อยกเว้นที่ระบุเอง: `Rock` → `Rocks.png` สำหรับหิน 5 ชิ้น), alpha ด้วย alpha channel ของ PNG และ normal ด้วย `<material>_Normal.png` เมื่อมี เป็นการประกอบ material สำหรับภาพตรวจเท่านั้น ไม่ใช่หลักฐานการผูกใน FBX; บันทึกทุกรายการใน `manual_texture_bindings` และไม่ใช้ไฟล์ BW โดยเดา

Object scale ก่อน apply ที่ต่างจาก 1 เกิน 1e-6: [('Flower_2', [0.75, 0.75, 0.75]), ('Flower_2_Clump', [0.75, 0.75, 0.75]), ('Flower_3_Clump', [0.75, 0.75, 0.75])]  
Rotation ก่อน apply ที่เกิน 0.001°: [('Bush', [125.02259660585143, 1.7954210617756093e-05, 53.99983074795765]), ('Bush_Flowers', [125.02259660585143, 1.7954210617756093e-05, 53.99983074795765]), ('Bush_Large', [-71.95838566096964, -157.14295453642708, 22.53186858123953]), ('Bush_Large_Flowers', [108.04161251779752, -22.857045349887372, 22.531863458597652]), ('Bush_Small', [-71.95838566096964, -157.14295453642708, 22.53186858123953]), ('Bush_Small_Flowers', [-71.95838566096964, -157.14295453642708, 22.53186858123953]), ('Petals_1', [-170.57616078465796, 25.01468674076877, 27.986782086397287]), ('Petals_2', [128.18114928563213, -6.0785648447801055, 62.47486607389287]), ('Petals_3', [135.34564889476033, -19.102913834859905, 60.901026564581855]), ('Petals_4', [19.78068716657861, -0.0, 0.0]), ('Plant_1', [19.597983021375352, 1.0023520623076018e-07, 15.518990633949155]), ('Plant_2', [7.07739249909573, -0.0, 0.0]), ('Plant_Flowers', [11.972315869677068, -0.0, 0.0])]  
ค่า FBX UnitScaleFactor ที่อ่านได้: [1.0]

## สรุป geometry ต่อโมเดล

ขนาดเรียง X/Y/Z เป็นเมตร; min Z เป็น world Z ก่อนเลื่อนจัดภาพ; ช่อง glTF = tris / ผลเทียบ

| โมเดล | Obj/Mesh | Tris | Verts | Slots / ชื่อ material | UV ชั้น / min → max | สี vertex | ขนาด X,Y,Z ม. | min Z ม. | glTF |
|---|---:|---:|---:|---|---|---|---|---:|---|
| BirchTree_1 | 1/1 | 4598 | 5264 | 2: BirchTree_Bark, BirchTree_Leaves | 1 / UVMap: 0.0000, -2.6801 → 4.5187, 3.6801 tile | ไม่มี | 2.7078, 1.9425, 5.4529 | -0.017749 | 4596 / **ไม่ตรง** |
| BirchTree_2 | 1/1 | 7660 | 7359 | 2: BirchTree_Bark, BirchTree_Leaves | 1 / UVMap: -1.3225, -5.3000 → 7.7807, 8.0070 tile | ไม่มี | 3.3466, 2.8128, 7.5705 | -0.030498 | 7660 / ตรง |
| BirchTree_3 | 1/1 | 6818 | 9731 | 2: BirchTree_Bark, BirchTree_Leaves | 2 / Default: 0.0000, -4.1942 → 3.0589, 4.9942 tile; UVMap: 0.0000, 0.0000 → 0.9999, 0.9999 0–1 | ไม่มี | 3.4328, 2.2671, 5.7542 | -0.008469 | 6818 / ตรง |
| BirchTree_4 | 1/1 | 3562 | 3528 | 2: BirchTree_Bark, BirchTree_Leaves | 1 / UVMap: -0.0000, -4.3000 → 2.9487, 5.6000 tile | ไม่มี | 2.7763, 1.8389, 4.2150 | -0.012602 | 3562 / ตรง |
| BirchTree_5 | 1/1 | 4520 | 4586 | 2: BirchTree_Bark, BirchTree_Leaves | 1 / UVMap: 0.0001, -3.5229 → 3.6922, 4.3229 tile | ไม่มี | 3.5817, 3.5148, 5.5224 | -0.014205 | 4520 / ตรง |
| Bush | 1/1 | 400 | 800 | 1: Bush_Leaves | 1 / UVMap: 0.0001, 0.0001 → 0.9999, 0.9999 0–1 | ไม่มี | 1.0941, 1.0481, 0.6916 | -0.076884 | 400 / ตรง |
| Bush_Flowers | 1/1 | 478 | 891 | 2: Bush_Leaves, Flowers | 1 / UVMap: -0.0106, 0.0001 → 0.9999, 0.9999 tile | ไม่มี | 1.0941, 1.1105, 0.7585 | -0.076884 | 478 / ตรง |
| Bush_Large | 1/1 | 276 | 553 | 2: Bush_Leaves, Flowers | 1 / UVMap: 0.0001, 0.0001 → 0.9999, 0.9999 0–1 | ไม่มี | 1.9032, 0.7238, 1.2192 | -0.179715 | 276 / ตรง |
| Bush_Large_Flowers | 1/1 | 402 | 700 | 2: Bush_Leaves, Flowers | 1 / UVMap: -0.0106, 0.0001 → 0.9999, 0.9999 tile | ไม่มี | 1.9299, 0.7617, 1.2577 | -0.179715 | 402 / ตรง |
| Bush_Small | 1/1 | 190 | 381 | 1: Bush_Leaves | 1 / UVMap: 0.0001, 0.0001 → 0.9999, 0.9999 0–1 | ไม่มี | 1.9032, 0.7238, 0.7784 | -0.245960 | 190 / ตรง |
| Bush_Small_Flowers | 1/1 | 274 | 479 | 2: Bush_Leaves, Flowers | 1 / UVMap: -0.0106, 0.0001 → 0.9999, 0.9999 tile | ไม่มี | 1.9257, 0.7617, 0.8168 | -0.245960 | 274 / ตรง |
| DeadTree_1 | 1/1 | 4792 | 2571 | 1: NormalTree_Bark | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 3.0924, 1.2954, 6.1956 | -0.009869 | 4792 / ตรง |
| DeadTree_10 | 1/1 | 3208 | 1729 | 1: MapleTree_Bark | 1 / UVMap: -1.5565, -4.1000 → 4.8439, 4.7000 tile | ไม่มี | 5.4608, 3.2449, 7.1257 | 0.000694 | 3208 / ตรง |
| DeadTree_2 | 1/1 | 5344 | 2872 | 1: NormalTree_Bark | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 3.4239, 1.4458, 6.1958 | -0.010010 | 5344 / ตรง |
| DeadTree_3 | 1/1 | 4928 | 2644 | 1: NormalTree_Bark | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 4.2188, 1.7016, 4.9579 | -0.010010 | 4928 / ตรง |
| DeadTree_4 | 1/1 | 3528 | 1889 | 1: NormalTree_Bark | 1 / UVMap: -0.9707, -3.6000 → 1.9570, 4.8000 tile | ไม่มี | 4.8495, 1.6693, 4.6105 | -0.009213 | 3528 / ตรง |
| DeadTree_5 | 1/1 | 1360 | 730 | 1: NormalTree_Bark | 1 / UVMap: -0.9707, -0.9776 → 1.9637, 1.9776 tile | ไม่มี | 1.4407, 1.5337, 2.6036 | -0.000405 | 1360 / ตรง |
| DeadTree_6 | 1/1 | 2984 | 1607 | 1: MapleTree_Bark | 1 / UVMap: -1.2452, -2.0000 → 4.6181, 4.3231 tile | ไม่มี | 5.4070, 3.2990, 6.4145 | 0.000694 | 2984 / ตรง |
| DeadTree_7 | 1/1 | 3504 | 1882 | 1: MapleTree_Bark | 1 / UVMap: -1.9140, -3.6000 → 2.9107, 4.5000 tile | ไม่มี | 6.1374, 5.0341, 6.3139 | 0.000693 | 3504 / ตรง |
| DeadTree_8 | 1/1 | 4944 | 2662 | 1: MapleTree_Bark | 1 / UVMap: -3.5673, -2.8000 → 5.4715, 4.8172 tile | ไม่มี | 8.1657, 4.8016, 6.2768 | 0.000695 | 4944 / ตรง |
| DeadTree_9 | 1/1 | 824 | 447 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -0.0223, -2.4000 → 2.1967, 3.2000 tile | ไม่มี | 2.0586, 0.7175, 3.3018 | -0.005347 | 824 / ตรง |
| Flower_1 | 1/1 | 162 | 161 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4146, 0.0122 → 0.7971, 1.0200 tile | ไม่มี | 0.2677, 0.2044, 0.4894 | -0.004440 | 162 / ตรง |
| Flower_1_Clump | 1/1 | 620 | 612 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4146, 0.0122 → 0.7971, 1.0200 tile | ไม่มี | 0.4711, 0.4352, 0.6713 | -0.004863 | 620 / ตรง |
| Flower_2 | 1/1 | 34 | 23 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4414, 0.1320 → 0.8026, 0.6151 0–1 | ไม่มี | 0.2390, 0.2473, 0.3613 | -0.007679 | 34 / ตรง |
| Flower_2_Clump | 1/1 | 136 | 92 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4414, 0.1320 → 0.8026, 0.6151 0–1 | ไม่มี | 0.4260, 0.3735, 0.4508 | 0.000891 | 136 / ตรง |
| Flower_3_Clump | 1/1 | 136 | 92 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4290, 0.1320 → 0.7902, 1.0148 tile | ไม่มี | 0.4260, 0.3735, 0.4508 | 0.000891 | 136 / ตรง |
| Flower_4_Clump | 1/1 | 136 | 92 | 2: Flowers, Bush_Leaves | 1 / UVMap: -0.0152, 0.1320 → 0.6100, 0.9930 tile | ไม่มี | 0.4260, 0.3735, 0.4508 | 0.000891 | 136 / ตรง |
| Flower_5_Clump | 1/1 | 136 | 92 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.0060, 0.1320 → 0.6100, 0.5851 0–1 | ไม่มี | 0.4260, 0.3735, 0.4508 | 0.000891 | 136 / ตรง |
| Grass_Large | 1/1 | 108 | 150 | 0:  | 0 /  | ไม่มี | 0.7085, 0.4980, 0.4851 | -0.002810 | 108 / ตรง |
| Grass_Large_Extruded | 1/1 | 516 | 300 | 1: Grass | 1 / UVMap: 0.0000, 0.0000 → 1.0000, 1.0000 0–1 | ไม่มี | 0.7447, 0.4973, 0.5089 | -0.003179 | 516 / ตรง |
| Grass_Small | 1/1 | 58 | 80 | 1: Grass | 1 / UVMap: 0.0182, 0.0010 → 1.0000, 1.0000 0–1 | ไม่มี | 0.4700, 0.2775, 0.3941 | -0.005486 | 58 / ตรง |
| MapleTree_1 | 1/1 | 3848 | 3335 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -1.2452, -2.0000 → 4.6181, 4.3231 tile | ไม่มี | 6.2291, 4.9038, 6.6442 | 0.000694 | 3848 / ตรง |
| MapleTree_2 | 1/1 | 4800 | 4474 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -1.9140, -3.6000 → 2.9107, 4.5000 tile | ไม่มี | 6.7008, 6.2439, 6.7138 | 0.000693 | 4800 / ตรง |
| MapleTree_3 | 1/1 | 6678 | 6130 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -3.5673, -2.8000 → 5.4715, 4.8172 tile | ไม่มี | 8.9796, 6.6134, 6.9867 | 0.000695 | 6678 / ตรง |
| MapleTree_4 | 1/1 | 1256 | 1311 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -0.0223, -2.4000 → 2.1967, 3.2000 tile | ไม่มี | 2.7700, 2.4349, 3.5945 | -0.005347 | 1256 / ตรง |
| MapleTree_5 | 1/1 | 4504 | 4321 | 2: MapleTree_Bark, MapleTree_Leaves | 1 / UVMap: -1.5565, -4.1000 → 4.8439, 4.7000 tile | ไม่มี | 7.0124, 5.0759, 7.2800 | 0.000694 | 4504 / ตรง |
| NormalTree_1 | 1/1 | 8520 | 10027 | 2: NormalTree_Bark, NormalTree_Leaves | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 4.0511, 2.7440, 6.8666 | -0.009869 | ไม่มี |
| NormalTree_2 | 1/1 | 8084 | 8352 | 2: NormalTree_Bark, NormalTree_Leaves | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 4.5542, 2.7859, 6.5553 | -0.010010 | ไม่มี |
| NormalTree_3 | 1/1 | 7096 | 6980 | 2: NormalTree_Bark, NormalTree_Leaves | 1 / UVMap: -0.9707, -4.3000 → 2.5555, 4.7136 tile | ไม่มี | 5.0391, 2.8796, 5.2810 | -0.010010 | ไม่มี |
| NormalTree_4 | 1/1 | 6338 | 7509 | 2: NormalTree_Bark, NormalTree_Leaves | 1 / UVMap: -0.9707, -3.6000 → 1.9570, 4.8000 tile | ไม่มี | 5.6729, 2.4011, 5.0962 | -0.009213 | ไม่มี |
| NormalTree_5 | 1/1 | 2182 | 2374 | 2: NormalTree_Bark, NormalTree_Leaves | 1 / UVMap: -0.9707, -0.9776 → 1.9637, 1.9776 tile | ไม่มี | 3.0971, 2.5665, 2.9801 | -0.000405 | ไม่มี |
| PalmTree_1 | 1/1 | 472 | 349 | 2: PalmTree_Trunk, PalmTree_Leaves | 1 / UVMap: 0.0037, -1.6690 → 0.9927, 2.5426 tile | ไม่มี | 5.0922, 4.9466, 5.1034 | 0.010456 | ไม่มี |
| PalmTree_2 | 1/1 | 368 | 270 | 2: PalmTree_Trunk, PalmTree_Leaves | 1 / UVMap: 0.0037, -1.2826 → 0.9927, 2.5138 tile | ไม่มี | 5.5835, 4.7693, 5.2800 | -0.040195 | ไม่มี |
| PalmTree_3 | 1/1 | 344 | 249 | 2: PalmTree_Trunk, PalmTree_Leaves | 1 / UVMap: 0.0037, -0.2932 → 0.9927, 1.9969 tile | ไม่มี | 4.4729, 4.2222, 4.6659 | -0.037438 | ไม่มี |
| PalmTree_4 | 1/1 | 472 | 349 | 2: PalmTree_Trunk, PalmTree_Leaves | 1 / UVMap: -0.2612, -1.1349 → 0.9967, 2.1068 tile | ไม่มี | 4.7472, 4.9523, 3.6498 | 0.010455 | ไม่มี |
| PalmTree_5 | 1/1 | 264 | 209 | 2: PalmTree_Trunk, PalmTree_Leaves | 1 / UVMap: 0.0037, -0.2932 → 0.9927, 0.9939 tile | ไม่มี | 3.4923, 3.6224, 1.7956 | -0.006913 | ไม่มี |
| Petals_1 | 1/1 | 90 | 105 | 2: Bush_Leaves, Flowers | 1 / UVMap: 0.4305, 0.6083 → 0.7971, 1.0200 tile | ไม่มี | 0.6381, 0.6698, 0.6267 | -0.277997 | ไม่มี |
| Petals_2 | 1/1 | 12 | 14 | 2: Bush_Leaves, Flowers | 1 / UVMap: 0.0012, 0.2371 → 0.4134, 0.5940 0–1 | ไม่มี | 0.6613, 0.5743, 0.2025 | -0.004884 | ไม่มี |
| Petals_3 | 1/1 | 6 | 7 | 2: Bush_Leaves, Flowers | 1 / UVMap: -0.0106, 0.6231 → 0.4016, 0.9800 tile | ไม่มี | 0.4714, 0.3830, 0.1801 | -0.004306 | ไม่มี |
| Petals_4 | 1/1 | 6 | 7 | 2: Bush_Leaves, Flowers | 1 / UVMap: 0.4305, 0.6083 → 0.7971, 1.0200 tile | ไม่มี | 0.4146, 0.3415, 0.1551 | -0.006551 | ไม่มี |
| PineTree_1 | 1/1 | 2128 | 1347 | 2: PineTree_Bark, PineTree_Leaves | 1 / UVMap: -0.0025, -4.2000 → 2.2568, 5.3000 tile | ไม่มี | 2.9772, 3.0336, 4.5023 | 0.002777 | ไม่มี |
| PineTree_2 | 1/1 | 2716 | 1832 | 2: PineTree_Bark, PineTree_Leaves | 1 / UVMap: -0.0000, -6.6000 → 2.5463, 7.7000 tile | ไม่มี | 3.2769, 2.9795, 6.9086 | 0.004261 | ไม่มี |
| PineTree_3 | 1/1 | 1998 | 1237 | 2: PineTree_Bark, PineTree_Leaves | 1 / UVMap: 0.0000, -3.4000 → 1.9052, 4.4000 tile | ไม่มี | 1.7632, 1.7494, 2.3470 | 0.001676 | ไม่มี |
| PineTree_4 | 1/1 | 2686 | 1766 | 2: PineTree_Bark, PineTree_Leaves | 1 / UVMap: -0.0000, -5.7000 → 2.2756, 6.7000 tile | ไม่มี | 4.8425, 3.2498, 4.4848 | -0.010056 | ไม่มี |
| PineTree_5 | 1/1 | 838 | 682 | 2: PineTree_Bark, PineTree_Leaves | 1 / UVMap: -0.0000, -2.7000 → 1.0000, 4.3000 tile | ไม่มี | 3.3081, 3.2860, 4.3013 | -0.000468 | ไม่มี |
| Plant_1 | 1/1 | 420 | 378 | 1: Flowers | 1 / UVMap: 0.0474, 0.0080 → 0.3602, 0.2260 0–1 | ไม่มี | 1.2416, 1.2006, 0.6862 | -0.115812 | ไม่มี |
| Plant_2 | 1/1 | 160 | 144 | 1: Flowers | 1 / UVMap: 0.4210, 0.0090 → 0.6761, 0.2141 0–1 | ไม่มี | 1.3962, 1.4664, 0.5520 | -0.098314 | ไม่มี |
| Plant_Flowers | 1/1 | 330 | 259 | 2: Flowers, Bush_Leaves | 1 / UVMap: 0.4210, 0.0090 → 0.8026, 0.6151 0–1 | ไม่มี | 1.4846, 1.5331, 1.1815 | -0.116163 | ไม่มี |
| Rock_1 | 1/1 | 228 | 116 | 1: Rock | 1 / UVMap: 0.1823, 0.3527 → 0.8001, 0.9288 0–1 | ไม่มี | 0.7107, 0.8874, 1.0825 | -0.105385 | ไม่มี |
| Rock_2 | 1/1 | 202 | 103 | 1: Rock | 1 / UVMap: 0.0020, 0.0020 → 0.5200, 0.7996 0–1 | ไม่มี | 1.0539, 1.0756, 1.1248 | -0.121405 | ไม่มี |
| Rock_3 | 1/1 | 712 | 364 | 1: Rock | 1 / UVMap: 0.0020, 0.0020 → 0.9946, 0.9980 0–1 | ไม่มี | 0.8436, 0.8972, 1.3131 | -0.125798 | ไม่มี |
| Rock_4 | 1/1 | 456 | 232 | 1: Rock | 1 / UVMap: 0.4022, 0.0020 → 0.8778, 0.8706 0–1 | ไม่มี | 0.8592, 0.8124, 2.1530 | -0.209600 | ไม่มี |
| Rock_5 | 1/1 | 632 | 322 | 1: Rock | 1 / UVMap: 0.0020, 0.0020 → 0.9756, 0.9395 0–1 | ไม่มี | 1.2907, 1.3173, 1.6946 | -0.101661 | ไม่มี |

## Topology, origin และข้อมูลเคลื่อนไหว

NM รวมขอบเปิด; zero = พื้นที่ polygon เท่ากับ 0 จริงหลัง apply scale; ค่าใกล้ศูนย์ ≤1e-12 ม² แยกอยู่ใน JSON

| โมเดล | NM / boundary | Loose verts | Zero faces | Custom normals | Origin ฐาน ≤1mm / delta Z ม. | Armature / animation objects / shape keys |
|---|---:|---:|---:|---|---|---|
| BirchTree_1 | 3980/3980 | 0 | 0 | มี | ไม่ / -0.017749 | 0/0/0 |
| BirchTree_2 | 4768/4768 | 0 | 0 | มี | ไม่ / -0.030498 | 0/0/0 |
| BirchTree_3 | 8460/8460 | 0 | 0 | มี | ไม่ / -0.008469 | 0/0/0 |
| BirchTree_4 | 2356/2356 | 0 | 0 | มี | ไม่ / -0.012602 | 0/0/0 |
| BirchTree_5 | 3136/3136 | 0 | 0 | มี | ไม่ / -0.014205 | 0/0/0 |
| Bush | 800/800 | 0 | 0 | มี | ไม่ / -0.076884 | 0/0/0 |
| Bush_Flowers | 878/878 | 0 | 0 | มี | ไม่ / -0.076884 | 0/0/0 |
| Bush_Large | 552/552 | 1 | 0 | มี | ไม่ / -0.179715 | 0/0/0 |
| Bush_Large_Flowers | 678/678 | 1 | 0 | มี | ไม่ / -0.179715 | 0/0/0 |
| Bush_Small | 380/380 | 1 | 0 | มี | ไม่ / -0.245960 | 0/0/0 |
| Bush_Small_Flowers | 464/464 | 1 | 0 | มี | ไม่ / -0.245960 | 0/0/0 |
| DeadTree_1 | 280/280 | 0 | 0 | มี | ไม่ / -0.009869 | 0/0/0 |
| DeadTree_10 | 200/200 | 0 | 0 | มี | ใช่ / 0.000694 | 0/0/0 |
| DeadTree_2 | 320/320 | 0 | 0 | มี | ไม่ / -0.010010 | 0/0/0 |
| DeadTree_3 | 288/288 | 0 | 0 | มี | ไม่ / -0.010010 | 0/0/0 |
| DeadTree_4 | 200/200 | 0 | 0 | มี | ไม่ / -0.009213 | 0/0/0 |
| DeadTree_5 | 80/80 | 0 | 0 | มี | ใช่ / -0.000405 | 0/0/0 |
| DeadTree_6 | 184/184 | 0 | 0 | มี | ใช่ / 0.000694 | 0/0/0 |
| DeadTree_7 | 208/208 | 0 | 0 | มี | ใช่ / 0.000693 | 0/0/0 |
| DeadTree_8 | 304/304 | 0 | 0 | มี | ใช่ / 0.000695 | 0/0/0 |
| DeadTree_9 | 56/56 | 0 | 0 | มี | ไม่ / -0.005347 | 0/0/0 |
| Flower_1 | 118/118 | 0 | 0 | มี | ไม่ / -0.004440 | 0/0/0 |
| Flower_1_Clump | 444/444 | 0 | 0 | มี | ไม่ / -0.004863 | 0/0/0 |
| Flower_2 | 6/6 | 0 | 0 | มี | ไม่ / -0.007679 | 0/0/0 |
| Flower_2_Clump | 24/24 | 0 | 0 | มี | ใช่ / 0.000891 | 0/0/0 |
| Flower_3_Clump | 24/24 | 0 | 0 | มี | ใช่ / 0.000891 | 0/0/0 |
| Flower_4_Clump | 24/24 | 0 | 0 | มี | ใช่ / 0.000891 | 0/0/0 |
| Flower_5_Clump | 24/24 | 0 | 0 | มี | ใช่ / 0.000891 | 0/0/0 |
| Grass_Large | 150/150 | 0 | 0 | มี | ไม่ / -0.002810 | 0/0/0 |
| Grass_Large_Extruded | 0/0 | 0 | 0 | มี | ไม่ / -0.003179 | 0/0/0 |
| Grass_Small | 80/80 | 0 | 0 | มี | ไม่ / -0.005486 | 0/0/0 |
| MapleTree_1 | 1912/1912 | 0 | 0 | มี | ใช่ / 0.000694 | 0/0/0 |
| MapleTree_2 | 2800/2800 | 0 | 0 | มี | ใช่ / 0.000693 | 0/0/0 |
| MapleTree_3 | 3772/3772 | 0 | 0 | มี | ใช่ / 0.000695 | 0/0/0 |
| MapleTree_4 | 920/920 | 0 | 0 | มี | ไม่ / -0.005347 | 0/0/0 |
| MapleTree_5 | 2792/2792 | 0 | 0 | มี | ใช่ / 0.000694 | 0/0/0 |
| NormalTree_1 | 7736/7736 | 0 | 0 | มี | ไม่ / -0.009869 | 0/0/0 |
| NormalTree_2 | 5800/5800 | 0 | 0 | มี | ไม่ / -0.010010 | 0/0/0 |
| NormalTree_3 | 4624/4624 | 0 | 0 | มี | ไม่ / -0.010010 | 0/0/0 |
| NormalTree_4 | 5820/5820 | 0 | 0 | มี | ไม่ / -0.009213 | 0/0/0 |
| NormalTree_5 | 1724/1724 | 0 | 0 | มี | ใช่ / -0.000405 | 0/0/0 |
| PalmTree_1 | 200/200 | 0 | 0 | มี | ไม่ / 0.010456 | 0/0/0 |
| PalmTree_2 | 152/152 | 0 | 0 | มี | ไม่ / -0.040195 | 0/0/0 |
| PalmTree_3 | 136/136 | 0 | 0 | มี | ไม่ / -0.037438 | 0/0/0 |
| PalmTree_4 | 200/200 | 0 | 0 | มี | ไม่ / 0.010455 | 0/0/0 |
| PalmTree_5 | 136/136 | 0 | 0 | มี | ไม่ / -0.006913 | 0/0/0 |
| Petals_1 | 90/90 | 0 | 0 | มี | ไม่ / -0.277997 | 0/0/0 |
| Petals_2 | 12/12 | 0 | 0 | มี | ไม่ / -0.004884 | 0/0/0 |
| Petals_3 | 6/6 | 0 | 0 | มี | ไม่ / -0.004306 | 0/0/0 |
| Petals_4 | 6/6 | 0 | 0 | มี | ไม่ / -0.006551 | 0/0/0 |
| PineTree_1 | 488/488 | 0 | 0 | มี | ไม่ / 0.002777 | 0/0/0 |
| PineTree_2 | 816/816 | 0 | 0 | มี | ไม่ / 0.004261 | 0/0/0 |
| PineTree_3 | 408/408 | 0 | 0 | มี | ไม่ / 0.001676 | 0/0/0 |
| PineTree_4 | 736/736 | 0 | 0 | มี | ไม่ / -0.010056 | 0/0/0 |
| PineTree_5 | 458/458 | 0 | 0 | มี | ใช่ / -0.000468 | 0/0/0 |
| Plant_1 | 294/294 | 0 | 0 | มี | ไม่ / -0.115812 | 0/0/0 |
| Plant_2 | 112/112 | 0 | 0 | มี | ไม่ / -0.098314 | 0/0/0 |
| Plant_Flowers | 142/142 | 0 | 0 | มี | ไม่ / -0.116163 | 0/0/0 |
| Rock_1 | 0/0 | 0 | 0 | มี | ไม่ / -0.105385 | 0/0/0 |
| Rock_2 | 0/0 | 0 | 0 | มี | ไม่ / -0.121405 | 0/0/0 |
| Rock_3 | 0/0 | 0 | 0 | มี | ไม่ / -0.125798 | 0/0/0 |
| Rock_4 | 0/0 | 0 | 0 | มี | ไม่ / -0.209600 | 0/0/0 |
| Rock_5 | 0/0 | 0 | 0 | มี | ไม่ / -0.101661 | 0/0/0 |

## Texture ใน src/Textures

| ไฟล์ | ขนาด pixel | Alpha channel | การใช้ที่เห็นใน glTF / FBX |
|---|---|---|---|
| BirchTree_Bark.png | 2048×2048 | มี | glTF: base_color (5); FBX: 0 |
| BirchTree_Bark_Normal.png | 2048×2048 | มี | glTF: normal (5); FBX: 0 |
| BirchTree_Leaves.png | 1024×1024 | มี | glTF: base_color (5); FBX: 0 |
| Bush_Leaves.png | 1024×1024 | มี | glTF: base_color (6); FBX: 0 |
| Flowers.png | 1024×1024 | มี | glTF: base_color (10); FBX: 0 |
| Grass.png | 1024×1024 | ไม่มี | glTF: base_color (3); FBX: 0 |
| Leaves_BW.png | 1000×1000 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| MapleTree_Bark.png | 2048×2048 | มี | glTF: base_color (10); FBX: 0 |
| MapleTree_Bark_Normal.png | 2048×2048 | มี | glTF: normal (10); FBX: 0 |
| MapleTree_Leaves.png | 1024×1024 | มี | glTF: base_color (5); FBX: 0 |
| MapleTree_Leaves_BW.png | 1024×1024 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| NormalTree_Bark.png | 2048×2048 | มี | glTF: base_color (5); FBX: 0 |
| NormalTree_Bark_Normal.png | 2048×2048 | มี | glTF: normal (5); FBX: 0 |
| NormalTree_Leaves.png | 1024×1024 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PalmTree_Leaves.png | 1024×1024 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PalmTree_Trunk.png | 2048×2048 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PalmTree_Trunk_Normal.png | 2048×2048 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PineTree_Bark.png | 2048×2048 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PineTree_Bark_Normal.png | 2048×2048 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| PineTree_Leaves.png | 1024×1024 | มี | glTF: ไม่พบ reference (0); FBX: 0 |
| Rocks.png | 2048×2048 | ไม่มี | glTF: ไม่พบ reference (0); FBX: 0 |

**ไฟล์ *_BW:** รายงานเฉพาะ reference ที่อ่านได้จาก FBX/glTF ในตารางข้างต้น ไม่สรุปว่าใช้เป็น mask, tint หรืออย่างอื่นจากชื่อไฟล์ ไม่มีการแตกหรืออ่าน Blends จึงตรวจ node ต้นฉบับใน .blend ไม่ได้ การมี alpha channel ไม่ยืนยันว่ามี pixel โปร่งใสจริง

## Material ที่เห็นหลังนำเข้า FBX และการผูกภาพสำหรับ thumbnail

รวมตามชื่อ material; รายการต้นฉบับและหลังผูกต่อแต่ละโมเดลเก็บแยกใน JSON ค่า DITHERED/HASHED คือค่าหลัง import ใน Blender 5.3 ไม่ใช่หลักฐาน alphaMode ต้นฉบับ FBX

| Material | โมเดลที่ใช้ | FBX หลัง import: alpha / double sided | ภาพที่ผูกเองสำหรับ render (role: ไฟล์ / ขนาด) |
|---|---:|---|---|
| BirchTree_Bark | 5 | DITHERED/HASHED / True | base_color: BirchTree_Bark.png / 2048×2048; alpha: BirchTree_Bark.png / 2048×2048; normal: BirchTree_Bark_Normal.png / 2048×2048 |
| BirchTree_Leaves | 5 | DITHERED/HASHED / True | base_color: BirchTree_Leaves.png / 1024×1024; alpha: BirchTree_Leaves.png / 1024×1024 |
| Bush_Leaves | 18 | DITHERED/HASHED / True | base_color: Bush_Leaves.png / 1024×1024; alpha: Bush_Leaves.png / 1024×1024 |
| Flowers | 18 | DITHERED/HASHED / True | base_color: Flowers.png / 1024×1024; alpha: Flowers.png / 1024×1024 |
| Grass | 2 | DITHERED/HASHED / True | base_color: Grass.png / 1024×1024 |
| MapleTree_Bark | 10 | DITHERED/HASHED / True | base_color: MapleTree_Bark.png / 2048×2048; alpha: MapleTree_Bark.png / 2048×2048; normal: MapleTree_Bark_Normal.png / 2048×2048 |
| MapleTree_Leaves | 6 | DITHERED/HASHED / True | base_color: MapleTree_Leaves.png / 1024×1024; alpha: MapleTree_Leaves.png / 1024×1024 |
| NormalTree_Bark | 10 | DITHERED/HASHED / True | base_color: NormalTree_Bark.png / 2048×2048; alpha: NormalTree_Bark.png / 2048×2048; normal: NormalTree_Bark_Normal.png / 2048×2048 |
| NormalTree_Leaves | 5 | DITHERED/HASHED / True | base_color: NormalTree_Leaves.png / 1024×1024; alpha: NormalTree_Leaves.png / 1024×1024 |
| PalmTree_Leaves | 5 | DITHERED/HASHED / True | base_color: PalmTree_Leaves.png / 1024×1024; alpha: PalmTree_Leaves.png / 1024×1024 |
| PalmTree_Trunk | 5 | DITHERED/HASHED / True | base_color: PalmTree_Trunk.png / 2048×2048; alpha: PalmTree_Trunk.png / 2048×2048; normal: PalmTree_Trunk_Normal.png / 2048×2048 |
| PineTree_Bark | 5 | DITHERED/HASHED / True | base_color: PineTree_Bark.png / 2048×2048; alpha: PineTree_Bark.png / 2048×2048; normal: PineTree_Bark_Normal.png / 2048×2048 |
| PineTree_Leaves | 5 | DITHERED/HASHED / True | base_color: PineTree_Leaves.png / 1024×1024; alpha: PineTree_Leaves.png / 1024×1024 |
| Rock | 5 | DITHERED/HASHED / True | base_color: Rocks.png / 2048×2048 |

## Material จาก glTF (ค่าต้นฉบับใน JSON glTF)

BLEND/MASK ใช้ alpha จากช่อง A ของ baseColorTexture; ค่า cutoff มีผลเฉพาะ MASK โดยค่า 0.5 ที่แสดงเมื่อไม่มี field คือค่า default ของ glTF ไม่ใช่ค่าที่เขียนในไฟล์

| Material | Alpha mode / cutoff | Double sided | Base color / normal |
|---|---|---|---|
| BirchTree_Bark | OPAQUE / 0.5 | True | base_color: BirchTree_Bark.jpg / [2048, 2048]; normal: BirchTree_Bark_Normal.png / [2048, 2048] |
| BirchTree_Leaves | BLEND / 0.5 | True | base_color: BirchTree_Leaves.png / [1024, 1024] |
| Bush_Leaves | BLEND / 0.5 | True | base_color: Bush_Leaves.png / [1024, 1024] |
| Flowers | BLEND / 0.5 | True | base_color: Flowers.png / [1024, 1024] |
| NormalTree_Bark | OPAQUE / 0.5 | True | base_color: NormalTree_Bark.jpg / [2048, 2048]; normal: NormalTree_Bark_Normal.png / [2048, 2048] |
| MapleTree_Bark | OPAQUE / 0.5 | True | base_color: MapleTree_Bark.jpg / [2048, 2048]; normal: MapleTree_Bark_Normal.png / [2048, 2048] |
| Grass | OPAQUE / 0.5 | True | base_color: Grass.png / [1024, 1024] |
| MapleTree_Leaves | BLEND / 0.5 | True | base_color: MapleTree_Leaves.png / [1024, 1024] |

## ผลและหลักฐาน

- `thumbs/<name>.png`: 63 ภาพ; `contact_sheet_01.png` และ `contact_sheet_02.png`: 8 คอลัมน์ ชื่อและ tris ใต้ภาพ
- `geometry.json`: ข้อมูลรวม; `data/*.json`: ผลดิบแต่ละโมเดล; `logs/*.log`: log จาก Blender
- `audit_model.py`, `run_audit.ps1`, `finalize.py`, `make_sheets.ps1`: ขั้นตอนทำซ้ำ โดยใช้เครื่องมือที่ติดตั้งอยู่แล้ว; PIL ไม่มี จึงใช้ System.Drawing ที่มีใน .NET ทำ contact sheet
- `source_manifest_before.json`, `source_manifest_after.json`: SHA-256 ทุกไฟล์ใน src ก่อน/หลังชุดตรวจ เพื่อยืนยันไม่เปลี่ยนต้นทาง
- `execution.json`, `runs.json`: เวลา wall clock และ exit code ที่วัดจริง ไม่ได้วัด peak RAM/VRAM, GPU time หรือ performance ในเกม

เวลาตั้งแต่เริ่มชุดตรวจจนจบการแก้ภาพทั้งหมด (รวม hash, overhead โปรเซส และช่วงตรวจผล): 447.301 วินาที; เริ่ม 2026-12-02T03:41:27.0292248+07:00; จบ 2026-12-02T03:48:54.3286165+07:00
ชุดตรวจ serial รอบแรก 260.595 วินาที; เรนเดอร์หินซ้ำ 15.925 วินาที; เรนเดอร์ Grass_Large ซ้ำ 3.174 วินาที
จำนวนไฟล์ src ที่เปลี่ยนจาก hash/ขนาด/path: 0; PID Blender ก่อน: [13740]; หลัง: [13740]; PID เพิ่มที่ยังค้าง: []

## NOT TESTED

- ความเข้ากับสไตล์ Synes Online (ให้ทีม A ตัดสิน), triangle/texture budget และผล performance ในเกม
- การทำงานใน game engine, collision, LOD, lightmap UV, animation playback และความถูกต้องของ rig/weights (รายงานการมีข้อมูลเท่านั้น)
- glTF ที่ไม่มีในชุด 27 ชิ้น; เปรียบเทียบคู่ที่มีเฉพาะจำนวน triangles ไม่ยืนยันตำแหน่ง vertex, winding, normals หรือ material เท่ากัน
- node ต้นฉบับใน .blend, จุดประสงค์ไฟล์ BW ที่ไม่มี reference และ alpha mode ต้นฉบับของ FBX ที่ไม่ได้เขียนไว้ในข้อมูลที่อ่านได้
- normal map convention/strength ว่าตรงกับผู้สร้างหรือ engine; thumbnail ใช้ชื่อไฟล์ตรงกันและ Normal Map node ค่าเริ่มต้น
- Self-intersections, overlapping UV/geometry, flipped normals, texel density และ pixel-by-pixel ตรวจคุณภาพ texture
- Peak RAM/VRAM และ benchmark การเรนเดอร์; samples ต่ำอาจเห็น noise/dither ในบริเวณโปร่งใส
