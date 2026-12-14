# ANIMATION_AUDIT_GEN1 — ทำไมท่าในเกมเวอร์ชันเก่าถึงแข็ง
Status: ผลตรวจ (อ่านไฟล์ + รันโมดูลเล่นท่าจริงแบบไม่เปิดจอ) · ยังไม่ได้ถ่ายจากเกมที่รันอยู่ · Generation: GEN-1 · Owner agent: rigger-animator + performance-profiler
Date: 2026-12-12

PM ตรวจซ้ำเอง (อ่าน GLB โดยตรง ไม่ใช้สคริปต์ของผู้ตรวจ): hips ของ Idle_A / Walking_A / Running_A / Running_HoldingBow / Ranged_Magic_Summon เลื่อนข้าง 0 mm และทุกคลิปไม่มีการเปลี่ยน scale เลย → ตรงกับรายงาน

| สถานะ | สิ่งที่เล่น / ความยาวต้นฉบับ / keys ต่อ track ของกระดูกที่เคลื่อน | กฎเล่นจริง |
|---|---|---|
| VERIFIED + MEASURED | KayKit ทั้ง 6 คลาส: `Idle_A` 1.067 s/33, `Walking_A` 1.067 s/33, `Running_A` 0.800 s/25 | idle ยืดเป็น 1.6 s; เดิน 1.5 m/s เล่น ×1.333; วิ่ง 5.2 m/s เล่น ×2.4; seek ตาม tick+alpha ทุกเฟรมที่วาด |
| VERIFIED + MEASURED | Knight/Barbarian/Mage/Ranger/Rogue/Hooded ใช้ attack/cast คนละชุด; ทุกชื่อ/เวลา/keys แยกกระดูกอยู่ใน `out/audit.json` | `KIT` → `partTime`; ก่อน hit สูงสุด ×2.4, ค้าง hit 1 tick, หลัง hit ×1.4; เปลี่ยน part ภายใน 1 tick (`src/exp/kaykit.ts:53,112,316`) |
| VERIFIED + MEASURED | Ranger `Running_HoldingBow` 0.800 s/25 | override เล่นเพียง 0–0.333 s แล้ววนใหม่; ไม่ครบวงก้าว (`src/exp/kaykit.ts:86,331`) |
| VERIFIED + MEASURED | Seyrin P1 เก่า: idle 1.6/49, run 0.333/11, attack01 0.367/12, attack03 0.6/19; รวม 6 คลิป | ถูกถอดจาก picker และ route hero แล้ว; ตรวจย้อนหลังด้วย `standIn` + `MixerDriver`; walk→run, cast→attack ท่าเดิม (`src/main.ts:355`, `src/seyrin/standIns.ts:11`) |
| VERIFIED + MEASURED | Skeleton 4 ตัว: `Skeletons_Idle` 4.267/129, `Skeletons_Walking` 1.6/49, Chop 1.067/33 | ×1, fade 0.12 s; idle/walk วน; attack/hit/death ครั้งเดียวแล้ว clamp |
| VERIFIED + MEASURED | Quaternius 16 ตัว: Blob Idle/Walk/Bite, Big Idle/Walk/Punch, Flying Idle/Fast_Flying/Headbutt | เช่น Mushnub 2.0/61, 0.433/14, 0.4/13; ×1 ไม่ผูกก้าวกับความเร็ว root; attack เริ่มเมื่อเข้า hop/rush (`src/render/monlib.ts:15,149`) |
| VERIFIED + MEASURED | S2 แบบเปิดเลือก: golem idle 1.967/60, walk 1.067/33, stomp 1.533/47; yeti swipe 1.567/48 | walk ปรับตาม speed แต่ cap ×2.5; attack scrub ไป impact frame 28/21 แล้วเล่นต่อ; fade 0.12 s (`src/render/s2mons.ts:25,172,184`) |
| VERIFIED + MEASURED | Crab v04: idle 1.6/49, walk 0.8/25, sweep 1.7/52, slam 2.0/61, cast 1.5/46 | `BossClock` ผูก impact กับ telegraph; root tracks ถูกตัด; ก้าวตามระยะจริง; เฉพาะ ruleset ที่ profile อนุญาต; ตัวสำรอง Prismback/Hymar เป็น procedural |

| VERIFIED: คลาส | Attack01 / สกิลหนัก knot / วง storm (ชื่อ clip) |
|---|---|
| Knight | `Melee_1H_Attack_Slice_Diagonal` / `Melee_2H_Attack_Slice` / `Melee_1H_Attack_Jump_Chop` |
| Barbarian | `Melee_1H_Attack_Chop` / `Melee_2H_Attack_Chop` / `Melee_2H_Attack_Spin` |
| Mage | `Melee_2H_Attack_Slice` / `Ranged_Magic_Raise→Ranged_Magic_Shoot` / `Ranged_Magic_Summon` |
| Ranger | `Ranged_Bow_Release` / `Ranged_Bow_Draw→Ranged_Bow_Release` / `Ranged_Bow_Release_Up` |
| Rogue | `Melee_1H_Attack_Stab` / `Melee_2H_Attack_Spin` / `Melee_Dualwield_Attack_Chop` |
| Hooded | `Melee_1H_Attack_Slice_Diagonal` / `Ranged_Bow_Release` / `PickUp`; ทุกคลาส spin ใช้ `Melee_2H_Attack_Spinning` ×1.7 |

| MEASURED: ความเร็วข้อเท้าช่วงต่ำใกล้พื้น (m/s) | เดินที่ root 1.5 m/s | วิ่งที่ root 5.2 m/s |
|---|---:|---:|
| Knight `footr/footl` | 0.900 / 0.972 | 0.966 / 0.961 |
| Barbarian `footl/footr` | 0.940 / 0.863 | 0.704 / 0.709 |
| Mage `footr/footl` | 0.925 / 0.994 | 1.144 / 1.139 |
| Ranger `footl/footr` | 0.910 / 0.829 | 2.055 / 6.862 รวมผลวนท่ากระโดด |
| Rogue `footl/footr` | 0.884 / 0.800 | 0.488 / 0.494 |
| Hooded `footl/footr` | 0.882 / 0.798 | 0.489 / 0.496 |
| Seyrin เก่า `foot_l/foot_r` | 0.819 / 0.819 | 3.613 / 3.727 |

| MEASURED: น้ำหนักและช่วงท่า | ตัวเลข / กระดูก / เฟรม |
|---|---|
| Knight Idle → Walk → Run | `hips` ขึ้นลง 4.9 → 32.1 → 60.5 mm; Walk ต่อก้าวช่วง f5–17.5 ขึ้นลง 32.1 mm แต่โยกข้าง 0 mm; `spine/chest/head` Walk หมุน local 10°/10°/0° |
| counter-rotation / arm arc | Knight Walk: yaw สัมพัทธ์ hips–chest ≈0°; Run ≈0.014°; วงแขนจาก chest→hand Walk 44.4°, Run ≈60°; Attack01 ยืนนิ่งวงแขนขวา 93.5° จึงไม่ได้แข็งเท่ากันทุกท่า |
| แยกบน/ล่างตอนตี | Knight Attack01 `hips` หมุน 63.8° เมื่อยืนนิ่ง แต่ 0° เมื่อเคลื่อน 1.82 m/s: ขาและสะโพกใช้ walk; `src/seyrin/animPlan.ts:164,266` |
| anticipation / hold / return | Knight Attack01 hit f5: `upperarmr` ต่างจาก release มากสุด 42.0° ที่ f1; ค้าง f5–6; ความเร็วเชิงมุม 0–1163°/s แสดง spacing ไม่สม่ำเสมอ; คืน ready เต็มน้ำหนักหลัง hit 0.280 s |
| Mage storm | ตัดต้นฉบับ f0–63.6; เหลือ f63.6–87.6 เล่นในเกม f0–10 (×2.4); `upperarmr` ก่อน release ต่าง 55.9°; ค้าง f10–11; จบ action f18 ยังเหลือ source tail 1.053 s; ready เต็ม f20.4 หรือ 0.347 s หลัง release |
| jump ที่พิสูจน์ด้วยเวลา ±0.000001 tick | Ranger run `upperlegr` กระโดด 92.74° ทุก f10; Ranger ult `upperarmr` 64.82° ที่ f10.5/16.5; Hooded ult 126.71° ที่ f8.5/14.5; ordinary enter/return ที่ตรวจต่อเนื่องระดับ <0.001° |
| S2 / library | Golem เท้าต่ำไถล 1.426–1.505 เทียบ root 2.2; Yeti 1.914–2.261 เทียบ 3.0; cap ×2.5 แต่ควร ≈×5.52/×4.48; Skeleton Minion 1.754–2.036 เทียบ 2.2; สัตว์บินไม่มี planted foot ให้ตัดสิน |
| Crab v04 | Walk `body` ขึ้นลงเพียง 6.03 mm, ข้าง 0; `head/shell` local 0°; เท้า 4 ข้างไถล 1.631–1.695 เทียบ root 2.0; charge เท้า ≈15 เทียบ root 15; slam ยก body 450 mm |
| Crab anticipation / settle | sweep P1 hit เกม f28: `arm_r` เตรียมต่างจาก release 117.97° มากสุด f9.5; เข้าใกล้ท่าปลาย ≤2° หลัง hit ≈0.833 s; slam hit f37, arm ≈1.15 s; ใช้ countdown จริงกับ actor สังเคราะห์ |

| อันดับ / หมวด | INFERRED: อธิบายความแข็งมากแค่ไหน | หลักฐาน |
|---|---|---|
| 1 Playback | สูงมากเฉพาะช่วงกระโดดที่ระบุ; ท่าไม่ต่อเนื่องจริง | loop Ranger ไม่ครบ; `toBlend` รวมชื่อคลิปแล้วเลือกเวลาของน้ำหนักมากสุดแทนสองเวลา (`src/exp/kaykit.ts:324`) |
| 2 Playback + gameplay | สูงใน cast/การคืนท่า: เสียเตรียมแรงและตามแรง | ตัวเลข Mage ข้างบน; hit 4–14 ticks, combo แรก 9–13 ticks; คืน stance เพียง 2.4 ticks (`shared/data/tuning.ts:94,134`, `src/seyrin/animPlan.ts:18`) |
| 3 Source + ความเร็วเดิน | สูงกับความรู้สึกลงน้ำหนักทั้งตัว | hips เดินไม่ถ่ายข้าง/บิดสวน, เท้าไถล, crab ตัวบนแทบไม่ขยับ; ก้าวไม่ได้สัมพันธ์กับความเร็วที่ใช้จริงทุกตัว |
| 4 Art / secondary | กลาง–สูงกับ silhouette | หมวก Mage/BearHat ถ่วงน้ำหนักที่ `head`; cape ถ่วงที่ hips/spine/chest ไม่มี chain ของตัวเอง; อาวุธติด handslot แบบ rigid; Seyrin มี cloth 18 ข้อแต่ solver ปิดและ driver ตัด tracks (`src/seyrin/ninjaHero.ts:6`) |
| 5 Retarget + mask | เฉพาะบางตัว/บางท่า ไม่ใช่ความผิดของ retarget ทั้งหมด | Yeti walk/swipe รักษาช่วงหมุนตัวบนจาก Large ต่าง <0.0001°; R5 ลด hip translation swipe ×0.15 และตรึงเท้า; Golem walk chest/upperarms ≈0°; mask ตัดแรงสะโพกขณะตีเดิน |
| 6 Frame rate | อาจขยายปัญหา spacing; ยังระบุสัดส่วนไม่ได้ | มือถือ default cap 30 fps เปิด 60 ได้; มองเห็นแล้วอัปเดตทุกเฟรมที่วาด; offscreen สะสมเวลาและ catch-up (`src/render/frameCap.ts:6`, `src/render/puppetCull.ts:32`) |

VERIFIED: idle→run blend 3 ticks; เข้า cast 1.5, combo chain/dodge 1, กลับ 2.4; หลังทำท่าใช้ ready จนเดินใหม่ ไม่ได้กลับ idle ทันที; น้ำหนักรวมแต่ละ body group = 1 และ hit additive ถูก mask รอบ hit (`src/seyrin/animPlan.ts:18,196,258`).
VERIFIED: basic ของ library ไม่เรียก skeletal attack ใน windup→recover แต่มี root lean 12° ใน 3 ticks และคืนใน 6 ticks จาก hitFeel; จึงยังมี tell เพียงขยับทั้งก้อน (`src/exp/hitFeel.ts:16,47`); มุมของ skeletal attack เทียบ hit ของ hop/rush ทั้งระบบยัง NOT TESTED.
MEASURED + VERIFIED: เปลี่ยนทิศหมุนทั้งตัว ไม่มี pivot/turn clip หรือ foot lock; สูตร yaw ของ view เมื่อกลับ 180° ที่ 60 Hz หมุนเฟรมแรก 48° (crab 18°), ถึง 90% ใน 0.133/0.367 s; การหันจริงอาจช้ากว่านี้อีกเฟรมเพราะลำดับ render (`src/render/view.ts:1122`, `src/main.ts:555`).
MEASURED: scale determinant ทุก bone ในชุดที่วัดเปลี่ยน <0.001 และไม่มี morph target จึงไม่พบ squash/stretch ผ่าน scale หรือ morph; การบีบ silhouette จาก translation มีได้ ส่วนปริมาตรผิว mesh จริงยัง NOT TESTED.
VERIFIED: keys ที่เคลื่อนไหวส่วนมาก bake 30 Hz; track คงที่มี 2 keys ไม่ใช่ 2 fps; LINEAR ระหว่าง keys ยังสร้าง ease ได้จาก spacing ของค่าที่ bake แล้ว รายละเอียดทุก bone/property/interpolation อยู่ใน inventory ของ JSON.
INFERRED: อันดับเป็นขนาดผลกระทบและขอบเขตที่คาด ไม่ใช่เปอร์เซ็นต์ความรู้สึกจากการทดลองผู้เล่น; หลายสาเหตุซ้อนกัน ห้ามบวกเป็น 100%.

INFERRED — REBORN ต้องไม่ทำซ้ำ: วนเศษคลิปแทนวงก้าวเต็ม; รวมคนละ clock ของคลิปเดียว; ตัด anticipation/recovery เพียงเพื่อให้ event ตรง; ทดสอบเท้าเฉพาะความเร็วในโปรแกรมทำท่า; mask สะโพกทุกท่าโดยไม่ตรวจแรงทั้งตัว; ใช้หมวก/ผ้านิ่งเป็นมาตรฐานคุณภาพ.
VERIFIED — ใช้ต่อได้: sim-authoritative hit/release/cancel ticks, fractional sample และ fade hooks, cadence จากระยะจริง, BossClock แยก telegraph หมดเวลาออกจาก cancel, offscreen catch-up; marker step [0,12]/[0,5] และ impact 28/21 ใช้เป็นจุดตั้งต้น แต่ต้องยืนยัน contact หลัง scale และ time mapping.
VERIFIED — stomp มี hold f21–24, strike f24–28, recoil f28–37, return f37–46 ตาม R6; เก็บโครงจังหวะนี้ได้โดยตรวจซ้ำกับ event ของท่าที่เอาไปใช้ ไม่ถือว่าไฟล์เก่าเป็นเกณฑ์ผ่านโดยอัตโนมัติ.

| จุดที่ควรถ่ายในเกม (ยัง NOT TESTED) | clip + เวลาเทียบเริ่มท่า | สิ่งที่ดู |
|---|---|---|
| 1 Knight | Walking_A เกม 0–0.8 s ที่ 1.5 m/s → Running_A 0–0.333 s ที่ 5.2; กลับทิศ 180° | เท้า/สะโพก/spacing; เดิน 1.5 ต้องควบคุมความเร็วได้; ถ่ายเทียบ cap 30/60 |
| 2 Ranger | Running_HoldingBow เกม 0.3167→0.3333 s ทุกวง | จุด reset f10 และเข่ากระโดด |
| 3 Hooded / Ranger ult | Throw ที่เกม f8.5/14.5; Bow Release f10.5/16.5 | มุมแขนกระโดดตอนเลือกเวลาอีก part |
| 4 Mage storm | source 2.12→2.92 s ตรงเกม 0→0.333 s; ต่อที่เกม 0.60→0.68 s | เตรียมท่าที่หายและการรีบกลับ ready |
| 5 S2 golem | walk เกม 0.5–1.5 s; stomp source 0.933 s → basic hit เกม 0.700 s | ตัวบนแข็ง/เท้าไถล/impact; ต้องเป็น ninja-stage2-2 และเปิด s2mons=1 |
| 6 Crab v04 | walk 0–0.8 s; slam source 1.0 s → P1 เกม f37 ≈1.233 s | body bob 6 mm เทียบ slam ยก 450 mm; ใช้ ruleset ที่โหลด crab ได้ |

MEASURED — ส่งมอบ: `out/audit.json` รวม 37 ไฟล์หลัก + 13 gear, ผู้เล่น 66 สถานการณ์, Seyrin เก่า 5, library 20 ตัว, S2 2 ตัว, source อ้างอิง 29 คลิป; script หลัก `out/measure.mjs` พร้อม `enrich.mjs` และ `finalize.mjs`.
VERIFIED — ใช้ GLTFLoader/AnimationMixer และโมดูล playback จริงแบบ headless; hash Seyrin/crab ตรง manifest; dependency Three.js r187 ใช้สำเนาที่มีอยู่ เพราะ worktree งานไม่มี node_modules; ไม่แก้ code/asset/git.
INFERRED — “เท้าปัก” ในตารางเป็นข้อเท้าต่ำกว่า minY + max(15 mm, 20% ของช่วงสูง), บวกความเร็ว root เพียงครั้งเดียว; ยังไม่ใช่ sole contact ที่เห็นจากภาพ จึงรวมการกลิ้งข้อเท้า/บางช่วงยกเท้าได้; ชื่อ bone และช่วงเฟรมทุก contact อยู่ใน JSON.
NOT TESTED — ยังไม่ได้เปิดเกม/ถ่ายภาพ/วัด FPS, CPU/GPU, ความร้อน หรือทดสอบ PC/Android/iPhone; 60 Hz ใน script คือความถี่เก็บตัวเลข ไม่ใช่ FPS เครื่อง; actor สังเคราะห์ไม่ครอบคลุม hop arc/rush translation/root tell/VFX/cancel ทั้งระบบ และยังไม่ยืนยันไฟล์ที่เซิร์ฟเวอร์หรือ build ใดกำลังเสิร์ฟจริง.
บทเรียน — ต้องตรวจ “คลิป + ตัวละครที่ scale แล้ว + clock ที่เล่นจริง + ความเร็วเคลื่อนจริง” พร้อมกัน; ผ่านการตรวจไฟล์หรือ event ตรงอย่างเดียว ยังไม่พิสูจน์ว่าน้ำหนักและความต่อเนื่องผ่าน.
