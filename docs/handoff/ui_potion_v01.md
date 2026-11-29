# ui_potion_full_v02 — ทบทวนใบ ui_potion_v01
**สถานะ:** DRAFT — รอเจ้าของอนุมัติผลิต · **ขั้น:** A / นำร่องหนึ่งชิ้นก่อนขยายชุด
**ผู้เขียน:** ทีม A / Codex · 2026-11-29 · **ผู้ผลิต:** GPT Image · **ผู้ตรวจ:** ทีม Bตรวจไฟล์ → ทีม Aตรวจภาพ → เจ้าของอนุมัติ
**ใช้ที่ไหนในเกม:** ปุ่มยาเซย์ริน · **แทน placeholder:** SVGขวดยาบนปุ่มเดิม เฉพาะ ninja-roam-1/profileทดลองของ DES-013

## Art Direction (ห้ามเปลี่ยน)
- น้ำค้างแสงของ Synes ในขวดกลมเตี้ย แก้วมีมิติและมวลชัด แบบภาพวาดสีเต็ม cel-shadeนุ่ม2–3ขั้น ไม่มีรายละเอียดจุกจิก
- น้ำยา lumen #5CF2E6/teal #2BB3A3, เงาviolet #A78BFA, จุกไม้/โลหะgold #FFC857 เส้นขอบdeep plum #231D35
- ห้าม #FF3355/#FF7A1A และหลีกเลี่ยงแดง/ส้มสด ไม่มีกากบาทการแพทย์ ไม่คัดขวดหรือแสงจากภาพอ้างอิงที่ไม่ทราบที่มา
- ไม่มีกรอบปุ่ม ตัวอักษร เลขจำนวนยา cooldown ล็อก ลายน้ำ หรือฉากหลัง

## สเปก
- ส่ง `assets/_inbox/ui_potion_full_v02.png` **256×256 PNG RGBA8 sRGB** ≤**32 KiB** สำหรับruntime
- ขวดเดียวกลางภาพ ใช้safe box224×224 เว้น16pxทุกด้าน เห็นน้ำยาประมาณ2/3ขวด มีhighlightกว้างหนึ่งจุด ไม่มีsparkleนอกขวด/glowฟุ้ง เส้นขอบหลัก8–12 sourcepx
- อ่านออกเมื่อไอคอนแสดง **28–34CSSpx** บนแก้วม่วงของปุ่มและบนพื้นทราย ไม่ใช้ไฟล์นี้ทำตัวนับยาจิ๋ว16pxข้างHPในขั้นA; คงSVGข้อมูลยาข้างHPเดิม
- **ผลิตไฟล์เดียว** สถานะหมดใช้ค่าUIdesaturate+opacityและตัวนับ0 ไม่ผลิตempty PNGหรือจำนวนยาฝังภาพ ไม่แก้จำนวนยา/heal/cooldownในsim
- ใบเดิมfull_v01/empty_v01ยังไม่ใช่ไฟล์ผลิตที่อนุมัติ รอบนี้ใช้ชื่อv02เพื่อแยกจากpromptเก่า ไม่ผลิตสองชุดพร้อมกัน

## Prompt สำหรับ GPT (คัดลอกทั้งก้อน)
**เป็น promptเตรียมไว้ ยังไม่ได้ใช้ผลิต**
```text
One original healing-potion icon for the Synes fantasy mobile HUD. A chunky round-bottomed glass flask with a short neck, a compact wooden cork wrapped in muted bronze wire, filled two-thirds with mint-cyan luminous dew (#5CF2E6, #2BB3A3). Soft violet glass shadows (#A78BFA), one broad ivory reflection and a dark plum silhouette outline (#231D35), 8–12 source pixels thick. Hand-painted solid volumes, soft 2–3-step cel shading, upper-left light, readable when reduced to 28 pixels. No red or vivid orange; never #FF3355 or #FF7A1A, and no medical cross. Exactly one flask, not a sheet or pair. No UI frame, button disc, number, text, cooldown, watermark, scene, external sparkles or bloom. Original shape, do not trace or recreate a reference game's bottle. Exactly 256 by 256 pixels, RGBA PNG, genuine transparent background, not a checkerboard. Center the flask in a 224 by 224 pixel safe box with 16-pixel transparent outer padding. Keep the glass filled; the game renders empty-charge state separately.
```

## เกณฑ์ตรวจ (Claude ตรวจ แล้วเจ้าของอนุมัติ)
- [ ] 256²/alphaจริง/≤32KiB ไม่มีmatteขาวดำบนขอบ และไม่มีสีสงวนจากPNGจริง
- [ ] ย่อicon28–34pxแล้วรู้ว่าเป็นขวดยา เห็นแก้ว น้ำยา และจุกโดยไม่ต้องซูม
- [ ] เทียบปุ่มready/ยาหมด/ถูกจางทับวงเตือนที่844×390และ1200×896; ตัวนับยาเป็นDOMและสถานะหมดอ่านได้ทั้ง0และสีจาง
- [ ] ภาพเต็มก่อน–หลังบนฉากเดียวกัน ผ่านทีม Aและเจ้าของก่อนผลิตชิ้นถัดไป ไม่ถือว่าภาพเดี่ยวที่สวยคือผ่านHUDจริง
- [ ] บันทึกเครื่องมือ/รุ่น/promptที่ใช้จริง/วันที่/licenseเงื่อนไข และอนุมัติไฟล์/hashก่อนใช้จริง

## ที่มา (กรอกเมื่อได้ไฟล์)
| ไฟล์ใน inbox | เครื่องมือ/รุ่น | prompt (ฉบับที่ใช้จริง) | license/เงื่อนไข | วันที่ | จำนวนรอบที่แก้ |
|---|---|---|---|---|---|

## บันทึกการตรวจ
- 2026-11-20 · มีDRAFTก่อนADR-007และข้อเสนอปรับให้เข้าชุด ยังไม่มีผลผลิตที่อนุมัติในใบนี้
- 2026-11-29 · ทีม Aเขียนใหม่ตามREQ-013/DES-013 เปลี่ยนเป็นนำร่องbutton iconหนึ่งไฟล์v02; promptเก่าและแผนfull/empty512²ถูกแทนเฉพาะDRAFTนี้ ไม่ลบassetเก่าและไม่อ้างสิทธิ์ผลผลิตก่อนมีไฟล์จริง
