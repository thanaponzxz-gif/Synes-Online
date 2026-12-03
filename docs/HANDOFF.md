# Handoff: Synes Online

> **คำสั่งเจ้าของ 2026-11-28 (ชั่วคราวถึงรีเซตวันจันทร์ 2026-11-30):** ให้ทีม B ใช้ Fable 5.2 (`claude-fable-5-2`) effort medium ให้เกิดประโยชน์มากที่สุด · แชตหลักและเซสชันสายงานทั้งสองเปลี่ยนแล้ว · แทนคำแนะนำรุ่นต่อขั้นใน CLAUDE.md 5.2 ชั่วคราว · หลังรีเซตให้ถามเจ้าของว่ากลับไปใช้รุ่นใด

## สาย W2-G 2026-12-02 (Claude Opus 5.5) · ต้นแบบการนำเสนอบอส `?bossfx=v2` (ภาพอย่างเดียว, ปริซึมแบ็กเท่านั้น)

- **อ่านก่อน:** `docs/qa/w2-g-bossfx/README.md` (หัวข้อ "การแก้หลัง QA-G" ก่อน แล้วข้อเท็จจริง / ทางเลือกของ Claude 8 ข้อ / ข้อเสนอ / สิ่งที่ยังไม่ทราบ)
- **แก้หลัง QA-G (Codex FAIL/hold ของ `d38f32c`, รายงาน `docs/qa/w2-g-bossfx-qa/`):** (1) งบรายงานเป็นส่วนต่างทั้งเฟรมแล้ว (2) ตัวบอสหายที่ 0.45 วิ ตามเดิม การสลายย้ายไปเป็นเศษแสงใน mesh ของโมดูล → ช่วงชนะ +23/+23/+43 → **+3/+3/+3 calls**, ทุกช่วงสูงสุด +3 (Medium รวม Rendering V2 = +5 จาก +8) (3) สีสงวนตามเกณฑ์ HSV ของเจ้าของ แยกใหม่/สืบทอดทีละพิกเซล: เฟส 2 ไม่ย้อมแสงท้องฟ้าแล้ว (ดันทองของผู้เล่นเข้าเกณฑ์) → วงเตือนเฟส 2 เปิด/ปิด ก่อน 21/14, 35/28, 39/31 → หลัง 14/14, 28/28, 31/31 · ใหม่หลังแก้ Medium/High 0, Low 6 px (REVIEW) · `npm test` 735/735 · typecheck · lifecycle 20/20 · identity ของ QA-G (base/base 50/81) ยังเปิดอยู่
- **ทำอะไรไป:** เปิดฉาก (ฮาโล, คริสตัลเรือง 2 จังหวะ, วงระลอก, ฝุ่น, การ์ดชื่อ DOM) · เปลี่ยนเฟส (ประกาย, คลื่นกระแทก, ผลึกตก, แสงฟ้าไปทาง violet) · มึนงง (อัญมณีกระเด็น, วงพื้น 1.25/วิ, ประกาย) · ชนะ (บอสสลายเป็นแสง, เสาแสงแคบ, ลานสว่างช้า ๆ, afterglow) · ขับด้วยเหตุการณ์ sim ไม่แตะ sim/server/ruleset/กล้อง · โค้ดใหม่ `src/exp/bossFxV2.ts` + `bossFxCore.ts`, hook `view.ts` +4, `main.ts` +3 · hook เสียง `onIntroPeak` / `onPhaseShift` / `onVictoryPeak` (ไม่มีเสียง)
- **ผลทดสอบ:** `npm test` 734/734 · typecheck ผ่าน · lifecycle 20/20 (build ของสาย, SwiftShader) · ปิด flag เทียบ `e8322d8` เหมือนทุกพิกเซล 80/81 เฟรม (ต่างเท่ากับตัวควบคุม e8322d8 กับตัวเอง 78/81) · งบ +3 call ช่วงไฮไลต์ / +0 (Low) +1 (Medium/High) ระหว่างสู้ · texture/program ใหม่ 0 · ผู้เล่นและขอบวงเตือนเปลี่ยน 0 px ในช่วงจริง · Android / iPhone: ยังไม่ได้ทดสอบ
- **commit:** branch `lane/boss-fx-v2` (ในเครื่อง, ไม่ push/merge ตามคำสั่ง)
- **งานค้าง:** ทีม A ตัดสินทางเลือก 8 ข้อ → ถ้าผ่าน เล่นเวลาจริงบน iPhone `#debug` เทียบ FPS เปิด/ปิด · ruleset นินจา + `?boss=old` ยังไม่ได้ถ่ายหลักฐาน · PM merge เมื่อพร้อม

## กะกลางคืน 2026-12-02 (PM · Claude Fable 5.2) · คำสั่ง Autonomous Night Shift + ประเมินชุดธรรมชาติ

- **อ่านก่อน:** `docs/night-2026-12-02/MORNING_REPORT.md` (รายงานเช้า + Approval Board A1–A17) · checkpoint `docs/night-2026-12-02/QUEUE.md`
- **ทำอะไรไป:** ศึกษา 13 หัวข้อ (N-01…N-13, ติด 1: case study) · สั่ง Codex เองผ่าน `codex exec` (CX-1, CX-3, ตรวจ Blender 2 ชุด) · แก้บั๊ก texture รั่วตอนเริ่มรอบใหม่ · ประเมินชุดธรรมชาติ 2 ชุด + ความเห็น 7 บทบาท (`15-nature-packs-evaluation.md`)
- **ผลทดสอบ:** `main` 718/718 · `lane/restart-texture-leak` 720/720 + typecheck · lifecycle 20/20 (Codex, SwiftShader) · Android / iPhone: ยังไม่ได้ทดสอบ
- **commit:** `6b06578` (`lane/restart-texture-leak`, ในเครื่อง) · commit เอกสารของกะนี้บน worktree `.claude/worktrees/pm-main` (ในเครื่อง) · **กะนี้ไม่ push/merge/deploy** ตามคำสั่ง
- **งานค้าง:** คำตอบทีม A ต่อ DES-022 ยังไม่มา (กรอก §11, ตรวจ C1–C13, ฉบับแก้ DES-007) · merge + push หลังเจ้าของตอบ A1/A2 · CX-3 อยู่ใน inbox ของ worktree `C:/SYNES_ASSETS/_repo_worktrees/cx1-qa` (ยังไม่นำเข้า) · OA-4 บอสปูบน Pages
- **ของนอก repo:** `C:/SYNES_ASSETS/_work/usn_eval_2026-12-02`, `…/megakit_eval_2026-12-02` (ผล Blender + ภาพ) · `C:/SYNES_ASSETS/_archive/hero001-rig-source-2026-12-02/` (สำรองต้นทาง rig)
- **วิธีสั่ง Codex จาก Claude:** `codex exec -s workspace-write -C . -o <ไฟล์ผล> - < prompt.txt` (นอก repo เพิ่ม `--skip-git-repo-check`) · Blender MCP ฝั่ง Codex ถูกบล็อกที่ขั้นอนุมัติ จึงใช้ Blender headless
- **โมเดลขั้นถัดไป:** Opus เขียนใบขอออกแบบงบ/วัสดุ asset ธรรมชาติ และตรวจคำตอบทีม A · Sonnet นำ CX-3 เข้า + เครื่องมือ dev · Fable เฉพาะ RIG-0/สถาปัตยกรรม

## แผนจันทร์ 2026-11-30 (รวมคำตอบทีม A + ทีม B สองสาย) · PM · 2026-11-29

> **อัปเดต 2026-11-29 ค่ำ:** Codex (ทีม A) ติดลิมิตรายสัปดาห์ ใช้ได้อีกครั้ง 2026-12-01 22:33 (เจ้าของยืนยัน) ขั้นที่ต้องให้ทีม A ตอบหรือตรวจ (ข้อ 2 และการตรวจรับ DES-013) **เลื่อนไปหลังเวลานั้น** งานที่ทีม B ทำเองได้ทำต่อ
> **2026-11-30 ด่าน 2:** DES-017 (PM ทีม B ออกแบบแทนทีม A, ADR-016) เจ้าของเลือกธีม A ป่าใบลมผลึก → ขั้น 1 กล่องเทา ruleset `ninja-stage2-1` (branch เซย์ริน `efecba3`) → /seyrin/ gh-pages `37765f6` (เจ้าของสั่ง "อัปเดตเลย") เปิดด้วย `?stage=2` · vitest 650/650 · Android / iPhone ยังไม่ได้ทดสอบ · ขั้นถัดไป: แสง/สีของป่า, มอนหัวหน้าฝูง, ยาในโพรง, บอสใหม่ (ต้องอนุมัติผลิต)
> **2026-11-30 (ต่อ):** เจ้าของสั่ง "ปรับลดจำนวนมอนลงอีกนิดนึง" → ค่าเริ่มต้น 30 ตัว (12 คู่) `564b87a` → /seyrin/ gh-pages ล่าสุด (เจ้าของสั่ง "อัปเดตเลย")
> **2026-11-30 เจ้าของสั่ง "ใส่มอนกับสกิลเข้าเกมเลย":** branch เซย์ริน `047ff12` (push แล้ว, **ขึ้น /seyrin/ แล้ว: gh-pages `25f75cb`, index `index-BxjUxfKz.js`, เจ้าของสั่ง "อัปเดตเลย" 2026-11-30**) = merge `exp/vfx-layered` (VFX หลายชั้น v03) + `exp/dense-monsters` แล้วเปิดเป็นค่าเริ่มต้นบนหน้าเซย์รินแบบออฟไลน์: มอนคู่ระดับ 2 (38 ตัว + บอส) วาดด้วยมอนคลัง 13 ชนิด · ปิดได้ด้วย `?dense=0`, `?vfx3d=0` · ไฟล์ `public/assets/models/monlib/` 13 glTF (Quaternius Ultimate Monsters, CC0, มี License.txt) เข้า repo ตามคำสั่งนี้ · **PM ทีม B ตรวจ B1–B10 ของ VFX แทนทีม A แล้ว: ผ่านสำหรับหน้า review** (เจ้าของสั่ง 2026-11-30 "ตอนนี้ทีมเอไม่พร้อม มีทีมบี pm จัดการแทน") · ทุกค่าเป็นค่าชั่วคราว ให้ทีม A ตรวจย้อนหลังเมื่อกลับมา · บิลด์ 6.3 → 12 MB · PC: vitest 646/646, typecheck, รันบอต 30 วินาทีไม่มี error (216 draw calls สูงสุด) · Android / iPhone ยังไม่ได้ทดสอบ · ยังไม่ได้ลง `docs/ASSETS.md` และยังไม่ได้เขียน ADR สำหรับข้อยกเว้น ADR-007 นี้
> **เจ้าของสั่ง "ผู้จัดการ จัดการเลย" (2026-11-29 ดึก, โควตาสัปดาห์เหลือราว 5%):** (1) อัปเดต /seyrin/ ด้วยบิลด์แก้บั๊ก → gh-pages `40cb151` (ต้นทาง `5ab6ff6`, index `index-CJrKdYc6.js`, ไม่มีไฟล์ monlib ในบิลด์) · (2) รายงาน Monster Audit ที่ติดขึ้น GitHub: PM ตัดสิน **คงไว้** (ไม่มีข้อมูลส่วนตัวหรือไฟล์โมเดล และลบจากประวัติไม่ได้โดยไม่ force-push) · (3) PixelFX: ไม่พบในเครื่องและ repo → BLOCKED รอเจ้าของบอกชื่อชุด ไม่ค้นต่อ · `lane/free-roam` ยังไม่ push ตามคำสั่ง · งานถัดไปทั้งหมดรอทีม A หลัง 2026-12-01 22:33 เพื่อประหยัดโควตา
> **REQ-015 (2026-11-29):** เจ้าของขอ "เพิ่มมอนเข้าไปในแมพเยอะๆเป็นกลุ่มๆ ถามทีม" → เขียนใบขอ `docs/design/REQ-015-more-monsters-in-groups.md` แล้ว **ยังไม่ได้ส่ง** (Codex ติดลิมิตถึง 2026-12-01 22:33) ส่งพร้อม REQ-014
> **งานทีม B 2026-11-29 ค่ำ (branch เซย์ริน `5ab6ff6`, ยังไม่ขึ้น Pages, หลักฐาน `docs/qa/teamB-2026-11-29/`):**
> - **D3-B หน่วยความจำรั่วตอนเริ่มใหม่: แก้แล้ว** เดิม +13 geometry และ +1 texture ต่อครั้ง → หลังแก้ 20 และ 60 ครั้งคงที่ 36 geometry / 15 texture / DOM 278 (Edge บน PC, 844×390) ยังไม่ได้วัดบนมือถือ และยังไม่ได้วัด heap ของ JS
> - **กล้อง 3 จุด: แก้แล้ว** (ใช้ตำแหน่งบอสที่วาดจริง, VFX อัปเดตหลังกล้อง, แรงสั่นค้างค่าไว้ตอนหยุดเกม) สู้บอสด้วยบอต 3 ขนาดจอไม่มี error · **ยังไม่ได้เทียบภาพก่อน/หลังด้วยตา** · ยังไม่ได้ทำ: fade แบบ `dt*10`, เงา snap, allocation ใน `pullNeeded`
> - **ปุ่มโปร่งกับวงเตือนจริง: ผ่านบน PC** 844×390 และ 1200×896 ปุ่มโปร่งขณะมีวงเตือน 87 และ 57 ตัวอย่างจาก 400 (ปุ่มโปร่งตอนไม่มีวงเตือนคือกรณีบอส/เสาอยู่ใต้ปุ่ม ตามดีไซน์เดิม)
> - **ตัวเลขดาเมจกับกรอบใหม่: ผ่านบน PC** 696 ป้ายที่วาดจริงใน 3 ขนาดจอ ทับกรอบปุ่ม 0, ทับมิเตอร์อัลติ 0, ใกล้สุด 6.9 px
> - vitest 646/646, typecheck ผ่าน · lifecycle ไม่ได้รันรอบนี้
> งานใหม่วันนี้: สกิล gamedev 4 ตัวระดับโปรเจค (`docs/SKILLS.md`) · REQ-013/DES-013 ผิว HUD ตามภาพอ้างอิงของเจ้าของ (จอยไม่แตะ): ขั้น A ชุดปุ่มเข้าหน้า Seyrin แล้ว (`9b0aa09`) และขึ้น `/seyrin/` (gh-pages `7ca2412`) · ค้าง: ทีม A ตรวจรับชุดภาพ A1 + ตัดสิน 3 จุดที่ทีม B เลือกเอง (ดู REQ-013 §5), ขั้น B (กรอบ HP, portrait, ม้วนคำแนะนำ, ป้าย) ยังไม่ผลิต, มือถือจริงยังไม่ได้ทดสอบ · DES-012 (ซ่อนจอย) พักไว้และ revert แล้ว
**สถานะ:** หน้า `/seyrin/` = บิลด์ `eae1d29` (gh-pages `ffe2cc7`): เซย์ริน P1 + VFX รอบ 3 + ปู v03 · ยังไม่มีผล iPhone/Android · เครื่องเจ้าของดับ 2 ครั้ง 2026-11-28 (16:34, 23:30; Kernel-Power 41) ตอนรันงานหนัก สาเหตุยังไม่ทราบ
**ลำดับที่ทีมเสนอ (ยังไม่เริ่ม):**
1. กติกาเครื่อง: รัน QA/Blender ทีละชุด ไม่ซ้อน ปิด dev server ที่ไม่ใช้ จดว่าดับตอนไหน (ทีม B เซย์ริน, Sonnet, เล็ก)
2. Codex ตอบคำถาม 6 ข้อใน `DES-010-teamB.md` §8.5 (อยู่บน branch เซย์ริน ยังไม่อยู่ใน lane นี้) → ทีม B แก้ตาม (เล็ก–กลาง)
3. แถวชื่อบนกรอบ HP เข้า protected HUD ของ DES-008 (สายเลขดาเมจ, `src/ui/floaters.ts`, เล็ก)
4. PM merge `claude/seyrin-engine-0af27e` เข้า `lane/free-roam` (Opus ตรวจ, กลาง) · สายเลขดาเมจขอให้ดู `actorRect` ใน `src/render/view.ts` ก่อน merge
5. D3-B = geometry/buffer ที่ด่านทิ้งต่อการเริ่มใหม่ (สายเลขดาเมจวัด VAO +19 / buffer ~98 ต่อรอบ, สายเซย์รินพบ geometry 21 ชิ้น น่าจะเรื่องเดียวกัน): ทั้งสองสายเสนอให้สายเซย์รินเป็นเจ้าของ `src/render/` จน merge และแก้ D3-B · สายเลขดาเมจตรวจด้วย `tools/qa/dmg-heap.mjs` (กลาง–ใหญ่, รันหนักรอเครื่องพร้อม)
6. เก็บผลมือถือจากหน้า `/seyrin/` ปัจจุบัน (ต้องมีเจ้าของและเครื่อง) แล้ว D3-C วัด perf หลัง D3-B
**ไม่ทำพรุ่งนี้ (ทีม A):** ปู v04, ลด mesh ไล่เป้าอ่อน, เซย์ริน P2/ผ้าเต็มชุด, Hero 002 · ไม่รัน Blender/benchmark/lifecycle ยาวพร้อมกัน
**รอเจ้าของ:** มี Android/iPhone ให้ลองไหม · โมเดลหลังโควตา Fable รีเซ็ต (ทีมเสนอกลับไปใช้ CLAUDE.md ข้อ 5.2) · โค้ดทดลอง Hero 002 เก็บหรือถอด · ตอนเครื่องดับเปิดอะไรอยู่

## เซย์ริน: ระบบโหลด P1 + `ninja-roam-1` (DES-009) · 2026-11-28 · เซสชันสายงาน Claude Code บนเครื่องเจ้าของ
- **ทำอะไร (branch `claude/seyrin-engine-0af27e`; PM merge `04bd570` เข้า `lane/free-roam` 2026-11-28 ตามคำเจ้าของ "ทำเลย", ไม่ได้อัปเดต Pages):** `f29c772` golden replay ruleset เก่า (ฐาน `fc1ada5`) · `c90401a` ทางโหลด SkinnedMesh + ตรวจ manifest · `5dbe2ab` โหมดดูท่า `?seyrin=preview` (dev + loopback) · `be129e8` กติกา `ninja-roam-1` ครบตาม DES-007 §3/§8.3/§8.4 ใน `shared/sim/ninjaWorld.ts` + server (ต้องตั้ง `SYNES_REVIEW_RULESETS=1`, ไม่ให้รางวัล) + ทางเข้า dev `?ruleset=ninja-roam-1` ด้วยตัวสำรอง Wayfarer · รายละเอียด DES-009 §10
- **ผลทดสอบ (PC เท่านั้น):** `npm test` 426/426, typecheck, build, lifecycle 20/20, `ninja-placeholder` 9/9, `seyrin-preview` 28/28, golden ruleset เก่า 39/39 ไม่เปลี่ยน · tuningHash `ninja-roam-1` = `2b75fe5c62d333f8` · บิลด์ production ไม่สนใจ flag · **Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ**
- **ยังไม่มีไฟล์ G1/P1:** ไม่ได้นำไฟล์ Hero 001 ใดเข้าเอนจิน · ภาพ/QA ใช้กล่องทดสอบจากโค้ดหรือ Wayfarer = **ยังไม่ผ่าน asset**
- **คำถามถึงทีม A:** 17 ข้อใน DES-009 §10.4 → **ทีม A ตอบแล้ว (§10.5):** รับบางส่วน ไม่รับ merge `be129e8` จนแก้ 7 ข้อ (ทางพุ่ง/เข็มข้ามช่องที่ยืนไม่ได้, เข็มชนที่ปลายระยะพอดี, Auto ตรวจทางพุ่งแบบต่อเนื่อง + ศัตรู, hop กั้นทาง, expire ก่อน Auto, Auto อ่าน `PLAYER.radius`, client กับผล review) + เครื่องมือ P1 (weight, `poseHolds`, สเกล 1.00) → **แก้ครบใน `7bbb8bc`** · test 450/450, lifecycle 20/20, ninja-placeholder 9/9, seyrin-preview 29/29 → **ทีม A รอบ 2 (§10.6):** ผ่าน 7 ข้อ + P1, ค้าง LOS ขอบพื้น/ประตู (Q10) และค่าคลาดเข็ม 1e-9 → แก้ใน `d9c4fb9` · test 453/453, lifecycle 20/20, ninja-placeholder 9/9 · tuningHash `ninja-roam-1` ใหม่ `99b89137029a1d8b` → **ทีม A รอบ 3 (§10.7): รับให้ merge ได้** (Engineering ขั้น 1–3; ไม่ใช่อนุมัติ asset/เผยแพร่)
- **ต่อหลังรอบ 3 (§10.8, ยังไม่ต่อเข้าเกม):** `1e9cdb1` แผนท่าจากนาฬิกา sim (`animPlan.ts`) + ตัวขับ AnimationMixer แยกท่อนบน/ล่าง/additive (`mixerDriver.ts`) · `9038023` ผ้า spring ตาม DES-007 §5 (`cloth.ts`) + ตัววัดบน rig ทดสอบ `tools/qa/seyrin-cloth.ts` · test **491/491**, typecheck, build, lifecycle **20/20** (:8081) · CPU ผ้า p95 ≤ 0.05 ms/เฟรม (Node บน PC, rig ทดสอบ) · คำถามทีม A 12 ข้อใน §10.8 → **ทีม A (§10.9): รับบางส่วน** แก้ 6 ข้อใน `d39aa0b` (ท่าหลังชนะ, NaN ผ้า, เพดาน snap 10° + ขอบข้าง 0.35 ม., ท่าที่แสดงของ Low รุก proxy, mask hit_add, lift ค้างตอนส่งต่อ) · test **503/503**, lifecycle 20/20 → **ทีม A ตรวจซ้ำ (§10.10): รับบางส่วน** ค้าง NaN เหนือผ้า + Low 900°/s → แก้ใน `7c900c8` (ตรวจ NaN ตอนสร้าง/ระหว่างเล่น, Low พา state ตามรากสาย + เพดาน 600°/s บนจอ, proxy interpolate ตามเวลาขั้นแก้บั๊ก 144 FPS) · test **505/505**, lifecycle 20/20 → **ทีม A รอบ 3 (§10.11):** ข้อ 2 ผ่าน, ข้อ 3 ค้างกรณี 144 FPS (cone หลังเพดานดัน pose เกิน 4.17°) → แก้ใน `81de3db` (ทิศที่แสดง = จุดใกล้สุดใน cone∩เพดาน ก่อนและหลังการดัน) · test **506/506**, lifecycle 20/20 → **ทีม A ตรวจ `81de3db`: รับ** (Engineering เตรียม P2; เทสต์ CPU ผ้าล้ม 1 ครั้งตอนเครื่องมีงานอื่น แยกรันผ่าน) · เหลือ conflict เดียว: ผ้าเอวติดพื้นตอนล้มบน fixture (รอท่า down จริง) · ไม่แตะ `view.ts`/`main.ts`/HUD/`shared/` ในรอบนี้
- **ไฟล์ P1 จริงเล่นได้แล้วบน dev server (§10.12, คำสั่งเจ้าของ):** `SYNES_SEYRIN_DIR=<inbox> npx vite --port 5181` แล้วเปิด `http://localhost:5181/?ruleset=ninja-roam-1&offline` (`&placeholder` = ร่างสำรอง) · ท่าแทนชั่วคราว 14 คลิป (`standIns.ts`) และการเล่นด้วยไฟล์ P1 เป็นข้อเบี่ยงจาก DES-009 รอทีม A ตรวจย้อนหลัง · ผ้าปิด solver · test 512/512, lifecycle 20/20, seyrin-play 11/11 · ไฟล์และภาพไม่เข้า git
- **Hero 002 ทดลอง (DES-011, 2026-11-28, ผลเต็ม `docs/design/DES-011-teamB.md`):** `?hero=hero002` เฉพาะ dev server (ค่าเริ่ม = เซย์ริน, บิลด์ทุกแบบไม่มีตัวนี้) · ตัวตรวจมี profile แยก ไม่คลายของเซย์ริน · ไฟล์ T0 ผ่านทุกข้อ · ในเกม: สูงเท่าเซย์รินแต่พื้นที่บนจอ ~54%, จากด้านหลังเป็นเงาดำ, ดาบ/VFX ตรง socket, ตาแดงมองไม่เห็นที่ 844 px · test 623/623, typecheck ผ่าน · ค้าง: QA เบราว์เซอร์ Medium ไม่นิ่งตอนเครื่องไม่ว่าง (ต้องรันซ้ำบนเครื่องว่าง), perf/lifecycle/มือถือยังไม่ได้ทดสอบ
- **รอบ 3 คำตอบ §11 + VFX ข้อ 5–9 + ปู v03 (2026-11-28, ผลเต็ม `docs/design/DES-010-teamB.md` §8):** ป้าย REVIEW อันเดียวในแถวชื่อ + "ข้อมูลบิลด์ทดสอบ" ในเมนูพัก · เศษหดจนหาย · สัญลักษณ์ตอนปูบัง (+1 draw เฉพาะตอนนั้น) · กรอบบนจอจากผิวที่แสดงจริง · v03 เป็นค่าเริ่ม (dev + บิลด์สาธารณะ, ยังไม่ขึ้น Pages) · test 646/646, lifecycle 20/20, QA เบราว์เซอร์ผ่านทุกชุดบน PC · Android / iPhone ยังไม่ได้ทดสอบ · งานค้าง: คำถาม 6 ข้อใน §8.5, geometry ที่ด่านทิ้ง 21 ชิ้นต่อการเริ่มใหม่ (issue เดิมของด่าน)
- **บิลด์สาธารณะโหลดปูได้ (2026-11-28, เจ้าของสั่ง "ขึ้นเว็บเลย", REQ-010 §5):** `SYNES_SEYRIN_PUBLIC=1 SYNES_SEYRIN_DIR=<inbox> npx vite build` ออก `seyrin-boss/boss.glb` + `boss.manifest.json` (stem ค่าเริ่ม `mon_boss_crab_v02`, ตัวตรวจไม่ผ่าน = build ล้ม) · หน้าเว็บโหลดจาก `./seyrin-boss/` ไม่ได้ = ปริซึมแบ็ก, มาช้า = ต่อกลางรอบ · บิลด์ปกติไม่มีไฟล์/โค้ดปู · ตรวจด้วย `tools/qa/crab-public.mjs` 8/8 (PC) · **ทีม B ไม่ได้ขึ้น Pages; PM เป็นคน publish** · ป้ายบนจอยังเขียน "REVIEW ยังไม่อนุมัติ" และ "inbox"
- **รอบ 2 ปู v02 + คำตอบ G1–G13 + คำตอบ F1–F8 (2026-11-28, `8fbba52`, `ca7f8b6`, ผลเต็ม `docs/design/DES-010-teamB.md` §7):** ค่าเริ่มเป็น `mon_boss_crab_v02` (ตรวจผ่าน) · ช่วงง้าง sweep/slam อ่านออกแล้ว · depth pre-pass +1 draw เฉพาะตอนโปร่ง · VFX เซย์ริน: ประกายดาเมจ, ร่องหลบ, เพชร perfect, กล้องกระตุกแทนสั่นสุ่ม (+1 draw เท่าเดิม) · test 610/610, typecheck, lifecycle 20/20 · PC เท่านั้น Android/iPhone ยังไม่ได้ทดสอบ · ค้าง: คำถามทีม A 10 ข้อ (§7.5), ฝนผลึก+อัลติ ยังไม่ได้นับ draw, crab-lifecycle ต้องรันซ้ำด้วยเกณฑ์ใหม่, ด่านทิ้ง geometry 11–13 ชิ้นต่อการเริ่มใหม่ (มีอยู่เดิม)
- **ปูหินแทนบอสใน `ninja-roam-1` (DES-010, ผลเต็มใน `docs/design/DES-010-teamB.md`):** ตัวตรวจ `synes.boss-manifest/1` + ตัวโหลด + นาฬิกาภาพ §3.3 (10 คลิปผูกกับ state/tick จริง) + VFX §4 (+2 draw Medium / +1 Low) + fade 28% + ✦ · dev server เครื่องนี้เท่านั้น (`/__seyrin/boss.*` จาก inbox ส่วนตัว), `?boss=old` = บอสเดิม, ไฟล์ผิด → บอสเดิม + ป้ายบอก · `shared/`/server ไม่แตะ · `npm test` 584/584, typecheck, lifecycle 20/20, `crab-boss.mjs` Medium 41/41 · Low 41/41 · แนวตั้ง 41/41, `crab-lifecycle.mjs` 9/9 (20 รอบ), `crab-same-result.mjs` sim เหมือนเดิม (PC เท่านั้น; Android/iPhone ยังไม่ได้ทดสอบ) · draw calls ฉากบอส 53 → 34 (p50 Medium) · frame time บน SwiftShader +9% สรุปบนอุปกรณ์จริงไม่ได้ · คำถาม G1–G13 รอทีม A · ช่วงง้างของ sweep/slam อ่านจากท่ายากในกล้องเกม (ข้อมูลให้ทีม A)
- **VFX ผู้เล่น + เสียงของ `ninja-roam-1` (DES-007 §3.4, DES-009 §10.15):** trail คอมโบ, เข็ม/mark, ก้าวเส้นเงา, ปม, อัลติ, เสียง 4 ชุด · batch เดียว **+1 draw call** ทั้ง Medium/Low · `npm test` 545/545, lifecycle 20/20, `tools/qa/ninja-fx.mjs` 43/43 ทั้งสองระดับ (PC เท่านั้น) · ค่าที่แบบไม่ระบุ F1–F8 รอทีม A · ยังไม่ทำ: ร่องหลบ/perfect/ประกายตีโดน/camera impulse และการถอด particle เดิม
- **ค้างหลังรอบตรวจ:** manifest ขั้น `full` ตาม DES-007 §11.2 (cloth/measurements/motion profile ฯลฯ) และชั้นวาดผู้เล่นทับวงเตือนใน `view.ts` (Q14) ทำตอน P2 · ต่อ animPlan/driver/ผ้าเข้า view ตอน P2 (ต้อง `HeroInstance.dispose()` ตอนเริ่มรอบใหม่)
- **ไฟล์ที่ชนกับ DES-008 รอบ 3 ได้:** `src/main.ts` (hunk สั้น: import, เลือก ruleset, lazy import โหมดดูท่า/นินจา, `rewardHtml`), `src/input.ts` (ปุ่ม `ult`), `src/render/view.ts` **เพิ่ม 3 บรรทัดที่ 490–491** (`playerModel()` สำหรับโหมดดูท่า, `5dbe2ab`) · ไม่แตะ HUD/`floaters.ts`/`floatCore.ts`/`tools/qa/dmg-*` · ไม่แตะ `env.clear`/การถอด actor ใน `view.ts` (heap D3-B) · ทางเล่นนินจาไม่สร้าง geometry/material ใหม่ (ใช้ร่าง Wayfarer เดิม) ส่วนโหมดดูท่าคืนทรัพยากรผ่าน `loader.ts` `dispose()`
- **ข้อควรรู้:** พอร์ต 8080 บนเครื่องเจ้าของมีโปรเซส `server/index.ts` อื่นค้างอยู่ (ไม่ทราบของใคร ไม่ได้ปิด) จึงรัน lifecycle บน :8081 · Playwright ใช้ `NODE_PATH` ของ Codex runtime (`docs/knowledge/LESSONS_LEARNED.md` L-027)
- **งานค้าง:** P2 ทั้งชุด (โมเดล/20 คลิป/ผ้า/VFX/เสียง/HUD นินจา) รอ G1 + ด่านสิทธิ์ hy3d · เพลย์เทสต์โดยคน · มือถือจริง
- **ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A / ตรวจรับ **Opus** · แก้ตามคำตอบ + นำเข้า P1 **Sonnet** · ท่า/rig/texture **Codex 6.1+**

## เลขดาเมจ DES-008 รอบ 3 (ทีม B) · 2026-11-28 · เซสชันสายงานของ Claude Code บนเครื่องเจ้าของ
- **ทำอะไร:** `6fbee87`…`d5c6679` + §12.3 บน `lane/free-roam` · R3-1 inset 7.5·S · R3-2 เวลา event ต่อ batch + นาฬิกาตาม §14.7 (ทดสอบผ่าน host จริง) · oracle exact (ไม่ใช้ grid) · หลักฐาน paint จริง (rAF + composited frame) · cohort โดยบันทึก trace แล้ว replay ด้วย inset 7.5 กับ 0 · ทดสอบ compat · heap snapshot · ไม่แตะ `shared/` `server/` · ไม่ merge `main` · ไม่อัปเดต Pages
- **ผลทดสอบ (PC Edge + SwiftShader เท่านั้น):** npm test 256/256, typecheck, build, lifecycle 20/20 · paint จริง ฉากโล่ง 10/10, บอส 30/30, มอน 10/10, wide-band 10/10 (ชุดคุม 9·S retire 4/4) ทั้ง Medium/Low/reduced · พื้นที่ทับ 0 · cohort: อ่านได้เพิ่ม 8–12 label ต่อ 60 s เมื่อเทียบ inset 0 · overlay p95 0.7–1.0 ms · **Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ**
- **การวัด:** ช่วงเจ้าของเล่นเกม (≈00:45–01:47) ไม่มีตัวเลขที่ใช้ · รอบรันซ้ำ 02:10–02:15 ทับงานของเซสชันอื่น ไม่ใช้ (ไฟล์ `*-repeat-perf.json` เก็บเป็นบันทึก)
- **พบระหว่างทาง (นอกขอบงาน DES-008):** heap โตตอนเริ่มเกมใหม่มาจาก WebGLBuffer ≈98 ชิ้นต่อรอบที่ไม่ถูก dispose (เท่ากันทั้ง build ก่อน DES-008 และ v3) อยู่ใน `src/render/` ยังไม่ได้แก้
- **PM ตรวจซ้ำแล้ว (2026-11-28):** npm test 256/256, typecheck, build, lifecycle 20/20 (พอร์ต 8092) · ตัวเลข cohort/perf ใน §12.3 ตรงกับ JSON · oracle ไม่ import `src/` · `shared/` `server/` ไม่เปลี่ยน
- **ทีม A ตรวจรอบ 3 แล้ว (DES-008 §15):** **รับบางส่วนบน PC ยังปิดไม่ได้** · R3-1 ผ่าน · R3-2 แก้ (hidden หลังชนะ: `main.ts` ยังส่ง dt ให้นาฬิกาเลข) · R3-3 ผ่านบน PC · R3-4/R3-5 ผ่านบางส่วน · รับ replay แทนการรันสด inset 0 และการตีความ (ก)–(ง)
- **D3-A เสร็จ (`b530aa3` + §12.4 `ea3a4ae`):** `src/ui/numberClock.ts` ส่ง dt=0 ให้นาฬิกาเลขเมื่อ hidden/paused/QA-freeze ทุกสถานะ + `tests/floatCaller.test.ts` · PM ตรวจซ้ำ 260/260, typecheck, build, lifecycle 20/20 · **ทีม A ตรวจแล้ว (§16): D3-A ผ่าน, R3-2 ผ่านบน PC, ปิด "ฟังก์ชันเลขบน PC แบบชั่วคราว" ได้** (ยังไม่ใช่ DES-008 ผ่านทั้งหมด)
- **งานที่ยังเปิด (§15.6, §16.3):** D3-B heap ของ render (`src/render/view.ts`) ต้องให้ PM จัดเจ้าของไฟล์ร่วมกับสาย seyrin-engine ก่อน · D3-C วัด total frame ซ้ำหลัง D3-B ตาม protocol §15.5 · D3-D มือถือจริง + คนอ่าน ≥9/10 · peak 12–15 ms ตอนอ่านกรอบ HUD ยังไม่แก้

## เลขดาเมจ DES-008 ฉบับ 2 (รอบ 2 ของทีม B) · 2026-11-27 · เซสชันสายงานของ Claude Code บนเครื่องเจ้าของ
- **ทำอะไร:** `489bbdb` บน `lane/free-roam` · วางเลข 4 แบบ + หาช่วง y ว่างข้างลำตัวครั้งเดียวตอน spawn (§6.2) · แก้บั๊กรอบ 1 (วางเลขด้วยกล้องเฟรมก่อน และไม่มีแถบ HP ศัตรูในพื้นที่ป้องกัน) · แยกตัวนับ created / painted / readable · ยังไม่ merge เข้า `main` และไม่ได้อัปเดต Pages
- **ผลทดสอบ (PC Edge + SwiftShader จำลองเท่านั้น):** `npm test` 220/220, typecheck, build, lifecycle 20/20 · ชุดควบคุม Medium/Low: ฉากโล่ง 10/10, บอส 30/30, มอน 2–4 ตัว 10/10 batch · พื้นที่ทับตอน paint = 0 · CPU overlay p95 0.7–0.9 ms (เกณฑ์ PC ชั่วคราว ≤1.5) · **Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ** · เจ้าของยังไม่ได้ดูในเกม
- **ทีม A ตรวจแล้ว (DES-008 ฉบับ 3, §14):** รับบางส่วนบน PC ยังไม่ปิดงาน ไม่มีข้อรอเจ้าของก่อนทำรอบ 3
- **ข้อแก้ของ §12.2 (ทีม A พบ, ตรวจในโค้ดแล้วว่าจริง):**
  - ข้อ (ค) เขียนเกินจริง: คิวใน `floaters.ts` ไม่เก็บเวลาของ batch และ `frame()` ส่งทุก batch ด้วย `happened = book.clock` ค่าเดียว event ต่าง tick ที่ตกในเฟรมเดียวจึงได้เวลาเดียวกัน (กระทบ merge / dedup / อายุ)
  - ชุดควบคุม "เห็น 10/10, 30/30" เป็น **model-readable** เท่านั้น เพราะสคริปต์เดินนาฬิกาจนจบใน `page.evaluate` เดียว เบราว์เซอร์ยังไม่ได้ paint จริงระหว่างนั้น
  - ตัวตรวจอิสระไล่ grid 0.05 px จึงอาจพลาดช่องที่เป็นจุดเดียว "ละถูก 41" จึงยังไม่ได้พิสูจน์แบบ exact
- **งานรอบ 3 (ยังไม่เริ่ม, §14.5):** R3-1 เลือก y แบบเผื่อ inset 7.5·S ในช่วงว่าง · R3-2 เวลา event ต่อ batch + อายุขั้นต่ำก่อนถูกแทนที่นับจาก paint จริง (ทดสอบผ่าน host จริง) · R3-3 หลักฐาน paint ในเบราว์เซอร์ + oracle ตรวจขอบและจุดเดียวแบบ exact · R3-4 วัดแบบ cohort UID (10 s + 60 s + ตามต่อ 2 s) · R3-5 มือถือ / อ่านโดยคนจริง / heap / เบราว์เซอร์ QA ล่ม
- **ค้างเดิม:** เฟรมกระตุก 8–17 ms ตอนอ่านกรอบ HUD (ทีม A รับว่าระบุหมวดต้นทุนได้แล้ว แต่ perf ยังไม่ปิด) · heap โตราว 5 MB ต่อการเริ่มใหม่ 60 รอบ build ก่อน DES-008 ก็โตใกล้กัน ยังไม่ทราบสาเหตุ (ทีม A ยังไม่รับว่าไม่เกี่ยวกับ DES-008) · เบราว์เซอร์ QA ล่ม 2 ครั้ง ยังไม่ทราบสาเหตุ
- **เครื่องมือ:** `tools/qa/dmg-control.mjs` (ชุดควบคุม, `--shots`, `--seq`, `--resets`), `dmg-perf.mjs` (`--oracle`), `dmg-oracle.mjs`, `dmg-restartmem.mjs` · หลักฐาน `docs/qa/dmg-v02/` · ถ้าแตกโค้ด build เก่าไว้ใน `tools/qa/out/` ให้ลบโฟลเดอร์ `tests/` ของมันก่อนรัน `npm test` ไม่เช่นนั้น vitest จะนับรวม
- **ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A **Opus** · ลงมือรอบถัดไป **Sonnet**

## ตัวละครนินจา + เลขดาเมจ: กฎใหม่, DES-007, DES-008 · 2026-11-27 · Claude Code บนเครื่องเจ้าของ (Windows)
- **Blender MCP ติดตั้งแล้ว** ทั้ง Claude Code (ระดับผู้ใช้) และ Codex: `mcp-for-blender` 2.3.3 ล็อกเวอร์ชัน, ปิด telemetry, safe mode, ตรวจโค้ดแล้ว (`docs/ASSETS.md` บน `lane/prismatic-graphics` `2e0af71`, `ac9c880`) · คำสั่ง `claude mcp add blender -- uvx blender-mcp` ในหัวข้อถัดไป **ไม่ต้องรันแล้ว**
- **ไฟล์นินจาบนเครื่องเจ้าของ:** `Downloads/c9ca59b6…glb` (ชีต: ตัวใหญ่ + 4 มุม A-pose + ชิ้นส่วน + หัว 5 + คาตานะ ไม่ใช่มีด) · `Downloads/aca1a3fe…glb` เป็นตัวละครอื่น (สัตว์เขากวาง + ไม้เท้ากระดิ่ง)
- **เจ้าของสั่ง (กฎเหล็ก, ADR-013):** งานแอนิเมชัน rig และรายละเอียด texture เป็นของ Codex รุ่น 6.1 ขึ้นไป · Claude นำเข้า ทดสอบ วัด perf · CLAUDE.md ข้อ 0 แก้แล้ว
- **ใบงาน:** `docs/design/REQ-007-hero-ninja-animation.md` (Q1–Q12) รวมคำถามของเจ้าของ "ผ้าพันคอแดงและผ้าที่เอวพลิ้วอย่างเป็นธรรมชาติได้ไหม"
- **เจ้าของตอบ:** Q1 นินจาเป็นตัวหลัก ท่า/สกิลใหม่แบบนินจา (ADR-014) · Q9 ต้องการให้ขโมยโมเดลยาก (วิธีรอเจ้าของเลือก) · Q10 เจ้าของเจนโมเดลเองที่ hy3d.tencent.ai (5/วัน) เงื่อนไขการใช้งานยังไม่ได้อ่าน
- **DES-007 (Codex, `b9a51f5`):** Seyrin, ruleset `ninja-roam-1`, สกิล/อัลติ, ผ้าพลิ้วด้วย spring bone (ตอบ Q4 ว่าได้), สีผ้าเป็นแดงไวน์เข้ม #6B2B46, rig 45 กระดูก, 20 ท่า, แผนเจน G1 · รอเจ้าของอนุมัติชื่อ/สี/สกิล/การเจน
- **อ้างอิงท่า (เจ้าของ):** คลิปเกมอื่น 2 คลิป (ใช้แค่ความรู้สึก) บันทึกข้อเท็จจริงจากภาพนิ่งใน REQ-007 · เจ้าของตอบ: ไม่เพิ่มระบบปัดดาบ, ให้เรียนรู้การเคลื่อนไหว/การฟัน/การออกสกิลแล้วนำมาใช้
  → DES-007 ฉบับ 4 (Codex): §8.4 Q11 ค่าจังหวะ/ระยะ/cancel/กล้อง/ประกายทุกกลุ่มท่า, §8.5 ไม่มีปัดดาบ, คง 20 คลิป · **กระโดด: เจ้าของตอบ 2026-11-28 "ยกตัวตอนฟัน"** = คงแบบปัจจุบัน (`canJump=false`, ยกตัวเฉพาะภาพ) ไม่มีคำถามดีไซน์ค้างใน DES-007 แล้ว
  → **เจ้าของอนุมัติแบบ 2026-11-28 "อนุมัติตามแบบ"** (ชื่อ/สี/สกิล/ตัวเลข/แผนเจน G1; ยังไม่ใช่อนุมัติ asset) · ขั้นถัดไป: เจ้าของเจน G1 (§10.2) · Q9: เจ้าของเลือก "ทำตามข้อเสนอ" (ฐาน + 1 + 3 + 4 ใน REQ-007) แล้วสั่ง "ข้ามเรื่องกันชโมย" = **พักการลงมือ** ยังไม่ได้ทำโค้ดใด ๆ · **REQ-009** (2026-11-28): เจ้าของถามว่าทำยังไงให้เซย์รินเข้าเกมได้ตอนนี้ → **DES-009 (Codex)**: P1 ตัวอย่าง 6 คลิปบนเครื่องเจ้าของ → P2 เล่นครบ 20 คลิป, ต้นทาง G1 เท่านั้น (ชีตเดิมเป็นแค่อ้างอิง), ทีม B เริ่ม loader/AnimationMixer/โหมดดูท่า/`ninja-roam-1` คู่ขนานด้วย placeholder ได้ (ต้องแบ่งไฟล์กับ DES-008 รอบ 3 ก่อน: `main.ts`/`view.ts`/HUD) · ทีม B ตรวจแล้ว: `lambertize()` ตัด texture จริง จึงต้องมีทางโหลดใหม่ · เงื่อนไขบริการ hy3d: docs.qq.com เปิดจากเครื่องนี้ไม่ได้ (Edge headless หมดเวลา, เบราว์เซอร์ในแอปถูกปฏิเสธ) → ขอให้เจ้าของคัดลอกข้อความมา · G1 ห้ามเข้าเกมจนอ่านเงื่อนไขครบ
- **เลขดาเมจ:** REQ-008 → DES-008 (Codex): CSS ไล่สี ขอบสองชั้น เด้งสั้น ฟอนต์ระบบ ไม่มี asset ใหม่ ละเลขเมื่อจะบังวงเตือน · **เจ้าของอนุมัติแล้ว ลงมือได้ (2026-11-27)**
  **ทีม B ทำรอบ 1 แล้ว** (`4585ca4` โค้ด + ภาพ, `0f9566c` ผลใน DES-008 §12.1): `src/ui/floatCore.ts` (กติกา), `src/ui/floaters.ts` (DOM), `View.actorRect`, `tests/floatCore.test.ts`, `tools/qa/dmg-numbers.mjs`, ภาพ `docs/qa/dmg-v01/`
  ทดสอบ: vitest 187/187, typecheck, lifecycle 20/20 · ไม่ทับวงเตือน/HUD (พื้นที่ทับ = 0) · **ปัญหาส่งทีม A (F1–F4):** ลานบอสไม่มีช่องวางเลขเลย (ร่างบอสชิดแถบ HP), ทุ่งละเลข 11 แสดง 4 ใน 20 วินาที, ศัตรูตัวเล็กได้ทีละเลข, CPU p95 1.1–1.3 ms (เป้า 1.0) · ยังไม่มีคลิป (ไม่มี ffmpeg) · Android/iPhone ยังไม่ได้ทดสอบ
  **ทีม A ตอบแล้ว: DES-008 ฉบับ 2** (§6.2 + §13): แทน 6 ช่องด้วย 4 แบบ (เหนือหัว → ข้างขวา/ซ้ายแบบหาช่วง y ว่าง → ใต้ร่าง), ระยะจากศูนย์ R ถึงร่าง ≤128·S, ตัวเล็กเห็นทีละเลขได้, PC p95 ≤1.5 ms ชั่วคราว (มือถือยัง ≤1.0/0.7) · ไม่มีข้อรอเจ้าของ
  **งานรอบ 2 (ยังไม่เริ่ม):** ทำ §13.3 ใน `floatCore` + tests (fixture บอส y 119–122), นับ created/painted/readable 180 ms แยกกัน, วัด 60 วินาทีหลัง warm-up 10 วินาที + รีเซ็ต 20 รอบ + หน่วยความจำ + Low/reduced-motion, ภาพเลขข้างบอส/มอนเล็ก/หลายมอน · ไม่ดาวน์โหลดเครื่องมือเพิ่ม (ใช้ PNG ต่อเนื่องแทนคลิป)
- **Node.js บนเครื่องนี้:** v26.13.1 แบบ portable ที่ `%LOCALAPPDATA%/Programs/nodejs-v26` (เจ้าของอนุมัติดาวน์โหลด, ตรวจ SHA-256 แล้ว, ไม่ได้แก้ PATH) → ใน Bash ให้ใส่ `export PATH="$(cygpath "$LOCALAPPDATA")/Programs/nodejs-v26:$PATH"` ก่อนทุกคำสั่ง · winget ติดตั้งไม่สำเร็จ (ค้างที่ source) · QA ใช้ Edge + SwiftShader
- `AGENTS.md` ในโฟลเดอร์หลัก (ไม่อยู่ใน git) เป็นสำเนา CLAUDE.md ที่แทนคำว่า Claude เป็น Codex ทั้งไฟล์ จึงเขียนว่า "Codex (ทีม B)" และยังไม่มีกฎ ADR-013 → แจ้งเจ้าของแล้ว ยังไม่แก้
- **ขั้นถัดไปควรใช้โมเดล:** ตรวจ DES/ไฟล์จาก Codex **Opus** · ตัวเล่นท่า three.js + นำเข้า **Sonnet** · งานท่า/rig/texture **Codex 6.1+**

## ส่งต่อไป Claude Code บนเครื่องเจ้าของ · 2026-11-27 · จาก 🟡 MAIN · Synes Online · รอบ 3-A (`session_01A1roa3XrBJNzodYD5BNRKZ`)
- **เหตุผล:** งานตัวละครนินจาต้องใช้ Blender MCP บนเครื่องเจ้าของ (addon ขึ้น Connected ที่ localhost:9876 แล้ว) แต่แชตคลาวด์มองไม่เห็นเครื่องมือ Blender และแก้ไฟล์ตั้งค่าแอป Claude แทนเจ้าของไม่ได้
- **ตัวละคร (ไฟล์ .glb ที่เจ้าของแนบ, ไม่อยู่ใน repo เพราะ 51 MB และ repo เป็น Public):** นินจาจิบิผมเงิน ผ้าพันคอแดง ถือมีดสั้น · ข้อเท็จจริง: 1 mesh/1 material, ~49k tris, texture 4096² × 3, export จาก Blender I/O 4.0.43 · **เป็น "ชีตตัวละคร" ไม่ใช่ตัวเดียว**: ตัวใหญ่ด้านหน้าซ้าย + ตัวเล็กหมุนรอบ 4 ตัว + ชิ้นส่วนแยก + หัว 5 หัว + มีด รวมอยู่ในเมชเดียว (8 ชิ้นที่ต่อกัน) · ที่มา/license ยังไม่ทราบ ต้องลงทะเบียน `docs/ASSETS.md`
- **แผนที่คุยไว้ (ยังไม่เริ่มทำ):** ใน Blender ตัดตัวใหญ่ด้านหน้าซ้ายออก → ลดเหลือขนาดมือถือ (เป้า ≤ ~10k tris, texture ≤ 1024², ไฟล์ ≤ ~1–2 MB) → ใส่กระดูก + ท่า (เดิน/วิ่ง/ตี/หลบ/โดนตี/ล้ม) → three.js เพิ่มตัวเล่นคลิปกระดูก (ตอนนี้เกมขยับชิ้นส่วนด้วยโค้ด ไม่มี AnimationMixer)
- **ติดอยู่ / รอเจ้าของ:** (1) ตัวละครนี้ **ก) แทน Wayfarer** ใช้คอมโบ/หลบ/3 สกิลเดิม (Claude แนะนำ) หรือ **ข) คลาสใหม่** มีสกิลนินจาของตัวเอง (ต้องให้ทีม A ออกแบบก่อน, ADR-007) · (2) ผ้าพันคอแดงชนกฎ "แดง/ส้มสงวนไว้สำหรับวงเตือน" → ข้อเสนอ: เปลี่ยนเป็น teal แบบ Wayfarer (ต้องผ่านทีม A) · (3) Meshy/Mixamo/Tripo ใส่กระดูกได้แต่ต้องใช้บัญชี/เครดิต → ต้องอนุมัติก่อน · ทางฟรี = Blender (Rigify/ทำเอง)
- **Brainstorming:** ค้างที่คำถาม ก/ข → ต่อด้วยวางทางเลือก → design doc `docs/superpowers/specs/2026-11-27-char-ninja-design.md` → อนุมัติ → writing-plans (ห้ามลงมือก่อนอนุมัติ)
- free roam ขั้น 1 อยู่บน `lane/free-roam` `f78123a` (ดูรอบ 3-A ด้านล่าง) ยังไม่ merge
- **โมเดล:** วางแผน/ตัดเมช/ตรวจผล **Opus** · ลดเมช/ใส่ท่าซ้ำ ๆ/โค้ดตัวเล่นคลิป **Sonnet**

## รอบ 3-A: เดินอิสระขั้น 1 · 2026-11-27 · 🟡 MAIN · Synes Online · รอบ 3-A
- ต่อจากแชต "หญ้าพริ้วไหว": **หญ้า r4 (`d7ff5c5` บน `art/grass-wind`) ไม่อยู่บน remote และไม่ได้แนบ patch มาในแชตนี้** → งานนี้แตกจาก `art/env-polish` `c33fa5b` (ไม่มีหญ้า r4) · ได้ patch เมื่อไรให้ `git am` แล้ว rebase/merge
- เจ้าของตัดสิน 2026-11-27: ด่านแรกต้องยาว+ท้าทายขึ้น, มอนเกิดใหม่ไม่จำกัด, อนุมัติแก้กติกา (ทีม A ออกแบบค่า ทีม B เขียนโค้ด) → ADR-012
- **branch `lane/free-roam`:** ruleset `roam-1` (ด่าน `shared/data/roam.ts`), สิ่งกีดขวางวงกลมใน sim, ประตูผลึกย้ายไปปากทางลานบอส, Auto ทั้งทุ่ง, render (`src/render/roam.ts`): โมเดลตรงวงชน, ขอบป่า 2 แถว + หินผา, บ่อน้ำ · กล้องเดิม (ตรวจแล้วที่ขอบ) · ค่าเริ่มของ branch นี้ = roam (`?roam=0` = เดิม)
- ทดสอบ: vitest 165/165, typecheck, lifecycle 20/20 · bench: tris 75k → 91–93k, draw calls +3 ถึง +6, FPS ไม่ต่าง (SwiftShader) · ด่านเดิมฉากนิ่งต่าง 0 px · **Android/iPhone ยังไม่ได้ทดสอบ** → `docs/qa/roam-v01/README.md`
- **ลิงก์ลองเล่น (Artifact ส่วนตัว, บิลด์ `3dcc35d`, ออฟไลน์):** https://claude.ai/artifact/T4LK7cJv8fKgAqtDNr45nE
- ส่งทีม A: `docs/design/REQ-006-free-roam-values.md` (Q1–Q9: ขนาดทุ่ง, สิ่งกีดขวาง, ขอบ, ประตู, กล้อง, โซนเกิด, ความท้าทาย)
- **งานถัดไป:** ขั้น 2 มอนเกิดสุ่มในโซน (PRNG ของ sim + ruleset ใหม่) เมื่อได้ค่าจากทีม A หรือเจ้าของสั่งให้ใช้ค่าทดลอง · ไม่ merge `main` ไม่ขึ้น Pages
- **ขั้นถัดไปควรใช้โมเดล:** ขั้น 2 (กติกาใหม่ใน sim) **Opus** · QA ซ้ำ/วัดผล **Sonnet**
## รอบ 2-G (ช่วงท้าย): ตรวจ C-4 กับ CLOUD_BRIEF + SEC-8 WP + Asset Library + เก็บ commit · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-G (`session_01A1roa5SiRHs91xT3uQQqXP`)
- **อ่าน:** `docs/team/2026-11-25-2G-decisions.md` ข้อ 4.1, 7, 8, 9
- เจ้าของ: **ยังไม่อนุมัติ push/merge/deploy** · Q4-6 = รัน lifecycle 20/20 ตามกล่องเดิม (ยกเลิกข้อเสนอใช้ผลเดิม) · Asset Library แยก 3 กลุ่ม ไม่ใช่อนุมัตินำเข้าทุกไฟล์
- C-4: `CLOUD_BRIEF.md` **ไม่พบ** (repo/GitHub/Drive) · Drive อ่านได้ · F1 SHA ตรง (`84119AC4…`, `fix2_code.patch` `8E37A1B7…`) · patch C-4 `8555ECA8…1E7C` **ไม่มีค่าอ้างอิง = blocker** · ความสอดคล้องภายในผ่าน (apply ส่วน tools ได้, blob ตรง index) · Codex ยังไม่เคยรัน hud-gate/lifecycle → QA คลาวด์ยังไม่เคยรัน · **ยังไม่รัน QA**
- SEC-8 WP พร้อม (S8-1…S8-6, S8-R) ยังไม่เริ่ม · commit ใน container ส่งเป็น git bundle ให้เจ้าของ (verify + กู้ใน clone ใหม่ผ่าน) · ไฟล์ license ใน zip ของ kit ยังไม่ได้อ่าน
- ทดสอบ: ไม่มีการเปลี่ยนโค้ดในรอบย่อยนี้ (เอกสารเท่านั้น) · Android/iPhone/PC ไม่เกี่ยว

## รอบ 2-G: คำตัดสินเจ้าของ + SEC-1/2a/3/5 ผ่านตรวจรับ · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-G (`session_01A1roa5SiRHs91xT3uQQqXP`)
- **อ่าน:** `docs/team/2026-11-25-2G-decisions.md` (คำตัดสิน, กระทบยอด P1, QA C-4 ที่เตรียมไว้, รายการคุ้มครอง worktree/Env R4, รอเจ้าของ)
- เจ้าของ: D1 รับ C-2 (ไม่ QA ซ้ำ, F1–F3 → C-2b) · A2 เฉพาะ SEC-1/2a/3/5 · A5 = QA C-4 เท่านั้น (คง `a26122f`) · ห้าม push Public จนอนุมัติแยก
- SEC: Sonnet ลงมือ → `lane/claude-sec` `65f30a9` (ย้ายจากฐานผิด `3136fe0` มาบน `art/env-polish`) · QA อิสระ Sonnet คนละตัว **PASS with notes** (`docs/qa/sec-v01/`) · PM รับ · M-1 (มีมาก่อน: `GET //a%2fb` ทำ server ล่ม) เสนอ SEC-8 รออนุมัติ
- QA C-4: BLOCKED รอ patch `a26122f` + F1 · ไม่สร้างเครื่องมือ HUD ใหม่
- **ยังไม่ push:** `art/env-polish` (เอกสาร + หลักฐาน) และ `lane/claude-sec` อยู่ในเครื่องเท่านั้น
- ทดสอบ: AFTER vitest 176/176, typecheck, build, lifecycle 20/20 (คลาวด์) · Android/iPhone ยังไม่ได้ทดสอบ (งาน server) · โฮสต์จริงหลัง proxy ยังไม่ได้ทดสอบ
- บทเรียน: Agent `isolation: worktree` ตัด worktree จาก default branch (`main`) ไม่ใช่ branch ปัจจุบัน → ระบุฐานในพรอมป์ต์ให้ agent `git checkout`/`rebase` ก่อนเริ่ม และตรวจ `merge-base` ก่อน QA

## รอบ 2-G: เตรียมความพร้อม Claude-First (Preparation เท่านั้น) · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-G (`session_01A1roa5SiRHs91xT3uQQqXP`)
- ปิดแชต 2-F แล้ว (⚪ + archive หลังตรวจ `0a8c27c` บน remote) · lineage **8/8** (สร้างเซสชันลูกไม่ได้ · เปลี่ยนเซสชัน = เจ้าของเปิดเองพร้อมพรอมป์ต์ master handoff ข้อ 8)
- เจ้าของอนุมัติ **Preparation เท่านั้น (ไม่ใช่ A2)** → `docs/team/2026-11-25-2G-prep.md`: ตรวจ A1–A11 + dependency, WP C-6 (AC-1…8, Test Plan T0–T3, ความเสี่ยง SHA ข้ามเวอร์ชัน git), วิเคราะห์ C-5/SEC คู่ขนาน
- ข้อสรุป: SEC-1/2a/3/5 พร้อมเริ่มเมื่ออนุมัติ (ไม่ขึ้นกับ P1/F1) · C-6 พร้อมหลัง P1 (AC-1/3 ต้องมี F1) · C-5 BLOCKED (P1 + F1) · SEC-2b (TTL/เพดาน runs) BLOCKED รอค่าจากทีม A ผ่าน REQ-005
- ไม่มี implementation · ไม่มี push/merge pilot · ไม่มีงานบน PC · ทดสอบ: vitest 155/155, typecheck (ต้นรอบ) · Android/iPhone ยังไม่ได้ทดสอบ

## Rollover → 🟡 MAIN · Synes Online · รอบ 2-G · 2026-11-25 · จาก รอบ 2-F (`session_01A1roa4D5M2pZxQPQegFexE`)
- **อ่านก่อน:** `docs/team/2026-11-25-master-handoff-2F.md` → `docs/team/2026-11-25-claude-first-allocation.md` (แผนปัจจุบัน, ADR-011)
- เจ้าของสั่ง Claude-First Quota Allocation: Claude = Engineering หลัก ~65% · Codex = Technical Production ~35% · ทีม A คุมดีไซน์ทั้งหมด → ADR-011 + แผน (ตารางจัดสรร, A1–A11, โมเดล/ที่ทำงาน/port ต่องาน, พรอมป์ต์ P1–P5, กล่องงาน SEC/PERF, ไฟล์แนบ F1–F6, ระลอก 0–4) · AGENTS.md เพิ่มแถว Technical Production
- **ยังไม่เริ่ม implementation ใด ๆ** · ไม่ได้รัน QA ซ้ำ · ไม่มี push/merge pilot · ไม่ได้ติดตั้งเครื่องมือ · ขั้นแรกเมื่ออนุมัติ = P1 ถามสถานะ Codex (กันงานซ้ำ)
- rollover เพราะเซสชัน 2-F ถูกบีบอัด (ใช้ rollover อัตโนมัติครั้งสุดท้าย) → **2-G = lineage 8/8 สร้างเซสชันลูกไม่ได้**
- ทดสอบ: ไม่มีการเปลี่ยนโค้ดตั้งแต่ vitest 155/155 + typecheck ต้นรอบ 2-F · Android/iPhone ยังไม่ได้ทดสอบ

## รอบ 2-F: เตรียมสั่งงาน + Checkpoint · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-F (`session_01A1roa4D5M2pZxQPQegFexE`)
- **อ่านก่อน:** `docs/team/2026-11-25-master-handoff-2F.md` (Master Handoff + พรอมป์ต์เริ่มเซสชันใหม่) · checkpoint = commit `69299a1` (push tag ถูกปฏิเสธ 403)
- คำสั่งเจ้าของ 9 ข้อ → `docs/team/2026-11-25-dispatch-2F.md` (รายการตัดสิน D0–D8, ลำดับ C-6 → C-5 → C-1 v2 → C-2b → C-4, พรอมป์ต์ Codex/ทีม A/QA คลาวด์, แผน meshopt EXP-103) · `docs/team/2026-11-25-pm-accept-c2.md` (PM รับ C-2, F1/F2/F3 เปิดต่อ → C-2b) · แพ็ก zip REQ-004/005 ส่งเจ้าของในแชต (SHA `6de10b5c…`)
- ตรวจ license จากแหล่งทางการ (อ่านอย่างเดียว): meshoptimizer/gltfpack MIT, glTF-Transform MIT · **ไม่ได้ติดตั้ง ไม่ได้สร้าง `exp/meshopt`**
- พัก: C-7 (จน C-4 ผ่าน QA), KTX2, C-9 · ไม่มี push/merge pilot · ไม่ได้รัน QA ซ้ำ
- ทดสอบ: vitest 155/155, typecheck (ต้นรอบ) · Android/iPhone ยังไม่ได้ทดสอบ

## รอบ 2-F เริ่ม · 2026-11-25 · 🟡 MAIN · Synes Online · รอบ 2-F (`session_01A1roa4D5M2pZxQPQegFexE`)
- ปิดแชต 2-E แล้ว (⚪ + archive หลังตรวจ `927464a` บน remote) · vitest 155/155, typecheck ผ่าน · lineage 7/8 (rollover อัตโนมัติเหลือ 1 ครั้ง)
- เจ้าของยังไม่อนุมัติ 8 ข้อ ขอข้อมูลก่อน → `docs/team/2026-11-25-pm-owner-review-pack.md` (QA C-2 + เหตุผล C-2b, พรอมป์ต์ C-1 v2, ลิงก์ REQ-004/005 ให้ทีม A, อันดับงาน, meshopt/KTX2, ไฟล์ที่ต้องแนบใหม่) · ใช้หลักฐานเดิม ไม่ได้รัน QA ซ้ำ · **ไม่เริ่ม implementation**
- ทดสอบ: Android/iPhone ยังไม่ได้ทดสอบ · PC = Chromium headless (หลักฐานเดิม)

## โหมดกลางคืน → Rollover 🟡 MAIN · Synes Online · รอบ 2-F · 2026-11-25 · จาก รอบ 2-E (`session_01A1roa3dorP6krBJf4hzHmZ`)
- **อ่านก่อน:** `docs/team/2026-11-25-morning-brief.md` (สรุปงานกลางคืนทั้งหมด + รายการ NEEDS OWNER 8 ข้อ) · ไม่มีงานไหนที่เจ้าของอนุมัติค้างอยู่ → **รอเจ้าของตัดสินก่อนเริ่มงานใหม่**
- งานกลางคืน (คลาวด์เท่านั้น, ไม่มี merge/Pages/push pilot): P1 วิเคราะห์ C-1 blocker (Fable) `docs/team/2026-11-25-c1-blocker-analysis.md` + `tools/qa/c1-rotate.mjs` baseline FAIL 0/4 (TD-2 ทำซ้ำได้) `docs/qa/c1-prep/` · P2 audit `docs/qa/audit-2026-11-25.md` · P3 perf + KPI-001 (บอส 20 calls = 31%) `docs/qa/mobile-perf-2026-11-25.md` · P4 ชุดงาน Codex `docs/team/2026-11-25-codex-work-packages.md` (C-1 v2, C-6, C-5, C-7, C-3) · P5 `docs/art/ART_INTEGRATION_READINESS.md` + `tools/qa/glb-check.mjs` · REQ-004/005 ถึงทีม A · `.gitignore` กัน Hero/third-party · `webgl2-probe.mjs` พิมพ์ขั้นตอน + `--timeout` (exit 3 บอกขั้นที่ค้าง)
- ฐาน QA บนคลาวด์อยู่ใน scratchpad ของเซสชัน 2-E (หายเมื่อ container ถูกคืน): ถ้าต้องใช้ใหม่ ให้สร้างจาก `24f56b4` + `fix2_code.patch` (SHA `8E37A1B7…`) ที่เจ้าของแนบ = โค้ด `839c9c0` · ภาพ baseline 100 ภาพสร้างใหม่ตาม `docs/qa/c1-prep/README.md`
- ทดสอบ: vitest 155/155, typecheck ผ่าน (audit) · Android/iPhone ยังไม่ได้ทดสอบ · PC = Chromium headless + SwiftShader

## รอบ 2-E เริ่ม · 2026-11-24 · 🟡 MAIN · Synes Online · รอบ 2-E (`session_01A1roa3dorP6krBJf4hzHmZ`)
- ปิดแชต 2-D แล้ว (⚪ + archive) · `art/env-polish`: test 155/155, typecheck, build, lifecycle 20/20
- ยังไม่มีไฟล์ใหม่: ไม่มี branch ใหม่จาก Local Art/Codex, Drive `SYNES_ASSETS` ไม่เปลี่ยนตั้งแต่ 11-23, zip v05c/d/e ไม่อยู่ใน container
- เตรียมเทียบ v01/v02 แล้ว: `stage1-shots.mjs --qs envlib=1` เทียบ `pixeldiff.mjs` ได้ 0 px ทั้ง 18 ภาพ (ไม่มีไฟล์ library = no-op, harness deterministic)
- **ได้ zip v05c/d/e จากเจ้าของ (SHA256 ตรง)** → PM ตรวจซ้ำ `fix2_code.patch` บน `24f56b4`: 168/168, typecheck, build, lifecycle 20/20, ปิด flag ฉาก 3D ตรง v01, ฉากบอสกับ `envlib=1` ตรง v01 → **ตรวจรับ QA รอบแก้ 2 ผ่าน** (`docs/team/2026-11-24-pm-accept-r5-fix2.md`) · ภาพเทียบ v01/v02 ส่งเจ้าของในแชต (ไม่ commit) · ข้อใหม่: บอส phase 2 calls 62/65 เกินเพดานชั่วคราว 56/60 อยู่แล้วในเกมเดิม
- **C-2 (Codex `69301b5`, patch SHA256 `1368EC32…` ตรง) QA อิสระบนคลาวด์ = PASS with notes** (Blocker 0, Major 0, Minor 3: F1 material cache ถูก dispose ตอนไม่มี kit, F2 คอมไพล์ shader ใหม่มากขึ้นหลัง rebuild เฟรมแรกช้าขึ้น ~100 ms บน SwiftShader, F3 เครื่องมือวัดไม่ครบ) · `docs/qa/c2-v01/`, `docs/team/2026-11-25-pm-c2-qa-and-c4-plan.md` · ไม่ merge/push · รอเจ้าของ: รับ C-2 หรือทำ C-2b ก่อน · พรอมป์ต์ C-4 พร้อม
- **C-1 พัก (BLOCKED WebGL2 บนเครื่องเจ้าของ)** → QA Environment ทางเลือก = container คลาวด์ (Chromium 158 + SwiftShader, `tools/qa/webgl2-probe.mjs` READY, วัดรั่ว C-2 ได้: +16/+17 geometries, +1 texture ต่อ rebuild ที่ฐาน `839c9c0`) · ส่งงานด้วย `git format-patch` ผ่านเจ้าของ ไม่ต้อง push · พรอมป์ต์ C-2 (worktree `codex-c2`, branch `lane/codex-c2`, port 8095) ใน `docs/team/2026-11-24-pm-qa-env-and-c2.md`
- **คำสั่งเจ้าของหลังรับผล Fix2:** เพดาน Golden Reference คง 56/60 · บอส phase 2 62/65 = KPI-001 (`docs/qa/KNOWN_ISSUES.md`) ไม่เพิ่มเพดาน C-9 ยังไม่เปิด · ทีม A ออกแบบ R5.2 (ต้นไม้บัง Potion, ต้นสน, Visual Identity) · Codex ทำ C-1 ต่อในเซสชันเดิม → QA อิสระ · **ยังไม่อนุมัติ push `art/env-r5-pilot`** · ไม่รัน QA ซ้ำจนมีงานใหม่
- เจ้าของอนุมัติ C-1 ให้ Codex Local, พัก C-2…C-9 จนตรวจรับ C-1 (ข้อความ Local Art) → ตอบใน `docs/team/2026-11-24-pm-reply-local-art.md` ข้อความที่ 3

## Rollover → 🟡 MAIN · Synes Online · รอบ 2-E (Environment v02) · 2026-11-24 · จาก รอบ 2-D (`session_01A1roa4t58WN2ZvXKFKGAPa`)
- **branch งาน = `art/env-polish`** (ยังไม่ merge `main`, ไม่ขึ้น Pages ตามคำสั่งเจ้าของ) · baseline v01 = `baseline/env-v01` (`8b4f602`)
- ประสาน Local Art (เครื่อง Windows ของเจ้าของ) ผ่านไฟล์เท่านั้น: `docs/team/2026-11-23-pm-to-local-art.md`, `docs/team/2026-11-24-pm-reply-local-art.md` (`ab3a4e2`) · เซสชันคลาวด์ส่งข้อความหาเครื่องเจ้าของไม่ได้ (เจ้าของปฏิเสธการเชื่อมข้ามเครื่อง — ห้ามขอซ้ำ)
- คำตัดสินล่าสุด: Codex ทำบนเครื่องเจ้าของตามลำดับทีม A C-1 → C-2 → C-4 → C-5 → C-6 → C-7 → C-3 → C-8, C-9 พัก · C-1 (TD-2 กล้อง pull ค้างเมื่อหมุนเป็นแนวตั้ง, `src/render/view.ts:731/736`) เริ่มได้ทันที เกณฑ์รับอยู่ในไฟล์ตอบ · QA อิสระหลัง C-1 = เซสชัน Opus ใหม่บนเครื่องเจ้าของ
- **ติดรอเจ้าของ:** แนบ zip (`SYNES_Handoff_v05c_r5_fix2.zip`, `v05d_r5_commit.zip`, `v05e_codex_local.zip`, `MESSAGE_TO_PM_2026-11-24.md`) · อนุมัติ push `art/env-r5-pilot`/ชุดย่อย library ขึ้น repo Public (ห้าม Hero) · Hero 001 Q4 (ตัวตน + ผ้าพันคอแดง vs teal) · Environment v02 + เทียบ v01/v02 + QA อิสระ ทำต่อได้เมื่อได้ไฟล์ library
- ทดสอบ: Android/iPhone ยังไม่ได้ทดสอบ · PC = Chromium headless เท่านั้น

## Environment Art v01: Golden Reference ผ่านตรวจอิสระ · 2026-11-23 · 🟡 MAIN · Synes Online · รอบ 2-D
**คำสั่งเจ้าของ (2026-11-23):** Environment Art & Visual Polish เป็นงานหลัก · Free Asset First (CC0) · Claude รับช่วง Technical Art ชั่วคราว (โควตา GPT/Codex หมด) · QA ภาพแยกจากผู้ผลิต · ทุกงานภาพมี Before/After + perf · ไม่ขยายแมพที่สอง → **ADR-010**
- branch งาน `art/env-polish` (**ยังไม่ merge `main`, ไม่แตะ Pages**): baseline `docs/qa/env-art-v01/r0-baseline/`, พื้นที่ตัวอย่าง r1→r3 (`exp/env-sample-a` `212c989`) ตรวจอิสระ 3 รอบ ผล r3 **ผ่าน** = Golden Reference (กฎ 6 ข้อใน `docs/qa/env-art-v01/README.md`) · `?env=0` = ภาพเดิมตรงทุกพิกเซลในฉาก 3D
- หลัง merge เข้า `art/env-polish`: test 155/155 · typecheck · build · lifecycle 20/20 · **Android / iPhone: ยังไม่ได้ทดสอบ**
- เวลาโหลด: headless แยกความต่างไม่ได้ (−11 ถึง +287 ms, noise ±400) → ต้องวัดบน Android จริงก่อนขึ้น Pages
- **สาย `🟡 SUB · Synes · env-assets`** (`session_01A1roa4B7XoiVyVoHkVStEs`, environment `synes-online`, branch `lane/env-assets`): สคริปต์ `build_env_library.py` พร้อม แต่**ยังไม่มี asset** — ดาวน์โหลดจากเว็บถูกตัวกรองสิทธิ์ปฏิเสธ, Drive connector จำกัด 10 MB/ไฟล์ → รอเจ้าของแบ่ง zip เป็นไฟล์ย่อย 9 MB ใน Drive/SYNES_ASSETS · เกมมี hook `?envlib=1` รอ `public/assets/models/env_library_v01.glb`
- **Hero 001:** ไม่มีไฟล์ใน repo, ไม่มีเครื่องเจ้าของเชื่อม · เจ้าของสั่งห้ามขึ้น repo สาธารณะ (ผ่านสาย env-assets) → รอไฟล์แบ่งย่อยใน Drive · งานตัวละครยังไม่เริ่ม
- งานรอทีม A: `docs/design/PENDING_QUEUE.md`
- ของค้างใน container: server ทดสอบของ agent พอร์ต 8792/8793, worktree `.claude/worktrees/agent-*` (ระบบไม่อนุญาตให้ลบ)
**งานถัดไป:** (1) ขยายตาม Golden Reference: ลวดลายลานแรก, ช่วงบ่อน้ำ→ทางเข้าลานบอส, ตรวจอิสระซ้ำ (2) นำ env_library เข้าเมื่อได้ไฟล์ (3) Hero 001 เมื่อได้ไฟล์ (4) เจ้าของ: merge `art/env-polish` → `main`, วัดบนมือถือจริง
**ขั้นถัดไปควรใช้โมเดล:** งานภาพ/ตรวจภาพ **Opus** · นำ asset เข้า + สคริปต์ **Sonnet**

## merge stage1 → main + จังหวะตี A + Pages · 2026-11-21 · 🟡 MAIN · Synes Online · รอบ 2-D
**เจ้าของอนุมัติ:** merge `stage1/polish` เข้า `main` และขึ้น GitHub Pages · เลือกจังหวะตี **ชุด A** (ตอบผ่านคำถามในแชต เพราะข้อความเดิมเว้นช่องว่างไว้)
- `main` `7a52680` = merge `stage1/polish` (test 154/154, typecheck, build, lifecycle 20/20)
- `main` `b46ca7f`: ruleset ถาวร `combat-2` = ตัวเลขชุด A เป็นค่าเริ่มของ client · `?combo=1` = `combat-1` เดิม · `?combo=A|B|C` ยังเทียบได้ · server อ่าน field ที่หายเป็น `combat-1` (log เก่าเล่นซ้ำผลเดิม) · ไม่ชดเชยดาเมจ (ADR-009) · test 155/155, lifecycle 20/20
- เทสต์ server path ข้าม `combo-A` (ตัวเลขเท่า `combat-2` มีเทสต์ระดับ sim ยืนยัน) เพื่อไม่ชน rate limit 30/IP ของ server
- Pages: `gh-pages` `1aa6088` = บิลด์ `b46ca7f` โหมดออฟไลน์ · smoke test ที่ sub-path: เข้าเกมได้ ไม่มี error ไม่มี 4xx นอกจาก `/api/health`
**Android / iPhone: ยังไม่ได้ทดสอบ** (ขอเจ้าของเล่นบน iPhone ผ่าน Pages ด้วย `#debug` เพื่อจด FPS และความรู้สึกจังหวะตี A)
**ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A / ปรับภาพ **Opus** · QA ซ้ำ **Sonnet**

## รอบ stage1 ต่อ: spire + shrine · 2026-11-21 · 🟡 MAIN · Synes Online · รอบ 2-D (`session_01A1roa4t58WN2ZvXKFKGAPa`)
**ทีม A:** ยังไม่มีคำตอบใหม่บน `main` (ล่าสุด `90d3b4d` ซึ่งทำตามแล้ว) · ปัญหาค้างใน r1-final ทุกข้อรอทีม A (C1 กล้องถอยล่วงหน้า, ลานบอสมืด, ต้นไม้ลายตาข่าย, แถบ HP บอส) · DES-006 §3 ชื่อบอส 14 px / ผลึกซ้าย 0.39 ทำแล้วรอบก่อน
**ทำแล้ว:** DES-004 ขั้น 2 ส่วน Blender `crystal_spire` + `ruin_arch_shrine` A/B (subagent Opus, `exp/stage1-spire-shrine` `291bda5`) → merge เข้า `stage1/polish` เลือก A เป็นค่าเริ่ม (`?spire=B`, `?spire=0` ภาพเดิม)
- tris A +1,149 / B +1,318 (งบ +6k) · GLB 585.8 → 631.8 KB (งบ 700) · draw calls ลานบอส +1 ทุกช็อต · วงเตือน: พิกเซลอุ่นไม่เปลี่ยน · verify_kit ผ่าน, build ซ้ำไบต์ตรง
- PM ตรวจซ้ำหลัง merge: test 154/154 · typecheck · build · lifecycle 20/20 · ภาพ `docs/qa/spire-shrine-v01/ingame/` · **placeholder ยังไม่ APPROVED** · ไฟล์เสริม `public/assets/models/spire_shrine_B.glb` 54.7 KB โหลดเฉพาะ `?spire=B`
- **ถามทีม A:** S1–S10 ใน `docs/qa/spire-shrine-v01/README.md` (เด่น: S4 ศาลถูกกล้องต่ำตัดครึ่งบน, S1 จำนวน spire 4 ต้น)
**Android / iPhone: ยังไม่ได้ทดสอบ · PC: headless เท่านั้น**
**งานถัดไป:** ไม่มีงานด่านแรกที่ทำได้โดยไม่ต้องรอทีม A/เจ้าของ → รอคำตอบ (DES-006-teamB, DES-004 §8, `docs/qa/*-v01`) แล้วทำตาม · เจ้าของ: เลือก combo A/B/C, อนุมัติโมเดล, merge `stage1/polish` → `main`
**ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A / ปรับภาพ **Opus** · QA ซ้ำ / โค้ดไม่เปลี่ยนภาพ **Sonnet**

## รอบ stage1 (ด่านแรก) จบรอบ · 2026-11-21 · 🟡 MAIN · Synes Online · รอบ 2-C (`session_01A1roa2KGrJBDidSksZdrwK`)
**คำสั่งเจ้าของ:** ทำต่อเนื่องไม่หยุดรออนุมัติ เฉพาะงานปรับปรุงด่านแรก บน branch งาน · หยุดเมื่อ: จ่ายเงิน/สมัคร, เปิดเผย secret, ลบงานต้นฉบับ, เขียนทับที่กู้ไม่ได้, เปลี่ยนกฎความปลอดภัย, **merge เข้า `main`**, เผยแพร่สาธารณะ · แผน `docs/stage1/PLAN.md`
**ทีม A ส่ง DES-006 แล้ว** (`main` `90d3b4d`) → ข้อความส่ง Codex ที่เตรียมไว้ก่อนหน้าไม่ต้องส่งแล้ว
**branch รวม `stage1/polish` = `ea3d371`+ (ยังไม่ merge `main` — รอเจ้าของสั่ง)** ผลรวมก่อน→หลัง: `docs/qa/stage1-v01/r1-final/README.md`
| งาน | branch | ผล (Chromium headless) |
|---|---|---|
| baseline + เครื่องมือถ่ายซ้ำ `tools/qa/stage1-shots.mjs` | `qa/stage1-baseline` | `docs/qa/stage1-v01/r0-baseline/` |
| ลด draw calls ภาพไม่เปลี่ยน | `lane/perf-field` | ทุ่ง 149→45 · พิกเซลตรง main |
| จังหวะตี A/B/C (`?combo=`) + `rulesetVersion`/`tuningHash` | `lane/combo` | ค่าเริ่ม `combat-1` เหมือนเดิมทุกไบต์ · **REQ-003 ผิด: รอบคอมโบจริง 0.73 s** → A/B/C ช้ากว่าเดิม 1.9–2.4× |
| สีวงเตือน (DES-006 §2) | `lane/tele-color` | ΔE00 23→4 (sRGB + เลิกผสมขาว) · +0 call |
| กล้องถอยชั่วคราว (DES-006 §1) | `lane/camera-pullback` | กลางเวลาเตือน 23/23 (เดิม 8/23) · tick แรก 14/23 |
| HUD (DES-006) | `lane/hud-fixes` | แก้บั๊กปุ่มไม่จาง 5/8 · ตัวอักษร ≥12/14 px |
| Q17 | `lane/q17` | ล้าง token ค้างของท่าพุ่ง + 4 เทสต์ |
| ฉากเปิด A (เลือก) / B `?opening=B` | `exp/stage1-opening` | O1–O9 ผ่านที่ medium (เดิมตก O1–O5) · คริสตัลนำทางตกแต่ง (AQ4) |
| ลานบอส A (เลือก) / B `?arena=B` | `exp/stage1-arena` | พื้นหิน Voronoi, หญ้าขอบ, น้ำตก, ศาลย้ายขวา · ขอบวงยังชัดในขาวดำ (B เสีย 40–50%) |
| ตัวละคร A (เลือก) / B GLB ใน `docs/qa/chars-v01/` | `exp/stage1-chars` | ผมเป็นปอย, ผ้าพันคอ teal ชัด, บอสเกราะหิน+ผลึกใหญ่ · **placeholder ยังไม่ APPROVED** |
| VFX A (เลือก) / B `?vfx=B` | `exp/stage1-vfx` | Chime prep cue (Q26), Crescent เอียงหากล้อง, hit flash, วงฮีโร่บาง, ประกาย 1 call · ไม่มีสีอุ่น |
| เอกสาร: โลก 5 โซน + มอน 15 แบบ / เป้าภาพฉากเปิด | `docs/world-structure`, `docs/art-target-opening` | S1–S16, AQ1–AQ4 |
**รวม (844×390):** draw calls ทุ่ง 149–155 → 45–50 · ลานบอส 97–116 → 48–58 · bench 144–150 → 43–46 · transfer 838→863 KB · test 154/154 · typecheck · build · lifecycle 20/20 · **Android / iPhone: ยังไม่ได้ทดสอบ**
**ตัวเลือกที่ไม่ได้เลือกยังอยู่** (สลับด้วย URL) ไม่ลบ branch ใด
**รอทีม A:** combo คงช่วงต่อท่า 62%? · กล้อง C1–C4 · สีวงเตือน 4 จุด + แดงในขาวดำ + แถบ HP บอส · ตัวละคร (สีที่ทีม B เลือก) · HUD B1–B11 · ลานบอส 1–6 · VFX 1–7 · ฉากเปิด AQ1–AQ4 + ลายตาข่ายต้นไม้ · โลก S1–S16 (ทั้งหมดอยู่ใน `docs/design/DES-006-teamB.md`, `DES-004` §8, `docs/qa/*-v01/README.md`)
**รอเจ้าของ:** เลือก combo A/B/C (คลิป `docs/qa/combo-v01/`) · อนุมัติโมเดลตัวละคร A · merge `stage1/polish` เข้า `main` · Pages (ห้ามอัปเดตเอง) · เล่นบนมือถือจริง
**งานถัดไป (ยังอยู่ในขอบเขตด่านแรก):** Blender `crystal_spire`/`ruin_arch_shrine` (DES-004 ขั้น 2 ส่วนที่เหลือ) · แก้ตามคำตอบทีม A · ห้ามขยายด่านใหญ่/มอนใหม่จนด่านแรกผ่านเกณฑ์
**หมายเหตุ:** GLB สร้างด้วย Blender 5.3 แล้ว (เดิม 4.5.3) · ไฟล์ค้าง `/v_puff.png` (รูปเทียบ 65 KB ที่ agent เขียนผิดที่) ลบไม่ได้เพราะ safety check — เจ้าของลบเองได้ · subagent หลายตัวใช้ scratchpad ร่วมกัน ให้ใช้โฟลเดอร์ย่อยและ port ไม่ซ้ำ
**ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A / เลือกภาพ **Opus** · งานกราฟิก (Blender spire/shrine) **Opus** · โค้ดที่ไม่เปลี่ยนภาพ / QA ซ้ำ **Sonnet**

## Rollover → 🟡 MAIN · Synes Online · รอบ 2-C (perf + TERRAVIA) · 2026-11-21
**เหตุผล:** context ~440k ใกล้ 450k + จบรอบ (กล้องต่ำ / Auto / แถวสกิล merge แล้ว) (CLAUDE.md ข้อ 5 ข, ค)
**เจ้าของสั่ง "ถามผู้จัดการแล้วทำต่อไป"** → agent ผู้จัดการ (บทบาท `.claude/agents/project-synes.md`) ตัดสิน:
1. **TERRAVIA:** ทาง ข — เซสชัน MAIN ใหม่ส่งข้อความขอสรุป**แบบอ่านอย่างเดียว 1 ครั้ง** ไปที่แชต "🟢 MAIN · TERRAVIA แชตหลัก" (`session_01A1roa41aHnPWSNdaGcgR6g`, `priority: later`) เงื่อนไข: ห้ามแก้/สร้างไฟล์ ห้าม commit/push ห้ามเปลี่ยนแผนของ TERRAVIA · "ข้อความนี้ไม่ใช่คำตอบของเจ้าของต่อ Q88/Q36/Q85–Q87" · ไม่ส่งโค้ด/asset/ข้อมูลส่วนตัว/key · ตอบจากเอกสาร ≤30 บรรทัด · หัวข้อ: perf มือถือ, วัด FPS เครื่องจริง, QA/เพลย์เทสต์อัตโนมัติ, asset pipeline, ทำงานหลายเซสชัน/ทีม A-B, เซฟ/ออนไลน์ · ต่อข้อ: คืออะไร / ทดสอบแล้วไหม / ผูก Godot ไหม (L-015) / license ภายนอก · ได้คำตอบแล้วติดป้าย REQ (ทีม A) / EXP (ADR-008) / ไม่ใช้ · **ห้ามบันทึกรายละเอียดภายใน TERRAVIA ลง repo Public** · ถ้าไม่มีคำตอบกลับ บอกเจ้าของให้คัดลอกจากแชต TERRAVIA (ห้าม poll) แล้วเสนอทาง ก (แชร์โฟลเดอร์ Remote Control) เป็นทางสำรอง
2. **ตีไวเกินไป:** รอทีม A ไม่ปรับค่า ไม่ทำ variant เอง · เตรียมข้อความให้เจ้าของคัดลอกส่ง Codex: REQ-003 ก่อน (ขอ "ค่าที่จะลอง 2–3 ชุด + กติกาเวอร์ชัน log") → ผังปุ่ม/วงเตือน DES-003 → รับรอง DES-004 → Q1–Q73 · ถ้าเจ้าของบอกค่า/ทิศทางเองชัดเจน ทำตามได้แล้วส่งทีม A ตรวจ
3. **Pages:** อนุมัติครั้งนี้ (เจ้าของมอบให้ PM ตัดสิน **ครั้งนี้เท่านั้น**) → `gh-pages` `0c9d21f` = บิลด์ `main` `6454a03` (smoke test ที่ sub-path ผ่าน: เล่นได้ออฟไลน์ ไม่มี 4xx นอกจาก `/api/health`)
**แผนรอบ 2-C:**
- สาย 1 `lane/perf-field` (subagent Sonnet + worktree): ลด draw calls ในทุ่งโดยภาพไม่เปลี่ยน · ไฟล์: `src/render/view.ts`, `models.ts`, `arena.ts`, `tools/qa/**`, `docs/qa/perf-field-v01/**` · ห้ามแตะ `shared/**`, `src/ui/**`, `index.html`, `src/style.css`, `public/assets/models/**` · เสร็จเมื่อ: ตาราง draw calls แยกหมวด (low/medium, 3 ฉากทุ่ง + ลานบอส), ทุ่ง ≤ 75, ลานบอสไม่สูงกว่าตอนนี้, ภาพเทียบพิกเซลตรงกับ `main` ใน 5 ฉากของ `camera-low-v01`, test/typecheck/build/lifecycle ผ่าน, bench ก่อน/หลัง · ข้อเท็จจริง: ของกระจายเป็น InstancedMesh ต่อชิ้นส่วน (bounding sphere คลุมทั้งแผนที่), landmark ใช้ `makeProp` ทีละชิ้น, ต้นไม้ castShadow
- สาย 2 PM: TERRAVIA (ข้อ 1) + ข้อความส่งทีม A (ข้อ 2)
**ของค้างในเครื่อง (container เดิม):** worktree `/home/user/cam`, `/home/user/trial-merge`, `/home/user/pages-deploy` · branch ที่ merge แล้ว `lane/auto|camera|hud-skin|skill-row` (ลบ remote ต้องให้เจ้าของยืนยัน) · เขียนขั้นแพ็ก Pages ลง skill `synes-pm` (ทำมือ 3 ครั้งแล้ว)
**บีบอัด 450k:** เซสชันนี้ยังใช้ค่า model-default (784k) เจ้าของยังไม่ได้ตั้ง `CLAUDE_CODE_AUTO_COMPACT_WINDOW=450000`

## กล้องต่ำ + Auto + แถวสกิล · 2026-11-21 · 🟡 MAIN · Synes Online · รอบ 2-B (ต่อ)
**คำสั่งเจ้าของ:** "ตีไวเกินไปและอยากให้มุมกล้องแบบนี้ตลอด และเพิ่มระบบโจมตีอัตโนมัติ" (ภาพ DES-003 + ภาพ Auto เกมอื่นภาพเดิมของ REQ-001) · "ปรับจุดวางสกิลตามนี้" (ภาพแนวคิด TERRAVIA ข้อ 3) · "ให้เอเจ้นตรวจดูระบบของ Terravia"
**ทำแล้ว (merge เข้า `main`):**
- กล้องต่ำตลอดในแนวนอน (`lane/camera` → `e4e59e1`) + ตัดวัตถุที่ลึกเกินหมอก (ภาพไม่เปลี่ยน) · `docs/qa/camera-low-v01/`
- Auto ตาม DES-001 §4 (`lane/auto`, sonnet subagent → `6edb182`): `shared/sim/auto.ts`, input log v2 (`[0,0,2,0]` header + คำสั่ง `[0,1,a,b]`, log ที่ไม่ใช้ Auto ยังเป็น v1), server ตรวจ v2, HUD AUTO + เฟือง มุมซ้ายล่าง, แผงตั้งค่า (หยุดเกมตอนเปิด), ฟาร์มออฟไลน์ "ยังไม่เปิด" · Q50–Q68 ใน `DES-001-teamB.md` · `docs/qa/auto-v01/`
- แถวสกิลล่าง (`lane/skill-row` → `c0af790`): สกิล 1–3 + อัลติเรียงแถวล่าง, หลบ/ยาแนวตั้งเหนือปุ่มโจมตี, ทุกปุ่ม ≥ 44 px · Q69–Q73 ใน `docs/qa/skill-row-v01/README.md`
**ยังไม่ทำ:** ตีไวเกินไป → `REQ-003` ส่งทีม A (ตัวเลขสมดุล) · TERRAVIA: ไม่อยู่บน GitHub ที่เข้าถึงได้, `list_computer_folders` ว่าง → รอเจ้าของแชร์โฟลเดอร์ผ่าน Remote Control หรือเลือกวิธีอื่น
**ผลทดสอบหลัง merge ทั้งหมด:** test 115/115 · typecheck ผ่าน · build ผ่าน · lifecycle 20/20 (Chromium headless) · draw calls ในทุ่งที่ 844: 48–75 → ~150 (กล้องเห็นไกล)
**Pages:** ยังเป็น `260d107` (ยังไม่มีกล้อง/Auto/แถวสกิล) รอเจ้าของสั่งอัปเดต
**ขั้นถัดไปควรใช้โมเดล:** ตรวจผลทีม A + ตรวจ TERRAVIA **Opus** · ลด draw calls (instancing ฉากนิ่ง) และแก้ตามผลตรวจ **Sonnet**

## PM ตรวจรับ `lane/prismatic-graphics` (`dd04146`) · 2026-11-21 · 🟡 MAIN · Synes Online · รอบ 2-B (ต่อ)
**อัปเดต:** เจ้าของ "อนุมัติแบบใหม่" (โมเดล 3 ชิ้น) และขอลิงก์เล่น → **merge เข้า `main` แล้ว** (`4fdc1b3`, test 62/62, typecheck, build, lifecycle 20/20) · ขึ้น GitHub Pages แล้ว (`gh-pages` `260d107`, ตรวจที่ sub-path ในเครื่อง: เล่นได้ออฟไลน์ ไม่มี 4xx นอกจาก `/api/health` ที่คาดไว้) · คำถามถึงทีม A ด้านล่างยังเปิดอยู่ ถ้าทีม A ไม่รับส่วนใด ให้แก้ทีหลังด้วย commit ใหม่ (ไม่ revert ทั้งก้อน)
**ผลก่อนอนุมัติ:** ยัง**ไม่ merge** เข้า `main` เพราะ handoff ของสายเองระบุว่าต้องรอทีม A กับเจ้าของตรวจภาพก่อน, GLB ใหม่ยังไม่ได้รับอนุมัติ (CLAUDE.md ข้อ 6) และข้อยกเว้น ADR-007 ยังไม่ได้บันทึกเป็น ADR
**ลอง merge แยก (branch ในเครื่อง `trial/prismatic-merge`):** ชนเฉพาะ `docs/HANDOFF.md` (แก้โดยเก็บทุกส่วน) ส่วน `CLAUDE.md` merge อัตโนมัติ คงกฎ 🟡 + ADR-008 + บรรทัด Opus กราฟิก
test 62/62 · typecheck ผ่าน · build ผ่าน (JS 780.8 KB / gzip 211 KB) · lifecycle 20/20 (Chromium headless, server ของ repo)
**สิ่งที่พบเพิ่ม (วัดที่ 844×390):** สายนี้เปลี่ยนผังปุ่มของ DES-001 §3 (งานของทีม A) ด้วย ไม่ได้แตะแค่แสง
- โจมตี 68→76 px · หลบ 56→48 · ยา 48→**40** · สกิล 54→49 · อัลติ 48→**43** · จอย 124→106 · ลำดับสกิล 1–3 กลับด้าน (สกิล 1 อยู่ซ้ายสุด)
- ตัวคูณจอ `--s` เปลี่ยนจาก 1 / 1.15 เป็น 0.88 / 1.25 / 1.65 / 2 · เพิ่มผังแนวตั้ง
- คูลดาวน์เปลี่ยนจากเงามืดกวาดเป็นวงแหวน lumen · สีหลอดเลือดผู้เล่นเปลี่ยนจากเขียวเป็นฟ้าเขียว, บอสไล่ชมพู-แดงเข้ม (กระทบคำถาม DES-002 Q35–Q49 บางข้อ)
- ชื่อบอส 13 px (เกณฑ์ 14) ตามที่สายรายงานไว้
- ภาพเทียบ HUD/ฉากเปิด `main` กับ trial merge ที่ 844×390: `docs/qa/prismatic-review-844.png` · ใน Chromium headless (SwiftShader) ที่ DPR 2 trial merge ยังไม่วาดฉากที่ 3.5 วินาทีหลังกดเริ่ม (จอว่าง) ส่วน `main` วาดแล้ว · ที่ 6–7 วินาทีวาดปกติ ไม่มี error · ยังไม่ทราบว่าเครื่องจริงช้าลงหรือไม่
**ส่งทีม A ตัดสิน:** ผังปุ่ม/ขนาดใหม่เทียบ DES-001 §3, ความเด่นของวงเตือนส้ม/แดงหลังเปิดบรรยากาศ, ผลึกซ้ายมืดกว่าพื้น, ชื่อบอส 13 px
**รอเจ้าของ:** ยืนยันข้อยกเว้น ADR-007 ของ DES-003/004 เพื่อบันทึก ADR · อนุมัติ GLB ใหม่ · เล่น `?start=boss` บนมือถือจริงด้วย `#debug` (เทียบ `&atmos=0`)
**คำตอบเจ้าของ (2026-11-21):** DES-003/004 เป็นงานของ**ทีม A** ("ทีมAดิ") จึง**ไม่บันทึกข้อยกเว้น ADR-007** · DES-004 ที่ Claude เขียนต้องส่งให้ Codex ตรวจ/รับรองก่อนผลิตขั้นต่อไป
**โมเดลที่เปลี่ยนใน GLB ของสาย (เทียบทีละชิ้น 30 ชิ้น):** เปลี่ยน 3 ชิ้น คือ `hero` (1,556→1,968 tris: ผมเงิน, หางผ้าม่วง+เงิน, บ่าทอง, อัญมณีที่ด้ามดาบ), `prismback` (2,582→2,542: ตัวหินเทาเข้ม, ผลึกหลังใหญ่ขึ้น, ขอบทอง, ขาเป็นเหลี่ยม, ไม่มีหญ้าบนหลัง), `crystal_pillar` (220→220: สีและหน้าตัดผลึก) อีก 27 ชิ้นเหมือนเดิมทุกไบต์ ภาพ: `docs/qa/models-old-vs-new-{hero,prismback,crystal_pillar}.png`
หมายเหตุ: PROJECT_SYNES ข้อ 2 ระบุ Wayfarer "ผ้าพันคอสี teal" ฮีโร่ใหม่ยังมีปลอกคอ teal แต่หางผ้าเป็นม่วง/เงิน ต้องให้ทีม A ยืนยัน
**ขั้นถัดไปควรใช้โมเดล:** ตรวจผลทีม A + merge **Opus** · งานกราฟิกขั้น 2–6 **Opus** (คำสั่งเจ้าของ) · โค้ดที่ไม่เปลี่ยนภาพ **Sonnet**

## Rollover → 🟡 MAIN · Synes Online · รอบ 2-B (ต่อ) · 2026-11-21
**เหตุผล:** จบงาน ADR-008 และเจ้าของสั่ง (CLAUDE.md ข้อ 5 ข/ง)
**คำสั่งใหม่ของเจ้าของ:** ขึ้นเซสชันใหม่เอง**อัตโนมัติทุกครั้ง**ไม่ต้องถาม · Synes ใช้สี 🟡 (🟢 เป็นของ TERRAVIA) แก้แล้วใน CLAUDE.md ข้อ 5–5.1, skill `synes-pm` D และ `tools/hooks/after-compact.cjs`
**วิธีสร้างเซสชันครั้งนี้:** แชตโปรเจคเดิมไม่มี `create_session` จึงใช้ scheduled task แบบครั้งเดียว (ดู CLAUDE.md ข้อ 5 ขั้น 3)
**เซสชันเดิม:** `session_01A1roa5V1LencXdcrbPpfsW` (แชตในโปรเจค claude.ai "Synes") ปิดได้เฉพาะถ้ามีแท็ก `project-synes`
**งานของเซสชันใหม่:** ดูส่วน "ระบบเรียนรู้ต่อเนื่อง ADR-008" ด้านล่าง (รอเจ้าของ 4 เรื่อง) และงานค้างเดิม: รอทีม A ตอบ Q1–Q49 (DES-001/002) · ห้ามเริ่ม Auto Attack จนสกิลผ่านตรวจ

## ระบบเรียนรู้ต่อเนื่อง ADR-008 · 2026-11-21 · แชตโปรเจค Synes
**คำสั่งเจ้าของ:** "AI Continuous Learning & Workflow Optimization" (ให้ทุกฝ่ายศึกษาเทคนิคจากชุมชน แล้วนำมาใช้อย่างเป็นระบบ)
**ทำแล้ว (เอกสารอย่างเดียว ไม่แตะโค้ดเกม):**
- `docs/knowledge/AI_DEVELOPMENT_PLAYBOOK.md` (วงจร 7 ขั้น, บทบาท → ใครทำจริง, โมเดล/effort, ข้อเท็จจริงเรื่อง token, pipeline asset ที่แปลงเป็น Three.js, DevOps, ด่านลิขสิทธิ์, infra แบบศึกษาอย่างเดียว)
- `docs/knowledge/TOOL_REGISTRY.md` (สถานะ + license/ราคาที่ตรวจจากแหล่งทางการ 2026-11-21), `EXPERIMENT_RESULTS.md` (EXP-001–005 ย้อนหลัง + EXP-101–105 ที่เสนอ), `LESSONS_LEARNED.md` (L-001–L-019)
- `AGENTS.md` ใหม่ (สำหรับ Codex/ทีม A), CLAUDE.md ข้อ 1.5 + ข้อ 7, ADR-008, OWNERSHIP 2 แถว, PROJECT_SYNES ข้อ 3/5/7, skill `synes-pm` (อ่านบทเรียนต้นรอบ/เขียนท้ายรอบ)
**ผลทดสอบ:** `npm test` 62/62 (ไม่มีโค้ดเปลี่ยน) · typecheck ผ่าน
**พบระหว่างตรวจ:** merge `b5d20dc` (DES-002 HUD skin) ยังไม่มีส่วน handoff ของตัวเองในไฟล์นี้ รายละเอียดอยู่ใน `docs/design/DES-002-teamB.md`
**รอเจ้าของ:** asset สำเร็จรูป CC0 ใช้ได้แค่ไหน · EXP-102 (Tripo แบบเสียเงิน หรือรุ่น GPU) · EXP-101 ลดขนาดไฟล์ที่โหลดทุกเซสชัน · EXP-103 ติดตั้ง meshopt
**ขั้นถัดไปควรใช้โมเดล:** ตัดสิน/วางแผนการทดลอง **Opus** · ลงมือ EXP-101/103/105 **Sonnet**

## สาย 🔵 lane/prismatic-graphics: DES-003 ต้นแบบ + DES-004 ขั้น 1 · 2026-11-21 · Claude Code Opus 5.5 (เครื่องเจ้าของ, Windows)
**ที่มา:** เซสชันเดิม `d1e1b0df-…` ชน max turns ระหว่างทำแสง/บรรยากาศ เซสชันนี้รับช่วงงานที่ยังไม่ได้ commit มาตรวจ ทดสอบ แล้ว commit และ push branch นี้ **ไม่ได้ merge `main`** (PM เป็นคน merge ตาม CLAUDE.md ข้อ 4)
**base:** `b5d20dc` แต่ `origin/main` ไปถึง `a8c9abb` แล้ว (มี 2 commit ใหม่: ADR-008, กฎ label 🟡) ทั้งสอง commit แก้ `CLAUDE.md` ส่วน branch นี้ก็แก้ `CLAUDE.md` 1 บรรทัด (ห้ามใช้ Sonnet ทำกราฟิก) **PM ต้องตรวจ conflict ตอน merge**
**ขอบเขตไฟล์ที่แตะ:**
- กล้อง/ฉาก/แสง (render อย่างเดียว ไม่แตะ sim): `src/render/view.ts`, `src/render/arena.ts` (ใหม่), `src/render/atmosphere.ts` (ใหม่), `src/render/quality.ts` (เพิ่ม `glow`/`rays`), `src/render/fx.ts` (shader วงเตือนแบบขอบบาง ตาม DES-003), `src/study.ts` (ปิดบรรยากาศในหน้าโทน)
- HUD: `index.html` (ไอคอน SVG ปุ่มโจมตี/หลบ/ยา, เลขช่องสกิล, ชื่อไทย), `src/style.css`, `src/input.ts` (รัศมีจอยตามขนาดฐาน + คืนตำแหน่งจอย)
- Blender: `tools/blender/build_kit.py` → `public/assets/models/synes_kit.glb` (579.4 KB, 15,604 tris, Blender 4.5.3)
- เอกสาร: `docs/design/DES-003-prismatic-battle.md`, `docs/design/DES-004-prismatic-graphics.md` (+§8 ความคืบหน้า), `docs/design/README.md`, `docs/ASSETS.md`, `docs/art/ASSET_CONTRACT.md`, `CLAUDE.md`, `docs/qa/des004-step1/` (report.json + ภาพ 4 ภาพ)
- เครื่องมือ: `tools/qa/atmos-shots.mjs` (ใหม่), `tools/qa/lifecycle.mjs` (ใช้ Edge ถ้าไม่มี Chromium ของ Playwright), `server/index.ts` (แก้บั๊ก Windows: server ไม่ listen เมื่อ path มีไดรฟ์/เว้นวรรค ใช้ `fileURLToPath`)
**สถานะ DES-004:** ขั้น 1 ทำเป็นต้นแบบแล้ว · ขั้น 2–4 ทำบางส่วน (จาก DES-003) · ขั้น 5–6 ยังไม่เริ่ม รายละเอียดอยู่ใน DES-004 §8 · **ยังไม่มีใครตรวจ ทั้งทีม A และเจ้าของ**
**ผลทดสอบ (รันจริงในเซสชันนี้):**
- vitest 62/62 · `tsc --noEmit` ผ่าน · `vite build` ผ่าน (bundle 780.8 KB / gzip 211 KB) · lifecycle 20/20 (Edge headless)
- `atmos-shots.mjs` (Edge headless, ไม่มี page error): draw calls ที่ 844 ก่อน→หลัง ได้แก่ low 95→96, medium 105→107, high 204→207
- จุดที่ยังไม่ผ่านหรือต้องตัดสิน: พิกเซลส้ม/แดงสดลดลงเมื่อเปิดบรรยากาศ · ผลึกซ้ายในช็อตเปิดมืดกว่าพื้น · ชื่อบอสบนจอ 844 สูง 13 px (เกณฑ์คือ 14)
- ตรวจ secrets ใน diff และไฟล์ใหม่แล้ว ไม่พบ · ไม่ commit `tools/qa/out/` (มี blender-portable อยู่) และ `node_modules`
- **Android: ยังไม่ได้ทดสอบ · iPhone: ยังไม่ได้ทดสอบ · PC: Edge headless เท่านั้น (ไม่ใช่การเล่นจริงแบบเวลาจริง)**
- ไม่ได้รัน `verify_kit.py` / Blender ซ้ำในเซสชันนี้ ตัวเลข GLB มาจากเซสชันเดิม
**งานยังไม่ยืนยัน:** การตีความภาพอ้างอิงของ DES-004 (ข้อยกเว้น ADR-007 ยังไม่ได้บันทึกเป็น ADR) · FPS บนเครื่องจริง · งบทดลองใน DES-004 §4 (เจ้าของยังไม่อนุมัติ) · โมเดล GLB ใหม่ยังไม่ได้รับอนุมัติให้ใช้จริง (ADR-006 ข้อ ข-2)
**ขั้นถัดไปสำหรับ PM:**
1. `git fetch && git checkout lane/prismatic-graphics` ตรวจ diff เทียบกับ `origin/main` (ระวัง `CLAUDE.md`) **ห้าม merge จนกว่าทีม A และเจ้าของตรวจภาพ** เพราะเปลี่ยนภาพที่ผู้เล่นเห็น
2. ส่ง DES-004 §8 + `docs/qa/des004-step1/` ให้ทีม A ตัดสิน 3 จุดข้างบน และบันทึกข้อยกเว้น ADR-007 ของงานนี้เป็น ADR
3. ให้เจ้าของเล่น `?start=boss` บนมือถือจริงด้วย `#debug` (เทียบกับ `&atmos=0`) และจด FPS
4. ขั้น 2–6 ใช้ **Opus 5.5** ตามคำสั่งเจ้าของ (ห้ามใช้ Sonnet ทำกราฟิก) ส่วนงานโค้ดที่ไม่เปลี่ยนภาพใช้ Sonnet ได้

## Rollover รอบ 2-B → รอบ 2-B (ต่อ) · 2026-11-20
**เหตุผล:** context ของแชตนี้ 494k เกินเกณฑ์ 450k (CLAUDE.md ข้อ 5 ก)
แชตนี้เริ่มที่ `/home/user` ไม่ใช่โฟลเดอร์ repo เลยน่าจะไม่ได้อ่าน `autoCompactWindow` จาก `.claude/settings.json` (get_session แสดง `source: model-default`, 980k) ยังไม่ยืนยันสาเหตุ
**สถานะ:** `main` push แล้ว, test 62/62, lifecycle 20/20 · ส่งคลิปให้เจ้าของแล้ว
**งานของเซสชันใหม่:**
1. **รอ** คำตอบทีม A ต่อ Q1–Q34 + ผลตรวจขั้น 1 และ **รอ** เจ้าของอนุมัติขึ้น GitHub Pages ด้วยบิลด์ต้นแบบ
   (แพ็กใหม่: `npm run build` → copy `dist` + `.nojekyll` ไปเป็น branch `gh-pages` แบบเดียวกับ `b142dfa`)
2. ได้อนุมัติแล้ว: ขึ้น Pages แล้วส่งลิงก์
   - ลิงก์ปกติ
   - `?start=boss&dodgecd=17` และ `?start=boss&dodgecd=26` บน `?seed=` เดียวกัน
   - วิธีดู FPS: ต่อท้าย `#debug`
3. **ห้ามเริ่ม Auto Attack** จนกว่าทีม A ตรวจต้นแบบสกิลผ่าน (คำสั่งเจ้าของ) · ฟาร์มออฟไลน์รอบหลัง
4. ถ้าทีม A ตอบเปลี่ยนดีไซน์ ให้ทำตาม ADR-007 (`docs/design/README.md`)

## ต้นแบบสกิล DES-001 ขั้น 1 · 2026-11-20 · 🟢 MAIN · Synes Online · รอบ 2-B
**ทำแล้ว:** sim 3 สกิล (`25faaad`) · ผังปุ่ม + อัลติล็อก (`d8de018`) · ท่า + VFX + เครื่องมืออัดคลิป (`928f12e`) · เทียบคูลดาวน์หลบบน seed เดียวกัน (`22d4cf6`, `77f4e18`)
**ผลทดสอบ:**
- test 62/62, typecheck ผ่าน, lifecycle 20/20 · log รอบ 3 เล่นซ้ำได้ผลเดิม
- VFX ซ้อนกันเพิ่ม draw calls +3 ทั้ง Medium และ Low (เพดาน +5/+3)
- คลิป `docs/qa/clips/boss-3skills-seed1.mp4`
**ผลเทียบคูลดาวน์หลบ:** บอทแยกไม่ออก · agent 2 คนเทียบกันตรง ๆ ไม่ได้ · replay ชี้ว่าโดนเพราะหลบเร็วไป ไม่ใช่ติดคูลดาวน์ (สรุปใน `docs/design/DES-001-teamB.md`)
**บิลด์ iPhone:** แพ็กไว้ที่ `tools/qa/out/pages-proto/` (ไม่อยู่ใน git, สร้างใหม่ด้วย `npm run build` แล้ว copy `dist` + `.nojekyll`) smoke test ผ่าน · **รอเจ้าของอนุมัติขึ้น GitHub Pages**
**ค้าง:** คำถาม Q1–Q34 ถึงทีม A · ขั้น 2 (iPhone เวลาจริง + FPS) · ขั้น 3 (Auto โถงมอน หลังทีม A ตรวจสกิลผ่าน)
**ขั้นถัดไปควรใช้โมเดล:** ตรวจคำตอบทีม A และตัดสินขอบเขต **Opus** · Auto และแก้ตาม feedback **Sonnet**

## รอ DES-001 + งานเตรียมระหว่างรอ · 2026-11-20
**DES-001:** เจ้าของส่งคำสั่งพร้อมไฟล์แนบ `DES-001-skills-auto.md` แต่**ไฟล์ไม่เข้ามาในเซสชัน** (ไม่มีในโฟลเดอร์อัปโหลด, repo หรือ Drive) จึงยังไม่ได้ทำสกิล
รู้จากข้อความเจ้าของแค่ชื่อสกิล Crescent Cut, Crystal Break และคูลดาวน์เทียบ 26 tick
**ทำแล้ว:**
- `c3a52f2` คูลดาวน์หลบแบบนับ tick ตรงตาม DES-001: 17 tick = 0.55 s (ค่าเดิม) และ 26 tick (เดิมที่ตั้ง 0.87 นั้นใน sim จริงเป็น 27 tick)
  ผลเทียบรอบใหม่ใน `docs/qa/dodge-cd-compare.md` (บอทแยก 2 ค่าไม่ออก)
- เล่นทั้ง 2 ค่าบน seed เดียวกันได้ด้วย `?offline&seed=N&start=boss&dodgecd=17|26` (ตรวจในเบราว์เซอร์แล้ว)
- `11df2a5` vitest ไม่นับเทสต์ใน worktree ของ agent
- merge `lane/baseline-2b`: ภาพ 15 ภาพ (5 ฉาก × 3 ระดับ) + draw calls/tris/texture/ขนาดดาวน์โหลด ใน `docs/qa/baseline-2b.md` สำหรับส่งให้ทีม A (ไม่มีข้อเสนอดีไซน์)
  ตัวเลขเด่น: ลานบอส draw calls 89/95/170 (low/medium/high), มี texture แค่ 2 อัน (พื้นที่วาดด้วย canvas และเงา) ที่เหลือเป็นสีล้วน
**ผลทดสอบ:** test 29/29, typecheck ผ่าน, lifecycle 20/20, replay รอบ 3 ได้ผลเหมือนเดิม

## งานเทคนิครอบ 2-B (ไม่มีดีไซน์) · 2026-11-20
**ทำแล้ว (merge `lane/2b-tech` → `53f7b33`):**
- ปุ่ม input สำรองสำหรับสกิล 2, สกิล 3 และอัลติ (sim ยังไม่ใช้)
- run variant ที่ server ตรวจและจำลองซ้ำได้: `?dodgecd=0.87`, `?start=boss`
- ตัวเทียบคูลดาวน์หลบ `tools/qa/dodge-cd-compare.ts` → `docs/qa/dodge-cd-compare.md`
- ชุดทดสอบอัดวิดีโอได้ (`VIDEO=1`, `/stop`)
**ผลทดสอบ:** test 27/27, typecheck ผ่าน, lifecycle 20/20, replay รอบ 3 ได้ผลเหมือนเดิม, `?start=boss&dodgecd=0.87` ในเบราว์เซอร์ใช้ได้ (server ตอบ variant, ค่านอก whitelist ได้ 422)
**ผลเทียบ (บอท ไม่ใช่คน):** 0.55 กับ 0.87 ชนะ 100% ทั้งคู่ ดาเมจใกล้กัน และกดหลบแล้วติดคูลดาวน์ ~0 ครั้งต่อรอบ
ท่าบอสที่ทับตัวผู้เล่นห่างกันอย่างน้อย 1.97 s → บอทแยก 2 ค่านี้ไม่ออก ต้องให้คนเล่นจริงตัดสิน
**ยังค้าง:** เนื้อหา DES-001 (สกิล 2 อันใหม่, อัลติ, ผังปุ่ม) · อนุมัติอัปเดต GitHub Pages ด้วยบิลด์ต้นแบบ

## กฎเหล็ก ADR-007 + คำสั่งรอบ 2-B ใหม่ · 2026-11-20
**คำสั่งเจ้าของ:**
1. สกิลใช้งาน 3 + อัลติช่องแยกที่ล็อกไว้
2. หลอดเลือดมอนสเตอร์ → เจ้าของตัดสินภายหลังว่า **ใช้ของเดิม** (ขึ้นเมื่อโดนตี)
3. iPhone เล่นผ่าน GitHub Pages ได้แล้ว + ภาพเรฟระบบโจมตีอัตโนมัติ
**กฎเหล็ก ADR-007:** งานออกแบบทุกประเภทให้ GPT Codex (ทีม A) ออกแบบหรือเขียนบรีฟก่อน → Claude (ทีม B) ทำ ทดสอบ แล้วส่งผลกลับ เปลี่ยนดีไซน์ระหว่างทำต้องส่งกลับก่อน
บันทึกไว้ที่ CLAUDE.md ข้อ 0 (+ข้อ 5.2, 6), `docs/DECISIONS.md` ADR-007, `docs/ASSET_PIPELINE.md`, `docs/design/README.md`, `docs/OWNERSHIP.md`, `docs/handoff/README.md`, `.claude/skills/synes-pm/SKILL.md` และ `.claude/agents/project-synes.md`
**ทำแล้ว:** ใบขอออกแบบ `docs/design/REQ-001-skills-auto.md` และ `REQ-002-review-pre-adr007.md` · บรีฟ 4 ใบของ Claude + แผน 2-B ติดป้าย "รอทีม A ทบทวน"
ภาพเรฟเป็นภาพจากเกมอื่น **ไม่ได้เก็บใน repo** (Public) บันทึกเป็นตารางฟังก์ชันใน REQ-001 แทน
**งานค้าง:** รอ DES จากทีม A ก่อนเริ่มเขียนโค้ดสกิล/ระบบอัตโนมัติ ส่วนงานเทคนิคที่ไม่เปลี่ยนสิ่งที่ผู้เล่นเห็น (เช่น ขยายรูปแบบ input ให้รองรับปุ่มเพิ่ม) ทำได้หลังรู้จำนวนปุ่มจาก DES
**ขั้นถัดไปควรใช้โมเดล:** อ่าน/ตรวจ DES และแบ่งงาน **Opus** · เขียนโค้ดตาม DES **Sonnet**

## GitHub Pages สำหรับทดสอบ iPhone · 2026-11-20
**เหตุผล:** หน้า Artifact ของ claude.ai ขึ้น "This browser isn't supported · Update iOS" ทั้งในแอป Claude และ Safari บน iPhone ของเจ้าของ
**ทำแล้ว:** เจ้าของอนุมัติ GitHub Pages **เฉพาะบิลด์ทดสอบ Version 4** · branch `gh-pages` (`b142dfa`) ใช้ไฟล์ JS/โมเดลที่ดาวน์โหลดจาก Artifact V4 ตรง ๆ (ยืนยันแล้วว่าโค้ดเหมือน `main` ทุกอย่างยกเว้น build-id)
**ผลทดสอบ:** smoke test ในเครื่อง ผ่าน (โหลดโมเดลได้, ออฟไลน์, ไม่มี error นอกจาก 404 ของ `./api/health` ที่คาดไว้) · GitHub "pages build and deployment" success · **container เปิด github.io ไม่ได้ (proxy ปฏิเสธ) จึงยังไม่ได้ยืนยันหน้าเว็บจริงจากที่นี่**
**ลิงก์:** https://thanaponzxz-gif.github.io/Synes-Online/ และ https://thanaponzxz-gif.github.io/Synes-Online/#debug

## เพลย์เทสต์รอบ 3 + แผน 2-B · 2026-11-20 · 🟢 MAIN · Synes Online · รอบ 2-B
**ทำแล้ว:** ปิดแชตเก่า (⚪ OLD · Synes · รอบ 2, archive), เพลย์เทสต์ agent รอบ 3 (Sonnet), PM ตรวจซ้ำด้วยภาพ + `diag.jsonl` + replay (seed 916771634)
**แก้ (`3389f98`):** ปุ่ม/จอยโปร่ง 35% เมื่อมีวงเตือน/บอส/เสาอยู่ใต้ (`src/ui/buttonFade.ts`), `CONE_INNER_R` ใช้ร่วม sim + shader, ชุดทดสอบส่งปุ่มตรง tick (เดิมช้า 0.57–1.07 s) และปล่อยนิ้วถูกจุด
**ผลทดสอบ:** `npm test` 19/19, typecheck ผ่าน, lifecycle 20/20, replay ของรอบ 3 ได้ผลเหมือนเดิมทุกค่า (sim ไม่เปลี่ยน)
**ยังไม่ได้ทดสอบ:** ปุ่มโปร่งกับท่าพุ่ง/เสาจริงในเกม (ทดสอบด้วยวงที่ฉีดเข้าไปเท่านั้น), Android / iPhone / PC จริง
**Artifact เกม:** Version 4 ที่ลิงก์เดิม
**งานค้าง:** รอเจ้าของอนุมัติแผน `docs/team/round-2B-plan.md` แล้วทำข้อ 2–3 ("หลบเร็วไป", นำภาพราคาถูกเข้าแบบปิดไว้) ซึ่งไม่ต้องรออนุมัติ
**ขั้นถัดไปควรใช้โมเดล:** โค้ดข้อ 2–3 **Sonnet** · ตรวจภาพเทียบ/ตัดสินงบประสิทธิภาพ **Opus**

## Rollover รอบ 2 → รอบ 2-B · 2026-11-20
**เหตุผล:** จบรอบ 2-A และเจ้าของสั่ง (CLAUDE.md ข้อ 5 ข/ง)
**มติเจ้าของ:** ข-1 ใช้ Three.js ต่อ · ข-2 โมเดลจากสคริปต์ Blender นับเป็นงาน Blender (โมเดลใหม่ต้องมีใบสั่งงาน + ภาพเทียบในเกมให้อนุมัติ, ชุดเดิมเป็น placeholder) · ข-3 คงสิทธิ์ push ส่วนการเปิด Share สาธารณะและโฮสต์ต้องอนุมัติแยก
**งานแรกของเซสชันใหม่ (ก่อนเริ่มรอบ 2-B):** เพลย์เทสต์บิลด์ล่าสุด (skill `synes-playtest`, ใช้ subagent `model: sonnet`) แล้วตรวจ 3 อย่าง
1. บอสยังเห็นชัดเมื่ออยู่ด้านล่างของจอ
2. แถบพุ่งตรงกับจุดที่โดนจริง
3. ปุ่มขวาล่างบังบอสหรือเสาในจังหวะสำคัญไหม
ถ้าฉากหายอีก ให้เก็บภาพ + seed + input log + render error (harness เขียน `run.json` ตอนเรียก `/log`) แล้วระบุสถานะบั๊กตามหลักฐานจริงเท่านั้น
**เจ้าของจะทำ:** เล่นบิลด์ล่าสุดบน iPhone ด้วย `#debug` และส่ง prompt `ui_potion_v01` ให้ GPT Image (งานภาพเริ่มจากชิ้นนี้ชิ้นเดียว)
**ขั้นถัดไปควรใช้โมเดล:** เพลย์เทสต์/แก้บั๊ก **Sonnet** · วางแผนรอบ 2-B และเขียน brief **Opus**

## รอบ 2-A (ความชัด) · 2026-11-20 · 🟢 MAIN · Synes Online · รอบ 2
**ทำแล้ว:** วงเตือนวาดทับทุกอย่าง, บอส/เสา/ประตูที่บังจางลง + วงใต้เท้าผู้เล่น, phase 2 มีจังหวะ 2 ท่า → ฝนผลึก → พุ่งชน (เตือน 1.35 s) และเสางอกใหม่,
คำแนะนำขึ้นทีละอันตามสถานการณ์ใต้แถบ HP, ไอคอนขวดยา (placeholder), ศัพท์สำหรับผู้เล่น, ตัวเลขดาเมจมีขอบเข้ม, เกณฑ์อันดับในหน้าผลจบ, กล้องตามบอสที่อยู่ใต้ผู้เล่น, ขอบลานบอส,
ความกว้างจริงของท่าพุ่งเท่ากับแถบที่วาด และบันทึก render-error (ADR-005)
**ผลทดสอบ:** `npm test` 19/19, typecheck ผ่าน, lifecycle 20/20, เพลย์เทสต์ agent รอบ 2 ได้ ชัด 6 (รอบ 1 ได้ 5) ส่วนการแก้หลังเพลย์เทสต์ยังไม่ได้เพลย์เทสต์ซ้ำ
**Asset pipeline:** รับกฎ Hybrid Asset Pipeline v1 (ADR-006, `docs/ASSET_PIPELINE.md`) มีใบสั่งงานนำร่อง `docs/handoff/ui_potion_v01.md` (DRAFT) และมี 3 ข้อที่รอเจ้าของตัดสิน
**Artifact เกม:** อัปเดตแล้วที่ลิงก์เดิม (Version 3)
**งานค้าง:** เพลย์เทสต์ซ้ำ, หาสาเหตุฉากหาย, ของใต้ปุ่มขวาล่าง แล้วต่อด้วยรอบ 2-B (ความสวยราคาถูก) ซึ่งต้องทำตามกฎ asset ใหม่
**ขั้นถัดไปควรใช้โมเดล:** เพลย์เทสต์และแก้ UI ใช้ **Sonnet** ส่วนการตัดสิน 3 ข้อของ pipeline และ brief ของรอบ 2-B ใช้ **Opus**

## Rollover รอบ 1–2 → รอบ 2 · 2026-11-20
**เหตุผล:** แชตหลักใช้ไป ~535k token ซึ่งเกินเกณฑ์ 450k (CLAUDE.md ข้อ 5)
**สถานะ:** `main` push แล้วที่ https://github.com/thanaponzxz-gif/Synes-Online, test 16/16, lifecycle 20/20 (ผลเดิม ยังไม่ได้รันซ้ำหลังเพิ่มไฟล์ governance)
**สิ่งที่ทำหลัง handoff รอบ 1:**
- เพลย์เทสต์ agent รอบ 1 (`docs/qa/playtest-agent-round1.md`) และชุดควบคุม (`tools/qa/playtest-harness.mjs`)
- ต้นแบบปรับภาพบน branch `art/visual-pass-poc` (ยังไม่ merge)
- มติทีม (`docs/team/2026-11-20-review.md`) ให้ทำความชัดก่อน
- ตั้งกฎโปรเจค (CLAUDE.md, PROJECT_SYNES.md, agent `project-synes`, skills `synes-pm`/`synes-playtest`), บีบอัดที่ 450k + hook หลังบีบอัด และสคริปต์ Windows Remote Control
**งานถัดไปของเซสชันใหม่:** รอบ 2-A (backlog ข้อ 1–3) แล้วเพลย์เทสต์ซ้ำเพื่อเทียบคะแนนความชัด (รอบ 1 ได้ 5/10)
**หมายเหตุสำหรับเซสชันใหม่:**
- ต้องรัน `npm ci` ก่อน (node_modules ไม่อยู่ใน repo)
- Blender ใช้ได้หลัง `uv venv tools/blender/.venv && uv pip install --python tools/blender/.venv/bin/python bpy==5.3.0`
- จะอัปเดต Artifact เดิมต้องส่ง `url` ของ artifact นั้นและ `read` ก่อน (ลิงก์อยู่ใน PROJECT_SYNES.md)

## รอบที่ 1 · 2026-11-19
**commit ล่าสุด:** ดู `git log --oneline` บน `main` (merge `art/blender-kit` ที่ f07a730)
**สายงานที่ทำในรอบนี้:** gameplay/engine, UI/UX, web perf/QA (เซสชันหลัก บน `main`) และ art/Blender (agent แยก บน worktree `art/blender-kit` แล้ว merge เข้า `main`)

### สิ่งที่ทำเสร็จ
- ตรวจพื้นที่ทำงาน: ไม่มี repo ของ Synes Online มาก่อน, บัญชีมองไม่เห็น repo ใดเลย (รวมถึง TERRAVIA) และ GH_TOKEN ใช้ไม่ได้
  จึงสร้าง repo ใหม่ที่ `/home/user/synes-online` (local git, branch `main`, **ยังไม่มี remote**)
- Technical spike PlayCanvas เทียบ Three.js แล้วเลือก Three.js (ADR-001, `docs/spike-results.md`)
- Simulation แบบ deterministic + server ที่ตัดสินผลโดยจำลองจาก input ซ้ำ (ADR-002)
- Vertical slice "ทุ่งน้ำค้างแสง" เล่นได้ครบ: ค่ายพัก → เส้นทางสอนหลบ → ลานโล่งที่ยากขึ้น → บ่อแสง → บอสปริซึมแบ็ก (2 เฟส) → ผลจบ/รางวัลที่ server ตรวจ
- UI ภาษาไทยแนวนอน: จอยสติ๊กลอย, ปุ่ม 4 ปุ่ม, คำแนะนำตามสถานการณ์, หน้าจอแพ้ที่บอกสาเหตุและเคล็ดลับ
- ระบบคุณภาพภาพ 3 ระดับ + adaptive resolution, หยุดเกมเมื่อสลับแอป, รองรับสัญญาณหลุดและ WebGL context loss
- โมเดลต้นฉบับจากสคริปต์ Blender headless (`tools/blender/`) และภาพโทน 10 แบบที่เรนเดอร์จากเอนจินจริง
- ลิงก์ทดลองเล่น (claude.ai Artifact เป็นส่วนตัว ต้องกด Share ก่อนส่งให้คนอื่น):
  - เกม: https://claude.ai/artifact/5jsDtTKaLN22JGykznhNnA (โหมดออฟไลน์ เพราะโฮสต์แบบ static ไม่มี server)
  - เทียบเอนจิน: https://claude.ai/artifact/8jRQgx5Rp3jNVFznHGkSZ8
  - แกลเลอรีโทนภาพ 10 แบบ: https://claude.ai/artifact/B512M87CqpnicvUrNCrCvT
  - โฮสต์ Artifact ไม่รับ `.glb` build สำหรับ Artifact จึงใช้โมเดลแบบ glTF JSON ฝังข้อมูล (`synes_kit.json` 699 KB) แทน

### ผลทดสอบ
- `npm test` ผ่าน 16/16 รายการ และ `node tools/qa/lifecycle.mjs` ผ่าน 20/20 รายการทั้งก่อนและหลัง merge โมเดล (รายละเอียดใน `docs/qa/round-1.md`)
- โมเดล Blender: รัน `verify_kit.py` ซ้ำเองแล้ว ผ่าน 293 ข้อ, 15,232 tris, 537.6 KB และ hash ตรงกับรายงานของ agent
- **ยังไม่ได้ทดสอบบน Android, iPhone หรือเบราว์เซอร์ในแอปแชตของจริง** ตัวเลขทั้งหมดมาจาก Chromium จำลองที่ใช้ GPU แบบซอฟต์แวร์
- ยังไม่ได้เปิดลิงก์ Artifact ใน viewer ของ claude.ai เพื่อยืนยันว่าเกมรันได้ เพราะ container เปิดหน้า claude.ai ที่ต้องล็อกอินไม่ได้
  ส่วนรูปแบบไฟล์ทดสอบแล้วในเบราว์เซอร์ local

### งานค้าง / ความเสี่ยง
1. **ไม่มี remote git:** ถ้า container ถูกเก็บคืน งานจะหายทั้งหมด เจ้าของต้องสร้าง GitHub repo (เช่น `synes-online`) แล้วเปิดสิทธิ์ให้ Claude ก่อน จึงจะ push ได้
2. **ลิงก์สาธารณะที่มี server ตรวจผล:** ต้องมีโฮสต์ (static CDN + Node server) ซึ่งต้องใช้บัญชีของเจ้าของ
3. ความยากปรับจากบอทเท่านั้น ต้องให้คนเล่นจริง
4. draw calls ~81 (เป้าต่ำกว่า 40) เพราะตัวละครแยกชิ้นเพื่อทำแอนิเมชัน ส่วน triangle ในฉากอยู่ที่ 30k (tier low) ถึง 49k (tier medium)
   ขนาดดาวน์โหลดขึ้นกับว่าโฮสต์บีบอัด GLB ให้หรือไม่ (192 KB ถ้าบีบอัด, 538 KB ถ้าไม่) และ meshopt คืองานรอบถัดไป
5. ยังไม่มี "ร่วมมือ" (co-op) และ "พัฒนาตัวละคร" (EXP/อุปกรณ์ถาวร) ในวงจรเล่น
6. iOS Safari: fullscreen และการล็อกแนวจอใช้ไม่ได้ จึงใช้ข้อความให้หมุนจอแทน ต้องตรวจบนเครื่องจริง

### งานถัดไป (เรียงตามลำดับ)
1. **เจ้าของ:** เปิดลิงก์เกมบนมือถือจริง (Android/iPhone/LINE) ใส่ `#debug` ต่อท้ายลิงก์เพื่อดู FPS แล้วเปิดหน้าเทียบเอนจินและจดผลลง ADR-001
2. **เจ้าของ:** เลือกโทนภาพจากหน้าแกลเลอรี และสร้าง GitHub repo + โฮสต์
3. Gameplay: เล่นทดสอบกับคน 5 คนแล้วปรับ `shared/data/tuning.ts`, เพิ่มระบบเลเวลและอุปกรณ์ที่ server บันทึก (guest id → DB)
4. Online: ย้าย sim ไปรันบน server แบบ real-time (WebSocket) เพื่อทำ co-op 2–4 คนในลานบอส
5. Art: ทำตามโทนที่เลือก, เพิ่ม toon ramp/outline เฉพาะตัวละคร และ rig แอนิเมชันพื้นฐาน
6. Perf: รวม mesh ของตัวละครและพร็อพเดี่ยว, ทำ LOD และทดสอบบนเครื่องจริง 3 ระดับ
7. PWA/ปุ่มเพิ่มลงหน้าจอหลัก ทำหลังจากยืนยันว่าการเล่นจากลิงก์ใช้ได้แล้ว

### วิธีเริ่มเซสชันถัดไป
```bash
cd /home/user/synes-online && git status && git log --oneline -10
npm install && npm test && npm run build && npm run server
```
อ่าน `docs/OWNERSHIP.md` ก่อนแก้ไฟล์ของสายงานอื่น

- 2026-11-30 (ทีม B): สกิลกว้างขึ้น (เงา 0.45→0.6, ปม 2.5→3.2, ทอ 2.8→3.6), เข็ม Echo Needle ภาพใหม่, อัลติเต็มตลอดในโหมดออฟไลน์ของ Seyrin (`?ult=0` ปิด) · `894930f` บน `claude/seyrin-engine-0af27e` · ทดสอบบน PC แล้ว, Android/iPhone ยังไม่ได้ทดสอบ · ขนาดสกิลทีม B เลือกเอง รอทีม A ตรวจ
- 2026-11-30: เจ้าของสั่ง "อัปเดตเลย" → ขึ้น /seyrin/ แล้ว gh-pages `a7b9557` (index-DwCfanpO.js, จาก `894930f`) · แก้เฉพาะโฟลเดอร์ seyrin/
- 2026-11-30: เข็ม Echo Needle มี 3 ดอก คูลดาวน์ 3 วิ แยกต่อดอก + ตัวเลขดอกที่พร้อมบนปุ่ม · `c55b0fd` (ยังไม่ขึ้น /seyrin/) · PC ทดสอบแล้ว, Android/iPhone ยังไม่ได้ทดสอบ · จำนวน 3 ดอกทีม B เลือกเอง รอทีม A ตรวจ
- 2026-11-30: ปุ่มสกิล/อัลติ/ตีใหญ่ขึ้น (แนวนอน 760-999 px: ตี 86→100, สกิล 57→64, อัลติ 52→58; ต่ำกว่า 760 px คงขนาดเดิม; 1000 px ขึ้นไปสกิล 60) · `04aa4c7` (ยังไม่ขึ้น /seyrin/) · PC วัดที่ 844x390, 667x375, 1366x768 แล้ว ไม่ซ้อนกัน · Android/iPhone ยังไม่ได้ทดสอบ · ขนาดทีม B เลือกเอง รอทีม A ตรวจ
- 2026-11-30: เจ้าของสั่ง "อัปเดตเลย" → ขึ้น /seyrin/ แล้ว gh-pages `6fd6bed` (index-BPil-182.js, จาก `04aa4c7`: เข็ม 3 ดอก + ปุ่มใหญ่ขึ้น) · แก้เฉพาะโฟลเดอร์ seyrin/
- 2026-11-30: กล้องหมุนได้ (ลากจอส่วนที่ว่าง), ซูมได้ (สองนิ้ว/ล้อเมาส์ 0.7-1.45), แตะสองครั้งรีเซ็ต; จอยเดินหมุนตามกล้อง · `e0e48f6` (ยังไม่ขึ้น /seyrin/) · PC ทดสอบแล้ว (หมุน 90/180, เดินตามกล้อง, ซูม, รีเซ็ต, test 650/650) · Android/iPhone ยังไม่ได้ทดสอบ · วิธีควบคุมทีม B เลือกเอง รอทีม A ตรวจ
- 2026-11-30: เจ้าของสั่ง "อัปเดตเลย" → ขึ้น /seyrin/ แล้ว gh-pages `26dc7e0` (index-2_sFh14l.js, จาก `e0e48f6`: กล้องหมุน/ซูม) · แก้เฉพาะโฟลเดอร์ seyrin/
- 2026-11-30: REQ-017 ด่าน 1 (เจ้าของสั่ง "ทำ"): ทางเดินเป็นดินเหยียบ (หย่อมสี, กลางทางเข้ม, รอยล้อ, หญ้าแห้ง) + หินผานอกขอบทุ่ง (เหลือ 6 ก้อนหลังตัวกรอง HUD) · `4fcec0b` (ยังไม่ขึ้น /seyrin/) · draw call เท่าเดิม, test 650/650 · Android/iPhone ยังไม่ได้ทดสอบ · หินติดทางต้องมีการชน = แก้ level/sim รอทีม A
- 2026-11-30: DES-018 ด่าน 3 ร่างธีม 4 แบบ → เจ้าของเลือก A "หุบผาลมกระดิ่ง" · ขั้นถัดไป graybox `ninja-stage3-1` (`?stage=3`) รอเจ้าของสั่งเริ่ม · ทีม A ตรวจย้อนหลัง
- 2026-11-30: ด่าน 3 graybox "หุบผาลมกระดิ่ง" `68377b5` (`?stage=3`, ยังไม่ขึ้น /seyrin/) · test 654/654 · PC: บอทถึงลานบอส ไม่มี error · Android/iPhone ยังไม่ได้ทดสอบ · ระหว่างเช็กเผลอรัน `npx tsx` ซึ่งดาวน์โหลด tsx 4.23.15 เข้า cache ของ npx (ไม่ได้ลงในโปรเจค) แจ้งเจ้าของแล้ว
- 2026-11-30: เจ้าของสั่ง "อัปเดตเลย" → ขึ้น /seyrin/ แล้ว gh-pages `9622cc8` (index-CG5iT61o.js, จาก `68377b5`: ด่าน 3 graybox `?stage=3` + ทางเดินด่าน 1 แบบใหม่) · แก้เฉพาะโฟลเดอร์ seyrin/
- 2026-11-30: ด่าน 3 ภาพหุบ (เจ้าของ: "ด่านใหม่ทำไมรู้สึกเหมือนเดิม"): โทนทราย/ครีม, พื้นแห้ง, กำแพงหินทรายแทนแนวต้นไม้ + คริสตัล · `24ab51d` (ยังไม่ขึ้น /seyrin/) · test 654/654, PC บอทถึงลานบอส draw call 111 · Android/iPhone ยังไม่ได้ทดสอบ · ข้อสังเกต: วงเตือนส้มบนพื้นทรายเด่นน้อยกว่าบนหญ้า, ชื่อบอสยังเป็นของด่าน 1
- 2026-11-30: ด่าน 4 graybox "ชานเมืองระฆังทอง" `0145c55` (`?stage=4`, ยังไม่ขึ้น /seyrin/): ถนนเลียบกำแพงเมือง, ลานหน้าสะพาน + สวนผลไม้ทอง, ทางขึ้นประตูเมือง, ลานบอสหน้าประตู · ฉากหลังเมืองจากรูปทรงพื้นฐานรวม mesh เดียว · test 658/658 · PC: ไม่มี error, draw call 122 · Android/iPhone ยังไม่ได้ทดสอบ · ยังไม่ทำ: หญ้าทองนอกพื้นที่สู้, โมเดลเมืองจริงจาก Blender (ต้องอนุมัติ)
- 2026-11-30: เจ้าของสั่ง "อัปเดตเลย" → ขึ้น /seyrin/ แล้ว gh-pages `0426f1a` (index-CyscvDe4.js, จาก `0145c55`: ด่าน 3 ภาพหุบ + ด่าน 4 graybox `?stage=4`) · แก้เฉพาะโฟลเดอร์ seyrin/
- 2026-11-30: แตะ/คลิกจอส่วนที่ว่าง = โจมตี (ตอนปล่อย ถ้าไม่ลาก), รีเซ็ตกล้องย้ายไปเป็นแตะสองนิ้ว · `6a20a66` (ยังไม่ขึ้น /seyrin/) · PC ทดสอบแล้ว, Android/iPhone ยังไม่ได้ทดสอบ

### 2026-11-30 · สกิล 2 เปลี่ยนเป็นวงเวท "Chime Tempest" (`43e0af4` บน `claude/seyrin-engine-0af27e`)
- เจ้าของสั่ง "อยากให้เพิ่มสกิล aoe มาอีก ปรับจากสกิล2 เป็นเวทวง" พร้อมภาพคอนเซปต์ฝนไฟ ทีม B ออกแบบแทนทีม A (ADR-016) ตัวเลขทั้งหมดเป็นค่าชั่วคราว
- sim: ร่าย 18 tick (ยืนนิ่ง) → วงเกิดที่จุดยืนใน tick 10 รัศมี 4.5 m → ตก 7 ครั้ง ครั้งละ 6 ทุก 9 tick เริ่ม +18 → หายที่ +96 · คูลดาวน์ 210 tick · Auto ใช้เมื่อศัตรูอยู่ใน 60% ของรัศมี
- ภาพ: เปลี่ยนสีจากไฟแดง/ส้มในคอนเซปต์เป็น lumen/violet/ขาวลูเมน บนพื้น (ทองถูกตัดออกเพราะดูคล้ายวงเตือนสีส้มที่อยู่ข้างกัน) ชมพู blossom อยู่เฉพาะผลึกกลางอากาศ
- ยังค้าง: ไอคอนปุ่ม 2 ยังเป็นรูปเดิม (ต้องให้ทีม A ออกแบบ), ท่าร่ายใช้คลิปปาเข็มชั่วคราว, เสียง, ทีม A ตรวจตัวเลข/ภาพ · ยังไม่ขึ้น /seyrin/
- test 651/651, typecheck ผ่าน, ตรวจในเบราว์เซอร์ (Edge headless 844×390): โดน 7 ครั้ง ครั้งละ 6, +0 draw call ใหม่ (ใช้ batch เดิม), สูงสุด 1,228 tris จากเพดาน 2,600

## 2026-12-01 · KayKit (CC0) ในบิลด์ Seyrin (PM ทีม B, เจ้าของสั่งตรง)
**เจ้าของสั่ง:** "ไฟล์ตัวละครฟรีจาก Kaykit ที่มีกระดูกและอนิเมชั่นที่โหลดมา เอามาใช้" และเลือก: โครงกระดูก 4 ตัวเป็นมอน, นักผจญภัยเป็นตัวผู้เล่น, นักผจญภัยเป็น NPC/พวกพ้อง, ท่าทางใส่ให้ตัวเดิม · บิลด์ Seyrin
**ทำแล้ว:** `src/exp/kaykit.ts` + `public/assets/models/kaykit/` (CC0, ลงทะเบียน `docs/ASSETS.md`)
- `?player=knight|barbarian|mage|ranger|rogue|rogue_hooded` วาดผู้เล่นเป็นนักผจญภัย ใช้แผนท่าเดียวกับ Seyrin (`animPlan.ts`) แปลงชื่อท่าเป็นคลิป KayKit (ค่าเริ่มต้นยังเป็น Seyrin)
- เพื่อนร่วมทาง 2 ตัว (ค่าเริ่มต้น, `?party=0` ปิด, `?party=1..3`) วาดอย่างเดียว ไม่อยู่ใน sim ยืนขนาบซ้าย-ขวาตามทิศกล้อง (ไม่บังผู้เล่น)
- โครงกระดูก 4 ตัวรวมเข้าคลังมอน monlib (ค่าเริ่มต้น, `?kkmon=0` ปิด) ใช้ท่า Skeletons_Idle/Walking/Death + Melee_1H_Attack_Chop + Hit_A
**ผลทดสอบ:** typecheck ผ่าน · `npm test` 651/651 · PC (dev server, `?ruleset=ninja-roam-1&offline&player=knight&bot=1`): ไฟล์ KayKit 14 ไฟล์โหลด 200 ทั้งหมด ไม่มี 404 อัศวิน + เพื่อน 2 ตัว + โครงกระดูกขึ้นจอ · lifecycle QA ยังไม่ได้รัน · Android/iPhone ยังไม่ได้ทดสอบ
**ยังค้าง/ข้อจำกัด:** ไม่มีรอยดาบ (blade sockets) สำหรับตัว KayKit · ท่า ready ใช้ Idle_B · ทีม A ตรวจย้อนหลัง (ADR-016) · เจ้าของยังไม่ APPROVED ทีละชิ้น · ยังไม่ขึ้นหน้า /seyrin/

## 2026-12-01 · ทีมดูคลิป + ด่าน 5 graybox (PM ทีม B แทนทีม A, ADR-016)
**เจ้าของสั่ง:** ให้ทีมพิจารณาคลิปเกมเว็บอีกเกมว่าทำไมดูน่าสนใจกว่า (ระบบ, asset) แล้ว "ทดลองทำแมพ 5 ก็ได้" และส่งภาพผังแมพ 8 แบบเป็นไอเดีย
**ทำแล้ว:** ผลทีม 4 ฝ่าย `docs/team/2026-12-01-clip-review.md` · ด่าน 5 `?stage=5` (ruleset `ninja-stage5-1`, `shared/data/ninjaStage5.ts`, โทน `SUNBLOOM_TONE`, ป่าทึบ `roam.ts` `lush`) ทางแยกสองสาย + ลำธาร + ศาลไม่บังคับ · ดีไซน์ `docs/design/DES-020-stage5-draft.md` · บอทมีตัวเลือก `route` (ทดสอบทางตะวันออก)
**ผลทดสอบ:** typecheck ผ่าน · `npm test` 657/657 · PC dev server: บอทเดินถึงลานบอส, draw calls 80–135, triangles 390k–485k · lifecycle QA ยังไม่ได้รัน · Android/iPhone ยังไม่ได้ทดสอบ
**ยังค้าง:** ลำธารต่อเนื่อง/สะพาน, จุดเด่นสูง, รางวัลศาล, แผนที่/เข็มทิศ, ลด tris บนมือถือ · ทีม A ตรวจย้อนหลังหลัง 22:33 · ข้อเสนอจากคลิป (กล้อง `?cam=high`, ตัวนับเป้าหมาย, Forest Nature Pack) รอเจ้าของเลือก
**ต่อ (2026-12-01):** เจ้าของสั่ง "ทำกล้องสูงไว้เทียบ" → `&cam=high` (แนวนอน, ภาพอย่างเดียว, ค่าเริ่มต้นยังเป็นกล้องต่ำ) ภาพเทียบ 5 คู่ + ตัวเลข draw calls/tris ใน `docs/qa/cam-high-2026-12-01/` (กล้องสูง draw calls ต่ำกว่าหรือเท่ากันทุกฉาก) · รอเจ้าของตัดสินว่าจะใช้กล้องไหน · มือถือยังไม่ได้ทดสอบ
**ต่อ (2026-12-01):** เจ้าของ "ลองเล่นบนมือถือก่อน" (ตอบคำถามว่าให้อัปเดต `/seyrin/` เพื่อทดสอบ) + "เพิ่มตอนแรกให้เลือกตัวละครได้หลายตัว" → หน้าแรกมีแถวเลือกตัวละคร (เซย์ริน + KayKit 6 ตัว, ภาพอย่างเดียว ฝีมือเท่ากัน, จำค่าไว้ในเครื่อง, `?player=` ตั้งค่าได้, เพื่อนร่วมทางไม่ซ้ำตัวที่เลือก, ชื่อมุมซ้ายบนตามตัวที่เลือก) `2c5a0c5`, `22af00c`
- **GitHub Pages `/seyrin/` อัปเดตแล้ว:** `gh-pages` `df800a6` = บิลด์ `22af00c` (`SYNES_SEYRIN_PUBLIC=1`, ไฟล์เซย์รินและปูชุดเดียวกับที่อยู่บน Pages เดิม ไม่เปลี่ยน) · ตรวจที่ลิงก์จริง: เลือกตัวได้, KayKit โหลดครบ, 4xx มีแค่ `/api/health` (คาดไว้) · ดาวน์โหลดรวมราว 18 MB
- ลิงก์ทดสอบ: `.../seyrin/` (ด่าน 1) · `?stage=5` · ต่อท้าย `&cam=high` เพื่อเทียบกล้อง · Android/iPhone: ยังไม่ได้ทดสอบ (รอเจ้าของ)
**ต่อ (2026-12-01):** เจ้าของ "ไม่มีอาวุธให้หรอ" → อาวุธ KayKit (CC0, ชุดเดียวกัน) 13 ชิ้นติดมือทุกตัว: อัศวิน ดาบ+โล่ · นักรบเถื่อน ขวาน+โล่กลม · นักเวท ไม้เท้า · นักธนู มีดสั้น+ธนู · นักย่อง มีดสั้นสองมือ · นักย่องฮู้ด มีดสั้น+หน้าไม้ · โครงกระดูก ดาบ/ขวาน/ไม้เท้า/โล่ (`57dc14f`) · ข้อความตัวละครในเมนูหยุดเป็นชื่อไทย · Pages `gh-pages` `658c59f` (ตรวจลิงก์จริงแล้ว) · draw calls ที่ค่าย +~20 (177 → 199) · Android/iPhone ยังไม่ได้ทดสอบ

## 2026-12-01 · ถามทีมออกแบบท่าและสกิล + ดูคลิปซ้ำ (PM ทีม B แทนทีม A, ADR-016)
**เจ้าของสั่ง:** "ถามทีมออกแบบท่าและสกิล" (หลังหน้าเลือกตัวละคร 7 ตัว + อาวุธ) และถามต่อ "จากคลิปเราเอาไรมาพัฒนาได้บ้าง" (คลิปไฟล์เดิมของการทบทวนเช้าวันนี้)
**ทำแล้ว (เอกสารอย่างเดียว ไม่แก้เกม):**
- `docs/design/DES-021-class-moves-draft.md` รวมผลของ agent 3 ตำแหน่ง (ระบบต่อสู้, ท่าและ VFX, UI) PM ตรวจข้อเท็จจริงกับโค้ดแล้ว
- `docs/team/2026-12-01-clip-review.md` §4 ดูคลิปซ้ำโดยเน้นการต่อสู้ (ตัดภาพผ่านเบราว์เซอร์ในแอป ไม่เก็บภาพลง repo)
- `docs/design/PENDING_QUEUE.md` P7
**พบบั๊ก (แก้ได้โดยไม่ต้องรอดีไซน์):**
- แผงตีอัตโนมัติ (`autoPanel.ts:43`) และหน้าวิธีเล่น (`index.html:94`) ใช้ชื่อสกิลของ Wayfarer
- ท่ากระทบของ KayKit ไม่ตรงกับ tick ของ sim (คลิปถูกยืดเชิงเส้นที่ `kaykit.ts:183`) คอมโบ 2 เร็วไป 2.6 tick และสกิล 1 ช้าไป 3.2 tick
- ชิปเลือกตัวละครสูงไม่ถึง 44px
**รอเจ้าของ:**
- เลือกแบบ A (ต่างกันแค่ภาพ) หรือ B-lite (คลาสจริงแบบจำกัด)
- บล็อกของอัศวิน (ขัดกับคำตอบเดิม "ไม่เพิ่มระบบปัดดาบ")
- ชื่อ "มือหน้าไม้"
- เพิ่มไฟล์ `Rig_Medium_CombatRanged.glb` (CC0)
**รอทีม A:** ตรวจ DES-021 ทั้งฉบับ
**ผลทดสอบ:** ไม่ได้รันเกม (งานเอกสาร) · Android / iPhone / PC: ยังไม่ได้ทดสอบ

## 2026-12-01 · DES-021 แบบ A: ท่าแยกตามตัวละคร (PM ทีม B แทนทีม A, ADR-016)
**เจ้าของตอบ:** "แบบ A ก่อน" (ต่างกันแค่ภาพ: sim, พื้นที่โดน, เวลา และตัวเลขเท่าเดิม)
**ทำแล้ว:**
- `src/exp/kaykit.ts` `KIT`: ท่าของ 6 ตัว ยึดท่ากระทบกับ tick ที่ sim ตีโดน (`hit`/`at`, `parts`)
- ขาแยกจากท่อนบน, Hit_A แบบ additive, ท่าล้มอิง tick, หลบอยู่กับที่
- `Rig_Medium_CombatRanged.glb` (CC0, 1 MB) โหลดเฉพาะนักเวท นักธนู และนักย่องฮู้ด ลงทะเบียนใน `docs/ASSETS.md` แล้ว
- `src/seyrin/animPlan.ts` ส่ง `act` ให้แยกสกิล 2 ออกจากสกิล 1
- ชื่อสกิลรายตัว (`PLAYER_PICKS`) บนการ์ดเริ่ม (`#pick-info`), หน้าวิธีเล่น, แผงตีอัตโนมัติ (`AutoPanel.skillNames`) และ aria ของปุ่ม (`HudSkin2.names`)
- แก้บั๊ก: ชื่อสกิล Wayfarer และชิป 44px
- รายละเอียดใน `docs/design/DES-021-class-moves-draft.md` §10
**ผลทดสอบ:**
- typecheck ผ่าน · `npm test` 665/665 (+ `tests/kaykitMoves.test.ts`)
- PC dev server: ภาพ ณ tick ที่ตีโดนครบทุกช่องของอัศวิน นักธนู และนักเวท · บอทเล่นนักย่องฮู้ด 1800 tick ไม่มี error
- lifecycle QA: ไม่ได้รัน (เครื่องนี้ไม่มี Playwright)
- บิลด์สาธารณะ (vite preview): เลือกนักธนูแล้วเล่นได้ โหลดไฟล์ท่ายิง ไม่มี error
- Android / iPhone: ยังไม่ได้ทดสอบ
**GitHub Pages `/seyrin/` อัปเดตแล้ว:** `gh-pages` `916580a` = บิลด์ `2afdb51` (ไฟล์เซย์รินและปูเหมือนเดิมทุกไบต์)
**ยังค้าง:**
- VFX รายตัว (§4.2) และไอคอนรายตัว (บรีฟทีม A)
- ตรวจด้วยตาว่าท่า "ดูกระทบ" จริงทุกท่า
- เจ้าของยังไม่ตอบ §7 ข้อ 2–3 (บล็อก, ชื่อ "มือหน้าไม้")

## 2026-12-01 · DES-021 §4.2: VFX แยกตามตัวละคร (PM ทีม B แทนทีม A, ADR-016)
**เจ้าของสั่ง:** "ทำเอฟเฟกต์ต่อ" (หลังเลือกแบบ A)
**ทำแล้ว (`6546bef`):**
- ตารางสไตล์อยู่ที่ `src/exp/kaykitFx.ts` `LOOKS` ส่วนตัวละครบอกสไตล์ของตัวเองผ่าน `SeyrinHero.look()`
- ภาพที่เปลี่ยน: สีและช่วงของรอยคอมโบ, ขอบทอง, รอยมีดมือซ้าย, หัวลูกยิง 6 แบบ, ฝน/rune ของวงสนาม, เสาแสงอัลติของนักเวท และกากบาทตีโดนของนักย่อง
- วาดลง batch เดิม: ไม่มี draw call เพิ่ม, ไม่มีส้ม/แดง, ทองไม่ลงพื้น
- เซย์รินเหมือนเดิมทุกจุด (ตรวจด้วย hash ทั้ง 2 batch)
- รายละเอียดใน `docs/design/DES-021-class-moves-draft.md` §11
**ผลทดสอบ:**
- typecheck ผ่าน · `npm test` 705/705 (+ `tests/kaykitFx.test.ts` 40 ข้อ)
- PC dev server: ภาพครบ 6 ตัว ทุกช่อง · บอทเล่นเซย์ริน 1,800 tick ไม่มี error
- บิลด์สาธารณะ (vite preview): นักย่องมีรอย 2 เส้น, ลูกยิงแสดงผล, 1,245 tick ไม่มี error
- lifecycle QA: ไม่ได้รัน (เครื่องนี้ไม่มี Playwright)
- Android / iPhone: ยังไม่ได้ทดสอบ
**GitHub Pages `/seyrin/` อัปเดตแล้ว:** `gh-pages` `84c0aa8` = บิลด์ `6546bef` → `5dfb654` = บิลด์ `3a92e60` (เพดาน 4,000) · ไฟล์เซย์รินและปูเหมือนเดิมทุกไบต์
**พบ (มีอยู่เดิม):**
- `layered-fx` เต็มที่ 2,600 สามเหลี่ยมบน Medium ตอนวงสนามซ้อนอัลติ (เซย์รินก็เป็น) ฝนผลึกหรือลูกยิงที่วาดทีหลังจึงถูกตัด
  - **แก้แล้ว:** เจ้าของสั่ง "ขยายเพดาน" จึงเปลี่ยน `LFX.maxTris` เป็น 4,000 (กรณีหนักสุดใช้ราว 3,850) draw call เท่าเดิม
  - ในเกม: นักเวทใช้สกิล 2 + 3 + อัลติ สูงสุด 2,994 ไม่ถูกตัด และไม่มี error
- `?player=seyrin` ไม่บังคับเลือกเซย์รินเมื่อ localStorage จำตัวอื่นไว้ (ยังไม่ได้แก้)
**ยังค้าง:**
- ทีม A ตรวจ DES-021 + ค่าในตาราง `LOOKS` (P7)
- ไอคอนรายตัว
- สกิล 3 (ปม) ยังเป็นภาพของเซย์รินทุกตัว
- เจ้าของยังไม่ตอบ §7 ข้อ 2–3

## 2026-12-01 · กลุ่มมอนในทุ่ง: 3 ตัวเหมือนกันต่อกลุ่ม + ระยะห่างระหว่างกลุ่ม (เซสชันย่อยของ PM, ADR-016)
**เจ้าของสั่ง:** "ตอนนี้มอนสุ่มเกินไป ต้องการกรุ้ปตัวที่เหมือนกัน 3 ตัวต่อกลุ่ม และมีระยะห่างระหว่างกลุ่ม"
**ทำแล้ว (เจ้าของอนุมัติ "commit + push" แล้ว "อัปเดต Pages" 2026-12-01):** `242baed`
- **GitHub Pages `/seyrin/` อัปเดตแล้ว:** `gh-pages` `14aaa78` = บิลด์ `242baed` · ไฟล์เซย์รินและปูเหมือนเดิมทุกไบต์
  - ตรวจที่ลิงก์จริง: 6 กลุ่ม × 3 ตัว ชนิดเดียวกันและโมเดลเดียวกันทุกกลุ่ม · ไม่มีไฟล์ 4xx
  - error `reading 'update'` ขึ้นราว 500 ครั้งช่วงโหลดบนลิงก์จริง (ช่วงโหลดนานกว่าในเครื่อง) หลังโหลดเสร็จเป็น 0 และเกมเดินปกติ (ดู "พบ" ด้านล่าง)
- `src/exp/denseMonsters.ts`:
  - กลุ่มละ 3 ตัวชนิดเดียวกัน ยืนเป็นสามเหลี่ยมห่างกันราว 2 ม.
  - จุดกลางกลุ่มห่างกันอย่างน้อย 8 ม. และห่างจากมอนที่ด่านวางเองอย่างน้อย 8 ม.
  - ไม่วางทับฉากหรือออกนอกทุ่ง และถ้าวางไม่ครบ 3 ตัวจะย้ายไปจุดถัดไป
  - ตำแหน่งตายตัวทุกรอบ
- จำนวนกลุ่ม:
  - ระดับ 2 (ค่าเริ่ม): 6 กลุ่ม = 18 ตัว (เดิม 12 คู่ = 24)
  - ระดับ 1: 3 กลุ่ม · ระดับ 3: 10 กลุ่ม
  - ทุ่งกลาง (meadowC) และลานซุ่ม (clearing) ไม่มีกลุ่มเพิ่ม เพราะมอนของด่านเองยืนอยู่แล้ว
- `src/render/monlib.ts`:
  - มอนกลุ่มเดียวกันและชนิดเดียวกันใช้โมเดลเดียวกัน
  - แต่ละกลุ่มได้โมเดลไม่ซ้ำกัน ถ้ายังมีโมเดลว่าง
  - กลุ่มของด่านเองที่มี 2 ชนิด (clearing) ได้หน้าตาละ 1 แบบต่อชนิด
- `src/render/view.ts`: ส่ง group + kind ให้ตัวเลือกโมเดล
**ผลทดสอบ:**
- typecheck ผ่าน · `npm test` 714/714 (รวม `tests/denseMonsters.test.ts` ใหม่ 10 ข้อ)
- PC dev server (:5193):
  - 6 กลุ่ม × 3 ตัว ชนิดเดียวและโมเดลเดียวกันทุกกลุ่ม โมเดลไม่ซ้ำข้ามกลุ่ม
  - ภาพมุมสูงอยู่ที่ `docs/qa/monster-groups-2026-12-01/`
  - บอทเล่น 1,800 tick ไม่มี error จากการเล่น · draw calls สูงสุด 159
- Android / iPhone: ยังไม่ได้ทดสอบ · lifecycle QA: ไม่ได้รัน (ไม่มี Playwright)
**พบ (มีอยู่เดิม):**
- `main.ts` ตั้ง `world` ก่อนโหลดโมเดลมอน (`await loadMonlib`) เสร็จ แล้วจึง `buildLevel`
- ระหว่างรอ ลูปวาดภาพเรียก `view.render` ก่อน `particles` ถูกสร้าง คอนโซลจึงขึ้น `TypeError ... reading 'update'` ทุกเฟรมช่วงเริ่มรอบ
- นี่คือ error "ค้าง" ที่เคยเห็นมาตลอด ไม่ใช่ผลของ HMR
- **แก้แล้ว (เจ้าของ "แก้เลย" 2026-12-01):** `newRun()` สร้างโลกใหม่ในตัวแปรเฉพาะที่ แล้วค่อยตั้ง `world` หลังโหลดเสร็จ (ไม่มี await หลังจากนั้น)
  - ผลข้างเคียงที่แก้ไปด้วย: กด "เริ่มใหม่" จากเมนูหยุด โลกใหม่เคยเดินบนฉากเก่าและ input ถูกเก็บลง log เก่า (เฉพาะออฟไลน์ ไม่มีผลกับผลที่ server บันทึก)
  - ตรวจ (PC dev, หน่วงโหลดโมเดลมอน 3 วินาทีให้ช้าเท่าลิงก์จริง): error ช่วงโหลด 0 · มอน 6 กลุ่ม × 3 ครบ · เริ่มใหม่ได้โลกใหม่ tick 0 ไม่มี error · typecheck ผ่าน · `npm test` 714/714
  - commit `ea150d7` · Pages `/seyrin/` `gh-pages` `382036a` = บิลด์ `ea150d7` · ลิงก์จริง: error ช่วงโหลด 0 (เดิมราว 500) · ไม่มีไฟล์ 4xx · ไฟล์เซย์รินและปูเหมือนเดิมทุกไบต์
- **ไฟล์ต้นฉบับเซย์ริน + ปูสำหรับบิลด์หน้าเว็บ:** คัดลอกออกจาก Temp ไปไว้ที่ `C:/SYNES_ASSETS/seyrin/public-build-source/` แล้ว (md5 ตรงกับบน Pages) บิลด์ครั้งต่อไปให้ตั้ง `SYNES_SEYRIN_DIR` เป็นที่นี่
**ยังค้าง:** ทีม A ตรวจ P8 · แก้ error ช่วงเริ่มรอบใน `main.ts` (ยังไม่ได้รับมอบ)

## 2026-12-01 · ADR-017: โครงสร้างทีม, AI HR ใต้ PM, `AGENTS.md` ใหม่ (เจ้าของอนุมัติ A1 + A2)
**ทำแล้ว:**
- `AGENTS.md` เขียนใหม่ ทีม A = ChatGPT (ออกแบบ) · ทีม B = Claude (PM/Engineering) · Codex = Technical Art/asset/Specialized · QA อิสระ · HR ใต้ PM · มีข้อ "ถ้าคุณคือ Codex"
- skill `synes-pm` หัวข้อ G "HR & Resource" (เรียกเมื่อจำเป็น) + ขั้นอัปเดตลิงก์ทดสอบ `/seyrin/` ในหัวข้อ F · agent `project-synes` ทำหัวข้อ G ได้ (อ่าน/เสนอ)
- `docs/team/AGENT_REGISTRY.md`: ตำแหน่ง, ตารางเลือกโมเดล, งานที่มอบ (CX-1/2/3 รอเจ้าของวาง prompt), ช่องที่ต้องมี, ตัววัดผล
- ฝั่ง Codex นำเข้า git: `.agents/skills/` (synes-pm ฝั่ง Codex = อ่าน/เสนอ, PM คือ Claude) และ `.codex/` (agent ตัวช่วย + hook หลังบีบอัด)
- checkout หลัก (`lane/prismatic-graphics`): แทน `AGENTS.md`, `.agents/skills/synes-pm`, `.codex/agents` ที่ไม่อยู่ใน git ด้วยฉบับใหม่ ให้ Codex ที่เปิดจากโฟลเดอร์นั้นได้บทบาทที่ถูกทันที
  - ฉบับเดิมเก็บไว้ที่ `C:/SYNES_ASSETS/_archive/codex-config-before-2026-12-01/`
  - **ข้อควรระวัง:** ก่อนสลับ checkout หลักไป branch ที่มีไฟล์เหล่านี้ ให้ลบสำเนาที่ไม่อยู่ใน git ก่อน (เนื้อหาเหมือนกัน) ไม่งั้น git จะไม่ยอมสลับ
- ADR-017 ใน `docs/DECISIONS.md` + แถวใน PROJECT_SYNES ข้อ 3 · OWNERSHIP เพิ่ม `.agents/**`, `.codex/**` เป็นของ PM
**ยังไม่ได้แก้:** CLAUDE.md ข้อ 0 ยังเขียน "GPT Codex (ทีม A)" (หมายถึงทีม A ฝั่งออกแบบ) การแก้ต้องให้เจ้าของอนุมัติแยก · worktree ของ Codex ใน `C:/SYNES_ASSETS/_repo_worktrees/` ยังมี `AGENTS.md` ฉบับเก่าจนกว่าจะรวม branch
**ทดสอบ:** เอกสารล้วน ไม่ได้แก้โค้ด (ตรวจ TOML/JSON ของฝั่ง Codex อ่านได้, ไม่มีข้อมูลส่วนตัว)
**อัปเดต 2026-12-02:** เจ้าของ "แก้เลย" → CLAUDE.md ข้อ 0 และเอกสารที่ยังใช้งาน (PROJECT_SYNES, OWNERSHIP, ASSET_PIPELINE, design/README, knowledge, synes-pm) เรียกทีม A ว่า "ChatGPT (ทีม A)" แล้ว · ADR-007 คงข้อความเดิมตามวันที่บันทึก · `CLAUDE.md` ใน checkout หลัก (`lane/prismatic-graphics`) ยังเป็นฉบับเก่าจนกว่าจะรวม `main` (CL-2)

## 2026-12-02 · รวมสาย + เป้าหมายในทุ่ง (PM)
**เจ้าของเลือก "ก. เป้าหมายในทุ่ง"** (ผลประชุม `docs/team/2026-12-02-next-focus.md`) → `docs/design/REQ-018-field-objective.md` ส่งทีม A (ChatGPT) · Q1–Q7 · ทีม B ยังไม่เริ่มทำจนกว่าจะได้ DES
- เลข REQ: `lane/free-roam` ใช้ REQ-010…017 ไปแล้ว ใบนี้จึงเป็น 018
**รวมสาย (PM ตัดสินตาม ADR-017):**
- push `lane/free-roam` 43 commit ขึ้น origin ก่อน (`75675cb`) · สแกนแล้ว: ไม่มีอีเมล/key, ไฟล์ binary 66 ชิ้นเป็นภาพ/คลิปเกมเราเองและแผ่นรวม asset CC0 (ใหญ่สุด 0.5 MB)
- merge เข้าสายเซย์ริน `7dba91d`: ชนเฉพาะเอกสาร 5 ไฟล์ (DECISIONS: ADR-015/016 ก่อน 017 · PROJECT_SYNES: แถว 015/016/017 · design/README · HANDOFF: เก็บทั้งสองฝั่ง · DES-010-teamB: ใช้ฉบับของสายเซย์รินที่ยาวกว่า)
- โค้ดจาก free-roam: นาฬิกาเลขดาเมจ (`src/ui/numberClock.ts`) + `tests/floatCaller.test.ts`
- typecheck ผ่าน · `npm test` 718/718 · PC dev: 6 กลุ่ม × 3 ไม่มี error จากเกม · lifecycle QA: ไม่ได้รัน (ไม่มี Playwright, รอ CX-1)
- **`main` = `7dba91d`** (fast-forward จาก `3136fe0` ของ 2026-11-21, ไม่มี workflow ที่ deploy เมื่อ push main) · Pages ไม่เปลี่ยน
**ยังไม่ได้รวม (ต้องตรวจทีละสายก่อน):** `lane/prismatic-graphics` (checkout หลักอยู่บนนี้), `lane/stage1-v05-walk`, `art/env-polish`, `art/env-r5-pilot`, `docs/env-cc0-adr011`, `lane/codex-c2`, `lane/codex-c4`, `lane/codex-r5`, `claude/practical-franklin-a011aa`

## 2026-12-02 · HR ตรวจ branch เก่า + ประชุมภาพสวยแบบภาพต้นแบบ (PM)
**เจ้าของสั่ง:** "hr จัดการเลย" (branch เก่า 9 สาย) + "สามารถภาพสวยได้อย่างงี้มั้ย เปรียบเทียบและหาวิธี … นี้คือต้นแบบที่ฉันอยากได้ ถามทีม"
**ผล branch เก่า (PM ตัดสินตาม ADR-017, รวมใน scratch worktree แล้ว fast-forward `main`):**
| branch | ผล | เหตุผล |
|---|---|---|
| `lane/prismatic-graphics` | **รวมแล้ว** `aed70e8` | ทะเบียน Blender MCP 2.3.3 (Claude Code + Codex) ยังไม่อยู่ใน `main` · checkout หลักยังอยู่บน branch นี้ |
| `art/env-polish` | **รวมแล้ว** `1bffd64` | นโยบาย CC0 ที่เจ้าของอนุมัติ 2026-11-25 → **ADR-018** (เดิมเลข 012 ซ้ำกับ roam-1) + คำตัดสิน 2-G + หลักฐาน SEC QA · บันทึกคำตัดสินภายหลัง (ADR-015 มอน T2, ตัวละคร KayKit 2026-12-01) ไว้ข้างนโยบาย ไม่ได้แก้ตัวนโยบาย |
| `lane/env-assets` (บน GitHub, ไม่อยู่ใน 9 สาย) | **รวมแล้ว** `56fabce` | เครื่องมือแปลงชุด CC0 เป็นสี Synes (`tools/blender/build_env_library.py`) ต้องใช้กับงานภาพ · ไม่มีไฟล์ของชุดภายนอก |
| `lane/codex-c2` | ซ้ำซ้อน | `main` แก้ leak ตอนเริ่มใหม่แล้วใน `5ab6ff6` (D3-B) |
| `claude/practical-franklin-a011aa` | ซ้ำซ้อน | monlib ใน `main` (`8fa93bb`, `242baed`) ครอบคลุมกว่า |
| `docs/env-cc0-adr011` | ซ้ำซ้อน | ADR-010 + ADR-018 แทนแล้ว และเลข 011 ซ้ำ |
| `art/env-r5-pilot` = `lane/codex-r5` (commit เดียวกัน) | พักไว้ | `env_library_v01.glb` เจ้าของยังไม่อนุมัติให้ขึ้น repo สาธารณะ · ตัวโหลด `?envlib=1` อยู่ใน `main` แล้ว |
| `lane/codex-c4` | พักไว้ | เครื่องมือตรวจ HUD ยังไม่เคยรัน, ค่าเริ่มต้นชี้ `envlib=1`, ต้องใช้ Playwright (Codex) |
| `lane/stage1-v05-walk` | พักไว้ | หน้าเดินดูด่าน Stage 1 v05c ถูกแทนด้วยทุ่งเดินอิสระ · มี GLB ที่ยังไม่อนุมัติ · ส่วนวัดผลบนเครื่อง (`bench=1`) อาจใช้วัด FPS มือถือภายหลัง |
- สำรองทั้ง 9 สายเป็น git bundle: `C:/SYNES_ASSETS/_archive/branches-2026-12-02/old-branches.bundle` (ตรวจ `git bundle verify` ผ่าน)
- **ยังไม่ลบ branch ใด** (CLAUDE.md ข้อ 6) · เสนอลบ: `lane/codex-c2`, `claude/practical-franklin-a011aa`, `docs/env-cc0-adr011`, `lane/codex-r5`, `lane/prismatic-graphics` + `art/env-polish` + `lane/env-assets` (รวมแล้ว)
- บน GitHub ยังมีสายเก่าที่ไม่ได้รวมอีก 4 สาย (2026-11-20 ถึง 11-23): `art/visual-pass-poc`, `claude/gifted-clarke-bbcgi2`, `claude/intelligent-dijkstra-83xra2`, `claude/plugin-skills-integration-3967pu` ยังไม่ได้ตรวจละเอียด (ฐานเก่ามาก เลข ADR/REQ ซ้ำ)
- ทดสอบหลังรวม: typecheck ผ่าน · `npm test` 718/718 · เปลี่ยนเฉพาะเอกสารและ `tools/blender/**` ไม่แตะโค้ดเกม · Pages ไม่เปลี่ยน
**ประชุมภาพ:** `docs/team/2026-12-02-visual-target.md` · ใบขอถึงทีม A `docs/design/REQ-019-visual-target.md`
- ภาพต้นแบบ = ภาพจอเกมของเราที่ถูกแต่งด้วย AI (ไม่เก็บใน repo เพราะมีแท็บส่วนตัว) · ภาพเกมจริงมุมเดียวกัน `docs/team/visual-target-2026-12-02/current-default-cam-mage.jpg`
- ตัวเลขในภาพของเจ้าของ = PC 174 fps, calls 165, tris 350k (PM วัดฉากเดียวกันได้ 167 / 351k)
- ชิ้นทดลองที่เสนอ: L1 ฟ้า/ฉากไกล (Claude), L2 ชุดฉากค่าย CX-4 (Codex Sol), L3 คอมโบ 3 จังหวะ CX-5 (Codex 6.1+) ทั้งหมดรอทีม A ตอบ REQ-019
- พบระหว่างตรวจ: ruleset นินจาไม่ส่ง event `swing` จึงไม่มีเสียงฟิ้วตอนตี (ส่งเป็นคำถามในข้อ 8 ของ REQ-019)
**รอ:** เจ้าของส่ง REQ-019 ให้ทีม A · ยืนยันไฟล์ rig (CX-2/CX-5) · FPS มือถือจริง · อนุมัติลบ branch
**อัปเดต 2026-12-02 (ทีม A Preliminary Response ผ่านเจ้าของ):** ทีม A สั่ง HOLD การลบ branch และ HOLD L1/L2/L3 จนกว่าจะตอบ REQ-019 · L4 (ขยายแผนที่ด่าน 1 เป็นกึ่งโลกเปิด) และ L5 (HUD ใหม่) = ขอบเขตที่เสนอเท่านั้น · ห้าม push/merge/deploy/ลบ branch เพิ่มจากข้อความนี้ · คง gameplay และตัวตนตัวละคร ห้ามแก้ DES-007 ที่ล็อกโดยไม่ผ่านการอนุมัติ ห้ามลดเกณฑ์ภาพหรือเพิ่มเพดาน perf เพื่อให้ผ่าน · สัดส่วน Claude 65 / Codex 35
- ทีม B ตอบข้อมูล 7 ข้อใน `docs/team/2026-12-02-teamA-info-pack.md` + ภาพเกมสะอาด 5 ภาพ `docs/team/visual-target-2026-12-02/clean-0*.jpg` (844×390, ไม่มี debug)
- commit ในเครื่องเท่านั้น **ยังไม่ push** (รอเจ้าของ/ทีม A อนุญาต)

## 2026-12-02 · ทีม A ตอบ REQ-019 → DES-022 Prismatic Fantasy V2 (PM)
**ทำแล้ว (เอกสารเท่านั้น ไม่แตะโค้ดเกม ไม่เริ่มผลิตงานภาพ):**
- ดีไซน์ทางการ `docs/design/DES-022-prismatic-fantasy-v2.md` (ถอดจาก "TEAM A DESIGN RESPONSE TO REQ-019")
  - L1 `?look=v2`, L2 `?camp=v2` (CX-4), L3 `?feel=1` (เซย์รินก่อน), Rig Gate, เกณฑ์รับงาน
  - L4/L5 เป็น PROPOSED · ตาราง REQ-019 Q1–Q10 · ค่า 11 ข้อที่ทีม A ยังต้องให้ (§11)
- ชุดงาน PM `docs/team/2026-12-02-des022-pm-pack.md`:
  - ข้อขัด C1–C13 กับ DES-007/DES-021/ADR และสิ่งที่ต้องให้เจ้าของอนุมัติ OA-1 ถึง OA-11
  - กราฟงาน (mermaid), ตารางโมเดล/reasoning/ลำดับ/นโยบายเซสชัน
  - คำแนะนำ rig, ตาราง QA, ประเมิน REQ-018 และ L4 300×400 ม.
  - prompt พร้อมวาง: P-CX-1, P-CX-3, P-AUD-1, P-L1, P-CX-4, P-L2, P-RIG-0 + CX-2/5, P-L3-prep, P-L3
- ADR-019 ใน `docs/DECISIONS.md`: ทิศทาง + HOLD git ของทีม A + บันทึก commit
  - push แล้ว: `aed70e8`, `1bffd64`, `56fabce`, `83d45e2`
  - ในเครื่อง: `1c28e13` และ commit นี้
- วัดฉากเริ่ม `/seyrin/` (บิลด์ `ea150d7`, PC, 844×390): low 105 / medium 106 / high 166 calls · 175k / 190k / 356k tris
- ไฟล์ rig ตัวเลือก `char_hero001_ninja_preview_v01.glb`: SHA256 ตรงกับ manifest · ไม่พบไฟล์ raw hy3d และ `.blend`

**ทดสอบ:** ไม่ได้แก้โค้ด จึงไม่ได้รันเทสต์รอบนี้ (ผลล่าสุด 718/718 ที่ `83d45e2`) · Android / iPhone: ยังไม่ได้ทดสอบ

**รอ:**
- OA-1 เจ้าของอนุมัติผลิต
- OA-2 นโยบาย push (ทีม A HOLD ขัดกับ ADR-017)
- ค่า 11 ข้อจากทีม A + ฉบับแก้ DES-007
- OA-3 ไฟล์ rig, OA-5 แหล่งเสียง
- การลบ branch: HOLD

**commit:** `30c0b55` บน `claude/seyrin-engine-0af27e`
**อัปเดต 2026-12-02:** เจ้าของตอบ OA-2 ว่า "Push เอกสารได้" → push commit เอกสาร (`1c28e13`, `30c0b55` และ commit บันทึกนี้) ขึ้น `main` แบบ fast-forward และขึ้นสายเซย์ริน · งานโค้ด, merge สายงาน, deploy และลบ branch ยัง HOLD ตามทีม A
**อัปเดต 2026-12-02:** เจ้าของส่ง DES-022 + ชุดงาน PM ให้ทีม A แล้ว · รอคำตอบ (ค่า 11 ข้อใน DES-022 §11, ฉบับแก้ DES-007, เพดาน draw calls) และรอเจ้าของอนุมัติผลิต OA-1 · ระหว่างรอ งานที่ไม่เปลี่ยนภาพเริ่มได้: AUD-1 (Claude, อ่านอย่างเดียว) และ CX-1 (Codex, เจ้าของวาง prompt)

## 2026-12-02 · เซสชัน PM ใหม่: เริ่มเซสชัน + AUD-1 ระหว่างรอทีม A (PM)
**เริ่มเซสชัน:** `origin/main` = `bc4e606` · checkout หลักยังอยู่บน `lane/prismatic-graphics` (มีไฟล์ untracked ของงานอื่น ไม่แตะ) จึงทำงานเอกสารใน worktree ของ `main` ที่ `.claude/worktrees/pm-main` · `npm ci` + `npm test` 718/718 · typecheck ผ่าน
- หมายเหตุเครื่อง: `node`/`npm` ไม่อยู่ใน PATH ของ shell ใช้ `%LOCALAPPDATA%/Programs/nodejs-v26` (ดูหมายเหตุ Node.js บรรทัด 88)
**AUD-1 (อ่านอย่างเดียว, subagent Sonnet 5.5 + PM ตรวจซ้ำ):** `env_library_v01.glb` (`839c9c0`, SHA256 `876f1aad…`) **สร้างจากสคริปต์ procedural ทั้งหมด ไม่มีชิ้นจาก MegaKit**
- หลักฐาน: GLB ใน `C:/SYNES_ASSETS/SYNES_OUTPUT/r5/pilot_fix1/` hash ตรงกับ commit · `build_env_r5.py` + `r5lib.py` ข้างไฟล์ใช้ bmesh ล้วน ไม่นำเข้าไฟล์ภายนอก · ชื่อ 8 node ไม่ตรงไฟล์ใดใน MegaKit · ไม่มี texture
- แก้ `docs/art/ASSET_LIBRARY_STATUS.md` แถว MegaKit (เดิมเขียนผิดว่าอยู่ใน pilot R5) · บันทึกใน `docs/ASSETS.md`, ชุดงาน PM ข้อ 13, DES-022 ผลการทำ, AGENT_REGISTRY
- ผล: CX-4 ไม่ติด AUD-1 แล้ว · OA-11 เจ้าของตัดสินได้ (ข้อเสนอ: ถ้าอนุมัติ ให้เก็บสคริปต์ทั้งสองไฟล์เข้า `tools/blender/` ด้วย)
**ทดสอบ:** ไม่ได้แก้โค้ด · `npm test` 718/718 · typecheck ผ่าน (ที่ `bc4e606`) · lifecycle: ไม่ได้รัน (ไม่มี Playwright, รอ CX-1) · Android / iPhone: ยังไม่ได้ทดสอบ
**รอ:** คำตอบทีม A ต่อ DES-022 (ค่า §11 ข้อ 1–11, ฉบับแก้ DES-007, เพดาน draw calls) · OA-1 อนุมัติผลิต · OA-3/4/5/11 · CX-1 (เจ้าของวาง prompt) · การลบ branch: HOLD
**อัปเดต 2026-12-02 · เจ้าของ: "อนุมัติจนกว่าจะถึงเรื่องที่เปลี่ยนทิศทางของเกม หรือเรื่องกราฟฟิค"** (บันทึกใน ADR-019, ปิดข้อขัด C10)
- **ทำเองได้แล้ว:** push โค้ด, merge สายงานเข้า `main`, อัปเดต `/seyrin/` สำหรับงานที่ไม่เปลี่ยนภาพ (แก้บั๊ก, perf, เทสต์, เครื่องมือ QA) และงานเตรียมที่ผู้เล่นมองไม่เห็น
- **ยังถามเจ้าของ:** งานภาพ OA-1/8/9/11 · ทิศเกม OA-5/6, L4, L5 · สิ่งที่มีค่าใช้จ่าย, บัญชีภายนอก, ดาวน์โหลด/ติดตั้ง, แชร์สาธารณะใหม่
- **เจ้าของต้องรู้หรือทำเอง:** OA-3 ไฟล์ rig, OA-4 ที่มาไฟล์บอสปู, OA-7 วาง prompt Codex, OA-10 เล่นบนมือถือ
- **ลบ branch:** อยู่ในขอบเขตอนุมัติ แต่ยังไม่ลบ เพราะรอทีม A ตอบ DES-022 §9 และ 6 ใน 7 สายยังเปิดใน worktree (`C:/SYNES_ASSETS/_repo_worktrees/*`, checkout หลัก, `.claude/worktrees/practical-franklin-*`) · มีแค่ `lane/env-assets` ที่อยู่บน origin อย่างเดียว
- **L3-prep:** ไม่ต้องรอ OA-1 แล้ว แต่จะเริ่มหลังทีม A ตอบ (stage ของคลิปขึ้นกับฉบับแก้ DES-007)

## 2026-12-03 · REQ-020 รอบ 2 โหมด Claude-only + Gaming Mode (PM, handoff ในเครื่องสำหรับเซสชัน PM ใหม่)
**กฎที่ยังใช้:**
- ไม่ push / merge / deploy (เจ้าของ 2026-12-02/03)
- Codex ใช้ได้ทีละ 1 งาน ด้วย Sol 6.1 medium/Standard (DES-024)
- ไม่ลดเกณฑ์ QA
- QA ทั่วไปใช้ Sonnet medium ส่วน Opus ใช้เฉพาะเรื่องซับซ้อน
- ห้ามแก้ความสวยงามซ้ำโดยไม่มีคำตัดสินใหม่
- งานหนักทำทีละงานผ่าน `C:/SYNES_ASSETS/_locks/heavylock.mjs` · ไฟล์ `HEAVY_PAUSED` = พักงานหนัก
- Gaming Mode **ปิดแล้ว** (เจ้าของ 2026-12-03 01:10) · เปิดใหม่ได้ด้วยไฟล์ `GAMING_MODE` + `cpu-governor.ps1`

**สถานะ branch (ในเครื่อง ไม่ push ทั้งหมด):**
| branch | commit | สถานะ |
|---|---|---|
| `main` (worktree pm-main) | `189f4f8`…`4880170` DES-023, `d992bb4` DES-024, `37eeb22` REQ-021, + commit นี้ | เอกสาร |
| `lane/vfx-prismatic-v2` | `3ed8b64`, `6aec838`, `1fe8965`, `8944366` | QA อิสระ (Opus) ของ `6aec838` ไม่ผ่าน → แก้รอบ 3 · G1 ผ่านบน GPU จริง · Sonnet กำลังตรวจซ้ำรอบ 3 (`A-vfx/qa-r3/`) |
| `lane/audio-v2` | `d730184` (Codex Astra: hook contract), `fb0866e` (Codex Sol: Meteor + สตัน) | QA อิสระผ่านแบบมีเงื่อนไข · meteor ดังกว่า warn เบา −7.4 dB ย่าน 440–700 Hz (REQ-021 S1) · ยัง PARTIAL จนกว่าจะฟังจริง |
| `lane/boss-fx-v2` | `9747573` | QA อิสระ (Sonnet) กำลังทำต่อจาก `E-boss/qa-r2/PROGRESS.md` |
| `lane/render-v2` `878d731`, `lane/nature-pilot` `dfba831`, Seyrin anim (`C:/SYNES_ASSETS/_work/hero001_anim_v02/`) | | **พัก** (เจ้าของ) |

**บิลด์ส่วนตัวที่เล่นได้:** `C:/SYNES_ASSETS/playable/`
- ดับเบิลคลิก `เล่น-VFX-v2.cmd` → `http://127.0.0.1:8091/?offline&fx=v2`
- **บิลด์ฟังเสียง** (`fb0866e`, เจ้าของสั่ง 2026-12-03): ดับเบิลคลิก `ฟัง-เสียง-v2.cmd` → แล็บ `http://127.0.0.1:8092/?offline&sfx=v2&fx=v2&sfxlab=1`
  - Meteor และสตันฟังได้จากปุ่มในแล็บเท่านั้น เพราะในเกมต้องมีตัวส่ง hook จาก branch VFX และบอส
  - worktree `playable-audio` (detached) และผล smoke ใน `smoke-audio-fb0866e/`
- **บิลด์รวม VFX + บอส + เสียง** (เจ้าของสั่ง "ทำบิลด์รวม" 2026-12-03): ดับเบิลคลิก `เล่น-รวม-VFX-บอส-เสียง.cmd` → `http://127.0.0.1:8093/?offline&fx=v2&fxhooks=1&sfx=v2&bossfx=v2&boss=old&start=boss`
  - วิธีรวม: worktree ทิ้งได้ `C:/SYNES_ASSETS/_repo_worktrees/playable-combo` (detached ที่ `8944366`) แล้ว `git diff e8322d8 <lane> -- src tests tools index.html | git apply --3way` ของบอสและเสียง
    - **ไม่ commit/merge** และไม่มี conflict
    - ทั้ง 3 สายแตก branch จาก `e8322d8` เหมือนกัน และแก้ `src/main.ts` คนละส่วน
  - เทสต์ 916/917 และ typecheck สะอาด
    - ข้อที่ตกคือ regex ใน `tests/fxV2.test.ts` นับ `fxV2` แล้วไปติด `sfxV2` ด้วย
    - ตอน merge จริงต้องแก้ regex เป็น `(?<![sS])fxV2`
  - smoke GPU จริง (บอท 60 s): skill2 → Meteor 7/7, บอส 7/7 hook (สตัน ×2) ถึงเครื่องเสียง, 0 error, เสียงย่อยถูกตัด 3 ตามเพดาน 24 · ผลใน `smoke-combo/`
  - ต้องมี `&boss=old` (บอส v2 ทำเฉพาะปริซึมแบ็ก) และ `&fxhooks=1` (ไม่งั้น VFX ไม่ส่งจังหวะ)
- บิลด์จาก `8944366` (worktree แยก `_repo_worktrees/playable-vfx`) ด้วย `SYNES_SEYRIN_PUBLIC=1`
- server ฟังเฉพาะ 127.0.0.1
- smoke บน GPU จริง: error 0, HTTP error 0 (`smoke-8944366/`)
- คู่มือภาษาไทย: `อ่านก่อนเล่น.md`

**หลักฐาน:** `C:/SYNES_ASSETS/review/req020-r2/` (`COMMON_RULES.md`, `MATRIX.md`, A–F, QA แต่ละรอบ) · `C:/SYNES_ASSETS/review/req021/` (ภาพ REQ-021)

**เครื่องมือใหม่** (นอก repo, `C:/SYNES_ASSETS/_locks/`):
- `heavylock.mjs`: ล็อกงานหนักทีละงาน + `HEAVY_PAUSED` + ตรวจ pid ซ้ำด้วย tasklist
- `cpu-governor.ps1`: Gaming Mode จำกัด CPU 50%
- `codex-watch.mjs`: เฝ้าโควตาระหว่างงาน แจ้งที่ +10 และหยุดที่ +25
- `codex-runs.mjs`: ตารางโควตาและ token ต่องาน

**Codex (วัดจริง):**
| โมเดล | เวลา | token (ไม่รวม cache) | โควตา 5 ชม. | รายสัปดาห์ |
|---|---|---|---|---|
| GPT-6 Astra medium | 4.6 นาที | 77k | +20 | +3 |
| Sol 6.1 medium | 7.5 นาที | 105k | +7 | +1 |
- ข้อควรระวัง: Codex บน Windows ทำภาษาไทยหายเมื่อส่งสคริปต์ผ่าน PowerShell pipe → บรีฟต้องสั่งให้เขียนไฟล์ด้วย apply_patch หรือไฟล์ .js

**เครื่องดับ:**
- 16 ครั้งตั้งแต่ 2026-11-24 ทุกครั้งไม่มีจอฟ้าและไม่มี event ฮาร์ดแวร์
- 2 ครั้งล่าสุด (12-02 22:20, 12-03 ~00:50) เกิดขณะมี agent ทำงาน · โหลด 74% ก่อนดับครั้งหลัง
- รายละเอียด: `C:/SYNES_ASSETS/review/pc-power-2026-12-03.md`
- หลังบูตใหม่: ตรวจ flag, ปล่อย lock ที่ค้าง แล้วสั่งให้ agent ทำต่อด้วย SendMessage จาก PROGRESS.md

**ถัดไป:**
1. ~~ผลตรวจซ้ำ VFX รอบ 3~~ เสร็จ: ติดข้อเดียวคือ X1/V8 (รอทีม A) ส่วนอื่นผ่านบน GPU จริง (`A-vfx/qa-r3/QA_REPORT.md`) · QA บอส: เล่นได้ แต่ไม่ PASS รวม (`E-boss/qa-r2/QA_REPORT.md`)
2. ~~ผล QA บอส → REQ-021~~ เสร็จ
3. ~~GPU_TODO ของแต่ละสาย~~ เสร็จ 2026-12-03:
   - VFX `A-vfx/qa-r4-gpu/` + วิดีโอ 17 คลิปใน `A-vfx/videos/` (จับภาพด้วย screencast ไม่ใช้ ffmpeg)
   - บอส `E-boss/qa-r3-gpu/` (BP8 จังหวะผ่าน)
   - ที่เหลือ: perfect dodge แบบเวลาจริง (สคริปต์กดไม่ทันจังหวะ)
4. รอทีม A ตอบ REQ-021 (DES-025)
5. เจ้าของฟังเสียง Meteor และสตัน (ตอนนี้อยู่คนละ branch กับบิลด์ VFX)

**ทดสอบ:**
| อุปกรณ์ | สถานะ |
|---|---|
| PC GPU จริง | VFX: ผ่านทุกข้อยกเว้น V8 สีสงวน (รอทีม A) · บอส: BP8/งบ/สี/restart ผ่าน · smoke บิลด์ผ่าน · เสียง: ยังไม่ได้ฟัง |
| PC SwiftShader | ทุกสาย |
| Android | ยังไม่ได้ทดสอบ |
| iPhone | ยังไม่ได้ทดสอบ |

**Prompt สำหรับเซสชัน PM ใหม่ (ในเครื่อง):**
"คุณคือ PM ของ Synes Online ทำต่อจาก handoff 2026-12-03 ใน `docs/HANDOFF.md`
- อ่าน `CLAUDE.md`, `docs/PROJECT_SYNES.md` §4–5, DES-023, DES-024, REQ-021 และ `C:/SYNES_ASSETS/review/req020-r2/COMMON_RULES.md`
- ห้าม push / merge / deploy จนเจ้าของสั่ง
- Codex: Sol 6.1 medium ทีละงาน
- งานแรก: อ่านผล `A-vfx/qa-r3/QA_REPORT.md` และ `E-boss/qa-r2/QA_REPORT.md` แล้วรายงานเจ้าของเป็นภาษาไทย"

## 2026-12-03 · PM · สัปดาห์พิสูจน์ภาพ วันแรก (ADR-020)
- `main` (ยังไม่ push): look ใหม่ + กล้องสูง (`a82e41e`), ชุดป่า forest_v1 (`b39f2a7`), ฉากป่าค่าย→ทุ่งแรก (`415ee38`), ต้นไม้ชนได้ 18 ต้นริมทาง (`545aaa5`, เจ้าของสั่ง "ทำทางแคบ"), ลำธาร + สะพาน + ซุ้มหินมีม่านแสงฟ้า (commit ถัดไป)
- บิลด์ส่วนตัวเล่นด่านจาก `shared/data/ninjaStage.ts` (ไม่ใช่ `roam.ts`) แก้ด่านที่เจ้าของเห็นต้องแก้ไฟล์นี้
- ผลทดสอบ: `npm test` 734/734, typecheck ผ่าน · PC Medium 202–232 draw calls, ~1.7M tris, 225–260 FPS ไม่ล็อกเพดาน · Low ที่สะพาน 104 calls, 0.64M tris · มือถือยังไม่ได้ทดสอบ
- งานค้าง: ของในค่ายยังเป็นแบบเหลี่ยม, ลด tris ก่อนวัดมือถือ, ยังไม่ได้ลองสู้มอนในทางแคบ, 404 หนึ่งรายการเมื่อใช้ `&fx=v2`, ส่งค่าที่เลือกให้ทีม A ตรวจย้อนหลัง
- หลักฐาน: `C:/SYNES_ASSETS/_work/proof-week/day2-scene/` (`narrow-*`, `d3-*`)

### เพิ่มเติม 2026-12-03 (ช่วงบ่าย)
- commit บน `main` (ยังไม่ push): `c3e8a54` ลำธาร/สะพาน/ซุ้ม · `6c1fdd8` ปรับสี เงา พื้น หญ้า ตามรีวิวดีไซเนอร์ (กล้องคง 47° ตามเจ้าของ) · `a58e993` หินใหญ่ชนได้ 4 ก้อน ต้นไม้สูงขึ้น ของประกอบ น้ำ · `81829b2` กำแพงหิน + วงแสงฟ้า · commit ถัดไป: ของในค่ายชุดใหม่ + ปิดเพื่อนร่วมทาง
- เจ้าของสั่ง 2026-12-03: เอาเพื่อนที่เดินตามออก (ค่าเริ่มต้นไม่มี, `?party=2` เปิดคืน) และเปลี่ยนของในค่าย
- รีวิวดีไซเนอร์: `C:/SYNES_ASSETS/_work/proof-week/day3-design/designer-review.md` · ภาพอ้างอิงเจ้าของ `C:/SYNES_ASSETS/reference/owner-target-2026-12-03/38.webp`
- ยังค้าง: ลองสู้มอนในฉากใหม่, คลิป, ลาย dither ตอนต้นไม้/ซุ้มจาง, ลด tris ก่อนวัดมือถือ, ส่งค่าที่เลือกให้ทีม A ตรวจย้อนหลัง

## 2026-12-03 (รอบ 3): สกิล 1 หมุนฟัน + ออโต้ใหม่ (DES-025) + รวมเสียง/เอฟเฟกต์ v2
- **ทำอะไร:** REQ-022 → ทีม A เขียน DES-025 → ทำตามทั้งหมด
  - ช่อง 1 `spin_slash` (โดน tick 6/12, จบ 18, dmg 14, รัศมี 2.4 ม., คูลดาวน์ 120) · ช่อง 2 ปม · ช่อง 3 วงเวท (กดเอง) · เข็มถูกถอดจากปุ่ม (โค้ดยังอยู่ ไม่มีทางเรียก)
  - ออโต้ใหม่ `shared/sim/ninjaAuto.ts`: เดินอ้อมฉากด้วย BFS กริด 0.5 ม., ปม > หมุน > คอมโบ, ไม่ส่งช่อง 3/อัลติ/หลบ/ยา, เป้าไร้ทางพัก 90 tick
  - **DES-025 §8 rev 2 (ทีม A ตัดสินหลังรันจริง):** วงเตือนหยุดแค่การเดิน ออโต้ยังตีต่อได้ (rev 1 ทำให้ยืนรับ 210 tick จนตายโดยไม่ตีเลย)
  - UI: ชื่อปุ่ม, แผงออโต้ช่อง 3 ขึ้น "กดเอง", ข้อความ "ออโต้หยุดเดิน: …" เหนือแถบ AUTO · ท่าหมุน + เอฟเฟกต์วงใบดาบ + เสียงของอัศวิน
  - merge `lane/audio-v2` และ `lane/boss-fx-v2` แล้วเปิดเป็นค่าเริ่มต้น (`?sfx=v1`, `?bossfx=v1` = แบบเดิม) · merge `lane/vfx-prismatic-v2` ไว้หลัง `?fx=v2` (+`&fxbody=any` ให้วาดบนอัศวิน)
- **ผลทดสอบ:** `npm test` 929/929, typecheck ผ่าน, บิลด์ส่วนตัว `daily-2026-12-03` สร้างใหม่ · คลิปออโต้ 30 วิ `C:/SYNES_ASSETS/playable/clip-auto-2026-12-03.webm` · PC เท่านั้น, Android/iPhone ยังไม่ได้ทดสอบ
- **ส่วนที่ทีม B เลือกเอง (รอทีม A ตรวจย้อนหลัง):** ออโต้เล็งจุดทางเดินที่ไกลสุดใน 8 จุดถัดไปที่เดินตรงถึงได้ (ไม่เดินเป็นขั้นบันได), ค่าเอฟเฟกต์หมุนฟัน (`FX.spin`), ชื่อสกิลช่อง 1 ของแต่ละอาชีพ
- **งานค้าง / ข้อเท็จจริงที่ควรรู้:**
  - ออโต้เปิดทั้งโถงทิ้งไว้ (seed 7): ฆ่าพัฟแคปได้ 8 ตัว แล้วตายใน ~25 วินาที เพราะไม่หลบและไม่ดื่มยา (เป็นไปตามดีไซน์; เรื่องให้ออโต้ดื่มยา/สมดุลต้องให้เจ้าของและทีม A ตัดสิน)
  - ไอคอนช่อง 1 ยังเป็นรูปเข็มเดิม (ไอคอนใหม่ต้องผ่านขั้นตอน asset)
  - เอฟเฟกต์บอส v2 ไม่ขึ้นในบิลด์ส่วนตัว เพราะบิลด์นั้นใช้รูปบอสปู (กฎเดิม: v2 ใช้กับปริซึมแบ็กเท่านั้น) ต้องเปิดด้วย `&boss=old`
  - VFX v2 บนอัศวิน: เทียบภาพแล้วที่กล้องสูงวงเวทแบบเดิมอ่านง่ายกว่า จึงยังไม่เปิดเป็นค่าเริ่มต้น (ภาพเทียบ `C:/SYNES_ASSETS/_work/proof-week/day2-scene/fxshot-v1-*.jpg` กับ `fxshot-v2-*.jpg`)
  - เกณฑ์ DES-025 §6.8 ส่วน "สลับลำดับ actors" ยังไม่มีเทสต์
  - ยังไม่ได้ push (ต้องถามเจ้าของก่อน)
- **commit:** `8e674c0`, `78c55de`, `ffa91de`, `eed29bd`, `2c0c47a`, `ab4ecda` (local `main`)

## 2026-12-03 (รอบ 4): เอฟเฟกต์นักเวท DES-026
- **เจ้าของสั่ง:** ผู้เล่นดื่มยาเอง (ออโต้ไม่ดื่มยา คงเดิม) · ให้ HR แบ่งงานทำเอฟเฟกต์นักเวทให้อลังการ (ภาพอ้างอิง 10 ภาพ เก็บนอก repo `C:/SYNES_ASSETS/reference/owner-vfx-2026-12-03/`)
- **แบ่งงาน (ทะเบียน MG-* ใน `docs/team/AGENT_REGISTRY.md`):** REQ-023 → ทีม A (Codex) เขียน DES-026 · A texture (Codex) `src/exp/mageGrandTextures.ts` · B ตัววาด (Sonnet subagent) `src/exp/mageGrandFx.ts` + เทสต์ · C เชื่อม/ปิดของเก่า/ตรวจ (PM)
- **ผล:** เปิดเป็นค่าเริ่มต้นเฉพาะตัวนักเวท (`?player=mage`; `?magefx=0` = ของเดิม) เทสต์ 941/941, typecheck ผ่าน, บิลด์ส่วนตัวสร้างใหม่ · PC เท่านั้น
- **ส่วนที่ทีม B เพิ่มเกินดีไซน์ (ต้องให้ทีม A ตรวจ):** ภาพตามค่า DES-026 จางจนแทบไม่เห็นบนทุ่งสว่างจากกล้องสูง จึงเพิ่มชั้น `STAGE` ตอนวาด (คูณ alpha/ความหนา, แอ่งเงาม่วงใต้เอฟเฟกต์, วงเวทหมุน `fx_mage_seal_v01` ใต้ช่อง 1 และช่อง 3 ซึ่งขัดกับข้อ "เว้นกลางโล่ง ไม่มีพื้นทึบ") ดูค่าตามดีไซน์ล้วนได้ด้วย `&magegain=1` · หน้ากากวงเตือนทำแบบพิกัดโลกแทนพิกัดจอ · รายการเบี่ยงเบนของแพ็กเกจ B 14 ข้ออยู่ในรายงาน agent (สรุป: ภาพเตรียมคอมโบ/พัลส์ช่อง 3 ทำนายจากตาราง, ค่า y ของแผ่น, ตำแหน่งลายพื้นในกรวย)
- **ยังไม่ดีพอ:** หมุนไม้เท้า (ช่อง 1) และเสาแสง (ช่อง 2) ยังเล็กเมื่อเทียบภาพอ้างอิง, ยังไม่มีคลิป, ยังไม่ได้ดูอัลติและคอมโบ, ไม่ได้วัด FPS ต่อเอฟเฟกต์
- **ภาพเทียบ:** `C:/SYNES_ASSETS/_work/proof-week/day2-scene/fxshot-mage-before-*.jpg` กับ `fxshot-mage-g3-*.jpg`
