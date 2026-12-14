# QA_STANDARDS — REBORN
Status: DRAFT (PROPOSED)
Owner agent: qa-test-engineer + mobile-qa + performance-profiler
Date: 2026-12-11
Sources: [Team A §1/7](REVIEW-teamA-REBORN-001.md), [report §10/15/17](REBORN-001-002-REPORT.md), [ADR เดิม](../DECISIONS.md), [known issues](../qa/KNOWN_ISSUES.md), [legacy perf](../qa/perf-stage1/README.md), [HUD QA](../qa/hud02/README.md)
Generation: REBORN · Revision: R3-K01 draft 1

## Evidence contract
PROPOSED: ทุกผลบันทึก task, generation, source commit + local diff, build ID/URL, ruleset/mapHash, device/OS/browser, renderer, scenario, duration, settings และ raw evidence links
PROPOSED: แยก VERIFIED(document) จาก runtime result; FAIL/BLOCKED/NOT TESTED ต้องคงไว้; ห้ามเอาผล Gen-1 หรือ SwiftShader ไปประกาศ device PASS ของ REBORN
PROPOSED: reviewer แยกจากผู้ผลิตตาม task gate; ตรวจเฉพาะขอบเขตงาน ไม่เพิ่มงานหนักเพื่อสร้างหลักฐานเอกสาร

| Gate | Acceptance / evidence | สถานะ K01 |
|---|---|---|
| Document QA | relative links resolve ที่ repo destination, source/approval labels, ADR numbering, header/line limit, public-safe content | PROPOSED: local static check; independent QA ยังไม่ยืนยัน |
| Backup Gate | restore แยกจริงครบ refs/stash/disk/index/untracked/ignored production assets ตาม report §5.2 | UNVERIFIED |
| Sim / replay | Gen-1 replay compatibility; renderer ไม่เปลี่ยน sim/hitbox; server authority ตาม ADR-002 | NOT TESTED |
| Visual Gate | ทีม A ตรวจ in-game เทียบ visual target; motion, sorting, occlusion, navigation, HUD และ VFX clarity | NOT TESTED |
| Performance Gate | DES-R003: PC≥60, iPhone/Android≥30 ทุก tier รวม PC-Low 60/mobile-High 30; mobile-High 60 stretch แยก; production art APPROVED sustained 30 นาทีแยกเครื่อง ไม่ใช้ placeholder รับ gate | NOT TESTED ทั้งสาม |

## Visual / input checks
- Team A decision (REBORN-REVIEW-001): C1 ตรวจภาพสีและขาวดำ; telegraph เหนือ World VFX ไม่ถูก mask/day-night grade; เปลี่ยนกฎสีเฉพาะ REBORN แล้ว (owner OAR 10, 2026-12-11, [ADR-031](DECISION_LOG.md))
- Team A decision (REBORN-REVIEW-001): C4 วงเตือนไม่หายแม้แต่เฟรมเดียว; เริ่ม Basic Fire Bolt + Meteor Storm; alpha 0.25 เป็นค่าทดลองชั้นตกแต่งที่ซ้อนตัวละคร
- Team A decision (REBORN-REVIEW-001): C6 ตรวจ wide/close, foot anchor, danger-fit, portrait framing; ห้ามแก้ sim/hitbox เพื่อแก้ภาพ
- PROPOSED: ตรวจ before/after และภาพเคลื่อนไหว day/night; HUD/touch/safe areas ต้องไม่บัง player/enemy/warnings; ตรวจ input จริงก่อนรับผล
- PROPOSED: spike ใช้ placeholder ลงทะเบียนได้ตาม S01; ไม่ถือ placeholder เป็นภาพผ่าน Visual Gate
- Team A decision (DES-R003 แก้ DES-R002): เกณฑ์ VFX (Layer 5 isolation, สี/ขาวดำ, windup, footprint, alpha, overlap, pool/lifecycle, FPS ตามอุปกรณ์ทุก tier) อยู่ที่ [VFX_STANDARD §D](VFX_STANDARD.md); classification แยก quality: Fire Bolt Basic 3 ทุก tier projectile/trail/impact ไม่มี cast charge/sparks แยก; Meteor Ultimate 8, Low ตัด decal+sparks เหลือ 6 คง light-pool; residual หมวด 6 [P+1,P+6)=5 tick≈167 ms ไม่ใช้ Fire Ring/ไม่มี DoT; ground flat ฉายครั้งเดียว q=.65/v=.76 ตาม [SPEC §4](VFX_ASSET_SPEC.md)
- QA อิสระคนละผู้ผลิตหลังทุก T/ขั้น pilot รวม v-fix2 ที่ยังค้างก่อนรับ instrumentation; brief ทั้งสองสกิลส่งแล้ว แต่ implementation/asset จริง/engine ยังรอเจ้าของ; ไม่มีคลิปเจ้าของ 16 เฟรมให้ A/B BLOCKED แต่ตรวจ modular baseline ต่อได้ ห้ามแต่งผล

## Performance evidence
PROPOSED (เป้าหมายตาม report): เก็บ FPS/frame time/spikes, memory/texture memory, draw calls, load time, leaks, thermal throttling, max monsters/max VFX และ load/unload/restart
PROPOSED: รายงานต่อเครื่องและ scenario แยกกัน; งบ memory/batching/จำนวน sprite ที่ยังเป็นข้อเสนอใน report ไม่เปลี่ยนเป็น accepted limits โดย K01
- **R14–R15:** ambient particles ใบไม้/ฝุ่นนับ VFX sprites/coverage/overlap/additive/draws ตามจริงแม้ชื่อ environment; static ground/prop นับ renderer; rotated/clipped quad รวมส่วนใสเป็น coverage budget แยก texture alpha/actor silhouette สำหรับ alpha จริง overlap/ภาพเสี่ยง; total renderer และ VFX attribution แยก batch ปน marginal delta พร้อมข้อจำกัด ไม่อ้าง VFX-only draws ตรงตัว
- VFX texture 8/16/24 MiB เป็นส่วนย่อย renderer L/M/H 96/160/256 MiB ไม่บวกเพิ่ม; allocation ledger atlas/standalone/RT/peak load จริงไม่ใช้ PNG bytes shared allocation นับครั้งเดียว; n=200 overload ไม่ใช่ฉากผ่าน Low; งบ provisional ยอดจอง SPEC ไม่รับรอง pack ลง/ผ่านเครื่อง
- **R16:** รายงาน 60-second windows+p50/p95/p99/เฟรม >50/100 ms ตลอด 30 นาที ไม่ใช้เฉลี่ยสั้น; timing ปิด heatmap/readback/grid metrics; budget/capture แยกรอบ seed/tick/กล้องเดียวกันพร้อม A/B instrumentation overhead; rAF pacing ไม่ใช่ GPU time
- restart 5, zone transition 10, context loss/restore เทียบ baseline resources; ไม่สรุปเหตุ Three texture ค้างจาก loadZone/default textures จนหลักฐานครบ; PC/iPhone/Android production pilot NOT TESTED; iPhone สองรอบ≈80 วินาทีเป็น discovery ไม่ใช่ device gate/engine winner
OAR 4 ยืนยันแล้ว 2026-12-11 (เครื่องเสถียร): Blender/render/benchmark ทำได้ผ่าน heavylock ทีละงาน; ต้องมีสิทธิ์ install/pilot OAR 3/12 ก่อน S01; heavylock ทีละงาน
NOT TESTED: K01 ไม่ build/test/server/Blender/render/benchmark หรือทดลองอุปกรณ์; static document verification ไม่ใช่ runtime QA
