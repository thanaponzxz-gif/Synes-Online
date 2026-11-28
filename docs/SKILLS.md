# Skill Registry ของโปรเจค Synes

> ดูแลโดย PM (Claude Code) · อัปเดตล่าสุด 2026-11-29
> สกิลเป็น **เครื่องมือเสริม** ไม่มีอำนาจเปลี่ยน Art Direction, ดีไซน์ของทีม A หรือกฎเหล็กใน `CLAUDE.md`
> ถ้าเนื้อหาในสกิลขัดกับ CLAUDE.md, ADR หรือ DES-* ให้ยึดของโปรเจคเสมอ

## 1. ที่มาและการตรวจ (Phase 1)
- repo: https://github.com/gamedev-skills/awesome-gamedev-agent-skills · license Apache-2.0 (มี LICENSE + NOTICE)
- commit ที่ใช้: `c6ca6c41c839b68319ffc08430b99ab768debc32` (ตรวจซ้ำ 2026-11-29 ไม่เปลี่ยน)
- มีทั้งหมด 79 สกิลกับ router หนึ่งตัว ทีม B อ่าน SKILL.md และ references ของทุกตัวที่ติดตั้งครบทุกไฟล์
- ผลตรวจ:
  - ทุกตัวที่ติดตั้งเป็น markdown ล้วน ไม่มีสคริปต์ hook หรือ dependency
  - ลิงก์ในไฟล์เป็นแหล่งอ้างอิง (docs ของเอนจิน, GDC, Xbox accessibility) ไม่มีคำสั่งให้ดาวน์โหลด รัน หรือส่งข้อมูลออก
  - ไม่พบข้อความแบบ prompt injection ("ignore previous…", ขอ key/token)
- สกิลที่มีสคริปต์ (ไม่ได้ติดตั้ง):
  - `create-game-assets`: Python + Pillow อ่านและเขียนเฉพาะไฟล์ภาพ
  - `game-docs`: `check_docs.py` ใช้ stdlib อ่านอย่างเดียว
  - สกิลของ Godot, Unity, Ebitengine และ Roblox
  - ไม่ได้รันสคริปต์ใดเลย
- **ไม่ได้รัน** `npx skills add …` (แพ็กเกจจาก npm ที่ไม่ได้ตรวจโค้ด) และ **ไม่ได้ใช้** `claude plugin marketplace add`
  ใช้วิธี "manual copy" ตาม `docs/INSTALLATION.md` ของ repo แทน ผลลัพธ์เป็นไฟล์ชุดเดียวกันแต่ไม่ต้องรันโค้ดจากภายนอก

## 2. สกิลที่ใช้งานได้

| สกิล | ใช้ทำอะไร | agent ที่ควรใช้ | โมเดล / reasoning | ใช้เมื่อ | dependency | ที่ติดตั้ง | ผลทดสอบ |
|---|---|---|---|---|---|---|---|
| `camera-systems` | ตรวจและแก้กล้องตาม: smoothing ที่ไม่ขึ้นกับเฟรมเรต, ลำดับการอัปเดต, การบัง, การ clamp | Claude Code (Engineering) · QA | Sonnet / medium สำหรับตรวจและแก้ · Opus สำหรับทบทวน | กล้องกระตุก, ตามช้าหรือเร็วไม่เท่ากันในแต่ละ FPS, ทะลุผนัง | ไม่มี | โปรเจค `.claude/skills/` + `.agents/skills/` | ดูข้อ 4 |
| `input-systems` | ระบบ input: action, deadzone ของจอย, buffer ปุ่ม, rebinding | Claude Code (Engineering) | Sonnet / medium | ปุ่มหาย, จอยเลื่อนเอง, buffer หลบ/โจมตี | ไม่มี | โปรเจค `.claude/skills/` + `.agents/skills/` | ยังไม่ได้ทดสอบแยก |
| `game-ui-ux` | กฎเทคนิคของ HUD: anchor, safe area บนมือถือ, scaling, ขนาดตัวอักษรและคอนทราสต์ขั้นต่ำ | Claude Code (นำดีไซน์ทีม A เข้าเกม) · QA ตรวจ · ทีม A ใช้อ้างอิงตอนออกแบบ | Sonnet / medium | HUD เพี้ยนบนจอแคบหรือมีรอยบาก, ตรวจ accessibility | ไม่มี | โปรเจค `.claude/skills/` + `.agents/skills/` | ยังไม่ได้ทดสอบแยก |
| `game-ai` | สถาปัตยกรรม AI ศัตรู: FSM, perception, steering, A* | Claude Code (Engineering, โค้ด `shared/`) | Sonnet / medium · Opus ถ้าแตะ sim ที่ server ตรวจซ้ำ | ศัตรูติดมุม, มองทะลุผนัง, เพิ่มมอนใน Auto โถงมอน | ไม่มี | โปรเจค `.claude/skills/` + `.agents/skills/` | ยังไม่ได้ทดสอบแยก |
| `game-feel` | hit-stop, shake, tween, squash | Claude Code | Sonnet / medium | ทำ juice ตามตัวเลขในดีไซน์ทีม A | ไม่มี | ผู้ใช้ `~/.claude/skills/` (2026-11-28) | ใช้ในงาน VFX แล้ว |
| `shader-programming` | หลักการ shader (GLSL) | Claude Code · Codex (Technical Art) | Sonnet / medium | เขียนหรือแก้ shader | ไม่มี | ผู้ใช้ | ใช้แล้ว |
| `performance-optimization` | หาคอขวด FPS ด้วยการวัด | Claude Code · QA | Sonnet / high | FPS ตก, กระตุก, draw calls | ไม่มี | ผู้ใช้ | ใช้แล้ว |
| `threejs-scene-setup` / `threejs-gltf-loading` / `threejs-materials-lighting` | three.js r187: renderer, โหลด GLB, วัสดุ/แสง | Claude Code · Codex | Sonnet / medium | โมเดลหาย, แสงมืด, decoder 404 | ไม่มี | ผู้ใช้ | ใช้แล้ว |

**กติกาการใช้ร่วมกับทีม**
- ทีม A (Design Authority, Art Direction, Game Design, UI/UX) ใช้สกิลเป็นแหล่งอ้างอิงได้ แต่ตัวเลข สี ขนาด และรูปแบบต้องมาจาก DES-* เท่านั้น
- Claude Code (PM, Architecture, Engineering, Integration) ใช้เพื่อเขียนโค้ด ตรวจ และนำดีไซน์เข้าเกม
  - ถ้าสกิลแนะนำสิ่งที่เปลี่ยนสิ่งที่ผู้เล่นเห็นหรือรู้สึก (เช่น ระยะกล้อง หรือ layout HUD) ให้เขียนเป็นคำถามส่งทีม A ไม่ลงมือเอง
- Codex (Technical Art, Blender MCP, Asset Production) อ่านจาก `.agents/skills/` ในโปรเจค และจาก `~/.agents/skills/` ในระดับผู้ใช้
- QA อิสระใช้ `camera-systems`, `game-ui-ux` และ `performance-optimization` เป็นเช็กลิสต์
- โค้ดใน `shared/` ยังห้าม trig, random และ Date แม้สกิลจะมีตัวอย่างที่ใช้ (`game-ai` มี steering ที่ใช้ sqrt/atan2 ซึ่งต้องแปลงเป็น lookup แบบ deterministic)

## 3. จัดกลุ่มทั้ง 79 ตัว (Phase 2)
- **Recommended (ติดตั้งแล้ว):**
  - ระดับโปรเจค: camera-systems, input-systems, game-ui-ux, game-ai
  - ระดับผู้ใช้ (มีอยู่แล้ว): game-feel, shader-programming, performance-optimization, threejs-scene-setup, threejs-gltf-loading, threejs-materials-lighting
- **Optional (ยังไม่ติดตั้ง ติดตั้งเมื่อมีงานจริง):**
  - `rpg`: ระบบเลเวลและอุปกรณ์ใน backlog ข้อ 7 ส่วนตัวเลขเป็นของทีม A
  - `ai-behavior-trees-utility-ai`: เมื่อ AI ศัตรูซับซ้อนกว่า FSM
  - `save-systems`: เมื่อ server เริ่มบันทึกความคืบหน้า
  - `audio-design`: mix และเสียงสังเคราะห์
  - `level-design`: ทีม A ใช้เป็นแหล่งอ้างอิง
  - `game-docs`: ทับซ้อนกับระบบ REQ/DES ที่มีอยู่ ถ้าจะใช้ต้องปรับให้เข้ากับ `docs/design/`
  - `prototype-fast`
  - `create-game-assets`: ให้ Codex ใช้ได้เฉพาะส่วน QA และบันทึกที่มาของ asset ส่วนการเขียน style guide ขัดกับ Art Direction ของทีม A และต้องใช้ Pillow
  - `physics-tuning`: sim ของ Synes เป็น fixed 30 Hz ของเราเองอยู่แล้ว
- **Duplicate:** project-scope copy ของ 6 ตัวที่อยู่ระดับผู้ใช้แล้ว จึงไม่ติดตั้งซ้ำ เพื่อไม่ให้ชื่อชนกันและไม่ให้เปลืองงบรายการคำอธิบายสกิล
- **Incompatible:** สกิลเอนจินอื่นทั้งหมด (godot 16, unity 9, unreal 6, ebitengine, roblox/bevy/defold/love2d/pygame, phaser, pixijs), แนวเกมที่ไม่ใช่ของเรา (card, fps, platformer, puzzle, roguelike, survival, tower-defense, visual-novel), `procedural-gen` (ใช้ RNG แบบ Python/Godot ซึ่งขัดกับ `shared/`), `steam-publish`, `itch-publish`, `game-jam`, `dialogue-systems`
- **ไม่ติดตั้ง router:** เพราะจะส่งงานไปยังสกิลที่เราไม่ได้ติดตั้ง
- **Security Risk:** ไม่พบ

## 4. ผลทดสอบ (Phase 5)
ดู `docs/qa/skills-validation-2026-11-29.md`

## 5. Rollback
1. **สำรองก่อนแก้ (2026-11-29):** อยู่ใน `~/.claude/skill-backups/2026-11-29/` ซึ่งอยู่นอก repo ทั้งหมดเป็น tar
   - `.claude/skills` ระดับผู้ใช้
   - `.agents/skills` ระดับผู้ใช้
   - `.claude/skills`, `.agents` และ `.codex` ที่รากของ repo
   - `.claude/skills` ใน worktree free-roam
2. ถอนสกิลระดับโปรเจค: ลบโฟลเดอร์ `.claude/skills/<ชื่อ>` และ `.agents/skills/<ชื่อ>` แล้ว commit หรือใช้ `git revert <commit ที่ติดตั้ง>`
3. ถอนสกิลระดับผู้ใช้: ลบ `~/.claude/skills/<ชื่อ>` หรือแตก tar สำรองกลับ (`tar -xf user-claude-skills.tar -C ~/.claude`)
4. ไม่มีการแก้ MCP config, settings.json หรือ hook ในงานนี้ จึงไม่มีอะไรต้องย้อนในส่วนนั้น

## 6. อัปเดตเวอร์ชัน
- ห้ามใช้ `npx skills update` จนกว่าจะตรวจโค้ด CLI
- วิธีอัปเดต:
  1. fetch repo ที่ SHA ใหม่
  2. `diff -r` เทียบกับโฟลเดอร์ที่ติดตั้งไว้
  3. อ่านส่วนที่เปลี่ยน
  4. คัดลอกทับ
  5. แก้ SHA ใน SOURCE.txt และในไฟล์นี้
