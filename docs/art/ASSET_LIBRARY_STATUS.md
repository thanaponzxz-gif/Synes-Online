# สถานะ Asset Library รายแพ็ก (ADR-018, เดิมเลข ADR-012 บน `art/env-polish`)

> **สถานะเอกสาร: APPROVED** (เจ้าของอนุมัติ ADR-018 (เดิม 012) 2026-11-25) · เป็นการจัดระดับตามนโยบาย ไม่ใช่การอนุมัติให้นำ asset ชิ้นใดเข้าเกม
> - ไฟล์นี้เป็นทะเบียนข้อความ ไม่มีไฟล์ asset ใน repo
> - zip และไฟล์แตกเก็บอยู่ในเครื่องเจ้าของ (`SYNES_ASSETS\ASSET_LIBRARY\`) นอก git

**ระดับสถานะ**

| ระดับ | ความหมาย |
|---|---|
| **T1 ใช้ทดลองได้** | ไม่เข้า build ที่เผยแพร่ (`main`, Pages หรือ build ที่แชร์ออกนอกทีม) แต่ทดลองแบบแยกได้ตามสิทธิ์ใน license ของแต่ละแพ็ก (ในเครื่อง, `exp/*` หรือ build ทดสอบที่ไม่เผยแพร่) · ไฟล์ดิบไม่ขึ้น repo สาธารณะ |
| **T2 เสนอใช้ในเกม** | ใช้ในเกมได้หลังทีม A ตรวจสไตล์ + QA อิสระ + เจ้าของ APPROVED ทีละชิ้น |
| **T3 รอตรวจสิทธิ์** | ข้อมูลที่มาหรือเงื่อนไขสิทธิ์ยังไม่ชัด ต้องตรวจก่อน **ไม่ถือว่าใช้ทดลองได้โดยอัตโนมัติ** · เก็บสำเนาไว้ในคลังได้ แต่ห้ามแตกไฟล์หรือนำไปใช้ · ตรวจแล้วจึงย้ายไป T1/T2/T4 |
| **T4 ห้ามใช้ในเกม** | |

ตรวจ license จากไฟล์ในแพ็กเมื่อ 2026-11-25 (ทีม B) SHA256 เป็นค่าของไฟล์ zip

## แพ็กที่ระบุผู้สร้างได้
| แพ็ก | ผู้สร้าง | License (หลักฐาน) | ZIP SHA256 | เนื้อหา | สถานะ | เงื่อนไข / เหตุผล |
|---|---|---|---|---|---|---|
| Character Animations 1.1 | KayKit (Kay Lousberg) | CC0 (`License.txt`) | `65882F31…BE20F` | ท่า Rig_Medium/Large + Mannequin | **retarget ท่า: T2** · **ไฟล์ดิบ: T4** (T1 ทดลอง) | retarget ได้เมื่อมี rig ของตัวละครต้นฉบับที่ตรวจได้ + ทีม A ตัดสินความรู้สึกของท่า · Mannequin และ GLB ดิบห้ามเป็นตัวละครในเกม |
| Universal Animation Library [Standard] | Quaternius | CC0 (`License.txt`) | `18FF1A72…85A3AC2` | ท่าทาง (Godot GLB / FBX) | **retarget ท่า: T2** · **ไฟล์ดิบ: T4** (T1) | โครงกระดูกต่างจาก KayKit ต้องทำ bone map |
| Adventurers Character Pack 2.0 | KayKit | CC0 (`License.txt`) | `ABE48F47…94DC479` | ตัวละคร 6 ตัว + อาวุธ/พร็อพ + ท่า Rig_Medium | **ตัวละคร: T4** (T1) · **อาวุธ/พร็อพทั่วไป: T2** | ตัวละครขัดตัวตน (PROJECT_SYNES ข้อ 1–2) · อาวุธห้ามแทน Chime Blade |
| Character Pack: Skeletons 1.1 | KayKit | CC0 (`License.txt`) | `21FBAD59…DD8A3D2` | ศัตรูโครงกระดูก 4 ตัว | **T4** (T1) | ศัตรูต้องเป็นต้นฉบับ |
| Forest Nature Pack 1.0 | KayKit | CC0 (`License.txt`) | `2EE83E63…6EA1FC8C` | environment | **T2** | ทีม A ตรวจสไตล์ |
| Dungeon Asset Pack 1.1 | KayKit | CC0 (`License.txt`) | `6ACB859D…8D93D6A1C` | environment ในอาคาร | **T2** | ทีม A ตรวจว่าเข้ากับโลก Synes หรือไม่ |
| Fantasy Weapons Bits 1.0 | KayKit | CC0 (`License.txt`) | `1017144F…1633CE2D2` | พร็อพอาวุธ | **T2** | เป็นพร็อพทั่วไป (เช่น ชั้นวางอาวุธ) ห้ามแทนอาวุธเอกลักษณ์ |
| RPG Tools Bits 1.0 | KayKit | CC0 (`License.txt`) | `A17C2A54…F89E9C7DD` | พร็อพเครื่องมือ | **T2** | ทีม A ตรวจสไตล์ |
| Nature Kit 2.1 | Kenney | CC0 (`License.txt`) | `FA7974A0…FD6FF8545`¹ | environment modular | **T2** | อยู่ใน lab R5 แล้ว (ทะเบียน `ENV_LICENSE_REGISTER_v02`) |
| Stylized Nature MegaKit [Standard] | Quaternius | CC0 (`License_Standard.txt`) | `298F6732…7E3D58C9` | environment | **T2** | ~~อยู่ใน pilot R5 (`839c9c0`)~~ **แก้ 2026-12-02 (AUD-1):** ไม่ได้อยู่ใน pilot R5 · `env_library_v01.glb` ของ `839c9c0` สร้างจากสคริปต์ procedural ทั้งหมด (`docs/qa/aud1-env-library-2026-12-02.md`) · ยังไม่มีชิ้นใดของชุดนี้ในเกม |
| Ultimate Stylized Nature (May 2022) | Quaternius | CC0 (`License.txt` · หัวไฟล์เขียนชื่อแพ็ก "Ultimate Platformer Pack" ไม่ตรง) | `A2E03D92…22A4CC` | environment (63 โมเดล: ต้นไม้ 35, พุ่ม 6, ดอก/พืช/หญ้า/กลีบ 17, หิน 5) | **T2** (ชั้นเดียวกับ MegaKit) | **เพิ่ม 2026-12-02:** เจ้าของดาวน์โหลดเอง · zip อยู่ที่ `C:/SYNES_ASSETS/` (414,149,018 B) · ไม่ซ้ำไฟล์กับชุดอื่น · 27 ชิ้นไม่มี glTF · ยังไม่มีชิ้นใดในเกม · ผลตรวจ `docs/night-2026-12-02/15-nature-packs-evaluation.md` · ทีม A ตรวจสไตล์ |
| Zap VFX for Godot 1.0.3 | Vefects | **EULA เฉพาะ ไม่ใช่ CC0** (`LICENSE.txt`) | `0F6A15DB…8E27F7A4E` | VFX Godot + สคริปต์ `.gd` + 5 wav | **T4** | EULA ห้ามแจกต่อในรูปที่แยกไฟล์ไปใช้ได้ แต่ repo และ build บนเว็บเป็นสาธารณะ · เป็น shader ของ Godot ไม่ใช่ Three.js |
| Sound FX Starter Pack Vol. 1 | Ovani Sound | **ยังไม่ยืนยัน** (มีแค่ PDF ลิงก์ terms) | `43FA5CAE…E6F14A3` | 288 wav | **T3** | ต้องอ่านเงื่อนไขที่ ovanisound.com ก่อน และยังไม่ใช้ทดลอง · แม้ผ่านแล้ว เสียงยังติดกฎ ADR-003/010 |

¹ ค่าตรงกับทะเบียน `ENV_LICENSE_REGISTER_v02.md` (branch `docs/env-cc0-adr011`)

## ไฟล์อื่นในเครื่องเจ้าของ
- **Hero 001 (Tripo, `622E4AC7…`)**
  - **ด้านสิทธิ์: T3** เพราะยังไม่ทราบว่าสร้างด้วยแผน Tripo แบบใด และแผนฟรีใช้เชิงพาณิชย์ไม่ได้ (TOOL_REGISTRY หมวด 3)
  - **ด้านคุณภาพ: FAIL** เพราะไม่มี armature และทั้งแผ่นอ้างอิงถูกแปลงเป็นโมเดลเดียว (`HERO_001_CHECK.md` ในเครื่อง)
  - ห้ามขึ้น repo สาธารณะ
  - การตรวจคุณภาพครั้งก่อนทำตามคำสั่งเจ้าของโดยตรง ไม่ได้อาศัยสถานะ T1
- **GLB อื่นที่ระบุที่มาไม่ได้ (7 ไฟล์, รวมไฟล์จาก Meshy AI และ grab3d): T3**
  - ไม่ใช้ทดลองจนกว่าจะตรวจที่มาและเงื่อนไขสิทธิ์
  - รายชื่อและ SHA256 อยู่ในรายงานในเครื่องเจ้าของ ไม่ใส่ใน repo สาธารณะ
- **plugin ของ Godot ใน Downloads:** ไม่เกี่ยวข้อง เพราะเอนจินคือ Three.js (ADR-001)

## retarget กับ การนำไฟล์ดิบเข้าเกม (แยกกัน)
| | retarget ท่า CC0 | นำไฟล์ดิบเข้าเกม |
|---|---|---|
| สิ่งที่ผู้เล่นเห็น | ตัวละครต้นฉบับของ Synes ขยับด้วยข้อมูลท่าที่ปรับแล้ว | โมเดลหรือท่าของผู้สร้างภายนอกตามเดิม |
| สถานะสูงสุด | T2 | ตัวละคร / ศัตรู / บอส = T4 · environment / พร็อพทั่วไป = T2 |
| ต้องมีก่อน | rig ของตัวละครต้นฉบับที่ตรวจได้ · ระบบ skeletal animation ใน `src/render/` (ทีม A ออกแบบก่อน) · ทีม A ตัดสินความรู้สึกของท่า · QA + perf · เจ้าของ APPROVED | ทีม A ตรวจสไตล์ · ปรับ palette/shading · QA + perf · เจ้าของ APPROVED |
| ไฟล์ใน repo สาธารณะ | เฉพาะผลที่ export แล้วและ APPROVED (`public/assets/`) | เฉพาะผลที่ปรับแล้วและ APPROVED · zip และไฟล์แตกห้ามขึ้น repo |
