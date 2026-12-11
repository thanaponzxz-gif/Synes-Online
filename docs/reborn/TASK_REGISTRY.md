# TASK_REGISTRY — REBORN-003 contracts
Status: DRAFT (PROPOSED)
Owner agent: producer-pm
Date: 2026-12-11
Sources: [report §15/18](REBORN-001-002-REPORT.md), [Team A §9](REVIEW-teamA-REBORN-001.md), [legacy agent registry](../team/AGENT_REGISTRY.md), [ownership](../OWNERSHIP.md)
Generation: REBORN · Revision: R3-K01 draft 1

VERIFIED: task contracts ด้านล่างถอดตาม report §15; เพิ่มช่อง status โดยไม่อ้างงานเสร็จเมื่อไม่มีหลักฐาน
PROPOSED: scope/inputs อ้างส่วน report ที่รวมผล J1–J5; เอกสาร research ต้นฉบับอยู่นอก repo ไม่สร้างลิงก์ปลายทางที่ไม่มี
PROPOSED: ทุก task ต้องแนบ base commit, owned files, evidence และ next action ก่อนลงมือ; ค่าที่ยังไม่มี = UNVERIFIED; K01 เป็น draft-only ตามบรีฟ
VERIFIED: งบด้านล่างคงรูปตัวเลขจาก §15 (`Codex 5 ชม. ≤ N`); ไม่ใช่ยอดโควตาคงเหลือและไม่ใช่สิทธิ์เปิดงานคู่; OAR 12 ขอ S01+C01 รวม ≤50

## Task ID: R3-A01
| Field | Contract |
|---|---|
| Agent / model / effort | ทีม A (ChatGPT) / ไม่ระบุ / ไม่ระบุ |
| NEW SESSION/CONTINUE | – (รายงานไม่ระบุ) |
| Scope / inputs | มติภาพและ Art Bible / report §4.2, §11 |
| Deliverables | C1–C6 + Art Bible v1; visual turnaround RB-HERO-001 |
| Dependencies | – |
| Acceptance criteria / QA gate | เจ้าของรับ / เจ้าของรับ |
| Quota budget | – |
| Status | VERIFIED: มติส่งแล้ว; Team A decision: visual turnaround ยังค้าง |

## Task ID: R3-P01
| Field | Contract |
|---|---|
| Agent / model / effort | PM / Claude Opus 5.5 / xhigh |
| NEW SESSION/CONTINUE | CONTINUE |
| Scope / inputs | Legacy protection / report §5.2 ทั้งหมด |
| Deliverables | manifest refs ทุกตัวรวม detached `d5736e9` และ stash; backup ref ไม่ pop/drop stash; `git bundle --all` + checksum; สำเนาสภาพดิสก์/index/untracked/ignored production assets ทุก worktree ค้าง; vault/journal/key ในที่ส่วนตัว; tag/push เฉพาะ OAR 2 ที่อนุมัติ |
| Dependencies | OAR 2 **อนุมัติ (ก)+(ข)** 2026-12-11 · ห้ามลบ/reset/clean/เขียนทับ |
| Acceptance criteria | restore ในพื้นที่แยกจริง; refs และไฟล์ค้างตรง manifest ทั้งหมด; เปิด bundle ได้/checksum อย่างเดียวไม่พอ |
| Quota budget | Claude ≤1% ของสัปดาห์ · Codex 5 ชม. ≤5 |
| QA gate | Codex gpt-6.1-sol low ตรวจ manifest เทียบผล restore |
| Status | **DONE / Backup Gate PASS** 2026-12-11 (restore แยก: refs 186/186, worktree 46/46; QA Codex: PASS WITH NOTES) · (ค) push lane รอเจ้าของดู manifest |

## Task ID: R3-K01
| Field | Contract |
|---|---|
| Agent / model / effort | doc-keeper / Codex gpt-6.1-sol / medium |
| NEW SESSION/CONTINUE | NEW SESSION (ทีละงาน ห้ามแตก subagent) |
| Scope / inputs | Knowledge migration drafts / J5 §3 (สรุปใน report §13), REBORN-REVIEW-001, บรีฟ K01 |
| Deliverables | ร่าง 14 docs + README, C1–C6, ADR drafts และ minimal entry edits ใน job output เท่านั้น |
| Dependencies | Backup Gate **PASS** + OAR 5 **อนุมัติ** · ร่างนอก repo แล้ว PM ตรวจและนำเข้า |
| Acceptance criteria | relative links resolve ที่ตำแหน่ง repo ปลายทาง; ไม่คัด/เขียนทับ legacy; มติ/approval แยกชัด; แต่ละไฟล์ ≤120 บรรทัด; TDD ≤10 บรรทัด |
| Quota budget | Codex 5 ชม. ≤10 |
| QA gate | qa-test-engineer · Codex gpt-6.1-sol low ตรวจลิงก์และ ADR ครบ |
| Status | **DONE** 2026-12-11: PM ตรวจและแก้สถานะ · QA Codex sol-low (ลิงก์เสีย 0, ข้อมูลส่วนตัว 0 หลังแก้ 5 จุด) · commit `9199c36` |

## Task ID: R3-T01
| Field | Contract |
|---|---|
| Agent / model / effort | tech-architect / Codex gpt-6.2-astra / high |
| NEW SESSION/CONTINUE | NEW SESSION (ทีละงาน) |
| Scope / inputs | Architecture TDD / J1, J2, report §7, มติ C6 |
| Deliverables | adapter interface; map schema + collision จาก `LevelDef`; ruleset/mapHash ใหม่; แผนโฟลเดอร์ `reborn/` แบบเอกสาร |
| Dependencies | Backup Gate |
| Acceptance criteria | ไม่เปลี่ยนพิกัด sim/hitbox; คง replay Gen-1; TDD ครบ deliverables |
| Quota budget | Codex 5 ชม. ≤25 |
| QA gate | PM ตรวจรับ · Claude Opus 5.5 xhigh |
| Status | **DONE / ACCEPTED by PM** 2026-12-12: [TECHNICAL_DESIGN.md](TECHNICAL_DESIGN.md) ครบ 7 หัวข้อ · ชนเพดานโควตา 1 ครั้งแล้วรันต่อจาก PROGRESS · คำถาม §7 ส่งทีม A |

## Task ID: R3-S01
| Field | Contract |
|---|---|
| Agent / model / effort | render-engineer / Codex gpt-6.1-sol / high |
| NEW SESSION/CONTINUE | NEW SESSION (ทีละงาน) |
| Scope / inputs | Pixi vs Three spike / report §6, §9, มติ C4/C6 |
| Deliverables | sample 16×16 ม.; registered placeholders: hero 1, depth sort, occlusion, nav, Fire Bolt + Meteor Storm, telegraph Layer 5 (+ HUD echo Layer 6) |
| Dependencies | R3-T01 + OAR 3 **อนุมัติ** (ติดตั้งหลัง T01) + OAR 12 **อนุมัติ** (ส่วน spike) + **OAR 4 ยืนยันแล้ว** (เจ้าของ 2026-12-11: "แก้แล้ว เสถียร") |
| Acceptance criteria | เก็บผลเครื่องจริง PC/iPhone/Android; ผลประกอบการเลือก engine เท่านั้น ไม่ใช่ผล gate |
| Quota budget | Codex 5 ชม. ≤30 |
| QA gate | เครื่องจริง PC/iPhone/Android; heavylock ทีละงาน; ห้าม PASS จาก SwiftShader |
| Status | **iPhone ผลคร่าว (ดูแนวโน้ม ไม่ใช่ gate)** 2026-12-12 (`d09b225`, `spike/reborn-s01/evidence/device/README.md`): Pixi 59.4 FPS (p95 17 ms) เทียบ Three 33.5 FPS (p95 34 ms) ประมาณ 80 วิ จอแนวตั้ง · Three วาด 1,194 draws (spike ยังไม่ทำ instancing) จึงเทียบได้แค่ระดับ adapter ใน spike ยังไม่ใช่ขีดสุดของเอนจิน · รันไม่ครบ 30 นาที ยังไม่ได้วัดความร้อน · Android / PC: ยังไม่ได้ทดสอบ · ก่อนหน้า: **รอเจ้าของวัดบนเครื่องจริง** (2026-12-12 รอบ 2, `a704f83`): ตัววัดไม่นับเวลาตอนจอดับ/สลับแอป (เดิมเวลาช่วงนั้นทำให้ผลรวมและหน้าต่าง 60 วิเพี้ยน) · บนจอมีตัวนับ "วัดแล้ว m:ss / 30:00" · ปุ่ม Probe JSON ส่งผลเข้า PC เองที่ `spike/reborn-s01/evidence/device/` · server `serve.mjs` ฟังที่ LAN port 8095 · tsc + vitest 30/30 + build ผ่าน · **PC / iPhone / Android: ยังไม่ได้ทดสอบ** · ก่อนหน้า: **BUILT** 2026-12-12 บน branch `reborn/spike-s01` (`21f140b`): Pixi + Three-2D adapters บน sim Gen-1 เดิม, PM รันตรวจซ้ำ tsc + vitest 30/30 + build และเห็นภาพทั้งสองเอนจินใน browser pane (ฉากเดียวกัน ไม่มี error) · **ยังไม่ได้วัด**: วงเตือน/VFX บนจอ, FPS, ความร้อน, PC/iPhone/Android (ต้องให้เจ้าของเปิดบนมือถือผ่าน LAN port 8095) · ช่องโหว่ที่รู้: Three วาด 1 draw ต่อ quad (1100 draws) ยังไม่ทำ instancing |

## Task ID: R3-C01
| Field | Contract |
|---|---|
| Agent / model / effort | concept-prompt-artist (+ character-sprite-artist ถ้า OAR 6 อนุมัติ) / Codex gpt-6.1-sol / high |
| NEW SESSION/CONTINUE | NEW SESSION (ทีละงาน) |
| Scope / inputs | Hero Pilot RB-HERO-001 Gate 1 / J3 §9 (report §9.1), มติ C2 |
| Deliverables | สาย A: 4 idle (ภาพ ≤6 ครั้ง); สาย C: KayKit Mage technical sample เท่านั้น; C ใช้ heavylock ทีละงาน (เครื่องยืนยันเสถียรแล้ว 2026-12-11) และใช้ heavylock |
| Dependencies | Team A turnaround (ยังรอ) + OAR 12 **อนุมัติ** (ส่วน pilot Gate 1) · OAR 4 ยืนยันแล้ว (สาย C ทำได้ผ่าน heavylock) · OAR 6 (ข) ก่อน agent ใหม่ (ยังไม่อนุมัติ) |
| Acceptance criteria | ทีม A ตรวจต้นแบบก่อน mass animation; ไม่นำเข้าเกมจน asset ได้ APPROVED |
| Quota budget | Codex 5 ชม. ≤20 |
| QA gate | asset-inspector · Claude Opus 5.5 xhigh + ทีม A |
| Status | BLOCKED จน turnaround/approval; NOT TESTED |

PROPOSED: R3-A01 กับ P01 อาจเดินร่วมกันตาม report; Codex ทั้งหมดทีละงาน → K01/T01 หลัง Backup Gate → S01/C01 ตาม dependencies; K01 ไม่ dispatch งานอื่น

## งานเพิ่มจาก DES-R001 (2026-12-12) · ห้ามแทรกจน REBORN-003 ล่าช้า
| Task ID | Agent · Model · Effort | NEW/CONTINUE | Scope / Deliverable | Dependencies | QA gate | Quota | Status |
|---|---|---|---|---|---|---|---|
| R3-H01 | hr-agent-manager (ความรู้) · Codex gpt-6.1-sol · medium | NEW (ทีละงาน ห้ามแตก subagent) | ตรวจความสามารถ agent เดิม 8 ด้าน (2D Character Production, Sprite Pipeline, Equipment Layering, Tilemap, 2D Animation, Progression Balance, Item Economy, Mobile UX) · read-only · ระบุ gap จริงเท่านั้น | คิวหลัง R3-T01 | PM ตรวจรับ (Claude Opus xhigh) · agent ใหม่ = OAR 6 (ข) | Codex 5 ชม. ≤ 8 | **DONE** 2026-12-12 ([HR-R001](HR-R001-capability-check.md)): COVERED 1 · COVERED WITH DUTY CHANGE 6 · REAL GAP 1 (2D Character Production เฉพาะสาย A/B) · ยังไม่แต่งตั้งจนได้ผล pilot (OAR 6) |
| R5-L01 | render-engineer + asset-pipeline + rigger-animator (ความรู้) · Codex gpt-6.1-sol · medium | NEW (ทีละงาน) | Layered Character Sprite Research แบบ read-only ตามหัวข้อใน DES-R001 Q3 (ทำเอกสาร ไม่ผลิต asset) | ไม่ขวาง S01/C01: เริ่มเมื่อคิว Codex ว่าง | PM ตรวจรับ + ทีม A | Codex 5 ชม. ≤ 15 | BACKLOG (research ได้ / production หลัง Gate) |
| R5–R17 | ตาม roadmap | – | Approved Design Backlog ([DES-R001](DES-R001-teamA-progression-equipment.md)) | Gate R4 ผ่าน + DES + owner อนุมัติ | – | – | BACKLOG |
