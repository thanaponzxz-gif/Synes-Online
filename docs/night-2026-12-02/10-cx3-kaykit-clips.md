# N-10 · เตรียม CX-3 (ลดไฟล์ท่า KayKit) · รายงานวิเคราะห์ (อ่านอย่างเดียว)

> ผู้เขียน: Engineering Analyst (Claude) · 2026-12-02 · main = `093e39f` · **ไม่ได้ผลิตไฟล์ใดเลย** (ขนาดหลังลดทุกตัวเป็นประมาณการจากการจำลองใน memory ของสคริปต์ชั่วคราวใน scratchpad)
> วิธีอ่านข้อมูล: อ่าน JSON chunk ของ GLB ทั้ง 7 ไฟล์ด้วย node (ไม่ใช้แพ็กเกจ) · "keyframe" ในตาราง = ผลรวมจำนวนจุดเวลาของ sampler ทุก channel ของคลิป · "byte" = ขนาด accessor ของ input+output ของคลิป (ถ้า accessor ใช้ร่วมกับคลิปอื่นจะนับซ้ำในคอลัมน์นี้ ผลรวมต่อไฟล์ใช้ union จึงน้อยกว่าผลรวมแถวเล็กน้อย)

## 0. สรุปที่ PM ควรรู้ก่อน

1. **เป้า "ลด ≥40%" ทำไม่ได้ถ้าแค่ตัดคลิป** · ประมาณ −30.8% (6,031,972 → ~4,173,056 B) เพราะทุกไฟล์ฝังหุ่น Mannequin 6 mesh + skin ไว้ ~389 KB ต่อไฟล์ (รวม ~2.73 MB = 45% ของทั้งชุด) ซึ่งโค้ดไม่เคยใช้ (โค้ดอ่านแค่ `.animations`) · ถ้าตัด mesh/skin/material ด้วย (เก็บ node กระดูก 23 ตัวและ `Rig_Medium` ไว้) จะได้ ~1,392,760 B (**−76.9%**) · แม้ไม่ตัดคลิปเลย ตัดแค่ mesh ก็ได้ ~3,249,088 B (−46.1%)
2. P-CX-3 เดิมไม่ได้สั่งให้ตัด mesh → ต้องแก้ prompt (ข้อ 7) มิฉะนั้น Codex อาจส่งงานที่ลดได้ ~31% แล้วไม่ผ่านเกณฑ์
3. **เทสต์ที่มีไม่ครอบการหายของคลิป** · `tests/kaykitMoves.test.ts` ใช้ `AnimationClip` ปลอม ไม่อ่านไฟล์ GLB เลย (ข้อ 6) ดังนั้น `npm test` เขียวหลังแทนไฟล์ ไม่ได้แปลว่าปลอดภัย ต้องเพิ่มเทสต์ที่อ่านไฟล์จริง
4. คลิปที่โค้ดใช้จริง = **44 ชื่อ** (ตรงกับที่ P-CX-3 นับ) แต่ในนั้น 1 ชื่อ (`Death_B`) อยู่ใน `HOLD` เท่านั้น ไม่เคยถูกเล่น และอีก 2 ชื่อ (`Interact`, `Spawn_Ground`) เป็น fallback ที่ถูกบังด้วย `SHARED` เสมอเมื่อไฟล์ครบ → ตัดได้อีก 3 คลิปถ้าต้องการ (~74 KB) แต่แนะนำเก็บไว้ (ข้อ 4)
5. จำนวนคลิปจริง = **110** (ไม่ใช่ 109 ตาม `docs/ASSETS.md:14`, ไม่ใช่ 139 ตาม `docs/knowledge/TOOL_REGISTRY.md:48` ซึ่งนับชุดอื่น) · ชื่อไม่ซ้ำ 104 เพราะ `T-Pose` ซ้ำ 7 ไฟล์

## 1. ตารางไฟล์ท่า (`public/assets/models/kaykit/anim/`, 7 ไฟล์ รวม 6,031,972 B = 6.03 MB)

| ไฟล์ | ขนาด (B) | คลิป | JSON chunk (B) | BIN chunk (B) | animation ใน BIN (B) | mesh/skin ใน BIN (B, ประมาณ) | เก็บ | ตัด |
|---|---|---|---|---|---|---|---|---|
| Rig_Medium_CombatMelee | 999,416 | 22 | 322,864 | 676,524 | 286,456 | ~390,068 | 15 | 7 |
| Rig_Medium_CombatRanged | 1,014,852 | 20 | 301,912 | 712,912 | 322,844 | ~390,068 | 7 | 13 |
| Rig_Medium_General | 828,240 | 15 | 230,032 | 598,180 | 208,112 | ~390,068 | 11 | 4 |
| Rig_Medium_MovementAdvanced | 719,628 | 13 | 209,028 | 510,572 | 120,504 | ~390,068 | 5 | 8 |
| Rig_Medium_MovementBasic | 689,624 | 11 | 179,872 | 509,724 | 119,656 | ~390,068 | 2 | 9 |
| Rig_Medium_Simulation | 855,904 | 14 | 213,164 | 642,712 | 252,644 | ~390,068 | 1 | 13 |
| Rig_Medium_Special | 924,308 | 15 | 214,720 | 709,560 | 319,492 | ~390,068 | 3 | 12 |
| **รวม** | **6,031,972** | **110** | | | **1,629,708** | **~2.73 MB** | **44** | **66** |

(คอลัมน์ mesh/skin = BIN chunk − animation (union ของ accessor) ได้ 390,068 B เท่ากันทั้ง 7 ไฟล์ ซึ่งสอดคล้องกับที่ mesh เป็นชุดเดียวกัน · เรียกว่า "ประมาณ" เพราะรวมช่องว่างจัดแนวและ accessor ที่ไม่ใช่ animation ทั้งหมด)

ข้อเท็จจริงของโครงสร้าง (อ่านจากไฟล์): generator = Khronos glTF Blender I/O v1.7.33 · ไม่มี extension ใด · interpolation = LINEAR ทั้งหมด · path = translation/rotation/scale · ไม่มี sparse accessor, ไม่มี byteStride, buffer เดียวฝังใน GLB · ทุกไฟล์มี 30 node = 23 กระดูก (`root, hips, spine, chest, head, upperarm/lowerarm/wrist/hand/handslot x(l,r), upperleg/lowerleg/foot/toes x(l,r)`) + 6 node Mannequin (`Mannequin_ArmLeft/ArmRight/Body/Head/LegLeft/LegRight`, 848+848+1244+959+1389+1387 จุดยอด, 1 material, 1 skin 23 joint) + `Rig_Medium` (ราก scene) · ทุกคลิปมี channel 47–69 (23 กระดูก x 3 path = 69 สูงสุด) · ส่วนของ BIN ที่ไม่ใช่ animation ขนาดเท่ากันทุกไฟล์ แปลว่าเป็น mesh ชุดเดียวกันซ้ำ 7 ครั้ง

### รายคลิปทุกไฟล์ (วินาที / channel / keyframe / byte / สถานะ)

**Rig_Medium_CombatMelee.glb** · 999,416 B · 22 คลิป · ข้อมูล animation (union accessor) 286,456 B · เก็บ 15

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Melee_1H_Attack_Chop | 1.067 | 69 | 758 | 11,776 | เก็บ |
| Melee_1H_Attack_Jump_Chop | 1.333 | 69 | 996 | 15,428 | เก็บ |
| Melee_1H_Attack_Slice_Diagonal | 1 | 69 | 747 | 11,484 | เก็บ |
| Melee_1H_Attack_Slice_Horizontal | 1.367 | 69 | 898 | 14,016 | เก็บ |
| Melee_1H_Attack_Stab | 1.6 | 69 | 1078 | 16,520 | เก็บ |
| Melee_2H_Attack_Chop | 1.633 | 55 | 1214 | 18,608 | เก็บ |
| Melee_2H_Attack_Slice | 1.1 | 52 | 712 | 11,176 | เก็บ |
| Melee_2H_Attack_Spin | 2.4 | 55 | 1814 | 27,932 | เก็บ |
| Melee_2H_Attack_Spinning | 0.667 | 51 | 463 | 7,200 | เก็บ |
| Melee_2H_Attack_Stab | 1.6 | 53 | 1093 | 17,076 | เก็บ |
| Melee_2H_Idle | 1.067 | 53 | 633 | 9,904 | ตัด |
| Melee_Block | 1.067 | 69 | 820 | 12,396 | ตัด |
| Melee_Block_Attack | 1.067 | 69 | 789 | 12,024 | เก็บ |
| Melee_Block_Hit | 1.067 | 69 | 727 | 11,280 | ตัด |
| Melee_Blocking | 1.067 | 69 | 696 | 10,784 | ตัด |
| Melee_Dualwield_Attack_Chop | 1.267 | 69 | 952 | 14,288 | เก็บ |
| Melee_Dualwield_Attack_Slice | 1.167 | 52 | 818 | 12,872 | เก็บ |
| Melee_Dualwield_Attack_Stab | 1.6 | 54 | 1189 | 18,416 | เก็บ |
| Melee_Unarmed_Attack_Kick | 0.933 | 69 | 759 | 11,360 | เก็บ |
| Melee_Unarmed_Attack_Punch_A | 1.167 | 69 | 818 | 12,600 | ตัด |
| Melee_Unarmed_Idle | 1.067 | 69 | 634 | 9,792 | ตัด |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |

**Rig_Medium_CombatRanged.glb** · 1,014,852 B · 20 คลิป · ข้อมูล animation (union accessor) 322,844 B · เก็บ 7

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Ranged_1H_Aiming | 1.067 | 67 | 878 | 13,340 | ตัด |
| Ranged_1H_Reload | 1.167 | 68 | 850 | 13,120 | ตัด |
| Ranged_1H_Shoot | 1.067 | 67 | 878 | 13,340 | ตัด |
| Ranged_1H_Shooting | 1.6 | 56 | 911 | 14,328 | ตัด |
| Ranged_2H_Aiming | 1.6 | 69 | 1360 | 20,468 | ตัด |
| Ranged_2H_Reload | 1.6 | 60 | 637 | 9,912 | ตัด |
| Ranged_2H_Shoot | 1.067 | 69 | 944 | 14,132 | ตัด |
| Ranged_2H_Shooting | 1.067 | 61 | 773 | 11,832 | ตัด |
| Ranged_Bow_Aiming_Idle | 1.833 | 53 | 1294 | 19,832 | ตัด |
| Ranged_Bow_Draw | 1.333 | 68 | 1033 | 15,716 | เก็บ |
| Ranged_Bow_Draw_Up | 1.333 | 69 | 1035 | 15,740 | ตัด |
| Ranged_Bow_Idle | 1.567 | 69 | 966 | 14,736 | ตัด |
| Ranged_Bow_Release | 1.333 | 69 | 957 | 14,648 | เก็บ |
| Ranged_Bow_Release_Up | 1.367 | 69 | 978 | 14,976 | เก็บ |
| Ranged_Magic_Raise | 2.1 | 69 | 1502 | 23,184 | เก็บ |
| Ranged_Magic_Shoot | 0.933 | 69 | 705 | 10,712 | เก็บ |
| Ranged_Magic_Spellcasting | 0.667 | 53 | 391 | 6,032 | ตัด |
| Ranged_Magic_Spellcasting_Long | 2.533 | 69 | 1788 | 27,956 | เก็บ |
| Ranged_Magic_Summon | 4.3 | 53 | 3178 | 49,088 | เก็บ |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |

**Rig_Medium_General.glb** · 828,240 B · 15 คลิป · ข้อมูล animation (union accessor) 208,112 B · เก็บ 11

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Death_A | 0.8 | 69 | 690 | 10,412 | เก็บ |
| Death_A_Pose | 0 | 47 | 47 | 660 | ตัด |
| Death_B | 2.633 | 69 | 2088 | 31,808 | เก็บ (อ้างใน HOLD เท่านั้น) |
| Death_B_Pose | 0 | 47 | 47 | 660 | ตัด |
| Hit_A | 0.667 | 69 | 461 | 7,024 | เก็บ |
| Hit_B | 0.867 | 69 | 563 | 8,656 | ตัด |
| Idle_A | 1.067 | 69 | 789 | 12,272 | เก็บ |
| Idle_B | 2.133 | 69 | 1209 | 18,992 | เก็บ |
| Interact | 1.3 | 69 | 898 | 13,864 | เก็บ (fallback) |
| PickUp | 1.3 | 69 | 936 | 14,472 | เก็บ |
| Spawn_Air | 1.3 | 69 | 2114 | 29,216 | เก็บ |
| Spawn_Ground | 1.3 | 69 | 2076 | 28,760 | เก็บ (fallback) |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |
| Throw | 1.367 | 56 | 1072 | 16,264 | เก็บ |
| Use_Item | 1.6 | 69 | 937 | 14,640 | เก็บ |

**Rig_Medium_MovementAdvanced.glb** · 719,628 B · 13 คลิป · ข้อมูล animation (union accessor) 120,504 B · เก็บ 5

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Crawling | 1.067 | 69 | 913 | 13,760 | ตัด |
| Crouching | 1.067 | 69 | 758 | 11,528 | ตัด |
| Dodge_Backward | 0.4 | 69 | 369 | 5,420 | เก็บ |
| Dodge_Forward | 0.4 | 69 | 380 | 5,596 | เก็บ |
| Dodge_Left | 0.4 | 69 | 369 | 5,464 | เก็บ |
| Dodge_Right | 0.4 | 69 | 369 | 5,464 | เก็บ |
| Running_HoldingBow | 0.8 | 63 | 586 | 8,888 | เก็บ |
| Running_HoldingRifle | 0.8 | 69 | 667 | 9,952 | ตัด |
| Running_Strafe_Left | 0.8 | 69 | 713 | 10,688 | ตัด |
| Running_Strafe_Right | 0.8 | 69 | 713 | 10,688 | ตัด |
| Sneaking | 2.133 | 69 | 1398 | 21,512 | ตัด |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |
| Walking_Backwards | 1.067 | 69 | 758 | 11,404 | ตัด |

**Rig_Medium_MovementBasic.glb** · 689,624 B · 11 คลิป · ข้อมูล animation (union accessor) 119,656 B · เก็บ 2

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Jump_Full_Long | 2.333 | 69 | 1518 | 23,936 | ตัด |
| Jump_Full_Short | 1.167 | 69 | 784 | 12,192 | ตัด |
| Jump_Idle | 1.067 | 69 | 696 | 10,784 | ตัด |
| Jump_Land | 0.667 | 69 | 499 | 7,632 | ตัด |
| Jump_Start | 0.6 | 69 | 427 | 6,480 | ตัด |
| Running_A | 0.8 | 68 | 665 | 9,928 | เก็บ |
| Running_B | 0.8 | 69 | 713 | 10,688 | ตัด |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |
| Walking_A | 1.067 | 69 | 727 | 11,032 | เก็บ |
| Walking_B | 1.067 | 69 | 758 | 11,528 | ตัด |
| Walking_C | 1.6 | 65 | 976 | 14,920 | ตัด |

**Rig_Medium_Simulation.glb** · 855,904 B · 14 คลิป · ข้อมูล animation (union accessor) 252,644 B · เก็บ 1

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| Cheering | 1.667 | 69 | 1167 | 17,928 | เก็บ |
| Lie_Down | 3 | 69 | 2541 | 38,168 | ตัด |
| Lie_Idle | 2.667 | 56 | 1297 | 20,504 | ตัด |
| Lie_StandUp | 2.333 | 69 | 2001 | 30,008 | ตัด |
| Push_Ups | 1.033 | 69 | 708 | 10,976 | ตัด |
| Sit_Chair_Down | 0.8 | 69 | 667 | 10,136 | ตัด |
| Sit_Chair_Idle | 3.6 | 50 | 1170 | 18,948 | ตัด |
| Sit_Chair_StandUp | 0.8 | 69 | 667 | 10,136 | ตัด |
| Sit_Floor_Down | 1 | 69 | 834 | 12,528 | ตัด |
| Sit_Floor_Idle | 4 | 51 | 2006 | 31,888 | ตัด |
| Sit_Floor_StandUp | 1.133 | 52 | 929 | 14,120 | ตัด |
| Sit_Ups | 1.733 | 67 | 1052 | 16,488 | ตัด |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |
| Waving | 2.133 | 69 | 1272 | 20,000 | ตัด |

**Rig_Medium_Special.glb** · 924,308 B · 15 คลิป · ข้อมูล animation (union accessor) 319,492 B · เก็บ 3

| คลิป | วินาที | channel | keyframe | byte | สถานะ |
|---|---|---|---|---|---|
| EXPERIMENTAL_Medium_Transform | 1 | 69 | 1124 | 16,008 | ตัด |
| Skeletons_Awaken_Floor | 2.3 | 59 | 2090 | 31,264 | ตัด |
| Skeletons_Awaken_Floor_Long | 3.833 | 60 | 3426 | 51,344 | ตัด |
| Skeletons_Awaken_Standing | 1 | 57 | 810 | 12,356 | ตัด |
| Skeletons_Death | 2 | 55 | 1644 | 24,884 | เก็บ |
| Skeletons_Death_Pose | 0 | 47 | 47 | 660 | ตัด |
| Skeletons_Death_Resurrect | 2.7 | 56 | 2272 | 34,184 | ตัด |
| Skeletons_Idle | 4.267 | 51 | 2261 | 35,968 | เก็บ |
| Skeletons_Inactive_Floor_Pose | 0 | 50 | 50 | 696 | ตัด |
| Skeletons_Inactive_Standing_Pose | 0 | 56 | 56 | 768 | ตัด |
| Skeletons_Spawn_Ground | 3.567 | 69 | 3106 | 46,800 | ตัด |
| Skeletons_Taunt | 1.033 | 69 | 798 | 12,296 | ตัด |
| Skeletons_Taunt_Longer | 3 | 69 | 2274 | 34,964 | ตัด |
| Skeletons_Walking | 1.6 | 69 | 1078 | 16,520 | เก็บ |
| T-Pose | 0 | 69 | 69 | 924 | ตัด |

(คลิปความยาว 0 วินาที = ท่านิ่ง/pose เช่น `T-Pose`, `Death_A_Pose`, `Skeletons_*_Pose` ไม่มีโค้ดใดอ้างกลุ่มนี้)

## 2. คลิปที่โค้ดใช้จริง (44 ชื่อ) · ชื่อคลิป → file:line → ใครใช้ → โหลดเมื่อไร

**จุดอ้างอิงทั้งหมดอยู่ใน `src/exp/kaykit.ts`** (ค้นชื่อคลิปทุกรูปแบบใน `src tests tools shared server` พบเฉพาะไฟล์นี้ และ `tests/kaykitMoves.test.ts` ที่ใช้ชื่อในข้อมูลทดสอบปลอม) มี 5 ที่:
- `HERO_MAP` บรรทัด 35–41: 20 ชื่อ clip ของเซย์ริน → คลิป KayKit (เป็น fallback ของนักผจญภัยทุกตัวเมื่อ `KIT` ไม่มีท่านั้น)
- `SHARED` บรรทัด 57–60: potion / hit_add / respawn (ชนะ `HERO_MAP` ใน `toBlend` บรรทัด 325)
- `KIT` บรรทัด 61–105: ท่าของ 6 ตัว
- `SKELETON_CLIPS` บรรทัด 310 (ใช้ที่ `src/render/monlib.ts:14,56`)
- ชื่อฮาร์ดโค้ดอื่น: `HOLD` บรรทัด 131, `prepClips` บรรทัด 143, ฝูงเพื่อนร่วมทาง บรรทัด 443–446

**เวลาโหลด** (อ่านจาก `kayKitClips` บรรทัด 181–199 และ `src/main.ts`):
- **ไฟล์ฐาน 6 ไฟล์** (General, MovementBasic, MovementAdvanced, CombatMelee, Special, Simulation = 5,017,120 B) โหลดครั้งเดียวต่อหน้า ตอนเริ่ม ในโหมด dev / บิลด์ Seyrin สาธารณะที่ ruleset เป็น ninja เท่านั้น (`NINJA_OK`, `main.ts:35`) ผ่าน 2 ทางที่ไม่ขึ้นกับตัวละครที่เลือก: ฝูงเพื่อนร่วมทาง `withKayKitParty` (`main.ts:195`, ค่าเริ่ม 2 คน, ปิดด้วย `?party=0`) และมอนโครงกระดูกใน `loadMonlib` (`main.ts:235`, `monlib.ts:51`, ปิดด้วย `?kkmon=0` / `?monlib=0`) → แม้ผู้เล่นเป็นเซย์รินก็โหลดครบ 6 ไฟล์ (ไม่ lazy ต่อคลิป และไม่ lazy ต่อไฟล์)
- **`Rig_Medium_CombatRanged`** (1,014,852 B) lazy: โหลดเมื่อ `kayKitClips(true)` ซึ่งเรียกจาก `loadKayKitPlayer` เมื่อตัวที่เลือกอยู่ใน `RANGED` (Mage, Ranger, Rogue_Hooded; `kaykit.ts:107,366`) ทั้งตอนโหลดหน้า (จำค่า `synes.player`, `main.ts:175`) และตอนกดเลือก
- บิลด์ปกติที่ไม่ใช่ ninja: ไม่โหลดเลย แต่ `public/` ถูกคัดลอกเข้า `dist` ทุกบิลด์ (`dist/assets/models/kaykit` ตอนนี้ 10,207,230 B รวม adv/skel/gear) → การลดมีผลต่อขนาด dist / gh-pages ด้วย
- ถ้าไฟล์หาย: `catch {}` ข้ามเงียบ ๆ (`kaykit.ts:186,195`) และ `toBlend` ถอยไป `HERO_MAP` เมื่อคลิปไม่ครบ (บรรทัด 327) → **คลิปหายไม่มี error ให้เห็น** ภาพเพี้ยนเงียบ ๆ (ข้อ 5)

| คลิป | ไฟล์ | อ้างที่ (บรรทัด) | ตัวละคร / มอนที่ใช้ |
|---|---|---|---|
| Idle_A | General | 36 | นักผจญภัยทุกตัว (idle ผ่าน HERO_MAP) |
| Idle_B | General | 36, 445–446 | ทุกตัว (ready) + เพื่อนร่วมทางทุกคน (idle) |
| Walking_A | MovementBasic | 36, 443–446 | ทุกตัว (walk) + เพื่อนร่วมทาง |
| Running_A | MovementBasic | 36, 443–446 | ทุกตัว (run, Ranger ใช้ตัวอื่นแทน) + เพื่อนร่วมทาง |
| Running_HoldingBow | MovementAdvanced | 84 | Ranger (run) |
| Dodge_Forward / _Backward / _Left / _Right | MovementAdvanced | 38; `prepClips` 143 | ทุกตัว (ตัดการเคลื่อน hips ใน `prepClips`) |
| Hit_A | General | 40, 58 (SHARED hit_add), 310 | ทุกตัว + มอนโครงกระดูกทั้ง 4 (hit) |
| Death_A | General | 40 (down), 131 | ทุกตัว |
| Death_B | General | 131 เท่านั้น | **ไม่ถูกเล่น** (อยู่ใน HOLD แต่ไม่มี mapping) |
| Cheering | Simulation | 40 | ทุกตัว (victory) · เป็นคลิปเดียวที่ใช้จากไฟล์นี้ |
| Use_Item | General | 58 | ทุกตัว (potion) |
| Interact | General | 40 | fallback ของ potion เท่านั้น (SHARED ชนะเมื่อมี Use_Item) |
| Spawn_Air | General | 59 | ทุกตัว (respawn) |
| Spawn_Ground | General | 40 | fallback ของ respawn เท่านั้น |
| Throw | General | 39, 72, 94, 103 | fallback needle/storm ทุกตัว, Barbarian needle, Rogue needle, Rogue_Hooded ult |
| Melee_1H_Attack_Stab | CombatMelee | 39, 85, 92 | fallback shadow_thread; Ranger attack_02; Rogue attack_01 |
| Melee_1H_Attack_Chop | CombatMelee | 64, 70, 310 | Knight attack_03; Barbarian attack_01; **มอนโครงกระดูกทุกตัว (attack)** |
| Melee_1H_Attack_Jump_Chop | CombatMelee | 37, 65, 67, 71 | fallback attack_03; Knight storm/ult; Barbarian attack_03 |
| Melee_1H_Attack_Slice_Diagonal | CombatMelee | 37, 63, 67, 85, 99 | Knight, Ranger, Rogue_Hooded (attack_01) + fallback |
| Melee_1H_Attack_Slice_Horizontal | CombatMelee | 37, 63, 67, 70, 99 | Knight, Barbarian, Rogue_Hooded (attack_02) + fallback |
| Melee_2H_Attack_Chop | CombatMelee | 73, 78 | Barbarian knot; Mage attack_03 |
| Melee_2H_Attack_Slice | CombatMelee | 66, 77 | Knight knot; Mage attack_01 |
| Melee_2H_Attack_Spin | CombatMelee | 39, 72, 74, 95 | fallback knot; Barbarian storm/ult; Rogue knot |
| Melee_2H_Attack_Spinning | CombatMelee | 40, 74 | fallback ult; Barbarian ult (loop) |
| Melee_2H_Attack_Stab | CombatMelee | 77 | Mage attack_02 |
| Melee_Block_Attack | CombatMelee | 65 | Knight needle |
| Melee_Dualwield_Attack_Chop / _Slice / _Stab | CombatMelee | 92–96 | Rogue (attack_02/03, storm, ult) |
| Melee_Unarmed_Attack_Kick | CombatMelee | 100 | Rogue_Hooded attack_03 |
| PickUp | General | 101 | Rogue_Hooded storm |
| Ranged_Bow_Release | CombatRanged | 86–89, 101–102 | Ranger (attack_03, needle, knot, ult x3); Rogue_Hooded needle/knot |
| Ranged_Bow_Release_Up | CombatRanged | 87 | Ranger storm |
| Ranged_Bow_Draw | CombatRanged | 88 | Ranger knot |
| Ranged_Magic_Shoot | CombatRanged | 79, 80 | Mage needle, knot |
| Ranged_Magic_Summon | CombatRanged | 79 | Mage storm |
| Ranged_Magic_Raise | CombatRanged | 80 | Mage knot |
| Ranged_Magic_Spellcasting_Long | CombatRanged | 81 | Mage ult |
| Skeletons_Idle | Special | 310 | มอนโครงกระดูก x4 (idle) |
| Skeletons_Walking | Special | 310 | มอนโครงกระดูก x4 (walk) |
| Skeletons_Death | Special | 131, 310 | มอนโครงกระดูก x4 (death, ค้างท่าสุดท้าย) |

(นับแถวที่รวมหลายชื่อ: Dodge x4 และ Dualwield x3 รวมเป็น 44 ชื่อพอดี)

หมายเหตุสำคัญ: **คลิปของนักผจญภัยที่ไม่ใช่ ranged ต้องอยู่ในไฟล์ฐานเดิม** เพราะ CombatRanged โหลดแค่ 3 ตัว · เซย์รินเองไม่ใช้คลิป KayKit (ใช้ไฟล์ hero ของตัวเอง) · เพื่อนร่วมทางใช้แค่ 3 คลิป (Idle_B, Walking_A, Running_A) · ผู้เล่นที่เป็นนักเวท/นักธนู/ฮู้ดใช้ทั้งฐานและ ranged

## 3. คลิปที่ไม่ถูกใช้ (66 คลิป = 110 − 44 รวม `T-Pose` x7)

ไม่ถูกอ้างโดยโค้ดใดเลย (ตรวจจาก string literal ทุกที่ในข้อ 2):
- **CombatMelee (7):** Melee_2H_Idle, Melee_Block, Melee_Block_Hit, Melee_Blocking, Melee_Unarmed_Attack_Punch_A, Melee_Unarmed_Idle, T-Pose
- **CombatRanged (13):** Ranged_1H_Aiming / Reload / Shoot / Shooting, Ranged_2H_Aiming / Reload / Shoot / Shooting, Ranged_Bow_Aiming_Idle, Ranged_Bow_Draw_Up, Ranged_Bow_Idle, Ranged_Magic_Spellcasting, T-Pose
- **General (4):** Death_A_Pose, Death_B_Pose, Hit_B, T-Pose
- **MovementAdvanced (8):** Crawling, Crouching, Running_HoldingRifle, Running_Strafe_Left / Right, Sneaking, Walking_Backwards, T-Pose
- **MovementBasic (9):** Jump_Full_Long / Full_Short / Idle / Land / Start, Running_B, Walking_B, Walking_C, T-Pose
- **Simulation (13):** Lie_Down, Lie_Idle, Lie_StandUp, Push_Ups, Sit_Chair_Down / Idle / StandUp, Sit_Floor_Down / Idle / StandUp, Sit_Ups, Waving, T-Pose
- **Special (12):** EXPERIMENTAL_Medium_Transform, Skeletons_Awaken_Floor / _Floor_Long / _Standing, Skeletons_Death_Resurrect, Skeletons_Death_Pose, Skeletons_Inactive_Floor_Pose, Skeletons_Inactive_Standing_Pose, Skeletons_Spawn_Ground, Skeletons_Taunt, Skeletons_Taunt_Longer, T-Pose

คลิปที่ "อ้างแต่ไม่ถูกเล่นจริง หรือเป็นแค่ fallback" (นับอยู่ใน 44): Death_B, Interact, Spawn_Ground

## 4. แผนลดขนาด

**หลักการ:**
1. เก็บทั้ง 44 ชื่อ ในไฟล์เดิมของตัวเอง ไม่ย้ายคลิปข้ามไฟล์ (เพื่อไม่ต้องแก้ `ANIM_FILES` / `RANGED_FILE` ที่ `kaykit.ts:21,139` และคงการแบ่ง lazy)
2. byte ของ accessor ทุกคลิปที่เก็บต้องเท่าเดิมทุกไบต์ (ไม่ resample ไม่ลดคีย์)
3. ตัด mesh Mannequin ทั้ง 6 + skin + material ออก **ต้องให้ PM/ทีม A อนุมัติ** เพราะ prompt เดิมไม่ได้ระบุ แต่ไม่กระทบสิ่งที่ผู้เล่นเห็น (ไม่มีโค้ดอ่าน `.scene` ของไฟล์ท่า: `kaykit.ts:185,194` อ่านแค่ `.animations`)
4. เก็บ node ทั้ง 23 กระดูก + `Rig_Medium` พร้อมชื่อ / ลำดับชั้น / TRS เดิม เพราะ track ผูกกับชื่อ node (เช่น regex `^hips\.position$` ที่ `kaykit.ts:146`, `LOWER_TRACK` / `ADD_TRACK` ที่ 243–244)

**ประมาณการ** (จำลองการ repack GLB ด้วย node ใน memory: ตัด animation / accessor / bufferView ที่ไม่ใช้ คงไบต์ที่เหลือ จัดแนว 4 ไบต์ เขียน JSON แบบ compact · ตรวจความแม่นยำของวิธีโดยจำลอง "ไม่ตัดอะไร" ได้ 999,376 เทียบจริง 999,416 คือคลาดเคลื่อน 40 B ต่อไฟล์ จากช่องว่างท้าย JSON):

| ไฟล์ | ก่อน (B) | A: ตัดคลิปอย่างเดียว (B) | ลด | B: ตัดคลิป + mesh/skin (B) | ลด |
|---|---|---|---|---|---|
| CombatMelee | 999,416 | ~828,940 | −17.1% | ~431,516 | −56.8% |
| CombatRanged | 1,014,852 | ~662,564 | −34.7% | ~265,288 | −73.9% |
| General | 828,240 | ~765,780 | −7.5% | ~368,436 | −55.5% |
| MovementAdvanced | 719,628 | ~507,612 | −29.5% | ~110,160 | −84.7% |
| MovementBasic | 689,624 | ~453,700 | −34.2% | ~56,664 | −91.8% |
| Simulation | 855,904 | ~435,512 | −49.1% | ~38,692 | −95.5% |
| Special | 924,308 | ~518,948 | −43.9% | ~122,004 | −86.8% |
| **รวม** | **6,031,972** | **~4,173,056** | **−30.8% (ไม่ผ่านเกณฑ์ 40%)** | **~1,392,760** | **−76.9% (ผ่าน)** |

- ถ้าไม่ตัดคลิปเลย ตัดแค่ mesh/skin: ~3,249,088 B (−46.1%) → **ตัว mesh คือสิ่งที่ทำให้ผ่านเกณฑ์** ไม่ใช่การตัดคลิป
- เกณฑ์ ≥40% ⇔ ขนาดรวม ≤ 3,619,183 B (= 60% ของ 6,031,972)
- ที่ผู้เล่นโหลดตอนเริ่ม (ประมาณ): ไฟล์ฐาน 6 ไฟล์ 5,017,120 B → A ~3,510,492 B / B ~1,127,472 B · ranged 1,014,852 → ~265,288 B (แบบ B)
- ทางเลือกเพิ่ม: ตัด Death_B + Interact + Spawn_Ground อีก ~74 KB (31,808 + 13,864 + 28,760 B จากตารางรายคลิป) → ไม่แนะนำ เพราะเกณฑ์รับงานคือ "คลิปที่โค้ดใช้ครบ" และ `HERO_MAP` เป็นสัญญา fallback ของ `toBlend` (ประหยัดแค่ ~1.2% ของ 6.03 MB)
- ยังไม่ได้ประมาณ: ขนาดหลัง gzip/br บน GitHub Pages (ไม่ทราบว่า host บีบ `.glb` หรือไม่) · JSON ที่เหลือใน B ยังใหญ่ (เช่น CombatMelee ~212 KB) เพราะต้องมี channel/sampler/accessor 69 ชุดต่อคลิป เป็นต้นทุนของคลิปที่เก็บ ลดไม่ได้ถ้าไม่ resample ซึ่งถูกห้ามในรอบนี้

**วิธีผลิตที่แนะนำ (ให้ Codex):** repack ระดับไบต์ด้วย node (ตามวิธีจำลอง) แทนการนำเข้า/ส่งออกด้วย Blender เพราะ Blender glTF exporter อาจ bake/ลด/เรียงคีย์ใหม่ (ค่าเริ่ม optimize animation size / sampling) ทำให้ keyframe ไม่เท่าเดิมทุกค่า ขัดเกณฑ์ข้อ 3 ของ prompt เดิม · Blender ใช้ได้เฉพาะดูผล

## 5. ความเสี่ยง

| ความเสี่ยง | รายละเอียด | ลดอย่างไร |
|---|---|---|
| ชื่อคลิปหาย → ภาพเพี้ยนเงียบ | `kayKitClips` ไม่ error เมื่อคลิป/ไฟล์หาย; `toBlend` (บรรทัด 327) ถอยไป `HERO_MAP`/ท่าเซย์ริน; `KKPuppet.act` คืน `null` แล้วข้าม (บรรทัด 275) | เทสต์ที่อ่านไฟล์จริง (ข้อ 6) |
| ย้ายคลิปข้ามไฟล์ | ฐาน 6 ไฟล์กับ ranged โหลดแยกกัน: ถ้าคลิปของฐาน (เช่น `Throw`, `Running_HoldingBow`) ไปอยู่ใน ranged มอน/เพื่อนร่วมทางจะไม่เห็น | ห้ามย้ายไฟล์; เทสต์ตรวจ "คลิปฐานต้องอยู่ในฐาน" |
| ชื่อซ้ำ | `if (!out.has(c.name))` เก็บตัวแรก (บรรทัด 185) ซ้ำเฉพาะ `T-Pose` ซึ่งไม่ใช้ | ไม่เสี่ยง |
| ชื่อกระดูก/node เปลี่ยน | `prepClips` regex `^hips\.position$` (146) และ `LOWER_TRACK`/`ADD_TRACK` (243–244) พึ่งชื่อ track = ชื่อ node | repack ไม่แตะชื่อ node; ตรวจ 23 ชื่อ |
| ตัด skin/mesh ออก | GLTFLoader ยังโหลดได้ (เหลือ node + animation), `.animations` ยังอยู่ · แต่เปิดไฟล์ท่าใน viewer จะไม่เห็นหุ่น และการนับกระดูกจาก `skin.joints` จะได้ 0 | นิยาม "rig 23 กระดูก" = node 23 ชื่อที่เป็นเป้า channel; ระบุใน README; เก็บไฟล์ต้นฉบับ (พร้อม SHA-256) ไว้นอก repo |
| ความยาว/การแมปท่า | `duration` ใช้ใน `partTime`, `Idle_B`/`Walking_A`/`Running_A` (443–446) ถ้า input accessor/`max` เปลี่ยน ความยาวเพี้ยน | เก็บ input accessor ไบต์เดิม; ตรวจ `max` |
| accessor ใช้ร่วมกัน | มี accessor ที่หลายคลิปใช้ร่วม (CombatMelee 18, CombatRanged 14, Special 5 … จุด) การตัดคลิปต้องเก็บ accessor ที่คลิปที่เก็บยังอ้าง | จำลองข้างต้นคิดแบบ union แล้ว; สคริปต์ตรวจเทียบไบต์ต่อ channel |
| แคช | ชื่อไฟล์เดิม ไม่มี hash (public/ ของ Vite ไม่ hash) ไม่มี service worker (ค้น `serviceWorker` ใน `src index.html` ไม่พบ) · ผู้ใช้ที่แคชไฟล์เก่าได้ไฟล์ "ใหญ่แต่ครบกว่า" → ไม่พัง · ผู้ใช้ที่ได้ไฟล์ใหม่ + โค้ดเก่า พังเฉพาะถ้าโค้ดอ้างคลิปที่ตัดไป (ปัจจุบันไม่มี) | ถ้าอนาคตต้องการคลิปที่ตัด ให้ดึงจากไฟล์ต้นฉบับ |
| dist / gh-pages / artifact | dist มีสำเนา kaykit 10.2 MB ทุกบิลด์; `/seyrin/` บน gh-pages เดิมคงไฟล์เดิมจนกว่าจะ deploy ใหม่ | ไม่ใช่งานของ CX-3 |
| license | KayKit Character Animations 1.1 = CC0 (`docs/ASSETS.md:14`) · ไฟล์ license ใน repo `public/assets/models/kaykit/LICENSE_KayKit_CC0.txt` มีหัวข้อความของ **Adventurers Character Pack (2.0)** (อ่านจากหัวไฟล์) ไม่ใช่ชื่อแพ็กท่าโดยตรง · CC0 ไม่บังคับเครดิต แต่ต้องคงไฟล์ license | ห้ามลบไฟล์นี้; README ของ inbox ระบุแพ็ก "KayKit Character Animations 1.1 (Kay Lousberg, CC0)" และว่าเป็น derivative ตัดคลิป/ตัด mesh เท่านั้น; ถ้าต้องการให้ครบ PM คัด `License.txt` ของแพ็กท่าจาก zip (บันทึกว่าอยู่ใน `Downloads\TTT`) มาไว้ข้างกัน (ยังไม่ได้เปิดตรวจว่าข้อความต่างกันหรือไม่) |
| asset ยังไม่ APPROVED | `docs/ASSETS.md:14` ระบุ "ยังไม่ APPROVED ทีละชิ้น"; pm-pack OA-8 ต้องให้เจ้าของอนุมัติก่อนแทนไฟล์ | ตามกระบวนการ inbox → เจ้าของอนุมัติ (CLAUDE.md ข้อ 5.2/6) |

## 6. เกณฑ์รับงาน และวิธีตรวจหลังลด

**เทสต์ที่มีอยู่ครอบอะไร:**
- `tests/kaykitMoves.test.ts` ครอบเฉพาะตรรกะเวลา/ท่ากระทบ (`partTime`, `movePartsAt`, `toBlend`) โดยใช้ `new AnimationClip(...)` ปลอม และไม่อ่านไฟล์ GLB → **ไม่ครอบการหายของคลิป/ไฟล์**
- `tests/kaykitFx.test.ts` (VFX look), `tests/seyrinAnim*.test.ts` (เซย์ริน ไม่ใช้ KayKit) → ไม่เกี่ยว
- ไม่มีเทสต์/สคริปต์ QA ใน `tests/` `tools/` ที่อ้างชื่อคลิป KayKit หรือพาธ `kaykit/anim` (ค้นแล้ว)

**ต้องเพิ่ม (เสนอ ให้ PM/ทีม B ทำ ไม่ใช่งานของ Codex):**
1. `tests/kaykitClipFiles.test.ts` (node, `fs` อ่าน JSON chunk ของ 7 ไฟล์) ยืนยันว่า
   - ทุกชื่อคลิปใน `KIT` ทุกส่วน, `HERO_MAP`, `SHARED`, `SKELETON_CLIPS`, `HOLD`, และ `Idle_B`/`Walking_A`/`Running_A` มีอยู่จริง (ต้อง `export` `HERO_MAP`, `SHARED`, `HOLD` จาก `kaykit.ts` หรือเสนอ `export const USED_CLIPS` ซึ่งเป็นการแก้โค้ดเล็กน้อยที่ไม่เปลี่ยนสิ่งที่ผู้เล่นเห็น)
   - คลิปของตัวละคร non-ranged + มอน + เพื่อนร่วมทางอยู่ในไฟล์ฐาน 6 ไฟล์ และ `Ranged_*` ของ Mage/Ranger/Rogue_Hooded อยู่ใน CombatRanged
   - แต่ละไฟล์มี node ครบ 23 ชื่อกระดูก และทุก channel ชี้ node ที่มีอยู่
   - ขนาดรวม 7 ไฟล์ ≤ 3,619,183 B
2. สคริปต์เทียบก่อน/หลัง (Codex ส่งใน inbox, node): สำหรับทุกคลิปที่เก็บ เทียบ ชื่อคลิป, รายการ channel (ชื่อ node เป้าหมาย + path), interpolation, `count`/`min`/`max` ของ input และ output accessor และ **ไบต์ของ input/output เท่ากันทุกไบต์** · ผลต้อง = 44/44 เท่ากัน 100% · ชื่อคลิปที่ปรากฏทั้งหมดในไฟล์ใหม่ต้องเป็นสับเซตของ 44 ชื่อ
3. QA เบราว์เซอร์ (แนว CX-1): dev `?ruleset=ninja-roam-1&offline&qafreeze&autostart&player=<id>` สำหรับ knight, barbarian, mage, ranger, rogue, rogue_hooded + เซย์ริน → ไม่มี console error; `window.__synesQA.stepTicks` กดคอมโบ/สกิล 1–3/อัลติ แล้วเทียบภาพเฟรมเดียวกันกับก่อนแทนไฟล์; มอนโครงกระดูก idle/walk/attack/hit/death; เพื่อนร่วมทางยืน/เดิน/วิ่ง · เสริม: ใน dev เรียก `kayKitClips(true)` ก่อน/หลัง แล้วเทียบ `clip.tracks[*].times/values` หลัง GLTFLoader แปลง (แข็งกว่าเทียบไบต์ GLB) และ `Map.size` หลังลดต้องเป็น 44 ถ้าตัด `T-Pose` ทั้งหมด
4. `npm test` (เทสต์เดิม), `npm run typecheck`, `node tools/qa/lifecycle.mjs http://localhost:8080` ตามกฎ CLAUDE.md ข้อ 2 · ชุดเดิมผ่านได้แม้ไฟล์เสีย (ข้อ 0.3) จึงเป็นเพียงเกณฑ์ขั้นต่ำ
5. ขอเจ้าของอนุมัติก่อนแทนไฟล์ในเกม (pm-pack OA-8) · ห้ามแทนไฟล์ใน `public/` จนกว่าผ่านข้อ 1–4

**เกณฑ์รับงานที่เสนอให้ PM สั่ง:** AC1 ขนาดรวม ≤ 3,619,183 B · AC2 44/44 ชื่อคลิปอยู่ในไฟล์เดิมของมัน · AC3 ไบต์ keyframe เท่ากัน 44/44 · AC4 node กระดูก 23 ชื่อเดิมครบ ลำดับชั้น/TRS เดิม · AC5 ไม่มีไฟล์ใดเหลือ 0 คลิป · AC6 README ใน `assets/_inbox/kaykit_anim_trim_v01/` + ที่มา/license + SHA-256 ก่อน/หลัง · AC7 เทสต์ใหม่ + QA ข้อ 3 ผ่าน

## 7. จุดที่ P-CX-3 เดิมควรแก้ (`docs/team/2026-12-01-ai-hr-resource-plan.md:219-231`, pm-pack ข้อ 12 `docs/team/2026-12-02-des022-pm-pack.md:260-263`)

1. **บอกให้ตัด mesh/skin/material ของ Mannequin** (ถ้าไม่ตัดได้ ~31% ไม่ถึง ≥40%) · นิยามกระดูก = node 23 ตัว และให้เก็บ `Rig_Medium` ราก
2. **วิธีส่งออก:** เปลี่ยนจาก "Blender + MCP" เป็น repack ระดับไบต์ด้วย node หรืออย่างน้อยห้าม Blender re-export ถ้าไม่พิสูจน์ byte-equal ด้วยสคริปต์ตรวจ (Blender อาจ bake/ลดคีย์)
3. ข้อ 1 "อย่างน้อย 44 จาก 110 คลิป" ถูกต้อง แต่ควรเพิ่มชื่อฮาร์ดโค้ดนอก 4 ตัวแปรที่ระบุ: `HOLD` (131, มี `Death_B`) และ `withKayKitParty` (443–446) · และ "prepClips ใช้ Dodge_*" ไม่ใช่ pattern พิเศษ เพราะ Dodge_* อยู่ใน `HERO_MAP` อยู่แล้ว · `KIT` ที่ระบุควรเขียนว่าทุกตัวละคร ทุก part
4. ห้ามย้ายคลิปข้ามไฟล์ (ผูกกับการโหลดฐาน/ranged) และไม่ต้องห่วงข้อ "ไฟล์ที่ไม่มีคลิปเหลือ" เพราะไม่มี (Simulation เหลือ `Cheering` 1 คลิป)
5. แก้จำนวน: 110 คลิป (ASSETS.md:14 เขียน 109) และกำหนดว่า `T-Pose` x7 ถือเป็นคลิปที่ตัด (หรือเก็บ 1 อัน)
6. เกณฑ์รับงานเพิ่ม: "ผลเทียบ keyframe" ให้ระบุว่าเทียบ **ไบต์ของ accessor ต่อ channel** (ไม่ใช่แค่จำนวน track) พร้อม `min/max` · และให้ส่ง SHA-256 ก่อน/หลังใน README
7. ข้อความ "Claude จะนำเข้า รัน npm test (kaykitMoves, seyrinAnim)" ไม่พอ เพราะสองชุดนี้ไม่อ่านไฟล์ GLB → ต้องมีเทสต์ใหม่ข้อ 6.1 ก่อน
8. pm-pack ข้อ 12 ระบุ "origin/main (83d45e2 หรือใหม่กว่า)" ตอนนี้ main = `093e39f` · โฟลเดอร์ anim ถูกแก้ล่าสุดที่ `2afdb51` (ไฟล์ท่าไม่เปลี่ยนตั้งแต่นั้น)

## 8. สิ่งที่ยังไม่ทราบ

- ยังไม่ได้ผลิต/ทดสอบไฟล์ที่ลดจริง: ตัวเลขขนาดหลังลดทั้งหมดเป็นประมาณการจากการจำลองใน memory (วิธีคลาดเคลื่อน ~40 B/ไฟล์ในกรณี "ไม่ตัดอะไร")
- ไม่ทราบว่าทีม A/เจ้าของยอมให้ตัด mesh Mannequin หรือไม่ (ถ้าไม่ยอม ≥40% ทำไม่ได้โดยไม่ resample คีย์ ซึ่งผิดข้อห้ามของ prompt)
- ไม่ทราบขนาดดาวน์โหลดจริงหลัง gzip/br บน GitHub Pages และเวลา parse/FPS บนมือถือจริง (ยังไม่ได้ทดสอบ Android / iPhone / PC)
- ไม่ทราบว่าข้อความ `License.txt` ของแพ็ก Character Animations 1.1 ตรงกับ `LICENSE_KayKit_CC0.txt` หรือไม่ (zip อยู่นอก repo ไม่ได้เปิด)
- ไม่ทราบว่ามีบิลด์/สคริปต์นอก repo (gh-pages ที่ deploy แล้ว, artifact เก่า) ที่อ้างคลิปอื่นนอกรายการ · แผนอนาคต (DES-021 ท่าอื่น เช่น Jump_*, Sneaking, Block) ต้องดึงคลิปที่ตัดกลับจากไฟล์ต้นฉบับ
- ไม่ได้ตรวจไฟล์ `adv/`, `skel/`, `gear/` (นอกขอบเขต CX-3) ว่ามี animation แฝงหรือไม่
- ไม่ทราบความต้องการของทีม A เรื่อง `T-Pose` (ไม่มีโค้ดอ้าง แนะนำตัดทั้ง 7)
