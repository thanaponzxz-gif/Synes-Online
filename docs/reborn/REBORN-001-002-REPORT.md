# REBORN-001 + REBORN-002: รายงานรวมของ PM (Codex Master Research Report)

- **วันที่:** 2026-12-11
- **ผู้รวบรวม:** PM (Claude Opus 5.5, reasoning xhigh)
- **ส่งถึง:** ทีม A (ChatGPT) และเจ้าของ เพื่อตรวจและอนุมัติขั้นผลิต Golden Scene
- **ผลตรวจของทีม A:** **CONDITIONAL PASS** สำหรับงานวิจัยและการวางแผน (REBORN-REVIEW-001) ยังไม่ใช่การอนุมัติ Production หรือ Performance Gate
- **ขอบเขตรอบนี้:** สำรวจ วิเคราะห์ และเสนอเท่านั้น
  - ไม่ได้ commit, push, merge, deploy หรือติดตั้งอะไร ไม่ได้เปลี่ยนเอนจินหรือแก้เกม
  - ไฟล์ที่แก้มี 2 ไฟล์ ดูข้อ 16

ป้ายที่ใช้ในรายงาน:

| ป้าย | ความหมาย |
|---|---|
| **VERIFIED** | เห็นหลักฐานจริง |
| **PROPOSED** | ข้อเสนอ |
| **PASS / FAIL** | รันแล้ว ผ่าน / ไม่ผ่าน (รอบนี้ไม่มี) |
| **BLOCKED** | ทำไม่ได้ตอนนี้ |
| **NOT TESTED** | ยังไม่ได้ทดสอบจริง |
| **UNVERIFIED** | ยังยืนยันไม่ได้ |
| **[A]** | ทีม A ต้องตัดสิน |
| **[OAR]** | Owner Approval Required |

**หลักฐานฉบับเต็ม** อยู่ที่ `<ชุดหลักฐานส่วนตัว REBORN>/`:

| ไฟล์ | เนื้อหา | ผู้ทำ |
|---|---|---|
| `j1-legacy/ANSWER.md` | กู้คืนของเดิม | Codex gpt-6.1-sol high |
| `j2-engine/ANSWER.md` | เทียบเอนจิน | Codex gpt-6.2-astra high |
| `j3-assets/ANSWER.md` | asset และ sprite pipeline | Codex gpt-6.1-sol high |
| `j4-golden/ANSWER.md` | แผนเทคนิค Golden Scene | Codex gpt-6.1-sol high |
| `j5-knowledge/ANSWER.md` | ย้ายองค์ความรู้ | Codex gpt-6.1-sol medium |
| `ref/` | ภาพอ้างอิง 5 ภาพ (สำเนา) | – |

PM สุ่มตรวจข้อเท็จจริงในรายงานของ Codex 12 ข้อ ตรงกับไฟล์จริงทุกข้อ (ข้อ 2.4)

---

## 1. Executive Summary

1. **ของเดิมที่เสนอให้ใช้ต่อ:** ทั้งหมดนี้เป็นการประเมินจากการอ่านโค้ด (static) ยังไม่ได้รันพิสูจน์
   - REUSE: sim แบบ deterministic 30 Hz, กติกาต่อสู้ และ AI มอน/บอส
   - server เป็น **ADAPT**: ส่วน replay กับการตัดสินรางวัลนำกลับมาใช้ได้ แต่ยังไม่มี realtime world, บัญชีผู้เล่น หรือ party
   - `shared/` ไม่มีการ import เอนจินหรือ DOM เลย (VERIFIED: 0 ไฟล์)
   - สิ่งที่ต้องสร้างใหม่ (REBUILD) คือชั้นภาพทั้งหมด ได้แก่ renderer, กล้อง, VFX และตัวเล่นแอนิเมชัน
   - ไฟล์ที่อ้าง `three` (VERIFIED): ถ้านับเฉพาะ `from 'three'` มี 87 ไฟล์ ถ้ารวม dynamic import ด้วยเป็น 88 ไฟล์
2. **เอนจิน (PROPOSED เท่านั้น ยังไม่เลือก):**

   | อันดับ | ทางเลือก |
   |---|---|
   | 1 | PixiJS |
   | 2 | Three.js วาดแบบ 2D (ใช้เป็นตัวเทียบ) |
   | 3 | Phaser |
   | สำรอง | Hybrid 2D/3D |

   - ต้องพิสูจน์ด้วย spike บนเครื่องจริงก่อน
   - การติดตั้ง `pixi.js` ต้องให้เจ้าของอนุมัติ [OAR]
3. **ภาพอ้างอิงขัดกับกฎเดิม 6 จุดที่ทีม A ต้องตัดสินก่อนผลิต** (ข้อ 4) ข้อที่สำคัญที่สุด:
   - VFX ไฟในภาพเป็นสีส้มแดงทั้งชุด แต่ #FF7A1A และ #FF3355 สงวนไว้ให้วงเตือน
   - มอนบางตัวในภาพเสี่ยงคล้ายมอนดังของ Ragnarok
4. **งานที่เสี่ยงหาย:** VERIFIED
   - มี 84 commit ที่อยู่ในเครื่องอย่างเดียว และ detached commit อีก 1 ตัว
   - worktree 45 จาก 78 ชุดมีงานที่ยังไม่ commit และมี stash 1 รายการ
   - ไฟดับวันนี้ 16:01 ต้องสำรองก่อนเริ่ม REBORN [OAR] (ข้อ 5.2)
5. **ตัวละคร (PROPOSED):** pilot ตัวเดียว เทียบสองสาย
   - สาย A: ภาพ AI 2D ทีละเฟรม
   - สาย C: นำโมเดลเดิมมาเรนเดอร์ใน Blender เป็น sprite
   - ตัวอย่างที่ J3 เสนอคือ KayKit Mage (CC0) และเริ่มที่ 4 ทิศ แต่ตัวละคร, class และจำนวนทิศเป็นเรื่องที่ [A] ตัดสิน
   - สาย C ติด BLOCKED จนเครื่องเสถียร
6. **ผลบนอุปกรณ์:** NOT TESTED ทั้ง PC, iPhone และ Android ทุกตัวเลข perf ในรายงานเป็นงบที่เสนอ ไม่ใช่ผลวัด
7. **โควตา:**
   - Claude รายสัปดาห์ 82% → 83% (ณ ตอนรวมรายงาน)
   - Codex รายสัปดาห์ราว 1% → 26% (รวมงานตรวจอิสระ J6)
   - รอบแรกที่ Codex แตก subagent จากความผิดพลาดของ PM ใช้ไปราว 15 แต้มรายสัปดาห์ (ข้อ 13.4)

**สิ่งที่ขอให้ตัดสินถัดไป:**
- **ทีม A:** ข้อขัด C1–C6, Art Bible v1 และ turnaround ตัวละคร pilot, กล้องสองระยะ, อนุมัติแผน spike
- **เจ้าของ:** ยืนยันภาพอ้างอิง, อนุมัติแผนสำรองงาน, อนุมัติติดตั้ง pixi.js สำหรับ spike, และยืนยันว่าเครื่องหายร้อนแล้วหรือยัง

---

## 2. Verified Project Status

### 2.1 Repo และงาน

| เรื่อง | สถานะ VERIFIED |
|---|---|
| `main` | `2f13e86` (2026-12-10) ตรงกับ `origin/main` ในเครื่อง (ไม่ได้ fetch ใหม่หลังเริ่มงาน) |
| checkout หลัก `Synes-Online/` | อยู่บน branch เก่า `lane/prismatic-graphics` PM ใช้ worktree `pm-main` แทน |
| ผลเทสต์ล่าสุดที่บันทึกไว้ (ไม่ได้รันใหม่ เพราะเครื่องมีปัญหาความร้อน) | vitest **1699/1700**, HUD 19/19, lifecycle 20/20 (HUD-02, 2026-12-09/10) · ข้อที่ตกคือการจับเวลา CPU และไม่มี QA อิสระรอบ 6 |
| เอกสารสถานะ | `HANDOFF.md` ยังเขียนว่า HUD-02 "รอ merge" ทั้งที่ merge แล้ว (`1ea6ea2`) · `PROJECT_SYNES.md` §4 อ้าง revision `/seyrin/` เก่ากว่า `origin/gh-pages` ในเครื่อง (`6b5462d`) |
| ไฟล์ทดสอบ | 103 ไฟล์ `*.test.ts` · มี 55 ไฟล์ที่เป็น**ผู้สมัคร**ให้ย้ายมาใช้กับ REBORN เพราะไม่พบการผูกกับ Three หรือ DOM จากการตรวจแบบ static heuristic ซึ่งข้าม dynamic import บางแบบ (NOT TESTED) |

### 2.2 เครื่องและความปลอดภัย

| เรื่อง | สถานะ |
|---|---|
| ไฟดับ | VERIFIED: Kernel-Power 41 **วันนี้ 16:01** และ 10 ธ.ค. 02:00 กับ 02:26 · ปัญหายังไม่หาย |
| ภาระเครื่องตอนเริ่มงาน | VERIFIED: LDPlayer 3 ตัวกิน CPU ทั้งเครื่องราว 41–45% |
| สถานะธงความปลอดภัย | VERIFIED: ไม่มีธง `GAMING_MODE` หรือ `HEAVY_PAUSED` · heavylock ว่าง แต่มีคิวค้าง 13 รายการจาก 10 ธ.ค. 23:04 (น่าจะค้างจากไฟดับ ยังไม่ได้ล้าง) |
| สิ่งที่ทำรอบนี้ | อ่านไฟล์และวิเคราะห์อย่างเดียว ไม่รัน build, test, benchmark หรือ Blender |

### 2.3 เครื่องมือที่ตรวจแล้ว (REBORN-002 §2)

| รายการ | สถานะ VERIFIED |
|---|---|
| Codex CLI | `codex-cli 0.170.0` |
| รุ่น Codex ที่ใช้ได้ (จาก models cache) | gpt-6.2-sol, **gpt-6.2-astra**, gpt-6.1-terra, **gpt-6.1-sol**, gpt-6-astra, gpt-6-sol, gpt-6-luna, gpt-5.6-luna · reasoning มี low, medium, high, xhigh, max และบางรุ่นมี ultra · ทุกงานรอบนี้รันได้จริงบน 6.1-sol และ 6.2-astra |
| sandbox ของ `codex exec` | ค่าเริ่มต้นคือ read-only ต้องสั่ง `-s workspace-write` จึงจะเขียนไฟล์คำตอบได้ |
| ตัวดูโควตา Codex | `<asset-store>/_locks/codex-runs.mjs` และ `codex-watch.mjs` ใช้ได้ |
| heavylock | `heavylock.mjs` ใช้ได้ |
| ตัวคุม CPU | `cpu-governor.ps1` มีอยู่ ตอนนี้ปิด |
| Agent | ฝั่ง Claude 35 ไฟล์ (33 tracked) · สำเนา Codex 30 ไฟล์ใน `~/.codex/agents/` · `project-synes.toml` |
| Skill | `synes-pm` และ `synes-playtest` (มีสำเนาใน `.agents/`) |
| Blender MCP | ฝั่ง Claude: เซสชันนี้เชื่อมต่ออยู่ แต่ไม่ได้ใช้ (ห้ามงานหนัก) · ฝั่ง Codex: ตามเอกสารล็อก 2.3.3 ไว้ ยังไม่ได้ทดสอบรอบนี้ (UNVERIFIED) |
| Worktree | 78 ชุด (รวม scratch ของเซสชันเก่า) ยังไม่ได้ล้าง เพราะการลบต้องให้เจ้าของอนุมัติ |
| Plugin ฝั่ง Claude (ที่โหลดในเซสชันนี้) | codex-hud, superpowers, plugin-dev, frontend-design, meshy-3d-agent, unreal-engine-skills · discord โหลดอยู่แต่ MCP เชื่อมต่อไม่ได้ · ยังไม่ได้อ่านโค้ด plugin เหล่านี้ซ้ำในรอบนี้ (UNVERIFIED ว่ายังตรงกับที่ลงทะเบียนไว้) |
| Plugin ฝั่ง Codex (`~/.codex/config.toml`) | documents, pdf, spreadsheets, presentations, template-creator, codex-app-tools, browser, computer-use, unified-computer-use, visualize |
| Automation อื่น | hook หลังบีบอัด (`tools/hooks/after-compact.cjs`), `.codex/hooks.json` · scheduled task ของ Claude และ Codex: ยังไม่ได้ตรวจรอบนี้ (UNVERIFIED) |

### 2.4 ผลตรวจซ้ำของ PM (Independent check ระดับ PM)

ตรงกับไฟล์จริงทุกข้อ:
- ไฟล์ที่มี `from 'three'` 87 ไฟล์ (นิยามนี้ไม่รวม dynamic import 1 ไฟล์ ถ้ารวมเป็น 88 ไฟล์ ตาม J2)
- `three@0.187.0`
- `TICK = 1/30`
- `src/render` 43 ไฟล์
- ใน `shared/` ไม่มีการเรียก random, Date หรือ trig (มีแค่ในคอมเมนต์)
- worktree 78 ชุด
- `*.test.ts` 103 ไฟล์
- ADR 29 ข้อ
- `AGENTS.md` tracked บน main
- แพ็ก PVFX และ Runan มีอยู่จริง
- ADR-014 คือการเปลี่ยนตัวหลักเป็นนินจา
- branch ที่อยู่เฉพาะในเครื่องตรงกับที่ J1 รายงาน

---

## 3. สรุปการประชุม agent จริง

รูปแบบ: เป็นการประชุมแบบส่งความเห็นเป็นลายลักษณ์อักษร **ไม่ใช่การคุยสด**
- แต่ละงานของ Codex อ่านไฟล์บทบาทของ agent ในทะเบียนเดิม แล้วตอบในมุมของบทบาทนั้น
- PM เป็นผู้รวบรวมและตรวจซ้ำ
- ไม่ได้สร้าง agent ใหม่

| ฝ่าย (15 ฝ่ายตามคำสั่ง) | บทบาทในทะเบียนที่ใช้ (Codex อ่านไฟล์บทบาทเป็นความรู้ ไม่ได้เรียกเป็น agent แยก ยกเว้น HR) | ผู้รันจริง · โมเดล |
|---|---|---|
| Producer / PM | เซสชันหลัก (producer-pm) | Claude Opus 5.5 · xhigh |
| AI HR | hr-agent-manager | Claude Opus 5.5 · xhigh (subagent) |
| Technical Architecture | tech-architect | Codex J1 + J2 |
| Rendering Engineering | render-engineer | Codex J2 (6.2-astra high) |
| Performance Engineering | performance-profiler | Codex J2 + J4 |
| Security | security-anticheat | Codex J1 + J2 |
| Environment Art | environment-artist, lighting-color-artist, level-designer | Codex J4 |
| VFX | vfx-artist | Codex J3 + J4 |
| UI/UX | ui-ux-designer | Codex J4 |
| Mobile QA | mobile-qa | Codex J4 |
| Animation | rigger-animator | Codex J3 |
| Asset Pipeline | asset-librarian, asset-pipeline, license-legal-checker, concept-prompt-artist | Codex J3 |
| Knowledge Management | doc-keeper (+ producer-pm) | Codex J5 (6.1-sol medium) |
| Game Design | **ไม่ได้เรียกให้ออกแบบ** | เป็นอำนาจของทีม A (ADR-007) ฝั่งทีม B ส่งเฉพาะข้อเท็จจริงและข้อจำกัด |
| Character Art | **ไม่มี agent ตรงตำแหน่ง** | HR ยืนยันว่าเป็นช่องว่างจริง (ข้อ 12) |

**ที่แจ้งตามจริง:**
- ความพยายามรอบแรก J2 แตก subagent Astra ออกไปอีก 4 ตัวจากไฟล์บทบาทเอง
- J2 จบด้วย rc=1 เพราะชนโควตา แต่เขียน `ANSWER.md` ครบ 176 บรรทัด (ครบทุกหัวข้อของบรีฟ) ก่อนชน ส่วน `RESULT.md` ว่าง PM จึงใช้เนื้อหาจาก `ANSWER.md`
- ความพยายามแรกของ J1 ไม่ได้คำตอบ จึงรันใหม่หลังโควตารีเซ็ต

---

## 4. วิเคราะห์ภาพอ้างอิง (Master Visual Reference)

**ที่มาของภาพ:**
- VERIFIED: ภาพไม่ได้แนบมาในแชตของคำสั่ง
- PM พบ 5 ภาพใน `Downloads` ที่บันทึกเมื่อ 2026-12-11 17:59 ขนาด 1672×941
- ชื่อภาพเป็นธีมป่าเวทไฟ เช่น "การต่อสู้เวทมนตร์กลางป่ามหัศจรรย์"
- **เจ้าของยืนยันแล้ว (2026-12-11):** "ใช่ ชุดนั้น" คือ Master Visual Reference ที่ตั้งใจส่ง

### 4.1 สิ่งที่เห็น

ค่าทั้งหมดในหัวข้อนี้ประมาณด้วยสายตา (UNVERIFIED) จาก PM + J4

| ด้าน | ค่าที่เห็น |
|---|---|
| มุมกล้อง | top-down 3/4 มุมก้มราว 35–50° คงทิศเดียวในทุกภาพ |
| ฮีโร่ | สูงราว 17–28% ของความสูงภาพ · สัดส่วน chibi 2.5–3.2 หัว · ภาพเหล่านี้เป็นมุมใกล้ ถ้าเป็นมุมกว้างสำหรับฟาร์ม ตัวละครจะเล็กกว่านี้มาก |
| เส้นและเงา | เส้นขอบเข้ม 2–4 px · ลงสีแบบวาดมือหลายชั้น · เงาที่วาดไว้นุ่ม |
| ชั้นภาพ | มีชั้นหน้าบัง (พุ่ม สะพาน ซุ้ม ต้นสน) จึงต้องมีระบบ occlusion และ y-sort |
| ฉาก | ต้นไม้หลายชนิด, เห็ดยักษ์, ดอกไม้เรืองแสง, หิน, ลำธาร, น้ำตก, สะพานไม้, ซากซุ้มหิน, คริสตัลฟ้าม่วง, ตะเกียง, เต็นท์และกองไฟ |
| แสง | ทั้งกลางวันและกลางคืน (ภาพ 1 และ 4) ตรงกับความต้องการเรื่อง day/night |
| VFX | Meteor Storm + magic circle, Fireball, Flame Slash, Phoenix · ประกอบจาก core, เปลว, glow, ประกาย, เศษหิน, รอยแตกพื้น และวงเวท แยกเป็นชั้นได้ (J4 §1) |
| ความต่อเนื่องระหว่างภาพ | VERIFIED จากการเทียบภาพ: ชุดฮีโร่, อาวุธ และตำแหน่งสะพานกับน้ำตกเปลี่ยนไปทุกภาพ (ลักษณะของภาพ AI) จึงใช้ได้แค่เป็นเป้าอารมณ์และคุณภาพ ใช้เป็น production sheet หรือแผนที่ไม่ได้ |

### 4.2 ข้อขัดที่ต้องให้ทีม A ตัดสินก่อนผลิต [A]

| # | ข้อขัด | หลักฐาน |
|---|---|---|
| C1 | VFX ไฟส้มแดงเต็มทุกภาพ ขัดกับกฎ "#FF7A1A และ #FF3355 สงวนไว้ให้วงเตือน" | `PROJECT_SYNES.md` §2 และ ADR-005 · DES-045 เคยมีข้อยกเว้นไฟแดงของอัลติ ซึ่ง PM ไม่ยกมาใช้เอง ทางเลือกตาม J4 คือไฟเวทโทน lumen/violet + แกนสีงาช้าง หรือคงไฟส้มแต่เปลี่ยนภาษาสีของวงเตือนใหม่ (ถ้าเปลี่ยนกฎสีต้อง [OAR]) |
| C2 | ฮีโร่ในภาพใช้ผ้าพันคอแดงและมีหลายชุด ส่วนประวัติเดิมมีทั้ง Wayfarer ผ้าพันคอ teal, นินจา (ADR-014) และอัศวิน KayKit (ADR-020) | ต้องล็อก hero/class 1 ตัวพร้อม turnaround ก่อนเริ่ม pilot |
| C3 | สไลม์ชมพูหน้ากลมกับมอนเห็ดมีหน้า **คล้ายมอนดังของ Ragnarok** | เป็นความเสี่ยงเรื่องความเป็นต้นฉบับ (ยังไม่ใช่คำตัดสินว่าละเมิด) · J4 เสนอแนวมอนต้นฉบับ 3 ชนิด + หัวหน้า เป็นตัวเลือกให้ทีม A พิจารณา |
| C4 | VFX ในภาพบังมอนและพื้นที่โจมตี (ภาพ 1, 3, 5) | ต้องมีกฎว่าวงเตือนวาดบนสุดเสมอ และจำกัด alpha ของ VFX ที่ทับตัวละคร (ข้อ 9) |
| C5 | ตัวตนโลก Synes เดิมคือ "แสงที่มีเสียง (ลูเมน)" และ palette lumen/violet/blossom/gold/teal แต่ภาพอ้างอิงเน้นไฟ | จะคงตัวตนลูเมนไว้หรือไม่ |
| C6 | ขนาดตัวละคร: ในภาพฮีโร่สูง 17–28% ของจอ แต่มุมกว้างสำหรับฟาร์มที่เสนอจะเหลือราว 14% และจอแนวตั้งต้องเล็กกว่านั้นอีก | ต้องเลือกระยะกล้อง (ข้อ 7) |

### 4.3 มติของทีม A (REBORN-REVIEW-001, 2026-12-11)

รายละเอียดเต็มอยู่ใน `docs/reborn/REVIEW-teamA-REBORN-001.md`

| # | มติ | ส่วนที่ยังต้องให้เจ้าของอนุมัติ |
|---|---|---|
| C1 | คงไฟส้มแดงทอง · เปลี่ยนเป็น **Reserved Visual Language** วงเตือนต่างด้วยรูปทรง เส้นขอบ ลาย จังหวะ และชั้นภาพ · telegraph อยู่บนสุด ไม่ถูก mask หรือ grade · ตรวจทั้งภาพสีและภาพขาวดำ | **OAR 10:** เปลี่ยนกฎสี |
| C2 | RB-HERO-001 "Ignis Wayfarer" Flame Mage chibi 3 หัว · 4 ทิศก่อน · เทียบ Pipeline A กับ C · KayKit Mage ใช้เป็นตัวอย่างทางเทคนิคเท่านั้น | turnaround ยังค้างที่ทีม A |
| C3 | RB-M01 Lumen Seed · RB-M02 Thorn Knot · RB-M03 Mossback · RB-E01 Lumen Warden (หัวหน้า 1 + ลูกน้อง 2) · ห้ามคัดลอก Ragnarok | – |
| C4 | Layer 0–6 · alpha 0.25 เป็นค่าเริ่ม · วงเตือนไม่หายแม้แต่เฟรมเดียว · ทดสอบ Fire Bolt + Meteor Storm ก่อน | – |
| C5 | คงเอกลักษณ์ Lumen · ไฟเป็นแค่ธาตุหนึ่ง (Fire/Ice/Lightning/Nature/Shadow/Holy) | – |
| C6 | q 0.65 / v 0.76, fixed, Wide 1.0× / Close 1.5×, foot anchor, danger-fit, portrait adaptive · ห้ามเปลี่ยนพิกัด sim หรือ hitbox | – |

---

## 5. Legacy Recovery Matrix

### 5.1 ตารางจำแนก

ฉบับเต็มพร้อมไฟล์และเหตุผลอยู่ใน J1 §2 · ตัวเลข T/D = จำนวนไฟล์ที่ผูกกับ Three / DOM (VERIFIED) · class เป็น PROPOSED

| ระบบ | Class | T/D | หมายเหตุสั้น |
|---|---|---|---|
| Gameplay logic, Combat, Deterministic sim | **REUSE** | 0/0 | อยู่ใน `shared/sim`, `shared/data` · ห้ามบีบแกน z ใน sim เพื่อทำมุม 3/4 ให้แปลงที่ชั้นภาพแทน |
| Monster AI, Boss AI | **REUSE** | 0/0 | aggro, respawn, หัวหน้าฝูง, phase และท่าเตือน อยู่ใน sim |
| Server | ADAPT | 0/0 | replay ตอนจบรอบ + journal + HMAC · **ยังไม่มี** realtime world, บัญชีผู้เล่น หรือ party |
| Security | ADAPT (L) | 0/0 | ตรวจ log, ตรวจเวลาที่ใช้, กันจ่ายซ้ำ · token ยังเป็นแบบไม่ระบุตัวตน |
| Inventory, Equipment, Loot | ADAPT | 0/0–1 | มีกระเป๋า 24 ช่อง ซ้อนได้ 99, ตีบวก +6, rarity · อาวุธยังเป็นช่องเดียวต่ออาชีพ |
| Class, Skill | ADAPT | 0/0 | มี 6 อาชีพ, สกิล 3 + อัลติ + Auto · **ยังไม่มี** Base/Job Level, การเปลี่ยนอาชีพ, skill tree หรือ passive |
| Offline vault / economy | ADAPT | 0/1 | ห้ามนำของจากโหมดออฟไลน์ขึ้นไปใช้ออนไลน์ |
| Audio | ADAPT | 0/9 | ระบบเสียงที่ขับด้วย event ไม่ผูก Three |
| UI/HUD | ADAPT | 2/19 | HUD เป็น DOM ใช้ต่อได้ แต่ `hudSkin3` และ `hudPortrait` ใช้ WebGL |
| Mobile controls | ADAPT | 0/3 | ต้องเปลี่ยนจากหมุนตาม yaw กล้องเป็นการแปลงกลับจากพิกัดจอ |
| Stage/warp/maps | ADAPT (L) | 4/4 | walkable, spawn และ gate ใช้ต่อได้ ส่วนภาพ, nav และ depth ต้องทำใหม่ |
| Camera | **REBUILD** | 1/2 | ต้องเปลี่ยนเป็น projection 2D |
| VFX | **REBUILD** | 18/10 | เก็บไว้แค่จังหวะ event และ spec |
| Animation | ADAPT (L) | 4/0 | `animPlan` ที่อิง tick ใช้ต่อได้ ส่วนตัวเล่นต้องทำใหม่ |
| Asset library | ADAPT | 5/1 | loader ปัจจุบันเป็น GLB ดูข้อ 8 |
| Test suite | ADAPT | 20/6 | ชุดเทสต์ sim/server/golden ใช้ต่อได้ |
| Build system | ADAPT | 0/0 | ยังเป็น package เดียว ไม่มี workspace และไม่มี GitHub Actions |
| Dev/QA tools | ADAPT | 1/115 | บอท, replay และ golden ใช้ต่อได้ ส่วนตัววัดภาพต้องทำใหม่ |
| ด่าน 3D เดิม, เมือง, Seyrin 3D | **ARCHIVE** | – | เก็บไว้เทียบ ไม่ลบ |

### 5.2 แผนสำรองงานก่อนแยก generation

ทุกข้อเป็น PROPOSED และต้อง [OAR]

1. หยุดงานเขียนชั่วคราว แล้วบันทึก refs และ status ของทุก worktree ณ เวลาเดียวกัน
2. ทำ backup ref ให้ detached HEAD (`d5736e9` และตัวอื่น) และ stash โดยไม่ pop หรือ drop
3. ทำ `git bundle --all` พร้อม checksum ไปเก็บนอก repo (bundle ไม่รวมไฟล์ที่ยังไม่ commit ต้องสำเนา worktree ที่มีงานค้างแยกต่างหาก)
4. ทำ annotated tag `gen1-2026-12-11` ที่ `2f13e86` พร้อม manifest ของ lane
5. ตรวจ secret, license และข้อมูลส่วนตัวก่อน แล้วค่อย push lane ที่อยู่ในเครื่องอย่างเดียว ยกเว้นงานเมืองที่มีคำสั่งห้าม push
6. สำรอง asset ที่ถูก ignore, vault และ key ไปไว้ในที่ส่วนตัวอีกอุปกรณ์หนึ่ง

**เกณฑ์ว่าสำรองเสร็จ (ต้องครบก่อนออกจาก R0):**
- มี manifest ของ refs ทุกตัว (รวม detached) และของ stash
- มีสำเนาสภาพบนดิสก์และ index ของทุก worktree ที่ค้าง รวมไฟล์ untracked และไฟล์ ignored ที่เป็นผลงาน
  - J1 พบว่า detached worktree หนึ่งชุดมีไฟล์ tracked ที่ถูกลบอยู่ 762 ไฟล์ ต้องเก็บสภาพนี้ไว้ตามจริงด้วย
- **ทดลอง restore ในที่แยกได้สำเร็จ**: เปิด bundle ได้และ checksum ตรงอย่างเดียวยังไม่พอ
- vault, journal และ key อยู่ในที่ส่วนตัว ไม่ขึ้น public repo

### 5.3 แยกพื้นที่ REBORN (PROPOSED)

- **แนะนำทาง (a):** โฟลเดอร์ `reborn/` (entry + renderer ใหม่) บน branch `reborn/main` ใน repo เดิม
  - import `shared/` และ `server/` เดิมโดยไม่คัดลอก
  - output แยกเป็น `dist-reborn` ไม่ deploy ทับ `/seyrin/`
  - ruleset ใหม่ใช้เวอร์ชันใหม่ เพื่อไม่ให้ replay เก่าพัง
- **ทางเลือกอื่น:**
  - (b) branch ใหม่อย่างเดียว: เกิด drift ระยะยาว
  - (c) repo ใหม่: ต้องทำ package หรือ submodule และต้อง [OAR] ด้วย

---

## 6. Engine Comparison

ฉบับเต็มอยู่ใน J2 · รุ่นที่ตรวจจากหน้า release ทางการเมื่อ 2026-12-11 (VERIFIED):
- Three r187 (ใช้อยู่แล้ว)
- Phaser 4.3.0
- PixiJS 8.23.0
- ทั้งสามเป็น MIT

คะแนนเป็น PROPOSED และ NOT TESTED (5 = เหมาะกับงานนี้มาก)

| เกณฑ์ | A Three 2D | B Phaser | C PixiJS | D Hybrid |
|---|---|---|---|---|
| ใช้โค้ดเดิม | 5 | 3 | 4 | 5 |
| มือถือ | 4 | 4 | 4 | 2 |
| หน่วยความจำ | 4 | 3 | 4 | 2 |
| Texture / KTX2 / Basis | 4 | 3 | 5 | 4 |
| Sprite batching | 3 | 5 | 5 | 3 |
| Tilemap (Tiled/LDtk) | 2 | 5 | 3 | 2 |
| Y-sort / occluder fade | 3 | 4 | 4 | 2 |
| แสง 2D / กลางคืน | 4 | 5 | 3 | 4 |
| Particles / additive | 4 | 5 | 5 | 5 |
| ความซับซ้อน / ดูแลระยะยาว | 3/3 | 3/3 | 4/4 | 2/2 |
| Multiplayer / server authority | 5 | 4 | 5 | 5 |
| ขนาด bundle | 4 | 2 | 4 | 3 |
| Animation (sprite/flipbook) | ต้องเขียนตัวเล่นเอง · Mixer เดิมใช้กับสาย C/D | มีระบบ animation ในตัว | AnimatedSprite + spritesheet JSON | เล่นได้ทั้ง sprite และ skinned mesh แต่ต้องดูแลสองแบบ |
| Browser / iOS | 4 | 4 | 4 | 3 |
| การนำอาร์ตเข้าเกม | 3 | 5 | 4 | 2 |
| ต้นทุนผลิตอาร์ต | 3 | 4 | 4 | 2 |

ข้อจำกัดเรื่อง browser/iOS:
- Safari รองรับ WebGL2 ตั้งแต่ Safari 15 และรองรับ WebGPU ตั้งแต่ Safari 26.0 (VERIFIED จากเอกสาร WebKit)
- การรองรับ API ไม่ได้ยืนยันว่าจะได้ FPS เท่าไร หรือ texture format ใดใช้ได้จริงบนเครื่องจริง (NOT TESTED)

**ลำดับที่เสนอ:**

| อันดับ | ทางเลือก | เงื่อนไขที่จะทำให้ลำดับเปลี่ยน |
|---|---|---|
| **1** | **C PixiJS** | ตกลงมาถ้า Low บน iPhone หรือ Android ไม่ผ่านเกณฑ์เพราะต้นทุนการ sort, alpha หรือ shader แสง ให้เทียบกับ A ด้วยอาร์ตและ replay ชุดเดียวกัน |
| 2 | A Three 2D (ตัวเทียบ) | เลื่อนเป็นอันดับ 1 ถ้าผ่าน gate ทั้งสองพร้อม C แต่ใช้วันพัฒนาน้อยกว่า และทั้ง cold load size กับ p95 frame time บนมือถือไม่เกิน 110% ของ C |
| 3 | B Phaser | เลื่อนขึ้นเหนือ A และ C ถ้าเวลาทำแผนที่และตรวจอาร์ตชิ้นที่สองลดลง ≥25% โดยผ่าน gate ทันเวลาและผล replay ตรงกันทุกจุด |
| สำรอง | D Hybrid | กลับเข้ารอบเมื่อทีม A แสดงด้วยภาพเทียบได้ว่า VFX ชิ้นสำคัญต้องเป็น mesh จริง และทั้งรุ่นเปิดและปิด mesh ผ่านงบมือถือ 30 นาที |

การเลือกเอนจินขั้นสุดท้ายเป็นของทีม A และเจ้าของ **หลังได้ผล spike** [A]+[OAR] ซึ่งเป็นคนละเรื่องกับการอนุมัติให้ติดตั้งแพ็กเกจเพื่อทำ spike

แพ็กเกจที่ต้อง [OAR] ก่อน spike: `pixi.js@8.23.0` (และ `phaser@4.3.0` เฉพาะเมื่อเข้าเงื่อนไข)

---

## 7. Recommended Architecture (PROPOSED)

- **ชั้นตรรกะ:** `shared/` คงเดิม (REUSE) · `server/` เป็น ADAPT โดยคง replay และการตัดสินรางวัลไว้ แล้วเพิ่มส่วนที่ยังไม่มีภายหลัง
  - client มี RAF และ tick ชุดเดียว
  - หลัง step จะสร้าง view แบบอ่านอย่างเดียวส่งให้ renderer
  - renderer ห้ามเขียนกลับเข้า sim
- **ขอบเขต adapter:** `loadZone(manifest)`, `applyTick(prev,curr,events)`, `draw(alpha,dt,camera)`, `project / groundAt / actorRect`, `resize`, `setQuality`, `stats`, `dispose`
  - Pixi และ Three รับข้อมูลชุดเดียวกัน จึงเทียบกันได้ตรง ๆ
- **ชั้นภาพ (หลังไปหน้า):** ground → decal/เงา → actor + prop (y-sort ตาม foot) → canopy/ซุ้ม (จางเมื่อบังผู้เล่น) → VFX → **telegraph บนสุดเสมอ** (ไม่ผ่าน grade หรือ mask) → HUD (DOM + warning echo)
- **Projection 3/4:** `sx = ox + k(x−cx)`, `sy = oy + k[q(z−cz) − v·h]`
  - ค่าเริ่มทดลอง q=0.65, v=0.76
  - กล้องกว้าง 1.0× (k≈40 px/ม.) และกล้องใกล้ 1.5×
  - การแตะจอแปลงกลับด้วยสูตรเดียวกัน
  - ค่ากล้องเป็นเรื่องที่ [A] ตัดสิน
- **Multiplayer ในอนาคต:** server เดิน tick และส่ง snapshot ส่วน client interpolate · ความเสียหาย, loot และรางวัลอยู่ที่ server เท่านั้น

---

## 8. Asset Recovery Inventory

ฉบับเต็มอยู่ใน J3 §2–4 (VERIFIED: นับจากไฟล์จริง)

| หมวด | สิ่งที่มี | ความเหมาะกับ 2D (PROPOSED) |
|---|---|---|
| Characters | KayKit 6 ตัว (CC0) + Hero001 นินจา (สิทธิ์ raw ยังไม่ครบ) | ADAPT (ใช้ rig/ท่าเป็นฐานสาย C) · Hero001 UNVERIFIED สำหรับแจก sprite |
| Monsters / Bosses | monlib Quaternius 16 ตัว, Skeleton 4, โกเลม/เยติด่าน 2 (เจ้าของสร้าง), ปู v03/v04 (v04 มี 10 clip) | ADAPT ด้านท่า · license ของ monlib ยังต้องตรวจชุดให้ตรง · ปู: อนุมัติท่าแล้ว แต่สิทธิ์ไฟล์ raw สำหรับแจกใหม่ยัง UNVERIFIED |
| Textures | `public/assets/textures/` ว่าง · texture ฝังอยู่ใน GLB/glTF และ ZIP · Kenney particle PNG 193 ไฟล์ใน ZIP | สิทธิ์ผูกกับแพ็กต้นทาง (Kenney CC0, ที่เหลือตามแต่ละแพ็ก) · texture ผิวแข็งแบบ low-poly ต้องวาดใหม่ (REBUILD) |
| Environment / Vegetation | `forest_v1` 45 GLB (CC0), synes_kit procedural, nature ZIP ขนาดใหญ่ | ADAPT ด้านโครงและการจัดวาง · ภาพลงสีต้องทำใหม่ (REBUILD) |
| Buildings / City | ชิ้นอาคารใน synes_kit + เมือง 2 โฟลเดอร์ โฟลเดอร์ละ 5 GLB (ยังไม่ได้ตรวจว่าซ้ำกันหรือไม่ และโฟลเดอร์แรกไม่มี provenance) | ARCHIVE จนกว่า Golden Scene จะผ่าน |
| Animations / Rigs | KayKit 110 + Medium 139 clip, UAL 46 clip, ปู 10 clip | ADAPT สำหรับสาย C · ไม่มี Victory หรือ Dodge ครบทุกตัว |
| VFX | Kenney Particle (CC0), Elemental LITE (custom license), PVFX Foundry 1.2 (253 effects · CC0 ครอบคลุมเฉพาะ sprite sheet ที่เรนเดอร์แล้วและ metadata ไม่รวม toolkit หรือ source · เป็น **pixel art**), Runan 3 effects (custom), Vefects (Godot) | PVFX มี fireball, meteor-strike, fire-tornado, phoenix-burst, chain-lightning, blizzard, magic-circle ใช้เป็นต้นแบบจังหวะได้ทันที · **Vefects: BLOCKED** ห้ามขึ้น public repo ตาม EULA · Elemental/Runan ห้ามแจกไฟล์ดิบใน public repo |
| Audio | Kenney/HydroGene/400 Sounds (CC0), Ovani (private เท่านั้น) | REUSE · 96 Extra SFX และ Ovani: BLOCKED สำหรับ public |
| UI / Skill icons | HUD-02, ไอคอน 66 WebP (หลายรุ่น) | ADAPT/REUSE รุ่นที่อนุมัติแล้ว |
| Concept art | ภาพอ้างอิง 5 ภาพ + `reference/` 180 ไฟล์ | ใช้เป็นภาพอ้างอิงส่วนตัวเท่านั้น ห้ามใช้เป็น map หรือ sprite |

---

## 9. Sprite / Animation / Tilemap / VFX Pipeline (PROPOSED)

### 9.1 เปรียบเทียบสายผลิตตัวละคร (J3 §7)

ตัวเลขชั่วโมงเป็นช่วงที่ใช้วางแผน ยังไม่ได้วัด

| | A: AI 2D ทีละเฟรม | B: 2D skeletal | C: 3D → Blender pre-render |
|---|---|---|---|
| ใกล้ภาพวาด | สูงที่สุด | ดีในท่าหลัก | เสี่ยงดูเป็น 3D/low-poly |
| ความสม่ำเสมอ | เสี่ยงหน้าหรือชุดเพี้ยนทีละเฟรม | ดี | ดีที่สุด (geometry คงที่) |
| ชั่วโมงต่อตัว | 24–60 ชม. | 16–40 ชม. (+ setup 8–20) | 12–36 ชม. (+ setup 8–16) |
| เครื่องมือ | ใช้สิทธิ์ที่มีอยู่ | Spine ต้องเสียเงิน (Essential US$69 / Pro US$379 ณ วันตรวจ) [OAR] · DragonBones runtime เป็น MIT | ใช้ Blender ที่มี แต่ **BLOCKED** จนเครื่องเสถียร |

**4 ทิศ เทียบ 8 ทิศ:**
- ตัวละคร 1 ตัวที่มี 10 ท่า และ 84 เฟรมต่อทิศ:
  - ภาพขนาด 128²: 4 ทิศใช้ atlas 2048² 2 หน้า = 32 MiB · 8 ทิศใช้ 3 หน้า = 48 MiB
  - ภาพขนาด 256²: 4 ทิศใช้ 7 หน้า = 112 MiB
- **เสนอให้เริ่มที่ 4 ทิศ** แล้วทดลองแนวทแยงเฉพาะท่าวิ่งและร่ายใน 1 ทิศ [A]

**ขั้นตอนผลิตแอนิเมชัน (ใช้ร่วมทุกสาย, PROPOSED):**
1. ได้คลิปหรือภาพวาดต้นทาง
2. กำหนด frame duration, pivot ที่เท้า และ marker (เท้าแตะพื้น, จังหวะโดน, จังหวะปล่อยเวท) ให้ตรงกับ tick ของ sim โดยคลาดได้ไม่เกิน 1 tick
3. pack เป็น atlas + manifest JSON
4. ตรวจการเล่นภาพที่กล้องทั้งสองระยะ

ท่าที่มีอยู่ในโมเดลเดิม (J3 §5):
- KayKit มี idle, walk, run, attack, cast, hit และ death
- **Dodge และ Victory ยังไม่ครบทุกตัว**
- Pilot จะทำ 4 ท่า (Idle, Run, Attack, Cast) ส่วนท่าที่เหลือจนครบ 10 ท่าทำหลังทีม A เลือกสายผลิต

**Pilot (J3 §9):**
- ตัวละคร: J3 เสนอนักเวท (KayKit Mage + staff, CC0) เป็น**ตัวอย่างสำหรับสาย C** ส่วนฮีโร่จริงรอทีม A ล็อก C2 [A]
- Gate 0: ทีม A ล็อก turnaround 4 ทิศ, palette และสัดส่วน
- Gate 1: แต่ละสายทำ idle 4 ท่า แล้วเทียบกับภาพอ้างอิง (สาย A ใช้ภาพ ≤ 6 ครั้ง)
- Gate 2: Idle/Run/Attack/Cast 152 เฟรมต่อสาย
- ทุก gate ยัง NOT TESTED

### 9.2 Tilemap (J4 §3)

| ทางเลือก | สถานะ |
|---|---|
| Tiled (editor เป็น GPL แต่ไฟล์ output เป็นของเรา) | แนะนำเป็นเครื่องมือหลัก |
| LDtk (MIT) | ทางเลือก |
| JSON ของเราเอง | ใช้เริ่ม spike ได้ |

- การติดตั้ง editor ทุกตัวต้อง [OAR]
- ส่งออกเป็น `scene.json` + `collision.json` + atlas JSON
- collision ใช้ข้อมูลชุดเดียวกับ server (`LevelDef`: วงกลมและแคปซูล) ห้ามสร้าง collider จาก alpha ของภาพ

### 9.3 VFX (J4 §4)

- **ลำดับชั้น:** ground decal → cast → projectile → hit → fade
- **blend:** ตัว effect ใช้ normal blend ส่วน additive ใช้เฉพาะ halo และประกายเล็ก ๆ ที่ทีม A อนุญาต ไม่มี bloom และไม่มีแสงวาบเต็มจอ
- **งบรวมต่อระดับคุณภาพ (L/M/H):**
  - particle 64 / 128 / 192
  - พื้นที่ VFX ≤ 0.7 / 1.1 / 1.5 เท่าของจอ
  - งบอัลติ Meteor ต่อครั้ง ≤ 0.35 / 0.55 / 0.80 เท่าของจอ
- **กฎ alpha (ค่าตั้งต้นที่ J4 เสนอ ยังไม่ใช่กฎที่ผ่านแล้ว [A]):** alpha รวมของชั้นตกแต่งที่ทับตัวละครต้อง ≤ 0.25
  - ห้ามวาง VFX ทับหัว เท้า และอาวุธในช่วง windup
- **วงเตือน:** วาดเป็นชั้นสุดท้าย และไม่ถูก mask
- **เครื่องมือตรวจสีสงวน:** เทียบภาพที่ tick เดียวกันแบบเปิดและปิด FX

---

## 10. Mobile Performance Strategy (PROPOSED, NOT TESTED)

| Tier | FPS / DPR | Atlas สูงสุด | texture + target peak | draw calls ปกติ / peak |
|---|---|---|---|---|
| Low (มือถือ) | 30 / 1.0 | 1024² (ฮีโร่ใช้ 2048² ได้) | **96 MiB** | ≤45 / 70 |
| Medium | 30 มือถือ, 60 PC / 1.5 | 2048² | 160 MiB | ≤65 / 100 |
| High | 60 / 2.0 | 2048² | 256 MiB | ≤90 / 140 |

**การรับมือความร้อน:**
- ถ้า p95 เกิน 34 ms ต่อเนื่อง 10 วินาที ให้ลดลำดับนี้: FX ตกแต่ง → DPR → บรรยากาศ
- **ห้ามลด** sim 30 Hz, วงเตือน หรือมอนฝั่งกติกา

**Protocol 30 นาทีต่อเครื่อง:** แยกทดสอบ PC จริง, iPhone จริง และ Android จริง

| นาที | สิ่งที่ทำ |
|---|---|
| 0–5 | เดินเส้นทางคงที่ |
| 5–10 | สู้กับมอน 15 ตัวพร้อมอัลติ |
| 10–15 | stress มอน 8 → 16 → 32 และ VFX 1 → 3 → 6 |
| 15–25 | ภาระหนักต่อเนื่อง |
| 25–30 | ข้ามเขตและ restart 5 รอบ |

ค่าที่เก็บ: FPS, p50/p95/p99, spike, memory, texture, draw call, เวลาโหลด, การรั่ว, ความร้อน, จำนวนมอนและ VFX สูงสุด

**ตาราง 30 นาทีข้างบนเป็นรอบสำรวจเท่านั้น ใช้รับรองผลไม่ได้:**
- จำนวนมอนหรือ VFX ที่ทนได้ 60 วินาทีถือเป็นเพดานระยะสั้นเท่านั้น
- ก่อนรับ Performance Gate ต้องมี**รอบยืนยัน 30 นาทีแยกกันทุกเครื่อง, ทุกเอนจิน และทุก tier ที่จะรับรอง** โดย tier คงที่ ไม่ใช้ adaptive
  - เล่นวนเส้นทางเดิมที่ baseline ศัตรูอย่างน้อย 15 ตัว และ VFX หลัก 3 ชุดพร้อมกันซึ่งรวมอัลติ 1 ชุด
  - ถ้าจะประกาศจำนวนสูงสุด ต้องยืนยันที่จำนวนนั้นอีกรอบ
- วัด cold load 3 ครั้งจนถึงจุดที่กดเล่นได้ บนเครือข่ายที่กำหนด (เสนอ 10 Mbit/s, RTT 80 ms)
- ผลจาก placeholder ใช้ได้เฉพาะ spike ส่วน Visual Gate และ Performance Gate ต้องใช้ asset จริงที่อนุมัติแล้ว
- งานวัดหนักทุกงานต้องผ่าน heavylock ทีละงาน

**Performance Gate:**

| เครื่อง | FPS เฉลี่ยทุก 60 วินาที | p95 | p99 |
|---|---|---|---|
| PC | ≥ 59 | ≤ 17 ms | ≤ 33.4 ms |
| มือถือ | ≥ 29.5 | ≤ 34 ms | ≤ 66.7 ms |

- ต้องไม่มี stall เกิน 100 ms ซ้ำ
- cold start ≤ 5 วินาที
- restart แล้ว resource กลับฐาน
- **สถานะตอนนี้:** PC / iPhone / Android = **NOT TESTED** และงานวัดหนักเป็น **BLOCKED** จนเครื่องหายร้อนและเจ้าของอนุมัติ

---

## 11. Art Bible และ Master GDD: โครงที่เสนอ

ตามกฎข้อ 0 / ADR-007 ทีม B ไม่ออกแบบเอง ส่วนนี้จึงเป็น **โครง + ความต้องการของเจ้าของ + ข้อจำกัดเทคนิค** ให้ทีม A เติม

**Art Bible v1 (ให้ทีม A เขียน):**

| หัวข้อ | สิ่งที่มีอยู่แล้ว |
|---|---|
| 1. Pillars | คำสั่งเจ้าของ: Living Illustrated Fantasy, วาดมือ, 3/4, chibi, เส้นสะอาด, เงานุ่ม, หลายชั้น, สีสด, ไม่ใช่ low-poly และไม่ใช่ pixel art |
| 2. Palette | palette เดิม + กติกาสีสงวน + คำตอบ C1/C5 · J4 เสนอค่าตั้งต้นไว้ใน §2 เป็นตัวเลือก |
| 3. สัดส่วนตัวละคร และ turnaround 4 ทิศของ hero pilot | ภาพอ้างอิงประมาณ 2.5–3.2 หัว · รอ C2 |
| 4. กล้องสองระยะและขนาดบนจอ | ข้อ 7 · รอ C6 |
| 5. ภาษารูปทรงของมอนแบบต้นฉบับ | รอ C3 |
| 6. ชุดโมดูลฉาก | J4 §2 ระบุชนิดและจำนวนให้เลือก |
| 7. กฎ VFX | ข้อ 9.3 |
| 8. เส้นขอบ, เงา, แสงกลางวัน/กลางคืน | ภาพอ้างอิงมีเส้นเข้ม 2–4 px · เรื่อง Dynamic Shadows: J4 เสนอให้ใช้เงาฉากที่วาดไว้ (alpha ≤ 0.22) ร่วมกับเงาสัมผัสที่ตามเท้าตัวละคร (≤ 0.25) และยังไม่ใช้ shadow map แบบ dynamic · ทีม A ต้องตัดสินว่าพอต่อเป้าหมายหรือไม่ โดยดูจากภาพเคลื่อนไหวทั้งกลางวันและกลางคืน |
| 9. ไฟล์และการตั้งชื่อ | `ประเภท_ชื่อ_vNN`, provenance, atlas, pivot |

**Master GDD (ให้ทีม A ออกแบบ):** backlog ของเจ้าของเทียบกับระบบที่มีอยู่ (VERIFIED จาก J1)

| สถานะในโค้ด | รายการ |
|---|---|
| มีแล้วใช้ต่อได้ | Auto attack/skill, manual dodge, manual ultimate, monster AI, elite/หัวหน้าฝูง, boss, loot/rarity, inventory, ตีบวก, 6 อาชีพ, ร้านค้า/Lv1–5 แบบออฟไลน์ |
| ต้องต่อยอด | equipment หลายช่อง, monster database, element, day/night (ฝั่งภาพ), NPC, world map, คำแนะนำเลเวลของแผนที่ |
| ยังไม่มี | Base/Job Level, เปลี่ยนอาชีพ, skill tree/passive/evolution, เควสต์หลัก/รายวัน, world boss, **dungeon boss (แยกจาก AI บอสเดิมและจาก world boss)**, party/multiplayer realtime |

ลำดับ slice (PROPOSED): สร้างเฉพาะสิ่งที่ Golden Scene ใช้ก่อน ห้ามสร้างระบบ MMO ทั้งหมดล่วงหน้า (`PROJECT_SYNES` §1)

---

## 12. Golden Scene Plan + Updated Agent Allocation

### 12.1 Lumen Forest

แผนจาก J4 §2 · ทุกค่าเป็น PROPOSED และ [A]

- **แผนที่:** 48×40 ม. ใช้ art grid 0.5 ม. แบ่งเป็น 30 chunk
  - **เริ่มที่มุมตัวอย่าง 16×16 ม. ก่อน** แล้วค่อยขยาย
- **เส้นทาง:** ค่าย/NPC → ทางเห็ด → สะพาน → ลานต่อสู้ → ซุ้มของหัวหน้าฝูง → สวนผลึก → กลับค่าย
- **ชุดโมดูล:** พื้น 12 แบบ, รอยต่อ 48, decal 16, ต้นไม้ 3 ชนิด × 3 รูปทรง, พุ่มและหญ้า 6/8, ดอกไม้และเห็ด 6/6, หินและหน้าผา 8/12, ชุดแม่น้ำ/น้ำตก/สะพาน, ซากโบราณ 8, คริสตัลและตะเกียง 4/3, ของในค่าย 12
- **ตัวละครในฉาก:** hero 1, NPC 1, มอนแบบต้นฉบับ 3 ชนิด, หัวหน้าฝูง 1 พร้อมลูกน้อง 2 · รวมศัตรูไม่เกิน 15 ตัว
- **สกิล:** basic + 1 อัลติ (เสนอ Meteor Storm)
- **HUD:** ปรับจาก HUD-02/DES-002
- **collision และ nav:** ใช้ `LevelDef` + ruleset/mapHash ใหม่ ไม่สร้าง boss แฝง
- **gate ที่ต้องผ่านก่อนขยาย:**
  - Visual Gate: ภาพจากเกมเทียบภาพอ้างอิง ทั้งกล้องกว้าง/ใกล้, กลางวัน/กลางคืน และจอสองแนว
  - Occlusion: ต้องไม่มีเฟรมที่วงเตือนหายเลย
  - Performance Gate: ตามข้อ 10
  - ห้ามทำเมืองหรือด่านใหม่จนกว่าทั้งสอง gate จะผ่าน
- **มติทีม A:** รับแผน 48×40 ม. ในเชิงแนวทาง แต่ **Phase แรกเป็น sample 16×16 ม. เท่านั้น**
  - Phase แรกครอบคลุม: hero 1, modular kit เล็ก, depth sorting, occlusion, navigation, basic combat, Fire VFX, กล้อง และ Mobile HUD
  - ขยายเป็น 48×40 ม. หลังผ่านการตรวจต้นแบบ
  - ห้ามเพิ่มเมือง, คลาสใหม่ หรือระบบ MMORPG ทั้งหมดก่อนผ่าน Gate

### 12.2 Agent Allocation

ข้อเสนอจาก AI HR ที่ PM ตรวจแล้ว · **โมเดล Claude Opus ทุกบทบาทใช้ xhigh** ตามที่เจ้าของแก้วันนี้

| งาน | ผู้รับ · โมเดล |
|---|---|
| PM, HR, ตรวจรับ, ประสานทีม A | Claude Opus 5.5 · xhigh |
| สถาปัตยกรรม / review ข้ามผู้ผลิต | Codex gpt-6.2-astra · high (เฉพาะงานยาก) |
| วิเคราะห์โค้ด, ผลิต asset, technical art, pipeline | Codex gpt-6.1-sol · high |
| inventory, เอกสาร, เตรียม QA | Codex gpt-6.1-sol · medium |
| เขียนโค้ดตามดีไซน์, นำ asset เข้าเกม | Claude Sonnet 5.5 · **xhigh** (นโยบายเจ้าของ 2026-12-10: Claude ทุกสายใช้ xhigh และห้ามสูงกว่า Opus xhigh ไม่มี Fable ไม่มี max) |
| QA อิสระ | agent คนละตัวกับผู้ผลิต เช่น ใช้ Codex ตรวจรายงานของ Claude และใช้ Claude asset-inspector ตรวจงานของ Codex |

**สัดส่วนชั่วคราว:**
- Codex 75% / Claude 25% จนถึงรีเซ็ตของ Claude วันที่ 2026-12-14 08:00
- รอบนี้วัดจากขนาดงานได้ประมาณ Codex 75–80% (เป็นการประเมิน)

**ช่องว่าง:**
- **Character Art 2D:** HR เสนอ agent ใหม่ `character-sprite-artist` [OAR] โดยสร้างก็ต่อเมื่อ pilot เลือกสาย A หรือ B ถ้าเลือกสาย C ให้ขยายหน้าที่ rigger-animator และ asset-pipeline แทน
- **ข้อเสนออื่นของ HR (ทั้งหมด [OAR] ทำหลังเลือกเอนจินและ pipeline):**
  - ปรับท้ายไฟล์ร่วม 33 ไฟล์จาก Blender/3D เป็น 2D
  - ทำสำเนา Codex ให้ art-director, asset-inspector, build-qa-infra และ game-designer
  - รวม project-synes เข้ากับ producer-pm

**ทะเบียน agent ไม่ตรงกับไฟล์จริง (VERIFIED):**
- audio-designer และ level-designer ทะเบียนเขียนว่า Opus แต่ไฟล์เป็น Sonnet
- art-director และ build-qa-infra ยังไม่อยู่ในทะเบียน
- ยังมีแถว Fable ค้างอยู่ ซึ่งขัดกับกฎห้ามใช้โมเดลสูงกว่า Opus xhigh

---

## 13. Knowledge Migration + Roadmap + Risks + Quota

### 13.1 Knowledge (J5)

- **โครง:** เสนอ `docs/reborn/` 14 ไฟล์ ได้แก่ Constitution, Master GDD, Art Bible, TDD, Agent Registry, Master Roadmap, Decision Log, Asset Registry, Knowledge Base, Current Status, Task Registry, QA Standards, Handoff, Lessons Learned
  - เพิ่ม `README.md` เป็นหน้ารวมลิงก์
  - ใช้ลิงก์ไปเอกสารเดิม **ไม่คัดลอกและไม่เขียนทับประวัติ**
- **ลำดับ ADR:** เสนอต่อเลขจาก ADR-030 พร้อมป้าย `Generation: REBORN` [OAR]
- **กฎ 2 ข้อที่ต้องแก้ตามทิศใหม่ [OAR]:**
  - `CLAUDE.md` และ `AGENTS.md` ให้ชี้ไปที่ Constitution ชุดเดียว
  - `PROJECT_SYNES` §1 ที่ยังเขียนว่า "3D"
- **เอกสารที่ล้าสมัยแล้ว:**
  - ADR-003 เรื่องห้ามใช้ texture และเสียงสังเคราะห์ล้วน ถูกแก้ไปแล้ว
  - ADR-004 เรื่องยังไม่มี remote
  - ADR-007 ที่ยังเรียกทีม A ว่า "GPT Codex"
  - Tool Registry ที่ยังเขียนเรื่อง Blender headless
- **บทเรียน:** 15 ข้ออยู่ใน J5 §4 เช่น QA หนักเกินไปจนกินรอบผลิต, เอกสารมากไม่ได้แปลว่าเกมดี, ไฟดับทำไฟล์เป็นศูนย์, QA ผิด build, SwiftShader ไม่ใช่มือถือจริง, การจัดการโควตา Codex

### 13.2 Master Roadmap (PROPOSED)

ห้ามข้าม gate

| เฟส | งาน | ออกจากเฟสเมื่อ |
|---|---|---|
| R0 ตอนนี้ | สำรองงาน (5.2) และทีม A ตอบ C1–C6 | เจ้าของอนุมัติสำรองงาน และทีม A ตอบครบ |
| R1 รากฐาน | Constitution / Art Bible v1 / turnaround, โครง `reborn/`, ข้อกำหนด adapter และ schema แผนที่ | ทีม A รับ Art Bible และเจ้าของอนุมัติกฎใหม่ |
| R2 Spike | Pixi เทียบ Three บนมุม 16×16 ม., pilot ตัวละครสาย A เทียบ C (Gate 1) | ผล spike บน PC + iPhone + Android และทีม A เลือกสาย |
| R3 Golden Scene | ทำแผนที่ 48×40 ม., มอน 3 ชนิด + หัวหน้า + NPC, สกิล + อัลติ, HUD | ฉากเล่นจบได้ และ replay ตรงกับ server |
| R4 Gates | Visual Gate โดยทีม A และ Performance Gate 30 นาทีต่อเครื่อง | ผ่านทั้งสอง gate |
| R5 ขยาย | Base/Job, อาชีพ, ไอเทม, เควสต์, เมือง และ party ตามลำดับที่ทีม A กำหนด | – |

### 13.3 Risks and Blockers

| # | ความเสี่ยงหรือสิ่งที่ติด | สถานะ |
|---|---|---|
| 1 | เครื่องร้อนและไฟดับ (16:01 วันนี้) | **BLOCKED:** Blender pre-render, benchmark และ QA หนัก |
| 2 | งานที่อยู่ในเครื่องอย่างเดียว 84 commit และ worktree ที่ค้าง 45 ชุด | ต้องสำรองก่อน [OAR] |
| 3 | สีไฟในภาพอ้างอิงชนสีสงวน, ความเป็นต้นฉบับของมอน และตัวตนฮีโร่ | [A] C1–C6 |
| 4 | ยังไม่มีตัวเลข FPS หรือความร้อนจากมือถือจริงเลยสักครั้งตลอดโปรเจกต์ | NOT TESTED |
| 5 | หน่วยความจำของ sprite HD: ฮีโร่ 256² ใช้ได้ถึง 112 MiB | ต้อง trim และแบ่ง tier |
| 6 | server ยังไม่ใช่ MMO: ไม่มี realtime world, บัญชีผู้เล่น หรือ party | ต้องเลื่อนไปหลัง gate |
| 7 | license ของแพ็ก VFX: Vefects, Elemental และ Runan ห้ามขึ้น public repo | ต้องตรวจทีละชิ้น |
| 8 | เอกสารสถานะขัดกันเอง (HANDOFF, PROJECT §4, gh-pages) | ต้องทำ Current Status ใหม่ |
| 9 | ความสม่ำเสมอของภาพ AI ข้ามเฟรมและทิศ | pilot Gate 1 |
| 10 | โควตา Claude เหลือน้อย (83%, รีเซ็ต 14 ธ.ค.) | ใช้ Codex เป็นหลักต่อ |

### 13.4 Quota Consumption

ข้อมูล VERIFIED จาก `codex-runs.mjs` และ usage ของ Claude

| ช่วง | Codex 5 ชม. | Codex สัปดาห์ | หมายเหตุ |
|---|---|---|---|
| รอบแรก 18:14–18:25 | 0 → **100** | ~1 → 16 | **ความผิดพลาดของ PM:** บรีฟสั่งให้อ่านไฟล์บทบาทใน `~/.codex/agents` ทำให้ J2 (Astra high) แตก subagent Astra ออกไปอีก 4 ตัว รันซ้อนกับ J1 · ยอดนี้เป็นยอดรวมของทุก run ที่ซ้อนกัน รวม run ที่ยกเลิกหลัง 20 วินาที (แยกต่อ agent หรือแยกยอดสูญเปล่าไม่ได้: UNVERIFIED) · J2 เขียนคำตอบครบก่อนชน ส่วน J1 ไม่ได้คำตอบ |
| รอบสอง 21:40–22:14 (ทีละงาน ห้ามแตก subagent) | 0 → 31 | 17 → 22 | J1 5 นาที, J3 11 นาที, J4 10 นาที, J5 7 นาที ทุกงาน rc=0 |
| J6 ตรวจอิสระ 22:19 (Astra high) | 31 → 61 | 22 → 26 | ตรวจรายงานนี้ ได้ 17 ข้อ PM แก้ตามแล้ว (ข้อ 17) |
| J7 ตรวจซ้ำเฉพาะข้อ critical 23:13 (Sol medium) | 62 → 64 | 26 → 27 | CRITICAL CLOSED |
| Claude (ดูจาก usage ของแอป) | – | 82% → 83% | PM + HR subagent (131k token) · ตัวเลขนี้อ่านก่อนเริ่ม J6 |

**สิ่งที่แก้แล้ว:**
- เพิ่ม Rule 7 ในบรีฟ: ห้ามแตก subagent
- หลังจบแต่ละงาน runner จะตรวจหน้าต่าง 5 ชม. ถ้าถึง 75% จะไม่เริ่มงานถัดไป (แต่หยุดงานที่กำลังรันอยู่ไม่ได้)
- บันทึกบทเรียนแล้ว

**จุดตรวจโควตาที่เสนอสำหรับรอบผลิต:** ตั้งงบไว้ 30% ของโควตา Codex รายสัปดาห์

| จุดตรวจ (ของงบ) | ใช้ไปของสัปดาห์ | สิ่งที่ทำ |
|---|---|---|
| 10% | 3% | ตรวจขอบเขตงาน |
| 25% | 7.5% | ตรวจงานที่ซ้ำกัน |
| 50% | 15% | ทุกงานต้องส่งและเริ่ม QA |
| 75% | 22.5% | ไม่เปิดงานใหม่ |

ถ้าหน้าต่าง 5 ชม. ถึง 70% ให้งดเปิดงานใหม่

---

## 14. Owner Approval Required (รวม)

1. ~~ยืนยันว่า 5 ภาพใน Downloads (17:59) คือ Master Visual Reference~~ **ยืนยันแล้ว 2026-12-11**
2. แผนสำรองงาน 5.2: bundle, tag `gen1-2026-12-11`, backup ref, push lane ที่อยู่ในเครื่องอย่างเดียวหลังตรวจ (ยกเว้นงานเมือง)
3. ติดตั้ง `pixi.js@8.23.0` สำหรับ spike (และ Phaser ถ้าเข้าเงื่อนไข) รวมถึงเครื่องมือแผนที่ Tiled หรือ LDtk
4. ยืนยันว่าแก้ปัญหาความร้อนของเครื่องแล้วหรือยัง ซึ่งเป็นเงื่อนไขของงาน Blender และ benchmark
5. แก้กฎ: `CLAUDE.md`, `AGENTS.md`, `PROJECT_SYNES` §1 ให้รองรับ 2D, เลข ADR ชุด REBORN, และโครง `docs/reborn/`
6. HR: agent `character-sprite-artist` (มีเงื่อนไข), ปรับไฟล์ agent 33 ไฟล์, ทำสำเนา Codex 4 ไฟล์
7. commit ไฟล์ที่ PM แก้รอบนี้ (ข้อ 16) และรายงานนี้
8. Spine (เสียเงิน) เฉพาะถ้าเลือกสาย B

**เรื่องที่ต้องตัดสินตามเงื่อนไข** (แยกจากการอนุมัติให้ติดตั้งหรือทำ spike):

| # | เรื่อง | ผู้ตัดสิน | ช่วงเวลา |
|---|---|---|---|
| 9 | **เลือกเอนจินขั้นสุดท้าย** | ทีม A + เจ้าของ | หลังได้ผล spike R2 |
| 10 | **เปลี่ยนกฎสีสงวน** (ถ้าทีม A เลือกคงไฟส้มแดงใน C1) | ทีม A + เจ้าของ | – |
| 11 | **สร้าง repo ใหม่** (ถ้าเลือกทาง (c) ในข้อ 5.3) | เจ้าของ | – |
| 12 | **เริ่มผลิตจริง** (แยกจากการทดลอง) | ทีม A + เจ้าของ | – |

รายละเอียดของข้อ 12:
- ต้องอนุมัติแผน pilot และแผน Golden Scene ก่อนใช้โควตาผลิต
- asset แต่ละชิ้นต้องได้ APPROVED ก่อนนำเข้าเกมจริง
- งาน render และ benchmark ต้องรอให้เครื่องเสถียร แล้วรันผ่าน heavylock ทีละงาน

## 15. Execution Order (REBORN-003 ตามลำดับที่ทีม A กำหนดใน REBORN-REVIEW-001 §9)

- เลข OAR ในตารางนี้ใช้เลขของ Owner Approval Board ในข้อ 18
- ทุกงานของ Claude ใช้ effort xhigh ตามนโยบายเจ้าของ

| Task ID | Agent · Model · Effort | NEW/CONTINUE | Scope / Input | Deliverable / Acceptance Criteria | Dependencies | QA Gate | Quota Budget |
|---|---|---|---|---|---|---|---|
| R3-A01 | ทีม A (ChatGPT) | – | รายงานนี้ §4.2, §11 | **มติ C1–C6 + Art Bible v1 ส่งแล้ว (REBORN-REVIEW-001)** · ที่ยังค้างคือ visual turnaround ของ RB-HERO-001 | – | เจ้าของรับ | – |
| R3-P01 | PM · Claude Opus 5.5 · xhigh | CONTINUE | §5.2 ทั้งหมด | (1) manifest ของ refs ทุกตัว (รวม detached `d5736e9`) และของ stash (2) backup ref ที่ไม่ pop หรือ drop stash (3) `git bundle --all` + checksum (4) สำเนาสภาพบนดิสก์ + index + ไฟล์ untracked + ignored production assets ของทุก worktree ที่ค้าง (5) vault, journal และ key ในที่ส่วนตัว (6) tag และ push ตามขอบเขตที่ OAR 2 อนุมัติเท่านั้น · **ผ่านเมื่อ restore ในพื้นที่แยกได้จริง** และ refs กับไฟล์ค้างตรงกับ manifest ไม่ใช่แค่เปิด bundle ได้ | OAR 2 · ห้ามลบ, reset, clean หรือเขียนทับ | Codex gpt-6.1-sol low ตรวจ manifest เทียบผล restore | Claude ≤ 1% ของสัปดาห์ · Codex 5 ชม. ≤ 5 |
| R3-K01 | doc-keeper · Codex gpt-6.1-sol · medium | NEW SESSION (ทีละงาน ห้ามแตก subagent) | J5 §3, REBORN-REVIEW-001 | ร่าง `docs/reborn/` 14 ไฟล์ ใช้ลิงก์ ไม่คัดลอก ไม่เขียนทับประวัติ · ลิงก์ทุกอันต้องใช้ได้ · บันทึกมติ C1–C6 ในชุดเอกสาร | Backup Gate (R3-P01 ผ่าน) + OAR 5 | qa-test-engineer · Codex gpt-6.1-sol low ตรวจลิงก์และ ADR ครบ | Codex 5 ชม. ≤ 10 |
| R3-T01 | tech-architect · Codex gpt-6.2-astra · high | NEW SESSION (ทีละงาน) | J1, J2, §7, มติ C6 | TDD: adapter interface, schema แผนที่ + collision จาก `LevelDef`, ruleset/mapHash ใหม่, แผนโฟลเดอร์ `reborn/` แบบเอกสาร · ห้ามเปลี่ยนพิกัด sim หรือ hitbox · คง replay ของ Gen-1 | Backup Gate | PM ตรวจรับ · Claude Opus 5.5 xhigh | Codex 5 ชม. ≤ 25 |
| R3-S01 | render-engineer · Codex gpt-6.1-sol · high | NEW SESSION (ทีละงาน) | §6, §9, มติ C4/C6 | spike Pixi เทียบ Three บน **sample 16×16 ม.** ด้วย placeholder ที่ลงทะเบียน: hero 1, depth sort, occlusion, nav, Fire Bolt + Meteor Storm, telegraph Layer 5 (+ HUD echo Layer 6) · ผลใช้เป็นข้อมูลประกอบการเลือกเท่านั้น ไม่ใช่ผล gate | R3-T01 + OAR 3 (ติดตั้ง) + OAR 4 (เครื่องเสถียร) + OAR 12 (ส่วน spike) | ผลบนเครื่องจริง PC/iPhone/Android · งานวัดผ่าน heavylock ทีละงาน · ห้ามเรียก PASS จาก SwiftShader | Codex 5 ชม. ≤ 30 |
| R3-C01 | concept-prompt-artist (+ character-sprite-artist ถ้า OAR 6 อนุมัติ) · Codex gpt-6.1-sol · high | NEW SESSION (ทีละงาน) | J3 §9, มติ C2 | Hero Pilot RB-HERO-001 Gate 1: สาย A 4 idle (ภาพ ≤ 6 ครั้ง) · สาย C (KayKit Mage เป็นตัวอย่างทางเทคนิคเท่านั้น) รอเครื่องเสถียรและใช้ heavylock | turnaround จากทีม A + OAR 12 (ส่วน pilot) | asset-inspector · Claude Opus 5.5 xhigh + ทีม A ตรวจก่อนผลิตแอนิเมชันจำนวนมาก · ไม่นำเข้าเกมจนกว่า asset จะได้ APPROVED | Codex 5 ชม. ≤ 20 |

ลำดับ: R3-A01 (turnaround) กับ R3-P01 ทำพร้อมกันได้ → K01 และ T01 (หลัง Backup Gate) → S01 และ C01 · งาน Codex ทั้งหมดรันทีละงานและห้ามแตก subagent

**คำแนะนำโมเดลขั้นถัดไป:**
- Opus (xhigh): ตรวจรับและประสานทีม A
- Codex Sol: เอกสารและผลิตงาน
- Codex Astra: สถาปัตยกรรม
- Sonnet: นำของเข้าเกมเมื่อเริ่มเขียนโค้ด

## 16. สิ่งที่ PM เปลี่ยนในรอบนี้

ทั้งหมดยังไม่ได้ commit

| ไฟล์ | การเปลี่ยน |
|---|---|
| `docs/team/AGENT_REGISTRY.md` §2 | แถว PM และงานกราฟิก Opus เปลี่ยนจาก `high` เป็น **`xhigh`** ตามคำสั่งเจ้าของ "Opus สูง ต้องเป็น สูงมาก" |
| `docs/team/AGENT_REGISTRY.md` (ตามที่ทีม A สั่งใน REVIEW §5) | แก้ให้ตรงไฟล์จริง: audio-designer และ level-designer ระบุเป็น sonnet ตามไฟล์ · แถว Fable → Opus xhigh · Sonnet → xhigh · ระบุรุ่น Codex ที่มีจริงและกฎห้ามแตก subagent · สัดส่วนชั่วคราว 75/25 · ระบุ art-director และ build-qa-infra ว่ามีในเครื่องแต่ยังไม่ลงทะเบียน (OAR 6) |
| `docs/reborn/REVIEW-teamA-REBORN-001.md` | สำเนามติของทีม A (ใหม่) |
| `docs/reborn/REBORN-001-002-REPORT.md` | ไฟล์นี้ (ใหม่) |
| นอก repo: `<ชุดหลักฐานส่วนตัว REBORN>/` | บรีฟ, สคริปต์คิว และคำตอบของ Codex |

## 17. QA อิสระของรายงานนี้ และดัชนีหัวข้อ

**QA อิสระ (J6):**
- ผู้ตรวจ: Codex gpt-6.2-astra high (บทบาท code-reviewer) ซึ่งไม่ใช่ผู้เขียนรายงาน
- ผล: ตรวจรายงานร่างแรกพบ 17 ข้อ (ระดับ high 5 ข้อ) และให้ผลว่า **NOT READY**
- สิ่งที่ PM แก้ตามแล้ว:
  - server เปลี่ยนเป็น ADAPT
  - เพิ่มการอนุมัติก่อนผลิตและเกณฑ์ว่าสำรองงานเสร็จ
  - แยกรอบสำรวจ perf ออกจากรอบยืนยัน
  - ระบุนิยามตัวเลข 87/88 และฐานของยอดโควตา
  - เพิ่มแถวเกณฑ์เอนจินที่ขาดและหมวด Textures
  - เพิ่มขั้นตอนผลิตแอนิเมชัน, Dungeon Boss และ Dynamic Shadows
  - เพิ่ม plugin และ automation ที่ตรวจแล้ว
  - ติดป้าย [A] ให้ข้อที่เป็นการตัดสินด้านดีไซน์
- รายการเต็มอยู่ที่ `j6-review/ANSWER.md`
- **ตรวจซ้ำ (J7):** ทำตามที่ทีม A สั่งใน REVIEW §5 และ §7 คือตรวจเฉพาะ 5 ข้อ critical (high) ของ J6 ด้วยโมเดลที่ประหยัดกว่า
  - ผู้ตรวจ: Codex gpt-6.1-sol medium ใช้เวลา 1.2 นาที
  - ผล: **CRITICAL CLOSED** ทั้ง 5 ข้อ
  - ไม่พบข้อขัดใหม่ระหว่าง §15/§18 กับ REVIEW §8–9 (เลข OAR, รายการ HOLD, ลำดับงาน และเกณฑ์ของ R3-P01 ตรงกัน)
  - หลักฐานอยู่ที่ `j7-recheck/ANSWER.md`
  - ข้อระดับ medium/low ที่เหลือแก้แล้วตามข้อ 17 แต่ไม่ได้ตรวจซ้ำ

**ดัชนีเทียบกับรายการที่เจ้าของสั่ง:**

REBORN-001 §15 ข้อ 1–13:

| ข้อที่สั่ง | หัวข้อในรายงาน |
|---|---|
| 1 | §3 |
| 2 | §4 |
| 3 | §5 |
| 4 | §12.2 |
| 5 | §6 |
| 6 | §9 |
| 7–8 | §11 |
| 9 | §12.1 |
| 10 | §13.2 |
| 11 | §10 |
| 12 | §13.3 |
| 13 | §15 |

REBORN-002 §13 ข้อ 1–17:

| ข้อที่สั่ง | หัวข้อในรายงาน |
|---|---|
| 1 | §1 |
| 2 | §2 |
| 3 | §5 |
| 4 | §6 |
| 5 | §7 |
| 6 | §8 |
| 7–8 | §9.1 |
| 9 | §9.2 |
| 10 | §9.3 |
| 11 | §10 |
| 12 | §13.1 |
| 13 | §12.2 |
| 14 | §12.1 |
| 15 | §13.3 |
| 16 | §13.4 |
| 17 | §15 |

**ความเป็นส่วนตัว:**
- รายงานนี้อ้างพาธในเครื่องของเจ้าของ (`<asset-store>/...`) และภาพอ้างอิงที่ยังไม่มีสิทธิ์เผยแพร่
- ถ้าจะ commit เข้า repo สาธารณะ ต้องเปลี่ยนเป็นพาธสัมพัทธ์ และไม่รวมภาพอ้างอิง
- ส่วนหลักฐาน J1–J6 ให้ส่งทีม A เป็นชุดแยกแบบส่วนตัว

สถานะการทดสอบตามอุปกรณ์: **PC = NOT TESTED · iPhone = NOT TESTED · Android = NOT TESTED** (รอบนี้วิเคราะห์อย่างเดียว ไม่มีอะไรรันบนอุปกรณ์)

## 18. Owner Approval Board (ตัดสินครั้งเดียว)

- Team A Design Approval **ไม่ใช่** Owner Approval
- คอลัมน์ "ข้อเสนอ PM" เป็นแค่คำแนะนำ

| OAR | เรื่อง | ขอบเขตที่ขอ | ข้อเสนอ PM | ถ้ายังไม่อนุมัติ |
|---|---|---|---|---|
| 2 | Legacy backup | (ก) สำรองในเครื่องอย่างเดียว: manifest, bundle, สำเนาดิสก์/index/untracked/ignored assets, ทดลอง restore แยก · (ข) + backup ref และ tag `gen1-2026-12-11` ในเครื่อง · (ค) + push lane ที่อยู่ในเครื่องอย่างเดียวขึ้น origin หลังตรวจ secret/license (ยกเว้นงานเมือง) | **อนุมัติ (ก)+(ข)** ส่วน (ค) ค่อยตัดสินหลังเห็น manifest | งาน REBORN ทุกงานรอ (Priority Zero) |
| 3 | ติดตั้ง PixiJS | `pixi.js@8.23.0` (MIT) **ในพื้นที่ spike เท่านั้น** ไม่เข้า build หลัก | อนุมัติเมื่อ R3-T01 เสร็จ | R3-S01 เริ่มไม่ได้ |
| 4 | ความเสถียรของเครื่อง | เจ้าของยืนยันว่าแก้เรื่องร้อนหรือไฟดับแล้วหรือยัง (ล่าสุดดับ 16:01 วันนี้) | ต้องเป็นคำยืนยันจากเจ้าของ | Blender, render และ benchmark ยัง BLOCKED |
| 5 | กฎและเอกสาร REBORN | สร้าง `docs/reborn/` 14 ไฟล์, แก้ `CLAUDE.md`, `AGENTS.md` และ `PROJECT_SYNES` §1 ให้ชี้ไปที่ REBORN, ใช้เลข ADR-030+ | อนุมัติ | R3-K01 เริ่มไม่ได้ |
| 6 | เปลี่ยน agent | (ก) แก้ทะเบียนให้ตรงไฟล์จริง (ทำแล้วรอบนี้ ยังไม่ commit) · (ข) agent ใหม่ `character-sprite-artist` · (ค) ปรับท้ายไฟล์ 33 ไฟล์เป็น 2D + สำเนา Codex 4 ตัว · (ง) รวม project-synes เข้ากับ producer-pm | **อนุมัติแค่ (ก)** ส่วน (ข)–(ง) รอผล pilot ตามที่ทีม A ให้คง agent เดิมไว้ก่อน | ใช้ agent เดิม |
| 7 | สิทธิ์ commit | commit + push เอกสาร REBORN (รายงาน, REVIEW ทีม A, ทะเบียนที่แก้) เข้า `main` โดยเอาพาธเครื่องและภาพอ้างอิงออกก่อน | อนุมัติ | เอกสารอยู่ในเครื่องอย่างเดียว เสี่ยงหายถ้าไฟดับ |
| 8 | เครื่องมือเสียเงิน (Spine) | – | **HOLD** ตามทีม A | – |
| 9 | เลือกเอนจินขั้นสุดท้าย | – | **HOLD** จนได้ผล spike | – |
| 10 | Reserved Visual Language (C1) | เปลี่ยนจาก "สงวนสี #FF7A1A/#FF3355" เป็น "สงวนภาษาภาพของวงเตือน" **เฉพาะ REBORN** · Gen-1 ใช้กฎเดิม | ตามมติทีม A แต่ให้ผูกกับเงื่อนไขว่าวงเตือนต้องผ่านการตรวจทั้งภาพสีและภาพขาวดำ | VFX ไฟต้องเลี่ยงส้มแดง ซึ่งขัดกับภาพอ้างอิง |
| 11 | repo ใหม่ | – | **HOLD** (ใช้โฟลเดอร์ `reborn/` บน branch `reborn/main` ใน repo เดิม) | – |
| 12 | Pilot และการผลิต | **เฉพาะ R3-S01 spike sample 16×16 ม. และ R3-C01 Hero Pilot Gate 1** (Codex 5 ชม. รวม ≤ 50) · ยังไม่รวมการผลิตแอนิเมชันจำนวนมากหรือแผนที่เต็ม | อนุมัติเมื่อทีม A ส่ง turnaround แล้ว | ยังทำต้นแบบไม่ได้ |
