# ASSET_REGISTRY — REBORN
Status: DRAFT (PROPOSED)
Owner agent: asset-librarian + license-legal-checker
Date: 2026-12-11
Sources: [legacy assets](../ASSETS.md), [library status](../art/ASSET_LIBRARY_STATUS.md), [pipeline](../ASSET_PIPELINE.md), [Team A C2/C3](REVIEW-teamA-REBORN-001.md), [report §8/9/15](REBORN-001-002-REPORT.md)
Generation: REBORN · Revision: R3-K01 draft 1

PROPOSED: เป็นทะเบียน design IDs และ schema intake; ไม่ประกาศว่าไฟล์ภาพผลิตแล้วหรือมีสิทธิ์แจก raw; asset inventory เก่าอ่านผ่าน sources ไม่คัดลอก

| ID | Team A decision (REBORN-REVIEW-001) | Production / approval evidence |
|---|---|---|
| RB-HERO-001 | Ignis Wayfarer · 03 Flame Nomad; [DES-R005](DES-R005-hero-flame-nomad.md) (เจ้าของเลือก 2026-12-12 แทน C2) | DESIGN LOCKED · Master A-pose 4 มุมเจ้าของรับแล้ว · โมเดลต้นทาง `char_ignis_hy3d_raw_v01.glb` (เจ้าของเจนจาก Hunyuan3D 2026-12-12, 50,000 tris, texture 4096×3, ยังไม่มีกระดูก, sha256 `bc4a6869…`) = RAW สำหรับทดลอง ADR-036 · ยังไม่มี asset APPROVED |
| RB-M01 | Lumen Seed / มอนทั่วไป | UNVERIFIED: ยังไม่ลงทะเบียนไฟล์ผลิต |
| RB-M02 | Thorn Knot / มอนทั่วไป | UNVERIFIED: ยังไม่ลงทะเบียนไฟล์ผลิต |
| RB-M03 | Mossback / มอนทั่วไป | UNVERIFIED: ยังไม่ลงทะเบียนไฟล์ผลิต |
| RB-E01 | Lumen Warden / หัวหน้าฝูง | UNVERIFIED: ยังไม่ลงทะเบียนไฟล์ผลิต |

## Intake fields
PROPOSED: ทุก production asset ต้องมีข้อมูลต่อไปนี้; ข้อมูลที่ยังไม่ทราบใช้ UNVERIFIED ไม่แต่ง hash หรือ license

| กลุ่ม | Required fields |
|---|---|
| Identity | asset ID, version, generation, owner agent, intended build/use, status |
| Source | source ID/path เช่น `<asset-store>/reborn/...`, source hash, provenance, prompt/tool/version, derivative links |
| Rights | license evidence/date, attribution, game-use rights, raw redistribution rights, reviewer |
| Sprite | pipeline A/B/C, directions, states, frames/FPS, atlas/page dimensions, format, padding/extrusion |
| Placement | pivot/foot anchor, pixels-per-unit/scale, collision/nav/depth/occlusion metadata |
| Budget | file bytes, decoded/texture memory, residency/load/unload, measurement build/device |
| Approval | Team A visual evidence, QA outcome, owner asset approval evidence/date, allowed build targets |

| Legacy class | Source / dependency | Risk / เหตุผล |
|---|---|---|
| ADAPT | [ASSETS](../ASSETS.md), [library](../art/ASSET_LIBRARY_STATUS.md); license review + sprite pipeline | T1 trial ไม่เท่ากับ production approval; สิทธิ์ใช้เกมไม่เท่ากับแจกต้นฉบับ |
| ADAPT | [pipeline](../ASSET_PIPELINE.md); R3-C01 A vs C | ขั้น GLB เดิมไม่ครอบคลุม atlas/direction/pivot |
| ARCHIVE | [contract 3D](../art/ASSET_CONTRACT.md); ใช้เฉพาะ source/pre-render ที่อนุญาต | ห้ามใช้เกณฑ์ low-poly เป็นเกณฑ์ภาพ 2D |
| UNVERIFIED | VFX packs ตาม [report §8/9](REBORN-001-002-REPORT.md) | ต้องตรวจสิทธิ์รายไฟล์/แพ็กก่อนนำเข้า; งานนี้ไม่ download หรือ import |

PROPOSED (RC-001): schema ของเฟรม, ชื่อไฟล์ และเกณฑ์ตรวจอัตโนมัติของ sprite ตัวละครอยู่ใน [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md) ยังไม่ใช้จนกว่าจะอนุมัติ
Team A decision (REBORN-REVIEW-001): KayKit Mage เป็น technical sample เท่านั้น ไม่ใช่ hero design; placeholders ของ spike ต้องลงทะเบียน
Owner: OAR 12 อนุมัติเฉพาะ Hero Pilot Gate 1 (2026-12-11); asset ทุกชิ้นต้องได้ APPROVED ก่อนเข้าเกม; paid tools OAR 8 HOLD
PROPOSED: reference images อยู่นอก public repo; ลงเฉพาะ ID/hash เมื่อมีหลักฐาน ไม่สร้าง hash สมมติ
