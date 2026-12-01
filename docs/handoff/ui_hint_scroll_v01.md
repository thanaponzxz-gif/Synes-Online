# ui_hint_scroll_v01
**สถานะ:** DRAFT — รอเจ้าของอนุมัติผลิตตาม DES-013 · **ขั้น:** B
**ผู้เขียน:** ทีม A / Codex · 2026-11-29 · **ผู้ผลิต:** GPT Image · **ผู้ตรวจ:** ทีม Bตรวจไฟล์ → ทีม Aตรวจภาพ → เจ้าของอนุมัติ
**ใช้ที่ไหนในเกม / แทน placeholder:** ผิวคำแนะนำ contextual เดิม แบบม้วนกระดาษเบา; แทนเฉพาะผิวpanel ไม่เปลี่ยนเวลาคำแนะนำ

## Art Direction (ห้ามเปลี่ยน)
- โลก Synes: แสงลูเมนไหลผ่านคริสตัล แฟนตาซีสดใส cel-shade นุ่ม 2–3ระดับ เน้นมวลอ่านง่ายบนมือถือ ภาพวาดสีเต็ม ไม่ใช้เส้นSVGบางเป็นภาพสุดท้าย
- palette: lumen #5CF2E6 · violet #A78BFA · gold #FFC857 · teal #2BB3A3 · ivory #F7F1DA · bronze #6D4937/#B88750/#E8C38A
- ห้ามสีสงวน #FF3355/#FF7A1A รวมพื้นที่glow/ขอบantialias หลีกเลี่ยงแดง/ส้มสดทั้งช่วง ไม่ทำวงแหวนเตือนปลอม
- เป็นงานต้นฉบับ ไม่crop/trace/copyองค์ประกอบจากภาพอ้างอิง ไม่ใส่อักษร ตัวเลข slot/cooldown/จำนวนยา ล็อก watermark หรือUIที่เกมต้องวาดเอง

## สเปก
- ผลส่ง: `assets/_inbox/ui_hint_scroll_v01.png` · 512×256 px · PNG RGBA8 sRGB alphaตรง ไม่ใช่ภาพตัวอย่างที่มีกรอบUIรวมมาด้วย
- ขนาด runtime หลังเตรียมส่งไม่เกิน **96 KiB**; หากเกินให้ส่งกลับพร้อมตัวเลข ห้ามลดมิติ/เปลี่ยนสไตล์เอง
- กระดาษครีม #F1DBAB ขอบไม้สำริดเล็กม้วนตั้งสองข้าง ลายเส้นต้นฉบับ ไม่มีไอคอนเข็มทิศหรือข้อความ พื้นกลางเรียบ สีข้อความในเกม#35263B; 9-slice T24/R40/B24/L40 sourcepx
- ต้องอ่านออกที่: 9-sliceที่228×60CSSpxแล้วม้วนไม่ยืดหนา/ข้อความไทยไม่ทับขอบ ภาพอ้างอิงม้วนใหญ่ไม่ใช่ขนาดเป้าหมาย
- พื้นหลัง: โปร่งใสจริงนอกชิ้นงาน ตรวจบนทรายอ่อน/ม่วงเข้ม/ตารางalpha; ห้ามขอบดำหรือขาวจากmatte
- ตัวเลข/ข้อความ/สถานะทั้งหมดเป็นDOMแยกตาม DES-013; assetนี้ไม่ตัดสินผลหรือรับpointer

## Prompt สำหรับ GPT (คัดลอกทั้งก้อน)
**เป็น prompt/คำสั่งเตรียมไว้ ยังไม่ได้ใช้ผลิต ไม่ใช่หลักฐานว่าได้ไฟล์แล้ว**
```text
Original Synes mobile fantasy HUD artwork. Chunky hand-painted solid-color forms, soft 2–3-step cel shading, upper-left highlights, clean dark plum silhouette edging, restrained bronze and crystal materials. Mint #5CF2E6, violet #A78BFA, warm gold #FFC857, teal #2BB3A3 and ivory #F7F1DA. No saturated red or orange; specifically never #FF3355 or #FF7A1A. No existing game's symbols, copied layout, writing, numbers, watermark or baked cooldown/quantity state. RGBA PNG, genuine transparent exterior, no checkerboard or matte halo.
An original compact parchment hint-panel skin, canvas 512 by 256, with two narrow rolled vertical edges and restrained bronze wooden end caps. Pale cream parchment (#F1DBAB) and very low-contrast paper grain. Keep the central writing area flat and unmarked. Nine-slice-safe borders: top 24, right 40, bottom 24, left 40 pixels; the center and edge strips must stretch without repeating ornate motifs. Transparent exterior, opaque parchment interior. No compass, icon, scene, lettering, numbers, watermark or heavy shadow. Ornament must stay within the outer border.
Canvas 512 by 256 pixels.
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

