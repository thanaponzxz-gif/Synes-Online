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
| Scope / inputs | Hero Pilot RB-HERO-001 Gate 1 / J3 §9 (report §9.1), [DES-R005](DES-R005-hero-flame-nomad.md) (แทน C2) |
| Deliverables | สาย A: 4 idle (ภาพ ≤6 ครั้ง); สาย C: KayKit Mage technical sample เท่านั้น; C ใช้ heavylock ทีละงาน (เครื่องยืนยันเสถียรแล้ว 2026-12-11) และใช้ heavylock |
| Dependencies | [brief turnaround ส่งแล้ว](BRIEF-RB-HERO-001-turnaround.md) · **ดีไซน์ล็อกแล้ว [DES-R005](DES-R005-hero-flame-nomad.md)** · รอไฟล์ 4 ทิศผ่านตรวจ + OAR 12 **อนุมัติ** (ส่วน pilot Gate 1) · OAR 4 ยืนยันแล้ว (สาย C ทำได้ผ่าน heavylock) · OAR 6 (ข) ก่อน agent ใหม่ (ยังไม่อนุมัติ) |
| Acceptance criteria | ทีม A ตรวจต้นแบบก่อน mass animation; ไม่นำเข้าเกมจน asset ได้ APPROVED |
| Quota budget | Codex 5 ชม. ≤20 |
| QA gate | asset-inspector · Claude Opus 5.5 xhigh + ทีม A |
| Status | brief ทีม A ส่งแล้ว; BLOCKED รอ turnaround images/asset approval; NOT TESTED |

## งาน VFX Pilot จาก DES-R002 (2026-12-12) · มาตรฐาน: [VFX_STANDARD](VFX_STANDARD.md) · ห้ามผลิตทุกสกิลก่อนผ่าน Pilot Gate

## Task ID: R3-V00
| Field | Contract |
|---|---|
| Agent / model / effort | performance-profiler + render-engineer / Codex gpt-6.1-sol / medium (ทีม A กำหนด) |
| NEW SESSION/CONTINUE | NEW SESSION (ทีละงาน ห้ามแตก subagent) · ผ่าน `codex-job.sh` + heavylock |
| Scope / inputs | instrumentation ใน spike S01 ตาม DES-R002 TA7 + QA corrections |
| Deliverables | ตัวนับทั้งสองเอนจิน · VFX sprites/coverage/additive/ult/overlap/alpha บน actor · Probe JSON gate PC≥60, iPhone/Android≥30 ทุก tier รวม PC-Low/mobile-High; mobile-High 60 เป็น stretch แยก · flag `vfx=0`, `only=5`, `heat=1`, `freeze=<tick>` · lifecycle/pool; T8 ต่อ instrumentation ตาม DES-R003 ไม่แก้โค้ดในงานเอกสารนี้ |
| Dependencies | OAR 3 + OAR 12 (ขอบเขต spike) · DES-R002 |
| Acceptance criteria | verify ผ่าน (tsc, tests, build) · ปิดทุก flag แล้วภาพเท่า `d09b225` · metrics มีเทสต์ที่คำนวณด้วยมือ |
| Quota budget | Codex 5 ชม. ≤ 15 |
| QA gate | QA อิสระ (คนละ agent กับผู้ผลิต) + PM ตรวจใน browser |
| Status | instrumentation local ยังไม่ commit; v-fix2 รอ QA อิสระก่อนรับ instrumentation; production pilot PC/iPhone/Android NOT TESTED |

## Task ID: RB-VFX-001 (Basic Fire Bolt)
| Field | Contract |
|---|---|
| Agent / model / effort | ทีม A (art brief) · vfx-artist + render-engineer / Codex gpt-6.1-sol / high (Technical VFX Review ตามทีม A) · QA คนละ agent |
| NEW SESSION/CONTINUE | NEW SESSION ต่อขั้น (ทีละงาน) |
| Scope / inputs | Basic Skill 3 components ทุก tier: projectile + trail + impact (DES-R003 แทน TA8); ตัด cast charge/sparks แยกทั้งหมด ไม่ซ่อนในชิ้นอื่น; actor cast animation ยังเป็น actor · A1–A10 + palette Fire |
| Deliverables | ขั้น 1: technical placeholder ใน spike ตามมาตรฐาน + ผลวัด §C · ขั้น 2: production art ตาม brief ทีม A → pipeline TA2 → in-game proof |
| Dependencies | ขั้น 1: OWNER-start → T1/T4/T5/T2/T3/T8/T7 + R3-V00/v-fix2 QA; ก่อน 002 ขั้น 1 · ขั้น 2: [brief ส่งแล้ว](BRIEF-RB-VFX-001-002.md), A1 artwork หลังทบทวนตัวอย่าง, OAR 13 นโยบาย AI pilot อนุมัติแล้ว ไม่ขอซ้ำ + asset APPROVED รายชิ้น; OAR 9 HOLD จึงทำทั้งสอง adapter |
| Acceptance criteria | **ขั้น 1 (technical, placeholder):** VFX_STANDARD §D ข้อ 3–9 วัดด้วยเครื่องมือ R3-V00 · ไม่นับ Visual Gate และไม่ประกาศผลเครื่อง · **ขั้น 2 (production):** §D ครบ 11 ข้อ รวม asset APPROVED, ทีม A ตรวจภาพ และรอบ 30 นาทีบน PC / iPhone / Android |
| Quota budget | Codex 5 ชม. ≤ 15 ต่อขั้น |
| QA gate | Layer 5 isolation, สี+ขาวดำ, windup, footprint, alpha, heatmap, lifecycle · PC / iPhone / Android แยกกัน · ทีม A + เจ้าของตรวจภาพจริง |
| Status | Team A APPROVED WITH REVISIONS (DES-R003), revisions applied; brief ส่งแล้ว; OWNER-start implementation pending; production art/asset approval ยังรอ; PC/iPhone/Android NOT TESTED |

## Task ID: RB-VFX-002 (Meteor Storm)
| Field | Contract |
|---|---|
| Agent / model / effort | เหมือน RB-VFX-001 |
| NEW SESSION/CONTINUE | NEW SESSION ต่อขั้น · เริ่มหลัง RB-VFX-001 ขั้น 1 ผ่าน (ทีละงาน) |
| Scope / inputs | Ultimate 8 components: ground rune, meteor, trail, impact, residual flame หมวด 6, ground decal, sparks, painted environment light; Low ตัด decal+sparks เหลือ 6 คง light-pool; ไม่เพิ่ม smoke/shockwave เป็นชิ้นที่ 9/ใช้แทนโดยไม่มี revision; timing/shape/ค่าระลอกตาม [SPEC §4](VFX_ASSET_SPEC.md) และ DES-R003 คำตอบ 4–6 |
| Deliverables | เหมือน RB-VFX-001 (placeholder ก่อน แล้ว production art) |
| Dependencies | เหมือน RB-VFX-001 + 001 ขั้น 1 ก่อน 002 baseline; production 001 ก่อน production/A-B 002; P1 ต้อง A1 artwork + T5/T7/T8 + asset APPROVED + คลิปเจ้าของ 16 เฟรม; ไม่มีคลิป = A/B BLOCKED แต่ตรวจ modular baseline ต่อได้ ห้ามแต่งผล |
| Acceptance criteria | แยกขั้น 1 / ขั้น 2 เหมือน RB-VFX-001 + ultimate coverage ≤ 0.35 / 0.55 / 0.80 |
| Quota budget | Codex 5 ชม. ≤ 20 ต่อขั้น |
| QA gate | เหมือน RB-VFX-001 + ฉากหนัก (มอน 15 + VFX หลัก 3 ชุด + วงเตือนบอสทับ) |
| Status | brief ทั้งสอง pilot ส่งแล้ว; OWNER-start implementation pending; รอ 001 ขั้น 1/production art/asset approval และคลิป 16 เฟรมสำหรับ A/B; production pilot PC/iPhone/Android NOT TESTED |

## งานย่อย RB-VFX-001/002 ตาม DES-R003 R08–R10
ลำดับ: OWNER-start → T1 → T4 → T5 → T2 → T3 → T8 → T7 → 001 ขั้น 1 → 002 ขั้น 1 → production 001 → production/A-B 002 → P2 → R1; T6 ทดลองภายหลังไม่ขวางลำดับหลัก; ทุกงาน implementation ยังรอ OWNER-start ทำทีละงาน ไม่แตก sub-agent
ทุกแถวอ้าง RB-VFX-001/002 และ [PLAN §8](VFX_SYSTEM_PLAN.md) ใช้ allocation เดิม ผู้ผลิตหลักหนึ่งคน/หนึ่งเซสชัน; QA คนละผู้ผลิต: งาน Claude ใช้ Codex gpt-6.1-sol medium, งาน Codex ใช้ Claude Sonnet 5.5 high; PM ตรวจรับ ไม่เปิดงานเพิ่มจากเอกสารนี้
| ID | ขอบเขต / dependency | ผู้ผลิตหลัก · model/effort · session | Gate / สถานะ |
|---|---|---|---|
| T1 | DTO runId/actionId/tick/ordinal/visualSeed/start/pulse/hit/cancel/end/shape/centre/facing/ruleset; event-key dedupe seed ภาพแยก sim RNG; non-rain เดิม 3 pulse ไม่ซ่อน 7 beat rain ไม่แก้ sim/tuning; หลัง OWNER-start | gameplay-programmer (Claude) · Sonnet 5.5 high · NEW reborn-vfx | Q1; รอ OWNER-start |
| T4 | slice/alpha/PMA once/trim/pivot/extrude/packer/manifest validator ตาม SPEC; หลัง T1 | asset-pipeline (Codex) · gpt-6.1-sol medium · NEW job | Q1; รอ OWNER-start |
| T5 | schema/atlas library และ registered placeholders 10 หมวด; 2/7/8 ไม่ต้องผลิตจริง; หลัง T4 | asset-pipeline (Codex) · gpt-6.1-sol medium · NEW job | Q1; รอ OWNER-start |
| T2 | Director/action record เดียว ADAPT fxV2Core/fxV2Lib/FireUltCore/rainPlan; ไม่เปิด core Meteor ซ้ำ/พก triangle caps/look Gen-1; active seed/age นอก adapter, seek events≤tick suppress เสียงย้อนหลัง duplicate draw ไม่ยิงซ้ำ restore active/วงเตือนก่อน input tier/กล้องไม่เปลี่ยน digest/pulse; หลัง T1/T5 schema | render-engineer (Claude) · Sonnet 5.5 high · CONTINUE reborn-vfx; PM Opus 5.5 xhigh ตรวจ interface | Q1; รอ OWNER-start |
| T3 | T5 atlas + T2; sprite/8-frame fire flipbook/material slot normal/add impact/light-pool baseline ไม่มี full-screen pass; batching เฉพาะติดกันไม่เปลี่ยน alpha/depth Layer 2 tuple actor runtime ปฏิเสธ 5–6; prewarm hard cap สำรอง core impact ตัด detail→decal/field รอง→meteor รอง/trail ไม่ตัด core/หัว/footprint/pulse | render-engineer (Claude) · Sonnet 5.5 high · CONTINUE reborn-vfx | Q1; รอ OWNER-start |
| T8 | ต่อ R3-V00 หลัง T3 + QA อิสระ v-fix2; rotated/clipped quad รวมใส ตรวจ texture alpha/silhouette แยก; allocation atlas/standalone/RT/peak ไม่ใช้ PNG bytes; total renderer/VFX attribution batch ปน marginal delta พร้อมข้อจำกัด | performance-profiler (Codex) · gpt-6.1-sol medium · NEW job | Q1 รวม v-fix2 ก่อนรับ instrumentation; ยังรอ |
| T7 | หลัง T2/T3/T8; controls เดิม + min/max/unit/reset, synthetic/replay/ruleset บนจอ, component toggles, diagnostic/export block เมื่อ offset>±1 tick หรือ footprint/blend/layer ผิด; duration/spawn rate ไม่เพิ่ม hit; seek/frame-step แยก tick-step | vfx-artist (Codex) · gpt-6.1-sol medium · NEW job | Q1; รอ OWNER-start |
| T6 | UV scroll/shader เล็กหลัง T3 baseline เทียบต้นทุน พร้อม flipbook fallback; distortion ปิดทุก tier ใน pilot ไม่เป็น dependency ของ gate | render-engineer (Codex) · gpt-6.1-sol high · NEW job ภายหลัง | Q1; ไม่ขวางคิวหลัก |
| A1 | brief ทั้ง 001/002 ส่งแล้ว [BRIEF](BRIEF-RB-VFX-001-002.md); artwork หลัง brief/ทบทวนตัวอย่าง | ทีม A · model/effort ไม่ระบุ · session เดียวตามคิว | brief delivered; artwork/asset approval ยังรอ |
| P1 | ส่วน A/B ของ 002 หลัง 001 ขั้น 1 และ 002 baseline; A1 artwork + T5/T7/T8 + asset APPROVED + คลิปเจ้าของ 16 เฟรม | vfx-artist (Codex) · gpt-6.1-sol high · NEW job; PM Opus xhigh รวมผล | Q1; ไม่มีคลิป A/B BLOCKED ตรวจ modular baseline ต่อได้ |
| P2 | หลัง production 001 + production/A-B 002/T8/Q1; ใช้ production art APPROVED ไม่ใช้ placeholder รับ device gate; PC/iPhone/Android จริง 30 นาที | PM ผู้ผลิตหลัก · Opus 5.5 xhigh · CONTINUE MAIN; เจ้าของทดสอบมือถือ | Q1; NOT TESTED ทั้งสามเครื่อง |
| Q1 | gate หลังทุก T/ขั้น pilot รวม QA อิสระ v-fix2 ที่ค้างก่อนรับ instrumentation | qa-test-engineer คนละผู้ผลิตตาม allocation ข้างต้น · NEW ต่อรอบ | ยังไม่รับ instrumentation/production pilot |
| R1 | หลัง P2/Q1 ส่งทีม A ตรวจภาพ→เจ้าของเลือก production pipeline | PM · Opus 5.5 xhigh · CONTINUE MAIN | ยังไม่เลือก engine/ไม่อนุมัติ implementation/assets/commit |
- **R14–R16 gate/metrics:** PC≥60 iPhone/Android≥30 ทุก tier; mobile-High 60 stretch แยก; 60-second windows+p50/p95/p99/เฟรม >50/100 ms ตลอด 30 นาที ไม่ใช้เฉลี่ยสั้น; ambient ใบไม้/ฝุ่นนับ VFX sprites/coverage/overlap/additive/draws; static ground/prop นับ renderer; VFX texture 8/16/24 MiB เป็นส่วนย่อย renderer 96/160/256 MiB shared allocation นับครั้งเดียว; n=200 overload ไม่ใช่ฉากผ่าน Low; งบ provisional ไม่รับรอง pack/device
- timing ปิด heatmap/readback/grid metrics; budget/capture seed/tick/กล้องเดียวกันพร้อม A/B instrumentation overhead; rAF pacing ไม่ใช่ GPU time; restart 5 zone transition 10 context loss/restore เทียบ baseline resources; ไม่สรุปเหตุ Three texture ค้างจาก loadZone/default textures จนหลักฐานครบ

RC-001 (Sprite Factory, [SPRITE_FACTORY_RESEARCH](SPRITE_FACTORY_RESEARCH.md)): **G0–G1 เปิดแล้ว** (OAR 14, เจ้าของ 2026-12-12) เป็นส่วนขยายของ R3-C01 · เพดานโควตา: G0 ≤3 จุด, G1 ≤10 จุดของสัปดาห์ · G1 เดิมใช้ท่า Walk 8 เฟรม ทิศ S และ E สองวิธี · G2 ต้องขออนุมัติใหม่

**G1 ปรับขอบเขตตาม [ADR-036](DECISION_LOG.md) (เจ้าของ 2026-12-12)** · session: 🟢 MAIN · Synes Online · REBORN รอบ 2
| ลำดับ | งาน | Agent | Model · thinking | สถานะ |
|---|---|---|---|---|
| 1 | ตรวจท่า Gen-1 จากไฟล์และกติกาการเล่นจริง | rigger-animator + performance-profiler | Codex gpt-6.1-sol · high | **เสร็จ** [ANIMATION_AUDIT_GEN1](ANIMATION_AUDIT_GEN1.md) · เหลือถ่ายจากเกมจริง |
| 2 | สเปกท่า Idle/Walk/Cast + ใบให้คะแนน | Team A seat | Codex gpt-6.1-sol · high | **เสร็จ** [DES-R006](DES-R006-teamA-hero-motion.md) |
| 2.1 | หุ่นจำลองเทียบท่าเก่า/ใหม่ (CPU เท่านั้น) | rigger-animator | Codex gpt-6.1-sol · medium | **เสร็จ**: พบว่าสเปก v01 ตั้งสะโพกสูงเกินขาของ Master (เอื้อมไม่ถึงพื้น) ภาพหุ่นไม่ใช้ต่อ |
| 2.2 | ต้นแบบท่าบนโมเดลจริงของเจ้าของ (CPU skinning + เรนเดอร์ 2D + ขอบ B) | PM | Claude Opus 5.5 · xhigh | **เสร็จ ร่างแรก**: GIF เดิน/ยืน/ร่าย เทียบท่าเก่า ส่งเจ้าของแล้ว · จุดแตะพื้นไถลค่ากลาง 0 ม./วินาที (ท่าเดิม 0.39) |
| 2.3 | ทีม A ตัดสินร่างแรก + สเปกท่า v02 | Team A seat | Codex gpt-6.1-sol · high | **เสร็จ**: ร่าง 56.4 → v02 **70.6/100** (เกณฑ์ 85) ยังไม่ผ่าน มี hard fail · ต้องมี rig จริง |
| 2.4 | รอบ 2: ใช้ท่า v02 เดิม แก้เทคนิค (มุมฉายใกล้พื้น, พื้นรองเท้าจริง + ข้อพับปลายเท้า, แยกกางเกง/โค้ต/แขนด้วยระยะบนผิว, สีแก้ม, ลายที่นอนม้วน) | PM | Claude Opus 5.5 · xhigh | **เสร็จ**: รองเท้าจมพื้น 4.31 → 0.78 px@128 · ผิวไหล่ยืด p99 2.70 → 1.83 เท่า · ยังไม่ให้ทีม A ให้คะแนนใหม่ |
| 3 | M1/M2 rig + เรนเดอร์ 3D→2D | rigger-animator | Codex gpt-6.1-sol · medium | รอโมเดล 3D + สเปก + ตรวจความร้อน |
| 4 | M3 AI วาดทีละเฟรม (≤40 ภาพ) ตามไกด์ท่า 36 ภาพจาก M2 | concept-prompt-artist | Codex gpt-6.1-sol · medium | **เสร็จ** 40 calls / 31 นาที / 3 จุดของสัปดาห์ · หลังจัดขนาด+ตำแหน่งตามไกด์ IoU ≥0.90 = 29/36 (รายงานแรก "0/36" เกิดจากการจัดภาพผิดของ PM) |
| 5 | QA อิสระ: ไถลเท้า, ต่อเนื่อง, หันทิศ, 64/128 px | qa-test-engineer (ไม่ใช่ผู้ผลิต) | Claude Opus 5.5 · xhigh | **เสร็จ**: ไม่มีวิธีใดผ่านครบ · จับบั๊กการเทียบของ PM ได้ (รองเท้า M1 หาย, M3 ผิดสเกล) แก้แล้ว |
| 6 | ตัดสินคุณภาพท่า | Team A seat → เจ้าของเลือก | Codex gpt-6.1-sol · high | **เสร็จ** [DES-R008](DES-R008-teamA-animation-route.md): M1 42.0 / M2 61.6 / M3 62.4 · เจ้าของเลือก 2+3 สำหรับฮีโร่ |
| 7 | M2 รอบถัดไปตามคำตัดสินทีม A + ไกด์ 38 ภาพ | rigger-animator | Codex gpt-6.1-sol · high | กำลังทำ (2026-12-13 01:50) |
| 8 | Pilot AI วาดทับ ≤40 ภาพ | concept-prompt-artist | Codex gpt-6.1-sol · medium | **เสร็จ 40/40 calls**: ผู้ทำรับ 0/36 ตามเกณฑ์เข้ม · QA อิสระ: ตัวเทียบ FAIR, เก็บ 9 แก้ 24 จาก 33 ภาพในคลิป · **เจ้าของรับแนวภาพ** · ต่อด้วยทดลองวาดทั้งท่าในแผ่นเดียว (≤12 calls) |
| 9 | ทดลองวาดทั้งท่าในแผ่นเดียว | concept-prompt-artist + Team A seat | Codex gpt-6.1-sol · medium | **เสร็จ 5 calls / 16 นาที / 2 จุดของสัปดาห์**: IoU เฉลี่ย 0.939 → 0.960, ต่ำสุด 0.860 → 0.943 · พื้นที่กระพริบ ชายเสื้อ 17.2 → 7.9, ขนนก 19.7 → 6.5 · ข้อเสีย: สีผ้าแดง/หนังเพี้ยนกว่า (ΔE 7.6/4.6) และนุ่มกว่าที่ 256 px · คาด 8 ทิศ × 3 ท่า = 24–30 calls · **G2: เจ้าของอนุมัติแบบมีเงื่อนไข 2026-12-13 ("ทำได้เลย")** = ถ้าทีม A ให้ผ่าน ทำ Flame Nomad ครบ 8 ทิศ เดิน/ยืน/ร่าย ~24–30 ภาพ · ตัวเดียว ไม่ใช่การผลิตหลายตัว · ถ้าทีม A ไม่ให้ผ่าน หยุดแก้ก่อน |
| 10 | หน้าเดินฮีโร่ (Canvas 2D ทดสอบ ไม่ใช่เลือก engine) ชุด A = 3D 8 ทิศ, ชุด B = AI แผ่นเดียว | API lane + PM | Claude Sonnet 5.5 (API credit) | ใช้ได้บน PC localhost · มือถือยังไม่ทดสอบ |
| 12 | API lane รอบ 3: เครื่องทำชุดฮีโร่ `tools/sheets`, สนามซ้อม Fire Bolt `sandbox/field`, รีวิว 2 รอบ | API lane (Claude Sonnet 5.5) | API credit | **เสร็จ push `3c1b087`** · reborn 442/442 (PM รันซ้ำ) · 6.88 USD · **เจ้าของลองบน PC 2026-12-13:** ความไวปุ่ม "ได้อยู่" · ท่าร่าย "พอได้ อาจแก้ในอนาคต" · เดิน "ช้าไป แต่ไม่มั่นใจว่าเกมจริงจะยังไง" → PM ทำชุดความเร็ว 1/1.5/2/3 ม./วิ ให้ลอง → **เจ้าของเลือก x2 = 2.0 ม./วิ** เป็นความรู้สึกเป้าหมายของการเคลื่อนที่หลัก (ไม่ใช่การเปลี่ยนค่า sim) → ทีม A ออกแบบท่าวิ่ง v01 เข้าคิวแล้ว · **ยังไม่มีท่าวิ่ง** (Gen-1 วิ่ง 5.2 ม./วิ) |
| 13 | ออกแบบท่าวิ่ง v01 ที่ 2.0 ม./วิ + ออกตัว/เบรก/วิ่งแล้วร่าย, 3D ครบ 8 ทิศ | Team A seat + rigger-animator | Codex gpt-6.1-sol · high | **เสร็จ** [DES-R012](DES-R012-teamA-hero-run.md) · อยู่ในสนามซ้อม (ชุด run) · **เจ้าของ: "ใช้ได้"** · PM เสนอวาดทับเฉพาะวงวิ่ง 8 ทิศก่อน ≤12 ภาพ **เจ้าของอนุมัติ 2026-12-13 ("วาดต่อเลย")** เข้าคิวต่อจาก G2 (ออกตัว/เบรก/เข้าร่าย ไว้ทีหลัง) |
| 14 | G2 วาด 8 ทิศ (Walk/Idle/Cast) | concept-prompt-artist + Team A seat | Codex gpt-6.1-sol · medium | **ครบ 24 แผ่น 192 เฟรม** ใช้ 24/30 calls · ผู้ทำ: ใช้ได้ 14 แผ่น อ่อน 10 แผ่น · ใส่ขอบ B แล้วอยู่ในสนามซ้อม (ชุด AI) · รอ QA อิสระ + ทีม A + เจ้าของให้คะแนน |
| 15 | วาดทับท่าวิ่ง 8 ทิศ | concept-prompt-artist | Codex gpt-6.1-sol · medium | **ครบ 8 แผ่น 64 เฟรม** ใช้ 12/12 calls · ผู้ทำ: 7 แผ่นมีเฟรมอ่อน (ปลายเท้า ลายชายเสื้อ) · อยู่ในสนามซ้อม (ชุด runAI) |
| 16 | QA อิสระทั้งชุด 4 ท่า × 8 ทิศ → ทีม A ให้คะแนน + ตอบคำถามสนามซ้อม 3 ข้อ | Codex คนละเซสชัน → Team A seat | Codex gpt-6.1-sol · medium / high | **เสร็จ** [DES-R010](DES-R010-teamA-hero-set-score.md): เดิน 70.6 ยืน 68.2 ร่าย 70.6 วิ่ง 72.6 รวม **70.5/100** · hard fail 1 (เดิน NE) |
| 18 | แก้แผ่นเดิน NE (จำเป็น), ร่าย SW, ร่าย W | concept-prompt-artist | Codex gpt-6.1-sol · medium | **เสร็จ 3 แผ่น ใช้ 3 ภาพ** (รวม G2 27/30) · hard fail เดิน NE แก้แล้วตามผู้ทำ + PM ดูภาพ · ใส่สนามซ้อมแล้ว · ทีม A ยังไม่ตรวจซ้ำ |
| 17 | **วิ่งไปยิงไป** (เจ้าของเลือก 2026-12-13): ออกแบบท่าช่วงบนขณะวิ่ง + เทียบวิธีประหยัดภาพ | Team A seat + rigger-animator | Codex gpt-6.1-sol · high | **เสร็จ** [DES-R011](DES-R011-teamA-run-and-shoot.md): ขาและช่วงบนแยกชั้น · อยู่ในสนามซ้อม (ชุด runShoot) รอความเห็นเจ้าของ · สนามซ้อมทดลองได้แล้วด้วย `?runcast=1` (แก้ใน worktree ของ API lane ยังไม่ commit; เทสต์สนามเดิม 31/31 ผ่าน) · ไม่เปลี่ยน damage/cooldown/hitbox/release tick · การวาดทับต้องขออนุมัติใหม่ |
| 19 | เก็บความรู้สึกสนามซ้อม: ขนาดชุด AI ถูกต้อง, หันตัวระหว่างวิ่งไม่หยุด, ไฟรวบ/ออกที่ปลายคทา, ท่าออกตัว/เบรก (ชุด 3D) | PM | Claude Opus 5.5 · xhigh | **เสร็จ 2026-12-14** · reborn 442/442 · แก้ใน worktree ของ `lane/reborn-tools` **ยังไม่ commit** · PC เท่านั้น |
| 11 | API lane รอบ 2: ตัวตรวจภาพ AI, หน้าเดินฮีโร่, รีวิวอิสระ | API lane (Claude Sonnet 5.5) | API credit | **เสร็จ push `01ff2c3`** ที่ `lane/reborn-tools` · reborn 387/387 (PM รันซ้ำ) · ใช้ ~4.2 USD · ไม่ merge |

PROPOSED: R3-A01 กับ P01 อาจเดินร่วมกันตาม report; Codex ทั้งหมดทีละงาน → K01/T01 หลัง Backup Gate → S01/C01 ตาม dependencies; K01 ไม่ dispatch งานอื่น

## งานเพิ่มจาก DES-R001 (2026-12-12) · ห้ามแทรกจน REBORN-003 ล่าช้า
| Task ID | Agent · Model · Effort | NEW/CONTINUE | Scope / Deliverable | Dependencies | QA gate | Quota | Status |
|---|---|---|---|---|---|---|---|
| R3-H01 | hr-agent-manager (ความรู้) · Codex gpt-6.1-sol · medium | NEW (ทีละงาน ห้ามแตก subagent) | ตรวจความสามารถ agent เดิม 8 ด้าน (2D Character Production, Sprite Pipeline, Equipment Layering, Tilemap, 2D Animation, Progression Balance, Item Economy, Mobile UX) · read-only · ระบุ gap จริงเท่านั้น | คิวหลัง R3-T01 | PM ตรวจรับ (Claude Opus xhigh) · agent ใหม่ = OAR 6 (ข) | Codex 5 ชม. ≤ 8 | **DONE** 2026-12-12 ([HR-R001](HR-R001-capability-check.md)): COVERED 1 · COVERED WITH DUTY CHANGE 6 · REAL GAP 1 (2D Character Production เฉพาะสาย A/B) · ยังไม่แต่งตั้งจนได้ผล pilot (OAR 6) |
| R5-L01 | render-engineer + asset-pipeline + rigger-animator (ความรู้) · Codex gpt-6.1-sol · medium | NEW (ทีละงาน) | Layered Character Sprite Research แบบ read-only ตามหัวข้อใน DES-R001 Q3 (ทำเอกสาร ไม่ผลิต asset) | ไม่ขวาง S01/C01: เริ่มเมื่อคิว Codex ว่าง | PM ตรวจรับ + ทีม A | Codex 5 ชม. ≤ 15 | BACKLOG (research ได้ / production หลัง Gate) |
| R5–R17 | ตาม roadmap | – | Approved Design Backlog ([DES-R001](DES-R001-teamA-progression-equipment.md)) | Gate R4 ผ่าน + DES + owner อนุมัติ | – | – | BACKLOG |
