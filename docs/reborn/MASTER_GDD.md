# MASTER_GDD — REBORN
Status: DRAFT (PROPOSED)
Owner agent: game-designer สนับสนุนทีม A; ทีม A ตัดสิน
Date: 2026-12-11
Sources: [report §11/12](REBORN-001-002-REPORT.md), [Team A](REVIEW-teamA-REBORN-001.md), [design index](../design/README.md), [Gen-1 scope](../PROJECT_SYNES.md)
Generation: REBORN · Revision: R3-K01 draft 1 · Related: [Art Bible](ART_BIBLE.md)

## Owner backlog → ระบบเดิม
VERIFIED (document evidence): mapping จาก report §11; งานนี้ไม่ได้รันหรือรับรองโค้ด REBORN และไม่คัดลอก tuning จาก Gen-1

| Class | Owner backlog / สถานะเดิม | จุดอ้างอิง / dependency / risk |
|---|---|---|
| REUSE + ADAPT | Auto attack/auto skill, manual dodge/ultimate, monster AI | [report §11](REBORN-001-002-REPORT.md); adapter/TDD; การควบคุมต้องตรวจใหม่ในกล้อง/HUD 2D |
| ADAPT | elite/pack leader และ AI boss มีแล้ว | [DES-043](../design/DES-043-pack-leader.md); ใช้ logic ก่อน; ไม่เท่ากับมี world/dungeon boss แล้ว |
| ADAPT | loot/rarity, inventory, ตีบวก มีแล้ว | [DES-037](../design/DES-037-loot-farm-upgrade.md), [DES-048](../design/DES-048-loot-rarity.md); authority/server; offline ไม่ใช่ MMO persistence |
| ADAPT | 6 อาชีพ ร้านค้า/Lv1–5 แบบ offline มีแล้ว | [DES-049](../design/DES-049-class-identity.md), [report §11](REBORN-001-002-REPORT.md); ต้องแยก Gen-1 class จาก pilot; ยังไม่มี Base/Job progression |
| ADAPT | equipment หลายช่อง, monster DB, element | [report §11](REBORN-001-002-REPORT.md); ต่อจากข้อมูลเดิม; schema/ค่าระบบรอทีม A/TDD |
| ADAPT | day/night ฝั่งภาพ, NPC, world map, level recommendations | [report §11](REBORN-001-002-REPORT.md); map/renderer adapter; ห้ามขยายระบบก่อน slice จำเป็น |
| REBUILD | Base/Job Level, class advancement | [report §11](REBORN-001-002-REPORT.md): ยังไม่มี; Team A decision; ห้ามอ้าง offline level เป็นระบบนี้ |
| REBUILD | skill tree, passive, evolution; main/daily quests | [report §11](REBORN-001-002-REPORT.md): ยังไม่มี; progression/content/authority ต้องออกแบบ |
| REBUILD | world boss; dungeon boss | [report §11](REBORN-001-002-REPORT.md): ยังไม่มีทั้งสองระบบ; แยกจาก boss AI เดิม |
| REBUILD | party / realtime multiplayer | [report §11](REBORN-001-002-REPORT.md): ยังไม่มี; server/security/network dependency; ไม่รวม pilot |

## Slice order
| Slice | Scope | Exit / authority |
|---|---|---|
| 0 | ปกป้อง Gen-1, rules/docs, TDD, Hero turnaround | PROPOSED: Backup Gate + OAR 5; Team A decision: turnaround |
| 1 | sample 16×16 ม.: hero 1, modular kit เล็ก, depth/occlusion/nav/basic combat, Fire VFX, camera, Mobile HUD | Team A decision (REBORN-REVIEW-001); OAR 3/4/12 และ task dependencies ก่อน spike; ยังไม่ใช่ gate pass |
| 2 | Golden Scene Lumen Forest 48×40 ม.: hero 1, มอน 3, pack leader 1, NPC 1, basic skills, ultimate 1, HUD | Team A decision (REBORN-REVIEW-001): ขยายหลังตรวจต้นแบบ; รายละเอียดการผลิต = Owner Approval Required |
| 3 | Visual Gate + Performance Gate | Team A ตรวจภาพ; PC/iPhone/Android แยก 30 นาที; NOT TESTED |
| 4 | ระบบหลัง Gate ตาม [DES-R001](DES-R001-teamA-progression-equipment.md): Base/Job + 6 primary stats, อุปกรณ์ 12 ช่อง, แฟชั่นแยก (ไม่มีค่าต่อสู้), Element Resonance 8 ธาตุ, combat feedback, PC+mobile controls | Team A APPROVED FOR ROADMAP · สูตร/balance เป็น DES แยกหลัง Gate · ไม่สร้าง MMORPG ทั้งหมดล่วงหน้า |

## Open items — Team A decision
- Team A decision: visual turnaround RB-HERO-001 ก่อน pilot; [C2](ART_BIBLE.md) กำหนด hero ไม่ใช่การอนุมัติภาพผลิตแล้ว
- Team A decision: ตัวเลข Base/Job, XP, advancement, skill/passive/evolution, element interaction และ economy/drop tuning
- Team A decision: equipment slots, monster DB fields ที่ผู้เล่นเห็น, map levels, NPC/shop/quest loop และ boss scope
- Team A decision: 8 ทิศหลังประเมิน 4 ทิศ, skill details/ultimate และการเล่นมือใน Golden Scene; ไม่หยิบตัวเลข Gen-1 มาใช้เงียบ ๆ
- Owner: engine OAR 9 **HOLD** · OAR 12 อนุมัติเฉพาะ spike 16×16 ม. + Hero Pilot Gate 1 (2026-12-11) · full production ต้องขออนุมัติแยกภายหลัง · [สถานะกลาง](README.md)

## ตัดสินแล้วโดย DES-R001 (2026-12-12)
- Team A decision: Golden Scene HUD = Portrait, HP/SP, ชื่ออาชีพ, ชื่อแผนที่, Target HP, สกิล 3 + ULT, หลบ, AUTO, ยา, ตัวเลขดาเมจ · ที่เหลืออยู่หลัง Gate
- Team A decision: อุปกรณ์ 12 ช่อง, แฟชั่นแยกไม่มีค่าต่อสู้, ธาตุ 8 ชนิด (Golden Scene ทดลอง Fire เท่านั้น), key mapping PC + touch
- ยังเปิดอยู่ (Team A decision ภายหลัง): สูตร balance (มีแค่ Draft v0.1), ตารางธาตุเต็ม, XP curve, economy/drop tuning, skill tree/advancement รายละเอียด
