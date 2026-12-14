# Field sandbox: Fire Bolt on training dummies / สนามฝึก ลูกไฟ

**EN.** A Canvas 2D test page: walk a hero over a small field with a few obstacles, cast Fire Bolt at three training dummies.
It is **not an engine choice and not the game** (engine is still open, OAR 9). Nothing here is imported into `shared/`, `src/` or `server/`.
All numbers are in one file, `config.js`, marked **TEST VALUES**.

**TH.** หน้าทดสอบ Canvas 2D: ให้ฮีโร่เดินในสนามเล็กที่มีสิ่งกีดขวาง แล้วร่ายลูกไฟใส่หุ่นซ้อม 3 ตัว
**ไม่ใช่การเลือกเอนจินและไม่ใช่ตัวเกม** (เอนจินรอ OAR 9) ไม่มีอะไรถูก import เข้า `shared/` `src/` `server/` ตัวเลขทั้งหมดอยู่ที่ `config.js` (ค่าทดลอง)

## Run / ใช้งาน
```
node reborn/sandbox/field/serve.mjs [--data <hero set folder>] [--port 8100]   # then open http://127.0.0.1:8100/
npx vitest run reborn/sandbox/field                                              # logic + VFX core tests
node reborn/sandbox/field/headless.mjs --out <folder outside the repo> [--data <hero set folder>]   # Edge/Chrome headless check
```
- Hero set: the same export as `sandbox/hero` (folder `reborn-sandbox` next to the repo, or `REBORN_SANDBOX_DIR`, or `--data`). No set found = a flat placeholder hero is used (`?set=placeholder` forces it).
  ชุดฮีโร่ใช้โฟลเดอร์เดียวกับ `sandbox/hero` ถ้าไม่พบจะใช้ตัวแทนแบนอัตโนมัติ
- The server listens on **127.0.0.1 only**; there is no `--lan` flag in this tool. เซิร์ฟเวอร์ฟังเฉพาะเครื่องนี้ ไม่มี `--lan`
- The server bundles `vfxBridge.ts` (the VFX core) with `esbuild`, which comes with vitest already installed (no new dependency).
- URL options: `?set=<id>|placeholder&size=64|96|128&night=1&debug=1`

## Controls / ปุ่ม
- Left: touch and drag = joystick. Right: **ลูกไฟ** button. PC: WASD / arrows + **Space**. Top: hero set, day/night, size, collision rings.
- ซ้าย: แตะค้างแล้วลาก = จอยเดิน · ขวา: ปุ่มลูกไฟ · PC: WASD/ลูกศร + Space · บน: ชุดฮีโร่ กลางวัน/กลางคืน ขนาด วงชน
- Portrait and landscape both work. Bottom left: FPS, tick, hero state, counters.

## Rules in the page (all TEST VALUES in `config.js`)
- Fixed 30 Hz tick. Cast: bolt is released on **tick 3** of the cast (`R = B + 3`, DES-R006). The hero is locked while casting.
- Aim: nearest living dummy in range and in a cone in front of the hero; none = straight along the facing direction. The bolt flies at a fixed speed, stops at the first dummy or obstacle or at max range.
- Hit: damage 25, white hit flash on the dummy, damage number, hit stop 3 ticks (world frozen, effects keep playing). 4 hits kill a 100 HP dummy; it returns with full HP after **3 s (90 ticks)**.
- **Run and shoot (owner, 2026-12-13; default, `?runcast=0` turns it off):** a press while moving, or moving during a cast, keeps the hero running; the bolt still leaves on tick 3. Damage, cooldown, hit test and release tick are unchanged. Sets with `runcastLayers` show legs and upper body separately (DES-R011).
- **Turning while running (`?smooth=0` turns it off):** the hero keeps running and turns 45 degrees per tick instead of stopping in the standing picture.
- View only, for sets that carry them: `start` / `stop` clips when the run begins and ends, and `sockets` (staff tip per picture) so that the charge, the muzzle flash and the first 2 m of the bolt sit at the staff tip. The hit test is not moved.
- With `?runcast=0`: moving **before** the release cancels the cast (no bolt, no cooldown). Moving after the release ends the recovery pose; the bolt keeps flying.
- Effects come from the REBORN VFX core: the logic emits plain requests, `vfxBridge.ts` turns them into VFX events, the Director returns draw items, the page draws them as flat colour shapes (no art files). Definitions: `fireBolt.defs.json` (3 actions: `fire_bolt`, `fire_bolt_trail`, `fire_bolt_hit`). Colours are the Fire row of the master palette; layers 1, 2, 4 only; `#FF7A1A` / `#FF3355` are not used (a test checks it).
- The bolt in flight is one VFX record per tick (the core pulse event draws at the start position, and the meteor flight path is only for meteors). Noted as an open question in `reborn/HANDOFF.md`.

## Headless check / ตรวจแบบไม่มีหน้าจอ
`headless.mjs` starts the server and Edge (or Chrome, `--browser <exe>`) headless, talks to it over the DevTools protocol with node's built-in WebSocket (node 22+), and checks: boots and ticks, walks, casts, hit, dummy dies and returns after 3 s, cancel by moving, touch joystick and cast button, no console errors.
Two passes: with the art set (needs `--data`) and with the placeholder hero. Screenshots (landscape, portrait, night) go to `<out>/<pass>/`; keep `<out>` outside the repo. Exit code 0 = every check passed.

## Not tested / ยังไม่ได้ทดสอบ
PC by hand, Android, iPhone (only headless Edge with emulated phone screens and emulated touch). FPS in headless software rendering means nothing for a phone.

## Open design question / คำถามดีไซน์ที่ยังเปิดอยู่
- **Cast while moving (decided by the dev for now, team A to confirm):** pressing cast while the stick is held does NOT start a cast (no muzzle flash then cancel). Let go of the stick, then cast. Moving **during** a cast still cancels it. Alternative for team A: let a held-stick press start a cast that stops the hero (then "moving cancels" needs a different rule).
- กดยิงขณะค้างจอยอยู่ = ไม่เริ่มร่าย (เดิมจะวาบแล้วยกเลิกทันที) ปล่อยจอยก่อนแล้วค่อยกดยิง; การเดินระหว่างร่ายยังยกเลิกได้ · รอทีม A ยืนยัน
- A cast clip shorter than the release tick still lasts until the bolt is released (`max(clip length, RELEASE_TICK + 1)`).
- Size buttons (64..) mean DEVICE pixels (hero height in the art set's px), so a phone shows the true per-tier size; the picture is not scaled by the device pixel ratio.
