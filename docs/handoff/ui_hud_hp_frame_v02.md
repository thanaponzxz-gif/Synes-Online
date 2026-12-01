# ui_hud_hp_frame_v02
**สถานะ:** DRAFT — รอเจ้าของอนุมัติผลิตตาม DES-013 · **ขั้น:** B
**ผู้เขียน:** ทีม A / Codex · 2026-11-29 · **ผู้ผลิต:** GPT Image · **ผู้ตรวจ:** ทีม Bตรวจไฟล์ → ทีม Aตรวจภาพ → เจ้าของอนุมัติ
**ใช้ที่ไหนในเกม / แทน placeholder:** กรอบHPผู้เล่นโทนสำริด/ช่องportraitเซย์ริน; ไม่แก้กรอบบอสในรอบนี้

## Art Direction (ห้ามเปลี่ยน)
- โลก Synes: แสงลูเมนไหลผ่านคริสตัล แฟนตาซีสดใส cel-shade นุ่ม 2–3ระดับ เน้นมวลอ่านง่ายบนมือถือ ภาพวาดสีเต็ม ไม่ใช้เส้นSVGบางเป็นภาพสุดท้าย
- palette: lumen #5CF2E6 · violet #A78BFA · gold #FFC857 · teal #2BB3A3 · ivory #F7F1DA · bronze #6D4937/#B88750/#E8C38A
- ห้ามสีสงวน #FF3355/#FF7A1A รวมพื้นที่glow/ขอบantialias หลีกเลี่ยงแดง/ส้มสดทั้งช่วง ไม่ทำวงแหวนเตือนปลอม
- เป็นงานต้นฉบับ ไม่crop/trace/copyองค์ประกอบจากภาพอ้างอิง ไม่ใส่อักษร ตัวเลข slot/cooldown/จำนวนยา ล็อก watermark หรือUIที่เกมต้องวาดเอง

## สเปก
- ผลส่ง: `assets/_inbox/ui_hud_hp_frame_v02.png` · 1024×224 px · PNG RGBA8 sRGB alphaตรง ไม่ใช่ภาพตัวอย่างที่มีกรอบUIรวมมาด้วย
- ขนาด runtime หลังเตรียมส่งไม่เกิน **160 KiB**; หากเกินให้ส่งกลับพร้อมตัวเลข ห้ามลดมิติ/เปลี่ยนสไตล์เอง
- วงportraitซ้ายกับรางHPขวาเป็นชิ้นเดียวสำริดหนา มีแก้ว/คริสตัลlumenเล็กแต่ไม่บังราง หน้าและHPfillไม่ได้อยู่ในภาพ ใช้ normalized mask: portrait center(108/1024,0.50) radius90sourcepx; trough x0.22..0.975,y0.38..0.66 ปลายตัดเฉียง ไม่ใส่ชื่อ/ตัวเลข/ยา
- ต้องอ่านออกที่: เมื่อกรอบกว้าง228CSSpx ยังเห็นกรอบเป็นมวลและportraitวงกลมไม่รี; ทีมAตรวจmaskก่อนนำเข้า
- พื้นหลัง: โปร่งใสจริงนอกชิ้นงาน ตรวจบนทรายอ่อน/ม่วงเข้ม/ตารางalpha; ห้ามขอบดำหรือขาวจากmatte
- ตัวเลข/ข้อความ/สถานะทั้งหมดเป็นDOMแยกตาม DES-013; assetนี้ไม่ตัดสินผลหรือรับpointer

## Prompt สำหรับ GPT (คัดลอกทั้งก้อน)
**เป็น prompt/คำสั่งเตรียมไว้ ยังไม่ได้ใช้ผลิต ไม่ใช่หลักฐานว่าได้ไฟล์แล้ว**
```text
Original Synes mobile fantasy HUD artwork. Chunky hand-painted solid-color forms, soft 2–3-step cel shading, upper-left highlights, clean dark plum silhouette edging, restrained bronze and crystal materials. Mint #5CF2E6, violet #A78BFA, warm gold #FFC857, teal #2BB3A3 and ivory #F7F1DA. No saturated red or orange; specifically never #FF3355 or #FF7A1A. No existing game's symbols, copied layout, writing, numbers, watermark or baked cooldown/quantity state. RGBA PNG, genuine transparent exterior, no checkerboard or matte halo.
One original horizontal bronze fantasy player-health frame. Canvas 1024 by 224. A round portrait opening on the left and a long restrained beveled bronze rail on the right, with small mint crystal studs. Warm bronze palette shared with the action buttons. Transparent portrait opening centered at (108,112), radius 90 pixels; outer portrait bronze ring must fit radius 100 pixels. Transparent health trough from x=225.28 to 998.4, y=85.12 to 147.84, with a short beveled right end; keep the rail outside that opening. Transparent exterior. Do not include a face, health fill, name, potion marks, numbers or letters. Avoid copying the silhouette and gem arrangement of any reference HUD.
Canvas 1024 by 224 pixels.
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

