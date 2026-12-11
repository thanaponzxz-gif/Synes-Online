# DES-R001: มติทีม A ต่อ REQ-R001 (ระบบจากเกมอ้างอิงแนวเดียวกัน) · 2026-12-12

- **สถานะ:** 🟢 **DESIGN APPROVED FOR ROADMAP** (ทีม A, GPT-6.2)
  - **ไม่ใช่ Production Authorization**
  - ไม่เปลี่ยน Master Visual Reference 5 ภาพที่เจ้าของยืนยันแล้ว
- **อ้างอิง:** [REQ-R001](REQ-R001-genre-reference-features.md) · ชื่อเกมอ้างอิงและภาพเก็บในชุดส่วนตัว (ไม่อยู่ใน repo สาธารณะ)
- **ที่มาของเอกสาร:** PM บันทึกจากข้อความของทีม A ที่เจ้าของส่งเข้าแชต
  - ตัดส่วนวิเคราะห์คะแนนออก
  - คงมติทุกข้อไว้
- **ข้อจำกัดของทีม A เอง:** ทีม A ตรวจจากภาพและเอกสารใน ZIP เท่านั้น
  - ยังไม่ได้เล่นเกมอ้างอิง
  - ไม่ทราบเทคโนโลยีภายในของเกมนั้น
  - ไม่มีหลักฐานจำนวนผู้เล่นหรือรายได้

## Q1 HUD
- **Golden Scene:** Portrait, HP/SP, ชื่ออาชีพ, ชื่อแผนที่, Target HP, สกิล 3 ช่อง + ULT, ปุ่มหลบ, AUTO, ยา และตัวเลขดาเมจลอย
- **หลัง Gate:** Base EXP, Job EXP, Minimap, นาฬิกากลางวัน/กลางคืน, Combat Log แบบเต็ม, Quest Tracker, Party/Guild และ World Map
- PC กับ Mobile ใช้ layout คนละแบบแต่ใช้ข้อมูลชุดเดียวกัน
- ช่วงต้นแบบให้พื้นที่เล่นมากที่สุด ไม่ใส่ปุ่มจนเต็มจอ

## Q2 Progression
**อนุมัติเข้า roadmap**
- **ระบบ:** Base Level, Job Level, Attribute Points, Skill Points, Class Advancement และ Element Mastery
- **Primary stats:** STR, INT, AGI, VIT, DEX, LUK
- **Derived stats:** HP, SP, ATK, MATK, DEF, MDEF, HIT, FLEE, CRIT, ASPD
- **สูตร:** ให้ทำเป็น DES แยกหลัง Golden Scene Gate และต้องผ่าน combat-balance ก่อน
  - ทีม A แนบร่าง **Balance Draft v0.1** ไว้เป็นตัวอย่าง (ยังไม่ใช่ค่าที่อนุมัติ):
  ```text
  Max HP = Class Base HP + Base Level×10 + VIT×8      Max SP = Class Base SP + Base Level×3 + INT×4
  ATK = Weapon ATK + STR×2 + Base Level               MATK = Weapon MATK + INT×3 + Base Level
  DEF = Equipment DEF + VIT                           MDEF = Equipment MDEF + INT
  HIT = Base Level + DEX×2                            FLEE = Base Level + AGI×2
  CRIT basis points = min(4000, 500 + LUK×25)
  Attack Interval Ticks = max(12, floor(Base Attack Ticks × 100 / (100 + AGI)))
  ```
- **เงื่อนไขเทคนิค:**
  - ใช้ ruleset ใหม่และคง replay compatibility ของ Gen-1
  - EXP, Level, Stat Points, Item Drops และ Rewards ตัดสินที่ server (ADR-002)
  - ตัวเลขต้องคำนวณแบบ deterministic (ไม่มี float/trig/random ใน `shared/`)

## Q3 อุปกรณ์และแฟชั่น
- **อุปกรณ์ต่อสู้ 12 ช่อง:**
  1. Main Weapon
  2. Offhand
  3. Headgear
  4. Body Armor
  5. Legs
  6. Gloves
  7. Boots
  8. Cloak
  9. Necklace
  10. Ring 1
  11. Ring 2
  12. Charm
- **แฟชั่น:** แยกจากอุปกรณ์ต่อสู้เด็ดขาด **ไม่มีค่าสถานะต่อสู้** และรองรับในอนาคต:
  - Hair, Hair Color
  - Headgear, Mask, Costume, Cloak, Wings
  - Weapon Skin, Aura, Pet
- **Layered Character Sprite Research:** เป็น Technical Research Backlog ความสำคัญสูง ลำดับชั้นภาพจากหลังไปหน้า:
  1. Aura
  2. Cloak
  3. Base body
  4. Armor
  5. Hair / Headgear / Face
  6. Weapon
  7. Skill VFX

  หัวข้อที่ต้องศึกษา:
  - Base Body Sprite และ Layered Equipment
  - Z-order ที่เปลี่ยนตามทิศ (อาวุธและผ้าคลุมอาจสลับหน้า/หลัง)
  - Animation Synchronization และ Costume Override
  - Portrait Composition
  - Texture Atlas และ Memory Budget
  - Asset Production Automation
  - เทียบ Frame, Skeletal และ Pre-rendered จากโมเดลเดิม
- **ยังไม่ผลิตแฟชั่นจำนวนมาก** จนกว่าจะพิสูจน์ pipeline ได้

## Q4 Element Resonance (ชื่อชั่วคราว)
| ธาตุ | สีประจำ | ลักษณะ |
|---|---|---|
| Neutral | เงิน | พื้นฐาน |
| Fire | ส้มแดง | เผาไหม้ |
| Ice | ฟ้าขาว | ลดความเร็ว |
| Lightning | ม่วงน้ำเงิน | โจมตีรวดเร็ว |
| Nature | เขียว | ฟื้นฟู/ควบคุมพื้นที่ |
| Shadow | ม่วงดำ | คำสาป/ลดความสามารถ |
| Holy | ขาวทอง | ป้องกัน/สนับสนุน |
| Lumen | ฟ้าอมเขียว | พลังเฉพาะโลก Synes |

- ใน Golden Scene ทดลองแค่ Fire
- ตารางความได้เปรียบและสูตรดาเมจเต็มระบบทำหลัง Gate และต้องผ่าน Balance Review
- ร่างตัวคูณสำหรับระยะทดลอง: ได้เปรียบ 125% / ปกติ 100% / เสียเปรียบ 75% / ต้านทานสูง 50%

## Q5 Combat Feedback
- **ตัวเลข:**
  - ปกติ: สีขาว
  - Critical: สีทองขนาดใหญ่
  - เวท: ฟ้าอมม่วง
  - Heal: สีเขียว
- **ข้อความ:** MISS (ไม่แสดงตัวเลข), BLOCK, BREAK + สัญลักษณ์
- **เหตุการณ์:**
  - Base Level Up: แสงลูเมนพุ่งรอบตัว
  - Job Level Up: ตราอาชีพเรืองแสง
  - Rare Drop: เสาแสง + เสียงเฉพาะ
  - Boss Defeated: ตรารางวัล + ข้อความชัยชนะ
- **Hit Pause:** ใช้เฉพาะ presentation ไม่เปลี่ยน sim tick
- **Screen Shake:** ปรับระดับหรือปิดได้
- **เสียง:** แยกตามประเภทการโจมตี
- **กฎภาพ:** รักษา Reserved Visual Language (ADR-031) ข้อความ ตัวเลข และ VFX ต้องไม่บังสัญญาณอันตราย

## Q6 การควบคุม
| การทำงาน | PC | Mobile |
|---|---|---|
| เดิน | WASD / คลิกพื้น | Joystick / แตะพื้น |
| โจมตี | Space / คลิกเป้า | ปุ่มโจมตี |
| Skill 1–3 | Q / E / R | ปุ่ม Skill 1–3 |
| Ultimate | F | ปุ่ม ULT |
| Dodge | Shift | ปุ่มหลบ |
| ยา | 1–4 | ช่องไอเทม |
| Inventory / Character / Skills | I / C / K | ไอคอน |
| World Map / Party | M / P | ไอคอน |
| Auto | T | ปุ่ม AUTO |
| เมนู | ESC | ปุ่มเมนู |

ต้องรองรับการแตะบนมือถือควบคู่กัน ตรวจไม่ให้คีย์ชนกันหรือชนกับช่องพิมพ์แชต และในอนาคตให้ปรับคีย์เองได้

## Q7 เอกลักษณ์ของภาพ
- คงชื่อแนว **SYNES — Living Illustrated Fantasy** และภาพอ้างอิงหลัก 5 ภาพเดิม
- เกมอ้างอิงใน REQ-R001 ใช้เป็น Genre / Feature / UX reference เท่านั้น
- **ห้ามคัดลอก:**
  - ภาพกราฟิก, Sprite
  - silhouette มอนที่เป็นเอกลักษณ์
  - ชุดแฟชั่น
  - UI layout แบบ 1:1
  - ชื่อไอเทม, มอน และแผนที่
  - Key art, Logo
- **ภาษาภาพของ Synes:** Lumen (แสงที่มีเสียง), Prismatic Crystal + กรอบทองบาง, ซากอารยธรรมเวทมนตร์, มอนที่กลายพันธุ์จากพลังลูเมน, Anime Chibi 3 หัว, VFX แบบอนิเมะขนาดใหญ่
- **สีประจำเกม:** ฟ้าอมเขียว, กรมท่า, ทอง และม่วง
- **บรรยากาศ:** กลางวันสดใสผจญภัย กลางคืนพืชและผลึกเรืองแสง

## Roadmap ที่เพิ่ม (Approved Design Backlog ไม่ใช่คำสั่งเริ่มผลิต)
R0–R4 คงเดิม (R3 Golden Scene 16×16 ม. และ R4 Visual/Mobile Performance Gate เป็น Priority) หลังผ่าน Gate ให้พิจารณาตามลำดับ:

| เฟส | งาน |
|---|---|
| R5 | Layered Character Sprite |
| R6 | Equipment System |
| R7 | Base/Job Progression |
| R8 | Skill Tree + Class Advancement |
| R9 | Element Resonance |
| R10 | Loot + Monster Database |
| R11 | Cosmetic + Collection |
| R12 | World Map + Minimap |
| R13 | Town + NPC |
| R14 | Field Boss + Dungeon |
| R15 | Multiplayer Infrastructure |
| R16 | Party + Social |
| R17 | Closed Alpha |

ความเสี่ยงสูงสุดที่ทีม A ระบุ (รองจาก Renderer):
- **Layered Equipment Animation** ⭐⭐⭐⭐⭐
- ตัวละคร 8 ทิศ ⭐⭐⭐⭐
- Realtime Multiplayer ⭐⭐⭐⭐⭐ (ระยะยาว)

## AI HR และขอบเขต
- **HR:** ให้ตรวจความสามารถของ agent เดิมใน 8 ด้าน คือ 2D Character Production, Sprite Pipeline, Equipment Layering, Tilemap, 2D Animation, Progression Balance, Item Economy และ Mobile UX
  - ใช้ agent ที่มีอยู่ก่อน
  - สร้าง agent ใหม่ได้เฉพาะเมื่อมี capability gap จริง
- **Codex:** Sol Medium ศึกษาแบบ read-only ได้ ห้ามงานหนักหรือใช้ Astra โดยไม่มีเหตุผล
- **ห้าม:**
  - เปลี่ยน Master Visual Reference
  - แทรกงานจน REBORN-003 ล่าช้า
  - เริ่มผลิตระบบ MMORPG เต็มรูปแบบก่อน Gate
- Owner Approval Board และคำสั่งเรื่อง Backup, Hardware Safety, Commit, Push, Merge และ Deploy ใช้ตามเดิม

## บันทึกของ PM (ข้อเท็จจริงเรื่องการปฏิบัติ)
- **คำแนะนำโมเดลของ PM:** ทีม A แนะนำ "Claude Opus 5.5 · Effort Medium เพื่อประหยัดโควตา" แต่**นโยบายเจ้าของ (2026-12-10/11) ให้ Opus ทุกบทบาทใช้ xhigh และห้ามลด effort เอง**
  - PM คง xhigh ไว้จนกว่าเจ้าของจะสั่งใหม่
  - **เจ้าของตัดสิน 2026-12-12: "คง xhigh"**
- **R-phase กับ Task ID:** เลขเฟส R0–R17 คือ roadmap ส่วน "R3-A01, R3-P01, …" คือ Task ID ของคำสั่ง REBORN-003 สองชุดนี้ไม่เกี่ยวกัน
