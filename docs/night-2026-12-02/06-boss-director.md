# N-06 · Boss Director feasibility + license บอสปู

- วันที่: 2026-12-02 (กะกลางคืน) · ผู้ทำ: Gameplay Architect (subagent, อ่านอย่างเดียว) · worktree `pm-main` (`main` @ `093e39f`)
- วิธีทำ: อ่านโค้ดและเอกสารเท่านั้น **ไม่ได้รัน** build, server, เทสต์ หรือ Blender · ไม่ได้แก้ไฟล์อื่น · ไม่ได้ทดสอบบน Android / iPhone / PC
- ขอบเขต: เสนอเฉพาะ framework ทางเทคนิคและตัวเลือก · ไม่เสนอแก้ Boss Balance · ไม่สร้าง ruleset บอสใหม่ · ท่าบอสและการนำเสนอเป็นของทีม A (ADR-007)
- path ในรายงานนับจาก root ของ repo เว้นแต่จะเขียนเต็ม

---

## A. ข้อเท็จจริง

### A1. บอสในเกมวันนี้มี "ตัวเดียวใน sim" และ "สองรูปในภาพ"

| | ปริซึมแบ็ก | บอสปู (ปูหิน C1) |
|---|---|---|
| อยู่ใน sim หรือไม่ | ใช่ kind `prismback` สร้างใน `shared/sim/world.ts:150` | **ไม่** เป็นภาพเท่านั้น sim ยังเป็น kind `prismback` ทุกตัวเลข (`src/boss/spec.ts:1-3`, `src/boss/crabBoss.ts:1-3`, manifest `"simKind": "prismback"`) |
| ruleset | ทุก ruleset: Wayfarer 6 ตัว (`combat-1`, `combo-A/B/C`, `combat-2`, `roam-1`) และ ninja 5 ตัว (`ninja-roam-1`, `ninja-stage2-1` … `ninja-stage5-1`) ตาม `shared/sim/ruleset.ts:15-29` | แสดงเฉพาะ ninja 5 ตัว เมื่อมีไฟล์ และไม่ได้ใส่ `?boss=old` (`src/boss/profile.ts:7-9`) · manifest เองเขียน `"rulesets": ["ninja-roam-1"]` ตัวเดียว |
| ตัวเลขการสู้ | `ENEMIES.prismback` (`shared/data/tuning.ts:59-72`) · ninja ใช้สำเนา `NINJA_ENEMIES` (`shared/data/ninjaStage.ts:106`) | ไม่มีของตัวเอง |
| ตำแหน่ง/ลาน | `LevelDef.boss` + `pillars` ต่อด่าน (`shared/data/level.ts:28-29,65-66`; ninja stage 1–5 ทุกด่านเขียน `kind: 'prismback'`) | ใช้ของ sim |

ไม่พบบอสตัวที่สามใน `shared/` (ตรวจด้วย grep `boss|prismback` ใน `shared/sim`, `shared/data`)

### A2. Boss Architecture ปัจจุบัน (sim)

- **State machine:** ฟิลด์ string บน Actor (`state`, `st` เป็นวินาทีที่ลดทีละ `TICK`) ใน method เดียว `World.prismback()` (`world.ts:529-591`) · สถานะ: `intro → approach → windup | cast → charge → stunned → recover → (roar) → approach`
- **Phase:** ตัวเลข `phase = 1` บน World (`world.ts:98`) · เปลี่ยนเป็น 2 **เฉพาะตอนออกจาก `recover`** เมื่อ HP ≤ `phase2At` (`world.ts:582-586`) → เข้า `roar`, เสางอกใหม่, ส่ง event `boss-phase` + hint `phase2` · กลับเป็น 1 เมื่อผู้เล่นเกิดใหม่ (`world.ts:445-446`)
- **การเลือกท่า (deterministic):** `bossChoose()` (`world.ts:593-628`) ตารางน้ำหนักตามระยะ → กรองท่าซ้ำ (`lastAtk`/`repeat`) → สุ่มด้วย `Rng` mulberry32 (`shared/sim/rng.ts`) ที่ seed มาจาก server (`server/index.ts:79`) → บังคับท่า `bossNext` (พุ่งหลังฝนผลึก) → ทุก `p2ShardEvery` ท่าเป็นฝนผลึก · ไม่ใช้ `Math.random`/trig (ฝนผลึกใช้ `DIRS16`, `shared/sim/math.ts`)
- **Telegraph:** `addTele()` (`world.ts:456-464`) สร้าง `Telegraph {id, owner, atk, shape, x, z, dx, dz, r, w, cos, t, total, area}` + event `telegraph` · `updateTelegraphs()` (`world.ts:631-640`) ลดเวลา แล้วตัดสินโดนด้วย `insideTele()` (`world.ts:642-655`) เมื่อเวลาหมด เฉพาะ `area: true` · ท่าพุ่ง (`area: false`) โดนจากการชนตัวบอสตอนเคลื่อนที่ (`world.ts:563`)
- **ninja:** `NinjaWorld extends World` เรียก `super.prismback()` แล้วปัดเวลามึนเป็น tick (78/27) และเติม meter (`shared/sim/ninjaWorld.ts:255-262`) · override `updateTelegraphs` และ `hurtPlayer` ให้เข้าคิว (`ninjaWorld.ts:240-251`)
- **Arena (sim):** shape `arena` + ประตู `arenaEntry` + `boss.trigger` (`level.ts:38-39,53,65`) · เข้าระยะ trigger → ปิดประตู, `intro` 1.6 s, event `boss-start` (`world.ts:752-757`)
- **ชนะ:** `kill()` ถ้า kind เป็น `prismback` → `victory`, `finished`, event `victory` (`world.ts:392-398`)
- **Server:** `replayRun()` จำลองซ้ำจาก seed + log ด้วย `createWorld` ตาม ruleset ที่บันทึกตอน start แล้วคืน `summary()` (`shared/rules/validate.ts:31-40`, `server/index.ts:92`) · server **ไม่มีโค้ดเฉพาะบอส** ใช้แค่ `victory/seconds/damageTaken/deaths/perfect`
- **รางวัล:** `rewardFor()` + roll จาก HMAC ของ runId (`shared/rules/reward.ts:26-34`, `server/index.ts:43,97`) · ninja ทุก ruleset: `review: true`, `reward: null` (`server/index.ts:96`) · ยังไม่มีการบันทึกลง DB (`server/index.ts:98`)

### A3. Boss Architecture ปัจจุบัน (ภาพ เสียง UI)

- **วงเตือน:** `View.makeTele()` (`src/render/view.ts:711-727`) + `telegraphMaterial()` (`src/render/fx.ts:84-`) · `depthTest: false`, `renderOrder = 10` · สี `TELE_NORMAL 0xff7a1a` / `TELE_HEAVY 0xff3355` เลือกจาก `HEAVY = {'slam','charge'}` (`view.ts:30-31`) · ขอบวงจางใต้ตัวบอส (`uBoss`, `view.ts:634`) · ผู้เล่นวาดที่ renderOrder 13 และวงใต้เท้า 12 (`view.ts:501,535`)
- **บอสปริซึมแบ็ก:** ท่าทางคำนวณในเฟรมจาก `a.state`/`a.atk`/ความคืบหน้าวงเตือน (`view.ts:799-812`) · มี `Math.random` ฝั่ง render สำหรับฝุ่นตอนพุ่ง (`view.ts:808`, ไม่กระทบ sim)
- **บอสปู:** `withCrabBoss()` ห่อ hook ของฮีโร่ (`crabBoss.ts:39`) · `snapBoss()` อ่าน world หลังทุก step (`src/boss/snap.ts`) → `BossClock` (pure, `src/boss/bossClock.ts:1-11`) แปลงเป็นคลิป+เวลา · `CrabFxCore` (pure, ไม่มี random, `src/boss/crabFxCore.ts:1-5`) วาดใต้วงเตือน (renderOrder 5 < 10) · ไม่มี event หรือฟิลด์ใหม่ใน `shared/` หรือ server (`bossClock.ts:4`)
- **สวิตช์ภาพเดิม/ปู:** `view.starsAt` และ `view.fxOwner` ปิดเอฟเฟกต์เดิมเป็นจุด ๆ (`view.ts:559-562,611,612,616,638,797`)
- **Arena (ภาพ):** `ARENA_ATMOS` + `arenaWeight(z)` (`src/render/atmosphere.ts:11-27`) · กล้องโหมดบอส (`view.ts:828-853`) · จาง occluder เหลือ 0.28 (`view.ts:943-`) · ซ่อนหญ้า/พร็อพเสริมในลานบอส (`view.ts:675-685`)
- **เสียง:** สังเคราะห์ทั้งหมด (`src/audio.ts:1`) · บอสใช้ `sfx.warn(heavy)`, `sfx.roar()` (ทั้ง `boss-start` และ `boss-phase`), `sfx.stun()`, `sfx.victory()` (`src/main.ts:318-320,334`) · **ไม่มีเพลง** ในไฟล์ `src/audio.ts` (มีแต่ one-shot)
- **HUD:** แถบ HP `#boss` (`index.html:26`) · ชื่อจาก `ENEMIES.prismback.nameTh` (`src/ui/hud.ts:58`) · class `p2`/`stunned` (`hud.ts:107-108`) · banner `boss-start` / `boss-phase` (`hud.ts:149-150`)
- **ชนะ/รางวัล:** `onVictory()` (`main.ts:332-344`): เสียง → 1.4 s → `hud.showVictory()` (อันดับ สถิติ เกณฑ์, `hud.ts:207-221`) → `rewardHtml()` (`src/rewardText.ts`) · ออฟไลน์แสดงอันดับอย่างเดียว

### A4. ตาราง EXISTS / PARTIAL / MISSING

| หัวข้อ | สถานะ | หลักฐาน | สิ่งที่ขาด (ข้อเท็จจริง ไม่ใช่ข้อเสนอดีไซน์) |
|---|---|---|---|
| Boss phases | **EXISTS** (2 phase, บอสตัวเดียว) | `world.ts:98,582` | จำนวน phase ตายตัวที่ 2 เป็น `if (this.phase === 2)` กระจาย 8 จุดใน `world.ts:532-605` |
| Phase transition | **PARTIAL** | sim: `roar` 1.1 s + event `boss-phase` · ภาพ: วงแหวน + shake (`view.ts:616`), banner, `sfx.roar`, ปู: คลิป `roar` + ผง 4 ชิ้น | ไม่มีตัวกลางที่เรียงลำดับ ภาพ/เสียง/UI ของการเปลี่ยน phase · แต่ละระบบฟัง event เอง |
| Skill scheduling | **EXISTS** (hard-code) | `world.ts:593-628` | น้ำหนักและระยะอยู่ในโค้ด ไม่อยู่ใน `tuning.ts` (ดู A5) |
| Telegraph consistency | **PARTIAL** | ADR-005 ทำแล้ว · เทสต์รูปร่าง `tests/sim.test.ts:121-140` · เทสต์เวลาเตือน `sim.test.ts:77-92` | ไม่มีสัญญากลางเป็นโค้ด · ดูข้อ A6 |
| Arena presentation | **PARTIAL** | แสง/หมอก/กล้อง/จาง occluder/เสา | ผูกกับพิกัดด่าน 1 (`arenaWeight` ใช้ z = −52 ตายตัว, `atmosphere.ts:25`; `BOUNDS`, `view.ts:32`) · ยังไม่ทราบว่าด่าน 2–5 ได้บรรยากาศลานบอสถูกตำแหน่งหรือไม่ |
| Music transition | **MISSING** | `src/audio.ts` ไม่มีเพลงหรือ loop | ไม่มีระบบเพลงเลย (แหล่งเสียงยังเป็น OA-5) |
| Boss introduction | **PARTIAL** | `intro` 1.6 s (`world.ts:755`), ประตูปิด, banner 2.4 s, `sfx.roar`, กล้องโหมดบอส | ไม่มีลำดับเปิดตัวแยก · ปูไม่มีผง roar ตอน intro (`crabFxCore.ts:26` "none on the intro") · sim เดินต่อระหว่าง intro (ผู้เล่นขยับได้) |
| Victory presentation | **PARTIAL** | event `victory`, burst 60 ชิ้น หรือ death fade ของปู, `sfx.victory`, หน้าผล 1.4 s | `finished = true` ทันทีใน tick ที่บอสตาย (`world.ts:397`) · บรีฟ `docs/handoff/fx_boss_defeat_v01.md` มีอยู่แต่ฉากบอสล้ม "พัก" (PROJECT_SYNES ข้อ 4) |
| Reward presentation | **PARTIAL** | ข้อความ HTML ในการ์ดผล (`rewardText.ts`) | ไม่มีภาพ/แอนิเมชันรางวัล · ninja ไม่มีรางวัล (review) · ไม่มีการบันทึกถาวร |

### A5. ส่วนที่ซ้ำกันและส่วนที่ hard-code

**ซ้ำกัน**
1. ตัวเลขศัตรู 2 ชุด: `ENEMIES` (`tuning.ts:50-73`) และ `NINJA_ENEMIES` (`ninjaStage.ts:106`, สำเนา JSON) · ตั้งใจให้เป็น snapshot (`tuning.ts:76-77`)
2. `updateTelegraphs` มี 2 ฉบับ (`world.ts:631`, `ninjaWorld.ts:244`) ตรรกะเดียวกัน ต่างที่วิธีส่งดาเมจ
3. ชุด "ท่าหนัก" ประกาศ 2 ที่: `HEAVY` ใน `view.ts:31` และเงื่อนไข `'slam' || 'charge'` ใน `main.ts:318` (เสียง)
4. เอฟเฟกต์บอส 2 ชุดคู่ขนาน: ของ view เดิม กับ `CrabFxCore` · เลือกด้วย `starsAt.has(id)` 5 จุดใน `view.ts`
5. ลูปเรียก AI ซ้ำใน `World.step` และ `NinjaWorld.step` (`world.ts:192-199`, `ninjaWorld.ts:98-105`)
6. ข้อความชื่อบอส: `ENEMIES.prismback.nameTh` (HUD) และ string `'⚠ ปริซึมแบ็กเกรี้ยวกราด!'` (`hud.ts:150`) แยกกัน

**hard-code**
1. kind บอส: `mkActor('prismback', …)` (`world.ts:150`) ทั้งที่ `LevelDef.boss.kind` มีอยู่ (`level.ts:28`) · `else this.prismback(a)` รับทุก kind ที่ไม่ใช่พัฟแคป/ธอร์นลิง (`world.ts:198`, `ninjaWorld.ts:104`) · ชนะเมื่อ `e.kind === 'prismback'` (`world.ts:397`)
2. ค่าที่อยู่ในโค้ด sim ไม่อยู่ใน `tuning.ts`: ระยะ 5.2 / 7 / 7.5 และน้ำหนักท่า (`world.ts:596-597`), ฝนผลึก 5 ลูก กระจาย 2.4 m (`world.ts:618,622`), intro 1.6 (`:755`), recover 1.0/0.7/0.6/0.3 (`:549,555,577`), cast 0.9 (`:626`), approach 0.6/0.4 และช่วงสุ่ม 0.5–1.2 ×0.75 (`:538,541,587`), ระยะหยุดไล่ 3.4 (`:543`)
   - ผล: `tuningHash()` คลุมเฉพาะตาราง (`ruleset.ts:74-81`) **ไม่เห็น**ค่าเหล่านี้ · ตัวที่จับได้คือ golden digest (`tests/rulesetGolden.test.ts`, `tests/rulesetDigest.ts:26`)
3. ภาพ: `findBossId()` หาด้วย kind `prismback` (`view.ts:728`), occluder เฉพาะ `prismback` (`view.ts:533`), `arenaWeight` z ตายตัว, ความสูงบอส 3.2 / 3.6 (`view.ts:908,533`), `ROOT_SCALE`, `PROXY` ของปู (`crabBoss.ts:23-30`)
4. ภาพปูผูกชื่อ ruleset เป็น string 5 ตัว (`profile.ts:8`) ขณะที่ `BOSS_RULESET` และ manifest ระบุ `ninja-roam-1` ตัวเดียว
5. HUD/เสียง: ชื่อบอสและ banner เป็นของปริซึมแบ็กแม้แสดงรูปปู (`hud.ts:58,149-150`) · event `boss-roar` ประกาศใน type และมี handler (`world.ts:31`, `view.ts:616`) แต่ **ไม่พบจุดที่ sim ส่ง** (grep ทั้ง `shared/` และ `src/`)

**เอกสารไม่ตรงโค้ด (บันทึกไว้ ไม่ได้เสนอแก้ตัวเลข)**
- `docs/GAME_DESIGN.md:41` เขียนเวลาเตือนกวาดเขา 0.80 / 0.68 s · โค้ดคือ 0.95 (`tuning.ts:65`) ตรงกับ ADR-005
- `tipTh` ของ slam เขียน "วงทองรอบตัวบอส" (`tuning.ts:66`) · วงที่วาดเป็น `TELE_HEAVY` แดง (`view.ts:31`) และ GAME_DESIGN บรรทัด 42 เขียน "สีแดง"

### A6. Telegraph: สิ่งที่โค้ดทำจริงเทียบกับ ADR-005

| กติกาใน ADR-005 / PROJECT_SYNES | โค้ด | เทสต์อัตโนมัติ |
|---|---|---|
| วงเตือนวาดทับทุกอย่าง | `depthTest: false` (`fx.ts:86`), `renderOrder 10` (`view.ts:720`) · ผู้เล่น (13), วงใต้เท้า (12), ดาวมึน (11) วาดทับวงโดยตั้งใจ | ไม่มี unit test · มีเครื่องมือภาพ `tools/qa/tele-roi.mjs` (ต้องรัน browser, ไม่อยู่ใน `npm test`) |
| ส้ม/แดงสงวนให้วงเตือน | ค่าคงที่ใน `view.ts:30` · `view.ts:616` ใช้ `TELE_HEAVY` กับวงแหวนตอนเปลี่ยน phase (ไม่ใช่วงเตือน) | ปู: `tests/crabFx.test.ts:145` · texture ปู: `check_crab` (นอก `npm test`) · **ไม่มี**เทสต์ที่ตรวจทั้ง `src/` |
| ขนาดที่วาด = ระยะโดนจริง | รูปร่างใช้ `t.r`, `t.w`, `t.cos`, `CONE_INNER_R` ชุดเดียวกันทั้ง sim และ shader (`view.ts:714-716`) · **แต่** sim เรียก `insideTele(t, x, z, P.radius * 0.5)` = เผื่อ 0.21 m จากจุดกลางผู้เล่น (`world.ts:635`, `ninjaWorld.ts:249`) | `tests/sim.test.ts:121-140` เรียก `insideTele` ด้วย pad 0 เท่านั้น ไม่ได้ตรวจ pad ที่ใช้จริง และไม่ได้ตรวจ geometry ฝั่ง render |
| ท่าพุ่ง: แถบ = ความกว้างโดนจริง | `w: 4.64 = 2×(1.9+0.42)` (`tuning.ts:67`) · โดนจากการชนตัว (`world.ts:563`) | ไม่พบเทสต์ที่ผูก `w` กับ `2×(radius + PLAYER.radius)` |
| เวลาเตือนขั้นต่ำ | `windup × windupMulP2` | `sim.test.ts:78-92` (≥ 0.65 s, คูลดาวน์หลบสั้นกว่า) ใช้ `ENEMIES` เท่านั้น ไม่ได้วน `NINJA_ENEMIES` |

ข้อสังเกตเพิ่ม (ข้อเท็จจริง): วงเตือนท่าพุ่งถูกลบเมื่อ windup หมด (`world.ts:634-636`, ไม่อยู่ใน `keep`) ขณะที่บอสยังวิ่งต่อได้ถึง 18 m ที่ 15 m/s · ช่วงวิ่งจึงไม่มีวงบนพื้น

### A7. License ของบอสปู (ตามที่ไฟล์เขียน)

**ไฟล์ทั้งหมดที่พบ**

| ไฟล์ | ที่อยู่ | ขนาด / SHA256 | สถานะในไฟล์ |
|---|---|---|---|
| `mon_boss_crab_raw_v01.glb` | `<repo หลัก>/.claude/worktrees/free-roam/assets/_inbox/` | 43,246,240 B · `05b6130b99ec0fc9a5e807696551671c3635af53b1767f1c09c8f220de72ce2d` (คำนวณเองคืนนี้ ตรง manifest) | **ไม่มี manifest หรือ README ของตัวเอง** |
| `mon_boss_crab_preview_v01.glb` + `.manifest.json` (C0) | inbox เดียวกัน | sha `edd2ab02…` (จาก manifest) | `status: REVIEW` |
| `mon_boss_crab_v01.glb` + manifest + `.md` | inbox เดียวกัน | sha `c8f31763…` | `REVIEW` |
| `mon_boss_crab_v02.glb` + manifest + `.md` | inbox เดียวกัน | sha `2e34363d…` | `REVIEW` |
| `mon_boss_crab_v03.glb` + manifest + `.md` | inbox เดียวกัน และสำเนาที่ `C:/SYNES_ASSETS/seyrin/public-build-source/` | 1,891,588 B · `8ed6f5e570027f261714e44c332a8e6c07fc4633ec014d4b45fa2b7c3acdaae4` (คำนวณเอง ทั้งสองที่ตรงกัน) | `REVIEW` |
| `.blend` งาน v01–v03, texture `tex_boss_crab_*`, ภาพ `concept_boss_crab_*` | inbox เดียวกัน | ไม่ได้ hash | ไม่มี |

**ข้อความที่มาและ license ที่ไฟล์เขียน (คัดตรงตัว)**
- manifest ทั้ง 4 รุ่น ฟิลด์ `source.originStatus`: `"Owner supplied raw; source service/license unknown; no external service used in production"` (`mon_boss_crab_preview_v01.manifest.json:347`, `…_v01/_v02/_v03.manifest.json:540`, และสำเนาใน `C:/SYNES_ASSETS/seyrin/public-build-source/mon_boss_crab_v03.manifest.json:540`)
- `assets/_inbox/mon_boss_crab_v01.md:53`: ต้นทางเป็นไฟล์ที่เจ้าของส่ง ยังไม่มีข้อมูลบริการ/รุ่น/เงื่อนไขสิทธิ์ จึงลงว่าไม่ทราบ "ไม่อ้าง CC0 หรือสิทธิ์ที่ยังไม่ทราบ"
- `docs/design/REQ-010-crab-boss-replace.md:16,45`: "ที่มา เครื่องมือ และ license: **ยังไม่ทราบ** ยังไม่ได้ลงทะเบียนใน `docs/ASSETS.md`"
- `REQ-010:10`: คำสั่ง "ไม่ถามซ้ำเรื่องที่มาของโมเดลที่เจนมา" ใช้กับเซย์ริน G1 · "ไฟล์ปูยังไม่ได้ถามและยังไม่ทราบที่มา"
- ไม่พบไฟล์ license ใดของปูในทั้งสองที่ · `docs/ASSETS.md` **ไม่มีแถวของปู** (grep `crab|ปู` ไม่พบ)

**อยู่ใน `public/` ของ `main` หรือไม่**
- **ไม่อยู่** · `git ls-files` ไม่มี `.glb` ของปู · `public/assets/models/` มี `kaykit/`, `monlib/`, `spire_shrine_B.glb`, `synes_kit.glb` เท่านั้น · ที่เกี่ยวกับบอสใน `public/` มีแค่ `public/assets/ui/ui_hud_boss_frame_v01.png` (กรอบ HUD ไม่ใช่โมเดลปู)
- สิ่งที่อยู่ใน git: โค้ด `src/boss/*`, สคริปต์ `tools/blender/boss_crab/*` (README เขียนว่า input hash ถูก pin และผลทั้งหมดอยู่ใน `assets/_inbox/` ที่ถูก ignore), `tools/qa/crab-*.mjs`, เทสต์

**อยู่บน GitHub Pages หรือไม่ (จากเอกสารเท่านั้น ไม่ได้เปิดเว็บ)**
- `REQ-010:48` (2026-11-28): PM แจ้งว่าไฟล์จะดาวน์โหลดได้จากเว็บ จะค้างในประวัติ repo สาธารณะ และที่มา/license ยังไม่ได้บันทึก · เจ้าของตอบ "ขึ้นเว็บเลย" · ยกเว้นเฉพาะไฟล์ runtime v02 + manifest บนหน้า `/seyrin/` · สถานะยังเป็น REVIEW
- `REQ-010:49`: ขึ้นแล้ว `gh-pages` `2094220` (ปู v02 เป็น `seyrin-boss/boss.glb`, sha ขึ้นต้น `2e34363d5d11e475`)
- `REQ-010:52`: อัปเดตเป็น v03 `gh-pages` `ffe2cc7` (sha ขึ้นต้น `8ed6f5e570027f26`) หลังเจ้าของตอบ "อัปเดตเลย" · PM บันทึกว่าไฟล์บนลิงก์จริงตรง hash
- สรุปตามเอกสาร: **v03 อยู่บน Pages ที่ `/seyrin/seyrin-boss/`** และ **v02 เคยอยู่ จึงยังอยู่ในประวัติ branch `gh-pages`** · raw, `.blend`, texture ต้นทาง และ v01 ไม่ได้ขึ้น (`REQ-010:48`)

**ความเสี่ยง (ข้อเท็จจริงที่ทำให้เสี่ยง ไม่ใช่คำตัดสินทางกฎหมาย)**
1. ไฟล์ runtime ที่ทำจาก raw ที่ไม่ทราบ license ดาวน์โหลดได้จากเว็บสาธารณะ และค้างในประวัติ git ของ repo Public
2. ADR-018 จัด "ข้อมูลที่มาหรือเงื่อนไขสิทธิ์ยังไม่ชัด" เป็น T3 ซึ่ง "ห้ามแตกไฟล์หรือนำไปใช้ รวมถึงการทดลอง" และ "ไม่ใช่ CC0 … ถ้าห้ามแจกต่อแบบแยกไฟล์ = T4" (`docs/DECISIONS.md:201-205,215`) · ADR-015 เขียนว่า "บอส … ยังต้องเป็นต้นฉบับ" · การขึ้นเว็บเป็นข้อยกเว้นที่เจ้าของสั่งเป็นรายครั้ง (REQ-010 §5) ไม่ใช่การเปลี่ยนระดับ
3. ยังไม่ได้ลงทะเบียนใน `docs/ASSETS.md` ซึ่ง PROJECT_SYNES ข้อ 1 กำหนดให้ลงทุกชิ้น
4. `profile.ts:8` เปิดรูปปูใน 5 ruleset ขณะที่ manifest อนุมัติรูปไว้กับ `ninja-roam-1` ตัวเดียว (เรื่องขอบเขตการใช้ ไม่ใช่ license)

**ข้อมูลที่เจ้าของต้องให้ (OA-4, `docs/team/2026-12-02-des022-pm-pack.md:58`)**
1. ไฟล์ raw ได้มาจากที่ไหน: บริการ/เครื่องมือ (ชื่อและรุ่น), วันที่, บัญชีแบบฟรีหรือเสียเงิน
2. ถ้าเป็นบริการเจน 3D: เงื่อนไขการใช้ ณ วันที่สร้าง (ใช้เชิงพาณิชย์ได้หรือไม่, แจกไฟล์ต่อได้หรือไม่, ต้องให้เครดิตหรือไม่) และ prompt/ภาพอ้างอิงที่ใช้ (ถ้าใช้ภาพอ้างอิง ภาพนั้นเป็นของใคร)
3. ถ้าดาวน์โหลดมา: หน้าเว็บต้นทาง, ชื่อผู้สร้าง, ไฟล์ license
4. เจ้าของต้องการให้ไฟล์ปูบน `/seyrin/` อยู่ต่อระหว่างรอข้อมูลหรือไม่ (เป็นคำตัดสินของเจ้าของ รายงานนี้ไม่ตัดสินแทน)

---

## B. ข้อเสนอ (เฉพาะ framework ทางเทคนิค)

หลักร่วมของทุกทาง: คงตัวเลขและพฤติกรรมของ ruleset ที่มีอยู่ทุกตัว · ลำดับ/เนื้อหาการนำเสนอ (intro, เปลี่ยน phase, ชนะ, รางวัล, เพลง) เป็นดีไซน์ของทีม A · framework เป็นแค่ที่รองรับ

### B1. ทางเลือก Boss Director

**ทาง ก. Presentation-only director ฝั่ง client (ไม่แตะ `shared/`)**
- โครง: module ใหม่ใต้ `src/boss/` รับ `SimEvent[]` + snapshot แบบ `snapBoss()` หลังทุก step → state ของการนำเสนอ (`idle / intro / fight / phase-shift / defeated / reward`) นับเป็น sim tick แบบ `BossClock` → ส่งคำสั่งไป view, audio, HUD ผ่าน interface เดียว · ข้อมูลต่อบอสเป็น "presentation profile" ฝั่ง client (ชื่อ, ชุดท่าหนัก, ขนาด occluder, คลิป, cue เสียง)
- ผลดี: ไม่กระทบ determinism, golden replay, tuningHash, server เลย · ต่อยอดแบบที่ `BossClock`/`CrabFxCore` พิสูจน์แล้ว (pure, มีเทสต์) · รวม `HEAVY` 2 ที่, ชื่อบอส, สวิตช์ `starsAt` 5 จุดไว้ที่เดียว · ทำทีละส่วนได้หลัง flag
- ผลเสีย: sim ยัง hard-code บอสตัวเดียว เพิ่มบอสที่ "สู้ต่างกัน" ไม่ได้ · จังหวะที่ sim ไม่มี (เช่น หยุดเกมตอน intro, หน่วงก่อน `finished`) ทำได้แค่เป็นภาพทับ ไม่ได้หยุดเกมจริง
- ต้นทุน: **S–M** · ความเสี่ยง determinism/replay/server: **ไม่มี** (ถ้ารักษากฎ "อ่านอย่างเดียว ไม่เขียนกลับ world")
- ความเสี่ยงอื่น: draw calls ฉากบอสเกินเพดานอยู่แล้ว (KPI-001: low 62 / medium 65 เทียบเพดาน 56 / 60, `docs/qa/KNOWN_ISSUES.md:6`) director ต้องไม่เพิ่ม

**ทาง ข. Data-driven boss definition ใน `shared/`**
- โครง: `BossDef` (states, phases, ตารางท่า, เงื่อนไขเปลี่ยน phase) ใน `shared/data/` + ตัวรันทั่วไปแทน `prismback()`/`bossChoose()` · ย้ายค่าคงที่ใน A5 เข้า data · ใช้ `LevelDef.boss.kind` จริง
- ผลดี: บอสใหม่ = ข้อมูลใหม่ · server ได้ตามอัตโนมัติเพราะใช้ `createWorld` เดียวกัน · ค่าที่ซ่อนในโค้ดเข้ามาอยู่ใต้ hash
- ผลเสีย/ความเสี่ยง **สูง**:
  - determinism: ลำดับการเรียก `rng.next()` / `rng.int()` / `rng.range()` และลำดับการคำนวณ float ต้องเหมือนเดิมทุก tick ไม่เช่นนั้นผลเปลี่ยน
  - golden replay: 30 เคส (6 ruleset × 5, `rulesetGolden.test.ts:17-18`) + `combat1-golden.json` ต้องผ่านแบบ digest ตรงทุกบิต · ruleset ninja 5 ตัวก็ต้องไม่เปลี่ยน (ยังไม่ทราบว่ามี golden ครอบคลุมช่วงสู้บอสหรือไม่ ดู C)
  - tuningHash: ถ้าย้ายค่าคงที่เข้า `ENEMIES`/`NINJA_ENEMIES` hash ของ ruleset เดิมเปลี่ยน → client เก่ากับ server ใหม่ได้ `tuning-mismatch` (`server/index.ts:77`) และ fixture `golden.tuningHash` ล้ม · ต้องวาง data ใหม่ไว้นอกวัตถุที่ hash หรือออก ruleset ใหม่ ซึ่งงานนี้ห้าม
  - server: ไม่ต้องแก้โค้ด แต่ต้อง deploy พร้อม client
- ต้นทุน: **L** · ไม่มีความต้องการจริงวันนี้ เพราะยังไม่มีดีไซน์บอสตัวที่สองใน sim (DES-017 ถึง 020 เป็น graybox ที่ใช้ `prismback`)

**ทาง ค. ผสม: director ฝั่ง client ก่อน + "ตะเข็บ" เล็ก ๆ ใน `shared/` ภายหลังเมื่อมีดีไซน์**
- ขั้น 1 = ทาง ก. ทั้งหมด
- ขั้น 2 (ทำเมื่อทีม A ออกแบบบอสตัวที่สองใน sim เท่านั้น): refactor แบบไม่เปลี่ยนพฤติกรรม เช่น dispatch ตาม `LevelDef.boss.kind`, ฟิลด์ `isBoss`, ส่ง event `boss-roar` ที่ประกาศไว้แล้ว หรือ event ใหม่ที่เป็นข้อมูลเสริม
  - ผลต่อ determinism: event ที่เพิ่มไม่เปลี่ยน state ถ้าไม่แตะ rng และลำดับคำนวณ · `rulesetDigest.ts:26` ต้องอ่านดูว่ารวม events ใน digest หรือไม่ก่อนลงมือ (ยังไม่ได้ตรวจทั้งไฟล์)
  - golden: ต้องผ่านโดยไม่ regenerate fixture เป็นเกณฑ์รับงาน
  - server: ไม่ต้องแก้ · tuningHash: ไม่เปลี่ยนถ้าไม่แตะตาราง
- ต้นทุน: ขั้น 1 **S–M**, ขั้น 2 **M** · ความเสี่ยง: ขั้น 1 ไม่มี, ขั้น 2 ต่ำถึงกลาง (คุมด้วย golden)

**ทางที่แนะนำ: ทาง ค. โดยทำขั้น 1 (= ทาง ก.) เท่านั้นในตอนนี้**
- เหตุผล: 5 จาก 9 หัวข้อในตาราง A4 เป็น PARTIAL/MISSING ที่ **ฝั่งนำเสนอ** ทั้งหมด · sim และ server ทำงานครบสำหรับบอสตัวเดียวที่มี · ไม่ต้องแตะสิ่งที่ ADR-002 คุ้มครอง
- เงื่อนไขก่อนเริ่ม: ต้องมี DES จากทีม A สำหรับลำดับ intro / เปลี่ยน phase / ชนะ / รางวัล / เพลง (ADR-007) · ทีม B เขียนได้แค่ใบขอ REQ ที่ไม่มีข้อเสนอดีไซน์
- สิ่งที่ director ทำไม่ได้โดยไม่แตะ sim (ต้องให้ทีม A รู้ตอนออกแบบ): หยุด/หน่วงเวลาเกมจริง, ทำให้ผู้เล่นอมตะช่วง intro, เลื่อน `victory`

### B2. สัญญากลาง Telegraph consistency (ร่างกติกาทางเทคนิค อิง ADR-005)

กติกา T1–T4 และ T6 คือสิ่งที่โค้ดทำอยู่แล้ว เขียนให้เป็นสัญญา · T5 และ T7 มีคำถามที่ต้องให้ทีม A ตัดสิน

| # | กติกา | สถานะโค้ด |
|---|---|---|
| T1 | ทุกการโจมตีของศัตรูที่ทำดาเมจต้องมี `Telegraph` จาก `addTele()` และ event `telegraph` ก่อนโดน | ทำแล้ว (hop, rush, sweep, slam, charge, shard) |
| T2 | geometry ที่วาดต้องมาจากฟิลด์ของ `Telegraph` (`shape,x,z,dx,dz,r,w,cos`) + `CONE_INNER_R` เท่านั้น ห้ามมีค่าขนาดฝั่ง render | ทำแล้ว (`view.ts:714-716`) |
| T3 | วงเตือน `depthTest: false`, renderOrder 10 · สิ่งที่วาดทับวงได้มีแค่รายการที่ระบุ (ผู้เล่น 13, วงใต้เท้า 12, ดาวมึน 11) · เอฟเฟกต์บอสทุกชนิดต้องต่ำกว่า 10 | ทำแล้ว แต่ไม่มีเทสต์บังคับ |
| T4 | `#FF7A1A` / `#FF3355` ใช้ได้เฉพาะ material ของวงเตือน | เกือบ: `view.ts:616` และ `view.ts:639-641` ใช้สีนี้กับวงแหวน/ประกายหลังวงหมดและตอนเปลี่ยน phase → ต้องให้ทีม A ตัดสินว่านับเป็น "วงเตือน" หรือไม่ |
| T5 | ขนาดที่วาด = ระยะโดนจริง | รูปร่างตรง แต่ sim เผื่อ `P.radius × 0.5` (0.21 m) → ต้องให้ทีม A ระบุว่าสัญญาหมายถึง "จุดกลางผู้เล่น" หรือ "ขอบตัวผู้เล่น" · **ไม่เสนอแก้ตัวเลข** |
| T6 | ระดับความหนัก (สี/เสียง) มาจากแหล่งเดียว | ยังไม่: `HEAVY` ซ้ำ 2 ที่ → ย้ายเป็น map ฝั่ง client ที่เดียว (ไม่แตะ `AttackDef` เพราะอยู่ใต้ tuningHash) |
| T7 | อายุของวงเตือนเทียบกับช่วงที่อันตรายจริง | ท่าพุ่ง: วงหายตอนเริ่มวิ่ง (A6) → เป็นคำถามดีไซน์ ส่งทีม A |

**เทสต์อัตโนมัติที่มี**
- `tests/sim.test.ts:77-92` เวลาเตือนขั้นต่ำ 0.65 s, พุ่งตามนานกว่าพุ่งปกติ, คูลดาวน์หลบสั้นกว่า windup สั้นสุด
- `tests/sim.test.ts:121-140` `insideTele` สามรูปร่าง
- `tests/crabFx.test.ts` (เอฟเฟกต์ปูเกิดจากวงที่หมดเวลาจริง, วงที่ถูกยกเลิกไม่มีเอฟเฟกต์, ไม่ใช้สีวงเตือน), `tests/bossClock.test.ts`
- `tests/rulesetGolden.test.ts` (digest รวม `w.tele`, `rulesetDigest.ts:26`)
- นอก `npm test`: `tools/qa/tele-roi.mjs` (สีขอบวงจริงบนจอ), `tools/qa/crab-same-result.mjs`

**เทสต์ที่ขาด (เสนอเพิ่ม ไม่แตะ `shared/`)**
1. เทสต์ fairness ชุดเดิมวนบน `NINJA_ENEMIES` ด้วย (วันนี้ตรวจเฉพาะ `ENEMIES`)
2. เทสต์ผูก `charge.w === 2 × (radius + PLAYER.radius)` ทั้งสองตาราง
3. เทสต์ระดับ sim: จำลองสู้บอสหลาย seed แล้วยืนยันว่า event `hit` ที่ `byPlayer: false` ทุกครั้งมี telegraph id ที่เคยประกาศก่อนหน้า ≥ เวลาขั้นต่ำ (ตรวจ T1)
4. เทสต์ผูก render กับ sim: ฟังก์ชัน pure ที่คืน geometry ของวง (แยกจาก `makeTele`) เทียบกับ `insideTele` บนตารางจุด ด้วย pad ที่ sim ใช้จริง (ตรวจ T2/T5 หลังทีม A ตอบ)
5. เทสต์ static: สแกน `src/` หา `ff7a1a|ff3355` นอกรายการไฟล์ที่อนุญาต (ตรวจ T4)
6. เทสต์ renderOrder: material/mesh ของเอฟเฟกต์บอสทุกตัว < 10 (ตรวจ T3; ปูมีแล้วโดยค่าคงที่ `renderOrder = 5`, `crabBoss.ts:58`)
7. งานค้างเดิม backlog ข้อ 5 (PROJECT_SYNES ข้อ 6): ตรวจอัตโนมัติว่าวงเตือน/ผู้เล่นไม่ถูกบัง ยังไม่มี

### B3. โมเดลที่ควรใช้ขั้นถัดไป (CLAUDE.md ข้อ 5.2)
- เขียน REQ ถึงทีม A (ลำดับการนำเสนอบอส + คำถาม T4/T5/T7): Opus
- ทำ director ขั้น 1 และเทสต์ข้อ 1–6 หลังได้ DES: Sonnet · ถ้าถึงขั้น 2 (ตะเข็บใน `shared/`): Fable ตรวจแผน determinism ก่อน

---

## C. สิ่งที่ยังไม่ทราบ

1. ที่มา เครื่องมือ และ license ของ `mon_boss_crab_raw_v01.glb` (OA-4) · ไฟล์และเอกสารทุกฉบับเขียนว่าไม่ทราบ
2. สถานะจริงของ Pages คืนนี้ (ไม่ได้เปิดเว็บหรือ fetch `gh-pages`) · รายงานอ้าง `REQ-010:48-52` เท่านั้น · ไม่ทราบว่าหลัง `ffe2cc7` มีการอัปเดต `/seyrin/` ที่เปลี่ยนไฟล์ปูอีกหรือไม่ (PROJECT_SYNES:83 อ้าง gh-pages `40cb151`)
3. golden fixture 30 เคสครอบคลุมช่วงสู้บอส/phase 2 กี่เคส และ ruleset ninja 5 ตัวมี golden ระดับ digest หรือไม่ (ไม่ได้เปิด `tests/fixtures/ruleset-golden.json` และ `tests/ninjaRun.test.ts` ทั้งไฟล์; `node` ไม่อยู่ใน PATH ของ shell ที่ใช้)
4. `rulesetDigest` รวมรายการ event ใน digest หรือไม่ (มีผลต่อทาง ค. ขั้น 2)
5. ด่าน ninja 2–5: บรรยากาศลานบอส (`arenaWeight` z ตายตัว) และกล้องทำงานถูกตำแหน่งหรือไม่ · ไม่ได้รันเกม
6. เมื่อแสดงรูปปู แถบชื่อบอสแสดงข้อความใด (โค้ด HUD ใช้ `ENEMIES.prismback.nameTh`; มี `reviewHud().name()` ใน `src/seyrin/reviewLabel.ts:8` ที่ยังไม่ได้ไล่อ่าน)
7. ผลของ director ต่อ draw calls และ FPS บน Android / iPhone / PC: **ยังไม่ได้ทดสอบ** ทุกแพลตฟอร์ม
8. คำตอบของทีม A ต่อ T4, T5, T7 และดีไซน์ลำดับ intro / phase / ชนะ / รางวัล / เพลง · แหล่งเสียง/เพลง (OA-5)
9. คืนนี้ไม่ได้รัน `npm test` · จำนวนเทสต์ที่ผ่านล่าสุดในเอกสารคือ 646/646 (`REQ-010:52`, 2026-11-28)
