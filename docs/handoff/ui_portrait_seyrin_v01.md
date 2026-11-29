# ui_portrait_seyrin_v01
**สถานะ:** DRAFT — รอเจ้าของอนุมัติผลิตตาม DES-013 · **ขั้น:** B
**ผู้เขียน:** ทีม A / Codex · 2026-11-29 · **ผู้ผลิต:** Codex / Blender headless · **ผู้ตรวจ:** ทีม Bตรวจไฟล์ → ทีม Aตรวจภาพ → เจ้าของอนุมัติ
**ใช้ที่ไหนในเกม / แทน placeholder:** รูปหัวเซย์รินในช่องportraitHP แทนวงplaceholder; ใช้โมเดลP1ที่เจ้าของเลือกเท่านั้น

## Art Direction (ห้ามเปลี่ยน)
- โลก Synes: แสงลูเมนไหลผ่านคริสตัล แฟนตาซีสดใส cel-shade นุ่ม 2–3ระดับ เน้นมวลอ่านง่ายบนมือถือ ภาพวาดสีเต็ม ไม่ใช้เส้นSVGบางเป็นภาพสุดท้าย
- palette: lumen #5CF2E6 · violet #A78BFA · gold #FFC857 · teal #2BB3A3 · ivory #F7F1DA · bronze #6D4937/#B88750/#E8C38A
- ห้ามสีสงวน #FF3355/#FF7A1A รวมพื้นที่glow/ขอบantialias หลีกเลี่ยงแดง/ส้มสดทั้งช่วง ไม่ทำวงแหวนเตือนปลอม
- เป็นงานต้นฉบับ ไม่crop/trace/copyองค์ประกอบจากภาพอ้างอิง ไม่ใส่อักษร ตัวเลข slot/cooldown/จำนวนยา ล็อก watermark หรือUIที่เกมต้องวาดเอง

## สเปก
- ผลส่ง: `assets/_inbox/ui_portrait_seyrin_v01.png` · 256×256 px · PNG RGBA8 sRGB alphaตรง ไม่ใช่ภาพตัวอย่างที่มีกรอบUIรวมมาด้วย
- ขนาด runtime หลังเตรียมส่งไม่เกิน **64 KiB**; หากเกินให้ส่งกลับพร้อมตัวเลข ห้ามลดมิติ/เปลี่ยนสไตล์เอง
- renderศีรษะ/ไหล่ด้านหน้าหันขวาของภาพ15° ครบผม/หู/ผ้าพันคอ แสงนุ่มจากบนซ้าย alphaจริง ไม่มีกรอบ/ฉาก/ดาบ ไม่มีการเจนหน้าใหม่หรือใช้ใบหน้าจากภาพอ้างอิงที่ไม่ทราบที่มา
- ต้องอ่านออกที่: รูปในช่อง34CSSpxของportrait และ40–44CSSpxของแนวนอนต้องเป็นเซย์รินปัจจุบัน ไม่ถูกตัดผม/หน้า; ไม่ทำงานBlenderในรอบเอกสาร
- พื้นหลัง: โปร่งใสจริงนอกชิ้นงาน ตรวจบนทรายอ่อน/ม่วงเข้ม/ตารางalpha; ห้ามขอบดำหรือขาวจากmatte
- ตัวเลข/ข้อความ/สถานะทั้งหมดเป็นDOMแยกตาม DES-013; assetนี้ไม่ตัดสินผลหรือรับpointer

## Prompt สำหรับ GPT (คัดลอกทั้งก้อน)
**เป็น prompt/คำสั่งเตรียมไว้ ยังไม่ได้ใช้ผลิต ไม่ใช่หลักฐานว่าได้ไฟล์แล้ว**
```text
RENDER INSTRUCTION, not a request to invent a new face: use only the owner's current approved-for-review Seyrin Hero 001 P1 model. Render a head-and-shoulders portrait, facing the viewer with a 15-degree turn toward image-right. Preserve the model's chosen hair, eyes, facial proportions and wine-red scarf; do not retouch the identity. Soft upper-left key and neutral fill; no bloom, text, background, sword or circular frame. Center head and shoulders within a 224-pixel square inside a 256-pixel RGBA canvas. Keep hair tips within this safe region. Avoid the two reserved warning colors in final pixels. Render locally with the already installed Blender in a separate headless process after production approval, then inspect at 34, 40 and 44 CSS pixels.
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

