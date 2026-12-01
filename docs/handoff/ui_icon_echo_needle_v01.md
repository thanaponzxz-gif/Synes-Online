# ui_icon_echo_needle_v01
**สถานะ:** DRAFT — รอเจ้าของอนุมัติผลิตตาม DES-013 · **ขั้น:** A
**ผู้เขียน:** ทีม A / Codex · 2026-11-29 · **ผู้ผลิต:** GPT Image · **ผู้ตรวจ:** ทีม Bตรวจไฟล์ → ทีม Aตรวจภาพ → เจ้าของอนุมัติ
**ใช้ที่ไหนในเกม / แทน placeholder:** สกิล1 เข็มสะท้อน echo_needle; ไม่ใช้ระฆัง/ไฟ

## Art Direction (ห้ามเปลี่ยน)
- โลก Synes: แสงลูเมนไหลผ่านคริสตัล แฟนตาซีสดใส cel-shade นุ่ม 2–3ระดับ เน้นมวลอ่านง่ายบนมือถือ ภาพวาดสีเต็ม ไม่ใช้เส้นSVGบางเป็นภาพสุดท้าย
- palette: lumen #5CF2E6 · violet #A78BFA · gold #FFC857 · teal #2BB3A3 · ivory #F7F1DA · bronze #6D4937/#B88750/#E8C38A
- ห้ามสีสงวน #FF3355/#FF7A1A รวมพื้นที่glow/ขอบantialias หลีกเลี่ยงแดง/ส้มสดทั้งช่วง ไม่ทำวงแหวนเตือนปลอม
- เป็นงานต้นฉบับ ไม่crop/trace/copyองค์ประกอบจากภาพอ้างอิง ไม่ใส่อักษร ตัวเลข slot/cooldown/จำนวนยา ล็อก watermark หรือUIที่เกมต้องวาดเอง

## สเปก
- ผลส่ง: `assets/_inbox/ui_icon_echo_needle_v01.png` · 256×256 px · PNG RGBA8 sRGB alphaตรง ไม่ใช่ภาพตัวอย่างที่มีกรอบUIรวมมาด้วย
- ขนาด runtime หลังเตรียมส่งไม่เกิน **48 KiB**; หากเกินให้ส่งกลับพร้อมตัวเลข ห้ามลดมิติ/เปลี่ยนสไตล์เอง
- เข็มแสงlumenยาวหนึ่งอันเฉียงขึ้นขวา โคนเหลี่ยมvioletสั้นและคลื่นสะท้อนเล็กสองขีดด้านหลัง ไม่มีวงเป้าหมาย/ดาว/เลข
- ไอคอนเดี่ยว ไม่มีกรอบ/พื้นหลัง อยู่ในพื้นที่224×224ตรงกลางของcanvas256×256 (เว้น16pxทุกด้าน); เส้นขอบมืดหลักหนา8–12 sourcepx ใช้เงาสีภายในรูป ไม่ใช้haloนอกกรอบ
- ต้องอ่านออกที่: อ่านเข็มเดี่ยวได้ที่28–34CSSpx ไม่เข้าใจเป็นผลึกสามแฉก
- พื้นหลัง: โปร่งใสจริงนอกชิ้นงาน ตรวจบนทรายอ่อน/ม่วงเข้ม/ตารางalpha; ห้ามขอบดำหรือขาวจากmatte
- ตัวเลข/ข้อความ/สถานะทั้งหมดเป็นDOMแยกตาม DES-013; assetนี้ไม่ตัดสินผลหรือรับpointer

## Prompt สำหรับ GPT (คัดลอกทั้งก้อน)
**เป็น prompt/คำสั่งเตรียมไว้ ยังไม่ได้ใช้ผลิต ไม่ใช่หลักฐานว่าได้ไฟล์แล้ว**
```text
Original Synes mobile fantasy HUD artwork. Chunky hand-painted solid-color forms, soft 2–3-step cel shading, upper-left highlights, clean dark plum silhouette edging, restrained bronze and crystal materials. Mint #5CF2E6, violet #A78BFA, warm gold #FFC857, teal #2BB3A3 and ivory #F7F1DA. No saturated red or orange; specifically never #FF3355 or #FF7A1A. No existing game's symbols, copied layout, writing, numbers, watermark or baked cooldown/quantity state. RGBA PNG, genuine transparent exterior, no checkerboard or matte halo.
One luminous mint needle projectile pointing diagonally upper right, a short violet faceted tail and two small separated echo strokes behind it. The needle is a single substantial tapered shape that reads clearly when tiny. No flame, ice cluster, leaves, bell, target ring or button frame. Original non-elemental ninja skill icon.
Exactly 256 by 256 pixels. Center one icon inside a 224 by 224 pixel safe box, with at least 16 transparent pixels around it. Main silhouette outline 8–12 source pixels. Keep all negative spaces broad; do not include a button frame.
```

## เกณฑ์ตรวจ (Claude ตรวจ แล้วเจ้าของอนุมัติ)
- [ ] ชื่อไฟล์/มิติ/PNG-alpha/ขนาดไฟล์ตรงสเปก ภาพหลักและขอบไม่เกินsafe box
- [ ] silhouette/สี/รายละเอียดตรงข้อสเปกและไม่มีสีสงวนจากPNGจริง ไม่ใช้ภาพอ้างอิงมาแปะหรือร่างทับ
- [ ] ภาพเทียบในDOMขนาดจริง 844×390 และ1200×896 บนพื้นสว่าง/มืด; 390×844ตรวจการย่อและsafe area ไม่ใช้ภาพzoomแทนหลักฐาน
- [ ] เมื่อใส่ร่วมกับready/cooldown/disabled/occluded ยังอ่านตาม DES-013 ไม่บังwarningและไม่เปลี่ยนhit target
- [ ] บันทึกเครื่องมือ/รุ่น/promptที่ใช้จริง/วันที่/เงื่อนไขสิทธิ์ก่อนนำเข้า และเจ้าของอนุมัติไฟล์/hashก่อนใช้จริง

## ที่มา (กรอกเมื่อได้ไฟล์)
| ไฟล์ใน inbox | เครื่องมือ/รุ่น | prompt (ฉบับที่ใช้จริง) | license/เงื่อนไข | วันที่ | จำนวนรอบที่แก้ |
|---|---|---|---|---|---|

## บันทึกการตรวจ
- 2026-11-29 · ทีม Aเขียน DRAFT ตาม REQ-013/DES-013; **ยังไม่ผลิต/ยังไม่ตรวจไฟล์จริง** รุ่นเครื่องมือและสิทธิ์ผลลัพธ์ยังไม่กรอก ไม่อ้างว่าเป็นCC0หรือสิทธิ์ของผู้ส่งภาพอ้างอิง

