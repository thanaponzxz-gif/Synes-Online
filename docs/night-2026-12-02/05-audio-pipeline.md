# N-05 · สำรวจ Audio Pipeline (อ่านอย่างเดียว) · 2026-12-02

> ผู้เขียน: Audio/Gameplay Engineer (agent กะกลางคืน) · อ่านโค้ดและเอกสารใน worktree `pm-main` เท่านั้น ไม่ได้รันเกม ไม่ได้ฟังเสียง ไม่ได้ทดสอบบนเครื่องจริง
> แยกส่วน: **A = ข้อเท็จจริง (อ้าง file:line)** · **B = ข้อเสนอเชิงเทคนิค** · **C = ยังไม่ทราบ/คำถาม**
> ขอบเขต: ไม่ตัดสินดีไซน์เสียง (เสียงควรเป็นอย่างไร) ซึ่งเป็นของทีม A · ไม่ตัดสิน OA-5 แทนเจ้าของ · ไม่เสนอแก้ `shared/**`

---

## ส่วน A · ข้อเท็จจริง

### A1. สถาปัตยกรรมปัจจุบัน

ไฟล์เดียว `src/audio.ts` (42 บรรทัด) คลาส `Sfx` + ตัวเล่นเสียงเสริม `playTones` ใน `src/seyrin/ninjaSfx.ts`

| หัวข้อ | สิ่งที่โค้ดเป็นจริง | หลักฐาน |
|---|---|---|
| เอนจิน | WebAudio (`AudioContext` หรือ `webkitAudioContext`) สร้างแบบ lazy ใน `unlock()` ไม่มีไฟล์เสียงใดๆ | `src/audio.ts:4-10`, หัวไฟล์บรรทัด 1 |
| master | `GainNode` เดียว ค่า 0.5 (หรือ 0 ถ้า muted) ต่อเข้า `destination` ไม่มี bus แยก (SFX/UI/music), ไม่มี compressor/limiter | `audio.ts:8` |
| ชนิด voice | ทุกเสียง = `OscillatorNode` + `GainNode` ต่อครั้ง (envelope ด้วย exponentialRamp) หรือ `AudioBufferSource` ของ noise ที่สร้าง buffer ใหม่ทุกครั้ง + `BiquadFilter` bandpass | `audio.ts:14-27` |
| **จำนวน voice** | **ไม่มีเพดาน, ไม่มี priority, ไม่มี rate limit** เล่นซ้อนได้ไม่จำกัด (เช่น `victory()` สร้าง 7 osc ในคำสั่งเดียว `audio.ts:39`, `skill()` 4 osc `audio.ts:34`) | `audio.ts` ทั้งไฟล์ |
| noise | สร้าง `AudioBuffer` ใหม่ทุกครั้ง ยาว `sampleRate*dur` และเติมด้วย **`Math.random()`** (ฝั่ง client ไม่ขัดกฎ `shared/`) | `audio.ts:23-24` |
| ปลดล็อก iOS | `unlock()` เรียกจากตัวจัดการ click ปุ่มเริ่ม (`startGame()` บรรทัดแรก) = อยู่ใน user gesture · ถ้ามี ctx แล้วและ `suspended` ก็ `resume()` · ปุ่ม "เล่นต่อ" ของหน้าจอกลับจากพื้นหลังเรียก `sfx.unlock()` อีกครั้ง | `src/main.ts:208`, `main.ts:359`, `audio.ts:5` |
| ไม่มี | ไม่มีการดักเหตุการณ์ `statechange` ของ ctx, ไม่จัดการสถานะ `interrupted` ของ iOS, ไม่เล่น silent buffer เพื่อปลดล็อก (ค้นด้วย grep ไม่พบ) | grep `statechange\|interrupted` ใน `src` ไม่มีผล |
| ปุ่มปิดเสียง | checkbox `#chk-sound` ในเมนูหยุดชั่วคราว (ค่าเริ่มต้นเปิด) → `sfx.setMuted(!checked)` ตั้ง `master.gain = 0` และ `tone/noise` return ทันทีเมื่อ muted · **ไม่บันทึกค่าลง localStorage** (grep `localStorage` ใน `main.ts` พบแค่ `synes.player`) | `index.html:67`, `main.ts:373`, `audio.ts:11,15,22`, `main.ts:166,191` |
| pause | `pause()` เรียก `sfx.suspend()` (`ctx.suspend()`), `resume()` เรียก `sfx.resume()` · เมื่อแท็บถูกซ่อน/`pagehide` ก็ pause | `main.ts:348-356`, `main.ts:376-377` |
| เวลาเริ่มเสียง | เสียงเริ่มที่ `ctx.currentTime + delay` ตอนที่รับ event (ไม่ผูกกับ render frame) · sim วิ่ง 30 Hz สูงสุด 8 tick/frame | `audio.ts:16`, `main.ts:275` |
| เสียงที่ไม่ใช่ SFX | **ไม่มีเพลงพื้นหลัง, ไม่มี ambience, ไม่มีเสียงเท้า** (grep `music\|bgm\|footstep\|new Audio\|howler` ไม่พบนอกคำว่า ambient ของแสง) | grep `src/**` |

### A2. รายชื่อเสียงทั้งหมดที่มี (ทุกฟังก์ชันใน `Sfx`)

| ฟังก์ชัน | บรรทัด | ชนิด/ส่วนประกอบ | จำนวน osc/noise ต่อครั้ง |
|---|---|---|---|
| `tone()` (ตัวช่วยส่วนตัว) | `audio.ts:14-20` | osc + gain, attack 10 ms, release exponential | – |
| `noise()` (ตัวช่วยส่วนตัว) | `audio.ts:21-27` | buffer noise ลดเชิงเส้น + bandpass | – |
| `swing(step)` | `audio.ts:28` | noise 0.12 s (bandpass 2200+500·step Hz) + triangle 660+110·step Hz | 1 noise + 1 osc |
| `hit(crit)` | `audio.ts:29` | square 520 Hz (crit 880) 0.12 s เลื่อนลง; crit เพิ่ม sine 1320 Hz 0.25 s | 1–2 osc |
| `hurt()` | `audio.ts:30` | sawtooth 180 Hz 0.25 s + noise 400 Hz | 1 osc + 1 noise |
| `dodge()` | `audio.ts:31` | noise 0.18 s bandpass 900 Hz | 1 noise |
| `perfect()` | `audio.ts:32` | sine 1046/1568/2093 Hz ซ้อน 3 ชั้น | 3 osc |
| `warn(heavy)` | `audio.ts:33` | triangle 440 Hz หรือ sawtooth 220 Hz (heavy) เลื่อนขึ้น 0.35 s | 1 osc |
| `skill()` | `audio.ts:34` | sine อาร์เพจโจ 523/659/784/1046 Hz | 4 osc |
| `heal()` | `audio.ts:35` | sine 784/988/1175 Hz | 3 osc |
| `roar()` | `audio.ts:36` | sawtooth 90 Hz 0.9 s + noise 0.8 s | 1 osc + 1 noise |
| `stun()` | `audio.ts:37` | square 1400 Hz + noise 0.4 s | 1 osc + 1 noise |
| `gate()` | `audio.ts:38` | sine 392 Hz 0.6 s | 1 osc |
| `victory()` | `audio.ts:39` | triangle 7 โน้ต | 7 osc |
| `defeat()` | `audio.ts:40` | triangle 4 โน้ตลง | 4 osc |
| `tap()` | `audio.ts:41` | sine 880 Hz 0.05 s (เสียงปุ่ม UI) | 1 osc |
| `ninjaTones()` + `playTones()` | `ninjaSfx.ts:11-34` | triangle gain 0.12 attack 5 ms/release 30 ms ตามบรีฟ DES-007 §3.4 · เข็ม 880 Hz/60 ms; mark ถูกกิน 660→880 Hz; perfect 1174.66 Hz/100 ms; อัลติ 3 pulse 587.33/783.99/1174.66 Hz | 1–2 osc ต่อ event |

### A3. event → เสียง (ตัวรับ event ฝั่ง client)

จุดเรียกอยู่ที่เดียว `handleEvents()` ใน `src/main.ts:301-327` (`simStep()` เรียก `seyrin.afterStep` ก่อน แล้ว `handleEvents` — `main.ts:260-261`) และ `ninjaFx.afterStep` เรียก `playTones` (`src/seyrin/ninjaFx.ts:105`)

| SimEvent | เสียงที่เล่น | หลักฐาน |
|---|---|---|
| `swing` | `sfx.swing(step)` | `main.ts:310` |
| `hit` byPlayer | `sfx.hit(crit)` (ไม่แยกแหล่งที่มา ทั้งที่ `hit` ของนินจามี `sourceActionKind`/`pulseIndex` — `world.ts:18-24`) | `main.ts:311` |
| `hit` !byPlayer | `sfx.hurt()` | `main.ts:311` |
| `dodge` | `sfx.dodge()` | `main.ts:312` |
| `perfect` | `sfx.perfect()` เฉพาะเมื่อ **ไม่มี** ninjaFx · ถ้ามี ninjaFx ใช้ `playTones` (1174.66 Hz) แทน | `main.ts:313`, `ninjaSfx.ts:16` |
| `skill` | `sfx.skill()` | `main.ts:314` |
| `skill-hit` slot 2 / slot 3 | `sfx.swing(2)` / `sfx.skill()` (นำเสียงเก่ามาใช้ซ้ำ มีคอมเมนต์ว่า DES ไม่มี spec เสียง) | `main.ts:315-316` |
| `heal` | `sfx.heal()` | `main.ts:317` |
| `telegraph` | `sfx.warn(heavy)` heavy = ท่า `slam`/`charge` | `main.ts:318` |
| `boss-start`, `boss-phase` | `sfx.roar()` | `main.ts:319` |
| `stun` | `sfx.stun()` | `main.ts:320` |
| `gate` | `sfx.gate()` (เล่นทั้งเปิด/ปิด ไม่แยก `open`) | `main.ts:321` |
| `player-down` | `sfx.defeat()` | `main.ts:322-323` |
| `victory` | `sfx.victory()` | `main.ts:334` |
| ปุ่ม UI (auto, pause, retry, start, auto-close) | `sfx.tap()` | `main.ts:73-75,208,324,357` |
| `needle-spawn`, `mark-consume`, `perfect`, `attack-pulse(lumen_loom)` | `playTones` | `ninjaSfx.ts:14-17` |
| **ไม่มีเสียง:** `potion`, `death`, `pillar-break`, `pillars-regrow`, `boss-roar`, `interrupt`, `respawn`, `checkpoint`, `hint`, `dodge-early`, `auto-off`, `action-start/cancel`, `attack-pulse` (ยกเว้นอัลติ), `field-*`, `needle-move/hit/despawn`, `mark-set/expire`, `meter-change`, `skill-start`, `skill-cancel` | – | ไม่มี case ใน `main.ts:309-326` และ `ninjaTones` |

หมายเหตุ: `boss-roar` มีใน type (`world.ts:31`) แต่ grep `events.push` ใน `shared/sim/world.ts` และ `ninjaWorld.ts` ไม่พบการ push ที่ใด

### A4. ตารางหมวดเสียง (ตามที่ขอ)

| หมวด | สถานะ | หลักฐาน/เหตุผล |
|---|---|---|
| UI | **PARTIAL** | มีแค่ `tap()` เสียงเดียว `audio.ts:41` · ใช้กับ 5 จุด · ไม่มีเสียง cooldown พร้อม, เปิด/ปิดแผง, ปุ่มสกิลไม่พร้อม, ไม่มีเสียงกดสกิล |
| Footsteps | **MISSING** | ไม่มีฟังก์ชันและไม่มีผู้เรียก (grep `footstep`) · state ที่อ่านได้: `ps.moving` (`world.ts:113`) |
| Weapon swing | **PARTIAL** | `swing(step)` มี (`audio.ts:28`) แต่ ruleset นินจา **ไม่ส่ง event `swing`** (ดู A5) จึงเงียบในโหมด Seyrin · สกิล 2 ของ ruleset เดิมยืม `swing(2)` (`main.ts:316`) |
| Attack impact | **PARTIAL** | `hit()` เป็นเสียงเดียวไม่แยกท่า/ชนิดศัตรู/แหล่งที่มา (`audio.ts:29`, `main.ts:311`) · `hurt()` สำหรับผู้เล่นโดน (`audio.ts:30`) |
| Critical hit | **EXISTS (พื้นฐาน)** | `hit(crit=true)` เพิ่มโน้ต 880/1320 Hz (`audio.ts:29`) · ruleset นินจาส่ง `crit` ใน event (`ninjaWorld.ts:386`) |
| Dodge | **EXISTS** | `dodge()` (`audio.ts:31`), `perfect` มีสองชุด (`audio.ts:32`, `ninjaSfx.ts:16`) · ไม่มีเสียงของ `dodge-early` (หลบเร็วไป) |
| Skill activation | **PARTIAL** | ruleset เดิม: `skill()` (`main.ts:314`) · นินจา: สกิล 1 มีเสียงตอนเข็มออก `needle-spawn` (`ninjaSfx.ts:14`) แต่ **สกิล 2 `chime_storm` และสกิล 3 `resonant_knot` ไม่มีเสียงเริ่มท่า** (ไม่มี case สำหรับ `action-start`/`field-spawn`) และ `skill`/`skill-start` ไม่ถูกส่งในโหมดนินจา (ดู A5) |
| Ultimate | **PARTIAL** | มีโน้ตอาร์เพจโจ 3 pulse ตอน `attack-pulse` ของ `lumen_loom` (`ninjaSfx.ts:17`) ไม่มีเสียงเริ่มท่า/ไม่มีเสียงหัก meter · ไม่มีเสียงเมื่อมิเตอร์เต็ม (`meter-change` ไม่มีผู้ฟัง) |
| Monster | **MISSING** | ไม่มีเสียงมอนสเตอร์ทั่วไป (ตาย, ถูกตี, เตรียมโจมตี) · มีแต่ `warn()` ตอน telegraph (เป็นเสียงเตือนผู้เล่น ไม่ใช่เสียงมอน) `main.ts:318` · `death` ไม่มีผู้ฟัง |
| Boss | **PARTIAL** | `roar()` ตอน `boss-start`/`boss-phase`, `stun()` ตอนบอสล้ม, `warn(heavy)` ตอน telegraph (`main.ts:318-320`) · ไม่มีเสียงชนเสา `pillar-break`, ไม่มีเสียงบอสตาย |
| Environment | **PARTIAL** | มีเฉพาะ `gate()` (`main.ts:321`) · ไม่มี ambience ทุ่ง/ลม/คริสตัล, ไม่มีเสียงเสาแตก/งอกใหม่ |
| Background music | **MISSING** | ไม่มีโค้ดเพลง (grep) |
| Victory | **EXISTS** | `victory()` 7 โน้ต (`audio.ts:39`, `main.ts:334`) |
| Reward | **MISSING** | ไม่มีเสียงตอนรางวัลแสดง (`hud.setReward` ไม่เรียก sfx `main.ts:338-346`) · มี `heal()` และ `defeat()` แต่ไม่ใช่รางวัล |

### A5. ช่องว่าง Audio Events: ruleset เดิม vs ruleset นินจา (ยืนยันจากโค้ด)

**ruleset เดิม (`World.step`) ส่ง:** `swing` (`world.ts:281`), `skill` (`:250`), `skill-start` (`:344`), `skill-hit` (`:330`, `:362`), `potion` (`:263`), `heal` (`:337`), `dodge` (`:244`, ไม่มี payload), `perfect` (`:416`), `hit` (`:389`, `:422`), `death` (`:396`), `victory` (`:397`), `gate`, `boss-start` (`:756`), `boss-phase` (`:586`), `telegraph` (`:461`), `stun` (`:567`, `:574`), `pillar-break` (`:567`), `interrupt` (`:403`), `player-down` (`:430`), `respawn` (`:452`), `checkpoint` (`:748`)

**ruleset นินจา (`ninjaWorld.ts`) ส่งเองจากไฟล์ตัวเอง:**
`potion` (`:149`), `action-start` (`:191`, มี `kind` + `step` + ตำแหน่ง/ทิศ), `dodge` (`:212`, มี `id`, `dashX/Z`), `heal` (`:316`), `attack-pulse` (`:326`, `:345`), `hit` (`:386`, `:470`, มี `sourceActionKind`, `pulseIndex`, `counterApplied`, `targetStunnedAtHit`, `markConsumed` จาก `HitSource` `world.ts:18-21`), `perfect` (`:463`, มี `dodgeId`), `mark-consume` (`:380`), `meter-change` (`:448`), `dodge-early` (`:471`), `player-down` (`:484`), `action-cancel`, `needle-*`, `mark-*`, `field-*`
**และได้จาก `World` ที่ `ninjaWorld` สืบทอด** (ยืนยัน: ใช้ `updateTelegraphs`, `kill` ผ่าน `super.kill` `ninjaWorld.ts:266`, `super.prismback` `:257`, header คอมเมนต์ `ninjaWorld.ts:3` บอกว่า enemies/telegraphs/gates/triggers/checkpoints เป็นของ World): `telegraph`, `stun`, `boss-start`, `boss-phase`, `pillar-break`, `gate`, `death`, `victory`, `checkpoint`

**ยืนยัน: ruleset นินจาไม่ส่ง `swing`, `skill`, `skill-start`, `skill-hit`, `skill-cancel`** (grep `t: 'swing'|t: 'skill` ใน `ninjaWorld.ts` ไม่พบผล; พบ `'swing'` แค่ที่ `world.ts:281` ในโค้ดคอมโบเดิม) ผลคือในโหมด Seyrin `case 'swing'`, `case 'skill'`, `case 'skill-hit'` ใน `main.ts:310,314,316` **ไม่ทำงานเลย**

**state/event ฝั่ง client ที่อ่านแทนได้โดยไม่แก้ sim:**

| สิ่งที่ต้องการรู้ | แหล่งอ่าน | หมายเหตุ |
|---|---|---|
| จุดเริ่มท่าตี + ลำดับท่า (0/1/2) | event `action-start` (`kind === 'attack'`, `step`) — `ninjaWorld.ts:191`, type `world.ts:48` | ตรงกว่า `swingT` · `ninjaFx.ts:101` ใช้อยู่แล้วเพื่อเก็บ step ให้กล้อง |
| จุดเริ่มสกิล/อัลติ/หลบ/ยา | `action-start` + `kind` ∈ `echo_needle`/`chime_storm`/`resonant_knot`/`lumen_loom`/`dodge`/`potion` (`world.ts:15`) | ได้ครบทุกสกิลจาก event เดียว |
| จังหวะ damage ของ action (แม้ไม่โดนใคร) | `attack-pulse` `kind`, `pulseIndex` (`ninjaWorld.ts:326`) | ใช้เป็นตำแหน่ง "ฟิ้ว" ที่ตรงช่วง hit ได้ |
| ท่าตีใช้เวลาเท่าไร/อยู่กลางท่าไหม | `world.ps.swingT` (>0 ระหว่าง attack, `ninjaWorld.ts:507`), `ps.swingDur` (`:508`) | ใช้ตรวจขอบขาขึ้น 0→>0 ได้ ซึ่งเป็นแนวที่ pack C5 เสนอ แต่ **เสี่ยงเล่นซ้ำ/ข้ามท่า**: คอมโบต่อเนื่องที่ `swingT` ไม่ลงถึง 0 ระหว่างท่า (ต้องตรวจจากโค้ดจริงว่า `mirror()` กำหนด `swingT` อย่างไรตอนต่อท่า) และการวัดที่ sim step หลาย tick/frame ได้ ดังนั้น `action-start` เชื่อถือได้กว่า |
| ตีโดนอะไร ด้วยท่าอะไร | `hit.sourceActionKind`, `pulseIndex`, `crit`, `targetStunnedAtHit`, `markConsumed`, `counterApplied` | แยกเสียงปะทะต่อท่า/ต่อจังหวะได้ (`world.ts:18-24`) |
| มิเตอร์เต็ม/หักอัลติ | `meter-change` (`ninjaWorld.ts:448`) | ปัจจุบันไม่มีเสียง |
| หลบเร็วไป | `dodge-early` (`ninjaWorld.ts:471`) | ปัจจุบันไม่มีเสียง |
| ยกเลิกท่า | `action-cancel` | ใช้ตัดเสียงยาวที่ค้างอยู่ได้ถ้าทำเสียงแบบมีหาง |
| กำลังเดิน | `world.ps.moving` (`world.ts:113`) | ใช้ทำ footsteps ได้ ยังไม่ทราบว่าใน ninja mirror มีการอัปเดตหรือไม่ (ดู C) |

ข้อสังเกตเพิ่ม: `hit` ถูกส่งต่อ 1 event ต่อเป้าหมายต่อ pulse (`ninjaWorld.ts:386`) ไม่มี rate limit ในตัวเล่นเสียง ท่าที่โดนหลายเป้าในครั้งเดียว (เช่น `chime_storm` หลาย pulse, `lumen_loom`) จะสร้างเสียง `hit` ซ้อนจำนวนเท่าเป้า ยังไม่ได้วัดจำนวนจริง

### A6. License ของ audio asset ที่มี

| แพ็ก | สถานะในเอกสาร | หลักฐาน | ไฟล์อยู่ที่ไหน |
|---|---|---|---|
| เสียงสังเคราะห์ของโปรเจกต์ (`src/audio.ts`) | เป็นของโปรเจกต์ ไม่ต้องตรวจ license | `docs/ASSETS.md:12`, ADR-003 (`docs/DECISIONS.md:30-35`) | ในโค้ด |
| **Ovani Sound · Sound FX Starter Pack Vol. 1** (288 wav) | **T3 ยังไม่ยืนยัน license** (มีแค่ PDF ลิงก์ terms, ต้องอ่านที่ ovanisound.com) · ห้ามแตกไฟล์/ห้ามทดลองระหว่าง T3 · แม้ผ่านยังติดกฎ ADR-003/010 | `docs/art/ASSET_LIBRARY_STATUS.md:32`, นิยาม T3 `docs/DECISIONS.md` ADR-018 | ตามทะเบียน: `SYNES_ASSETS\ASSET_LIBRARY\` นอก git · **ไม่พบไฟล์เสียงใน repo** (find `*.wav/ogg/mp3/m4a/flac` ไม่เจอ) · ผมไม่ได้เปิดโฟลเดอร์นั้น (ไม่พบที่ `%USERPROFILE%\SYNES_ASSETS\ASSET_LIBRARY` ในเครื่องที่รัน; ไม่ทราบตำแหน่งจริง) |
| **Vefects · Zap VFX for Godot 1.0.3** (มี 5 wav) | **T4 ห้ามใช้ในเกม** (EULA เฉพาะ ไม่ใช่ CC0, ห้ามแจกต่อรูปแยกไฟล์ แต่ repo/Pages เป็นสาธารณะ) | `ASSET_LIBRARY_STATUS.md:31` | นอก git |
| เสียงเรื่อง CC0 อื่นๆ | **ไม่พบแถวในทะเบียน** (แพ็ก CC0 ที่ลงทะเบียนเป็นภาพ/3D ทั้งหมด) | `ASSET_LIBRARY_STATUS.md:25-30` | – |
| นโยบายรวม | "UI, เสียง = T4 ในเกม คงตาม ADR-003/ADR-010 จนเจ้าของตัดสินแยก" | `docs/DECISIONS.md` ADR-018 ตารางขอบเขต | – |

DES-022 §4 เขียนเสียงเป็น "original or licensed" (`DES-022-prismatic-fantasy-v2.md:56`) pack ระบุขัดกับ ADR-003/018 เป็นข้อ C4 และ OA-5 ค้างเจ้าของ (`docs/team/2026-12-02-des022-pm-pack.md:33,59`) · DES-007 §3.4 ระบุเสียงเป็นสังเคราะห์ต้นฉบับ triangle (`DES-007-hero-ninja.md:106`) และ DES-007 ไม่ให้ส่งไฟล์/ใช้เสียงภายนอก

---

## ส่วน B · ข้อเสนอ (เชิงสถาปัตยกรรม ไม่ใช่ดีไซน์เสียง)

### B1. Audio Event Mapping แยกจาก Simulation

หลักการ: ไม่แตะ `shared/**` ไม่เพิ่ม event ให้ sim · อ่านจาก `SimEvent` ที่ส่งอยู่แล้ว (ตัวรับเดียวคือ `handleEvents` และ `afterStep`) · sim ไม่รู้จักเสียง

**โครงสร้างที่เสนอ** (ไฟล์ใหม่ฝั่ง client เช่น `src/audio/` ยังไม่ได้ทำ ต้องสั่งงานก่อน):

1. **Cue ID** = ชื่อกลางที่เสียงอ้างถึง ไม่ใช่ชื่อ event เช่น `swing.1`, `impact.light`, `skill.needle.release` (ชื่อด้านบนเป็นตัวอย่างโครงสร้าง ไม่ใช่การเลือกเสียง)
2. **ตารางแปล event → cue (ข้อมูล)** ลักษณะ JSON/TS const:

| คีย์ที่จับ (event) | เงื่อนไข (field จาก event) | cue ที่ขอ |
|---|---|---|
| `action-start` | `kind==='attack'`, `step` | cue ต่อ step (3 ตัวเลือกตามจำนวน step ใน DES-022: 11/12/18 tick) |
| `action-start` | `kind` เป็นสกิล/อัลติ/หลบ/ยา | cue ต่อ kind |
| `hit` | `byPlayer`, `sourceActionKind`, `pulseIndex`, `crit`, `markConsumed`, `targetStunnedAtHit` | cue ปะทะ |
| `hit` | `!byPlayer` | cue ผู้เล่นโดน |
| `attack-pulse` | `kind`, `pulseIndex` | cue จังหวะย่อย (อัลติ) |
| `telegraph`, `stun`, `boss-*`, `pillar-break`, `gate`, `death`, `victory`, `player-down`, `perfect`, `dodge`, `dodge-early`, `heal`, `potion`, `meter-change` | ตามต้องการ | cue ต่อ event |
| ไม่มี event (ใช้ state) | ดูข้อ B3 | footsteps, ambience |

3. **ตารางแปล cue → ตัวสร้างเสียง (profile)**: `{ kind: 'synth', recipe: ... }` ปัจจุบัน หรือ `{ kind: 'sample', url, ... }` ถ้าเจ้าของเลือกตัวเลือก ข ใน B5 โครงนี้ทำให้เปลี่ยนจากสังเคราะห์เป็นไฟล์ได้โดยไม่แก้ตารางแปล event
4. **Per-character override**: ชั้นซ้อน `cueTable[characterId]?.[cue] ?? cueTable.default[cue]` โดย `characterId` มีอยู่แล้วฝั่ง client คือ `pickId` ที่เลือกบนหน้าจอเริ่ม (`seyrin` หรือ KayKit) `main.ts:166` และ `kk.playerChoice(pickId)` (เป็นการอ่านค่าที่มีอยู่ ไม่ได้ยืนยันว่า `pickId` เข้าถึงได้จากโมดูลเสียงโดยตรง ต้องส่งผ่านพารามิเตอร์)
5. **ตรวจความสอดคล้อง** (ทดสอบอัตโนมัติ): ทุก `SimEvent['t']` ต้องอยู่ในตารางหรืออยู่ในรายการ "ตั้งใจไม่มีเสียง" เพื่อกันกรณีเพิ่ม event แล้วเสียงหาย (เหมือนช่องว่างปัจจุบัน A3)

**จุดเชื่อมที่ใช้ได้ (ไม่แตะ shared/):**
- `main.ts:301 handleEvents(evts)` เหมาะกับ event จาก ruleset ทั้งสอง (ใช้อยู่แล้ว)
- `ninjaFx.afterStep` (`ninjaFx.ts:105`) เหมาะกับเสียงที่ผูกกับ world นินจา (เช่น เปิดช่องจัดการเฉพาะ ruleset) ปัจจุบัน `playTones` ถูกเรียกที่นี่ ควรรวมเข้าตารางเดียวเพื่อไม่ให้มี 2 ทาง (`main.ts:311` + `ninjaSfx`) ที่ทับซ้อนกัน เช่น `perfect` ต้องมีแฟล็ก `if (!ninjaFx)` ที่ `main.ts:313` อยู่ตอนนี้
- state ที่ต้องอ่านทุก frame (footsteps/ambience) → `view`/`beforeRender` หรือ `frame()` ไม่ใช่ `handleEvents`

### B2. เสียงที่ผูกกับ event ที่หายไป (ไม่ได้ออกแบบเสียง แค่ระบุจุดที่ตารางต้องมีช่อง)
`action-start` (swing/สกิล 2-3/ยา), `hit.sourceActionKind`, `meter-change`, `dodge-early`, `potion`, `pillar-break`, `death`, `respawn`/`checkpoint`, `field-spawn/end`, `mark-set/expire` · ว่าเสียงควรเป็นแบบใดให้ทีม A ตัดสิน

### B3. สิ่งที่ไม่มี event ต้องอ่านจาก state
- **footsteps/ambience:** ใช้ `world.ps.moving` หรือตำแหน่งผู้เล่นเทียบ tick ก่อนหน้า (state ฝั่ง client ที่มีอยู่แล้ว) และสถานะกำลัง action `world.ps.dodgeT/castT/drinkT/swingT` (`ninjaWorld.ts:507-513`) เพื่อไม่เล่นขณะ action · ต้องตรวจก่อนว่า field เหล่านี้ถูก mirror ในโหมดนินจาครบ (บรรทัดที่อ่านแล้วยืนยัน `swingT`, `dodgeT`, `drinkT`, `castT`; ไม่ได้อ่านว่า `ps.moving` ถูกอัปเดตใน ninja หรือไม่ ดู C)
- **เพลง/ambience:** เริ่มจาก `state` ใน `main.ts` (`menu/playing/paused/done`) และ `world.bossStarted` (`world.ts:97`) ซึ่งเป็น field สาธารณะ

### B4. ผลต่อ C5 (swing)
ข้อเสนอ: ใช้ `action-start` (`kind==='attack'`, `step`) เป็นตัวกระตุ้นแทนการสังเกต `swingT` เพราะเป็น event จาก sim ที่เกิดครั้งเดียวต่อท่า มี `step` ติดมา และ `ninjaFx` ใช้อยู่แล้ว (`ninjaFx.ts:101`) ไม่ต้องแก้ sim แนวเดียวกับที่ pack C5 ต้องการ (ไม่แก้ sim) ถ้าทีม A ยืนยันว่า "จังหวะที่ฟิ้ว" ต้องตรงกับ hit marker (5/5/9 tick) ให้ใช้ `attack-pulse` (`ninjaWorld.ts:326`) แทน หรือหน่วงด้วย `delay` ของ `tone()` (ค่าหน่วงต้องมาจากทีม A)

### B5. ตัวเลือกสำหรับ OA-5 (ไม่ตัดสินแทนเจ้าของ)

| | ก. สังเคราะห์ทั้งหมด (คงตาม ADR-003) | ข. แก้ ADR ให้ใช้ CC0 ที่ตรวจแล้ว |
|---|---|---|
| ขนาดโหลด | ศูนย์ (ไม่มีไฟล์) | เพิ่ม · ขึ้นกับจำนวนและรูปแบบ (ไฟล์ wav ดิบใหญ่ ควรแปลง ogg/mp3/m4a ก่อน ยังไม่ได้ประมาณตัวเลข) ต้องวัดเพราะ GitHub Pages ทำงานแบบ static |
| งานที่ต้องทำ | ขยายชุด recipe + ตารางแปล (B1) | ตารางแปล (B1) + ท่อโหลดไฟล์/decode (`decodeAudioData`) + การบีบอัด + ตรวจ license รายไฟล์ + ลงทะเบียน `ASSETS.md` + แก้ ADR-003/018 |
| คุณภาพที่ทำได้ | โทนสะอาดแบบ chiptune/ระฆัง (เหมาะกับ "แสงมีเสียง" ตามบรีฟ) เสียง impact หนักๆ/ลมฟิ้วสมจริงทำยากกว่า ยังไม่ได้ทดลอง | เสียงสมจริงหลากหลายกว่า เสี่ยงไม่เข้ากับโทน Synes ต้องให้ทีม A ตรวจ |
| สิทธิ์ | ไม่มีความเสี่ยง | ต้องมีไฟล์ license ที่อ่านได้ + CC0 จริง (ต้องดูไฟล์ในแพ็ก ไม่ใช่แค่ชื่อ) · Ovani ปัจจุบัน T3 (ยังไม่ยืนยัน) · Zap = T4 ใช้ไม่ได้ |
| ผลต่อกฎ | ไม่แก้ ADR | แก้ ADR-003/018 + ADR-010 ("เสียงต้องเป็นต้นฉบับ") + PROJECT_SYNES ข้อ 1 |
| ผลต่อ DES-022 | คำว่า "licensed" ใช้ไม่ได้ | ใช้ "licensed" ได้เฉพาะแพ็กที่ผ่านตรวจ |
| ผลต่อ iOS | ไม่มีปัญหา decode | ต้องเลือก codec ที่ Safari รองรับ (ความรู้ทั่วไป ยังไม่ได้ทดสอบ) |

ทั้ง 2 ทางใช้โครงตาราง B1 เดียวกันได้ จึงเริ่มสร้างตารางก่อนรอ OA-5 ได้โดยไม่เสียงาน

### B6. จัดการขนาดและเสียงพร้อมกัน (ความรู้ทั่วไปของ WebAudio **ยังไม่ได้ทดสอบบน iPhone/Android จริง**)

| เรื่อง | ข้อเสนอ |
|---|---|
| ขนาด (ถ้าเลือกไฟล์) | ใช้ mono, 22–32 kHz สำหรับ SFX สั้น, บีบอัดเป็น ogg opus/aac · Safari เก่าบางรุ่นไม่รองรับ ogg ต้องมี aac/m4a สำรอง · ใช้ sprite sheet 1 ไฟล์ต่อกลุ่มเพื่อลดจำนวน request · โหลดแบบ lazy หลังกด "เริ่ม" |
| ขนาด (ถ้าสังเคราะห์) | ศูนย์ไฟล์ · เก็บ recipe เป็นข้อมูลเล็กๆ |
| voice limit | ตัวนับ voice ที่ active (เพิ่มตอน start, ลดตอน `onended`) เพดานรวม + เพดานต่อ cue (เช่น `hit` ซ้อนได้ไม่เกิน N) ค่า N ต้องวัดบนเครื่องจริง |
| priority | แต่ละ cue มีระดับ (เช่น เตือนวงโจมตี/ผู้เล่นโดน > impact > UI) เมื่อเต็มให้ตัดตัวต่ำสุดหรือไม่เล่น · ลำดับต้องให้ทีม A กำหนด |
| rate limit ต่อ event | หน้าต่างเวลาต่อ cue (ไม่เล่นซ้ำ cue เดียวกันภายใน X ms) แก้ปัญหา `hit` ต่อเป้าหลายตัวใน tick เดียว (`ninjaWorld.ts:386`) และ `sim` 8 tick/frame (`main.ts:275`) ที่ทำให้ event มารวมหลาย tick ใน frame เดียว |
| ducking | ลด gain ของเสียงพื้น/เพลง/impact ย่อยชั่วคราวเมื่อเสียงสำคัญ (warn, perfect) เล่น ผ่าน `GainNode` bus แยก (SFX, UI, music) เพื่อไม่แย่งความชัดของวงเตือน · ปัจจุบันมี master ตัวเดียว ต้องเพิ่ม bus ดู B1 |
| limiter | เพิ่ม `DynamicsCompressorNode` ก่อน destination เพื่อกัน clip เมื่อเสียงซ้อนมาก (ปัจจุบันไม่มี `audio.ts:8`) |
| ลด node/GC | (1) cache noise `AudioBuffer` ต่อชุดพารามิเตอร์ แทนสร้างใหม่ทุกครั้ง (ปัจจุบัน `audio.ts:23-24` สร้างและเติม `Math.random()` ทุกครั้ง; `roar()` ที่ 48 kHz×0.8 s ≈ 38k ตัวอย่าง) (2) ใช้ buffer สำเร็จรูป + `AudioBufferSourceNode` แทน osc ต่อเสียง (3) osc/gain เป็น one-shot ของ WebAudio ทำลายตัวเองตอนจบ สร้างถี่ๆ ได้แต่ควรจำกัดผ่าน voice limit |
| iOS Safari | ต้องสร้าง/`resume()` ctx ใน user gesture (ทำแล้ว `main.ts:208`) · มีโอกาสเข้าสถานะ `interrupted`/`suspended` หลังสลับแอป/สาย/ปุ่ม silent ต้องดัก `statechange` และกลับมา `resume()` (ปัจจุบันไม่ดัก) · สวิตช์เสียงข้างเครื่องอาจปิดเสียง WebAudio (ความรู้ทั่วไป ต้องทดสอบ) · `sampleRate` ของ ctx อาจไม่เท่าไฟล์ ถ้าใช้ไฟล์ต้องให้ browser resample · `decodeAudioData` ของ Safari รุ่นเก่าใช้ callback แทน promise ยังไม่ทราบรุ่นที่ต้องรองรับ |
| Android Chrome | autoplay policy ต้องมี gesture (ทำแล้ว) · latency แปรผันตามเครื่อง · ไม่เคยวัดบนเครื่องเรา ต้องวัด |
| ทั่วไป | อย่า `resume()` ซ้ำต่อ frame · หยุดเสียงเมื่อ `visibilitychange` (ทำแล้วผ่าน `pause`) · เก็บสถานะปิดเสียงใน `localStorage` (ปัจจุบันไม่ได้เก็บ `main.ts:373`) เป็นข้อเสนอเล็กๆ ต้องถามทีม A/เจ้าของว่าต้องการหรือไม่ เพราะเกี่ยวกับ UX |

---

## ส่วน C · ยังไม่ทราบ และคำถาม

**ยังไม่ทราบ (ไม่ได้ตรวจ/ทดสอบ):**
1. เสียงที่มีอยู่ฟังเป็นอย่างไรจริงๆ บนลำโพงมือถือ (ไม่ได้รันเกมหรือฟัง)
2. ความหน่วงเสียงบน iPhone/Android จริง และอาการเสียงแตก/clip เมื่อ event ซ้อน (ยังไม่ได้วัด)
3. จำนวน voice พร้อมกันสูงสุดจริงในต่อสู้บอสนินจา (ยังไม่ได้บันทึก/นับ)
4. `ps.moving` ถูกอัปเดตใน `ninjaWorld.mirror()` หรือไม่ (อ่านถึง `ninjaWorld.ts:507-515` ไม่ครบฟิลด์ `moving`) ต้องตรวจก่อนทำ footsteps
5. `mirror()` ตั้ง `ps.swingT` ตอนต่อคอมโบ attack→attack ให้ตกถึง 0 หรือไม่ (ตอนที่ action ใหม่เริ่มที่ tick เดียวกันกับที่อันเก่าจบ) จึงยังไม่ควรสรุปใช้ `swingT` ขอบขาขึ้นเป็นตัวกระตุ้น (B4 เสนอ `action-start`)
6. ที่อยู่จริงของไฟล์ Ovani/Zap บนเครื่องเจ้าของ (ทะเบียนบอก `SYNES_ASSETS\ASSET_LIBRARY\` แต่หาไม่พบที่ `%USERPROFILE%\SYNES_ASSETS\ASSET_LIBRARY` ในเครื่องที่รัน) และเงื่อนไข license ของ Ovani (ยังไม่ได้อ่าน terms)
7. ไม่ได้ตรวจโมดูล KayKit/ฝั่งอื่นว่ามีเสียงของตัวเอง (grep `sfx` ใน `src` พบแค่ `main.ts` และ `ninjaFx.ts`/`ninjaSfx.ts`)
8. ข้อ `boss-roar` มีใน type แต่ไม่พบ push (ไม่ทราบว่าเจตนาเก็บไว้ใช้ภายหลังหรือเป็น dead type)

**คำถามถึงเจ้าของ:**
- OA-5: เลือก ก (สังเคราะห์ทั้งหมด) หรือ ข (แก้ ADR-003/018 ให้ใช้ CC0 ที่ตรวจแล้ว)? ถ้า ข ต้องการให้ตรวจแพ็กใดก่อน (ปัจจุบันไม่มีแพ็กเสียง CC0 ในทะเบียน)
- ต้องการให้เก็บสถานะปิดเสียงข้ามรอบเล่นหรือไม่ (ปัจจุบันไม่เก็บ)

**คำถามถึงทีม A (ตัดสินดีไซน์):**
- ฟิ้ว/ปะทะต่อ 3 จังหวะคอมโบ: ต้องการให้ผูกกับจุดเริ่มท่า (`action-start`) หรือจุด hit marker (5/5/9 tick `attack-pulse`)?
- ท่า `chime_storm`, `resonant_knot`, เริ่มอัลติ, ยา, `meter-change`, `dodge-early`, `pillar-break`, `death`, `respawn` ต้องการเสียงหรือไม่ และระดับความสำคัญ (priority) ของแต่ละ cue
- ต้องมีเสียงเท้า/ambience/เพลงพื้นหลังใน vertical slice นี้หรือไม่ (ปัจจุบันไม่มี) และ KayKit 6 ตัวใช้ชุดเสียงเดียวกับ Seyrin หรือแยก (DES-022 §4 ข้อ 11 ยังเปิด)
- ถ้าเลือก ก: ยอมรับเสียงแบบสังเคราะห์ต้นฉบับ (ไม่ใช่ sample) สำหรับ "ฟิ้ว/ปะทะต่างกันต่อจังหวะ" หรือไม่

**ข้อเสนอลำดับงาน (ถ้า PM สั่ง):** (1) สร้างตาราง event→cue + voice limit/rate limit/bus โดยยังใช้เสียงสังเคราะห์เดิม ไม่เปลี่ยนเสียงที่ได้ยิน (2) เติม `action-start` ให้ swing/สกิล 2-3/ยา หลังทีม A ให้ spec (3) ดัก `statechange` ของ iOS ก่อนทดสอบบนเครื่องจริง

---

### ข้ออ้างสำคัญที่ PM ควรตรวจซ้ำ
1. ruleset นินจาไม่ส่ง `swing`/`skill`/`skill-hit` เลย (`grep "t: 'swing'|t: 'skill" shared/sim/ninjaWorld.ts` ไม่พบ; `swing` มีเฉพาะ `world.ts:281`) ดังนั้น `main.ts:310,314,316` เงียบในโหมด Seyrin
2. `ninjaTones` ครอบคลุมแค่ needle-spawn, mark-consume, perfect, attack-pulse ของอัลติ (`ninjaSfx.ts:14-17`) สกิล 2 `chime_storm` และสกิล 3 `resonant_knot` ไม่มีเสียงเริ่มท่า และ `potion`/`meter-change`/`dodge-early`/`pillar-break`/`death` ไม่มีผู้ฟังใน `main.ts:309-326`
3. ไม่มี voice limit/priority/rate limit และ noise สร้าง `AudioBuffer` ใหม่ทุกครั้งด้วย `Math.random()` (`audio.ts:14-27`); ไม่มีเพลง/ambience/footsteps ใน `src` เลย
4. ไม่พบไฟล์เสียงใน repo; ทะเบียนบอก Ovani = T3 ยังไม่ยืนยัน license, Zap = T4 (`docs/art/ASSET_LIBRARY_STATUS.md:31-32`) และไม่มีแพ็กเสียง CC0 ในทะเบียน · ADR-018 ตารางขอบเขต: "UI, เสียง = T4 ในเกม" (`docs/DECISIONS.md` ADR-018)
