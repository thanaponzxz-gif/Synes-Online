# ui_potion_full_v02 — ทบทวนใบ ui_potion_v01
**สถานะ:** REVIEW — ผลิต A0 แล้ว รอทีม Bเทียบในเกม/เจ้าของอนุมัติไฟล์จริง · **ขั้น:** A / นำร่องหนึ่งชิ้นก่อนขยายชุด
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
**Promptที่ใช้จริง 2026-11-29 รอบ1** ส่งข้อความในกรอบด้านล่างครบทุกคำให้เครื่องมือในตัว `image_gen.imagegen` โดยตั้ง `transparent_background=true` ไม่แนบภาพอ้างอิงและไม่ใช้บริการ/บัญชีภายนอก เครื่องมือไม่เปิดเผย model id จึงไม่ระบุรุ่นเอง
```text
One original healing-potion icon for the Synes fantasy mobile HUD. A chunky round-bottomed glass flask with a short neck, a compact wooden cork wrapped in muted bronze wire, filled two-thirds with mint-cyan luminous dew (#5CF2E6, #2BB3A3). Soft violet glass shadows (#A78BFA), one broad ivory reflection and a dark plum silhouette outline (#231D35), 8–12 source pixels thick. Hand-painted solid volumes, soft 2–3-step cel shading, upper-left light, readable when reduced to 28 pixels. No red or vivid orange; never #FF3355 or #FF7A1A, and no medical cross. Exactly one flask, not a sheet or pair. No UI frame, button disc, number, text, cooldown, watermark, scene, external sparkles or bloom. Original shape, do not trace or recreate a reference game's bottle. Exactly 256 by 256 pixels, RGBA PNG, genuine transparent background, not a checkerboard. Center the flask in a 224 by 224 pixel safe box with 16-pixel transparent outer padding. Keep the glass filled; the game renders empty-charge state separately.
```

## เกณฑ์ตรวจ (Claude ตรวจ แล้วเจ้าของอนุมัติ)
- [x] ทีม Aตรวจ PNGส่งจริง: 256×256/8-bit RGBA/color type6, 30,626 bytes ≤32,768; alpha0จำนวน46,139pixels/partial alpha19,397pixels/240ระดับalpha ไม่ใช่พื้นcheckerboard พื้นโปร่งจริง ไม่พบสองสีสงวนแม้นับRGBของpixelที่alpha0ด้วย
- [x] ทีม Aเปิดดูภาพส่งและภาพย่อ28pxจริงบนพื้นทราย #EFD69E และplum #392746 แยกทรงขวด/น้ำยา/จุกได้ ไม่มีกรอบอักษร/เลข/กากบาท/glowนอกขวด ไม่เห็นmatteดำขาวที่ขอบ; เป็นการตรวจสายตาทีม A ไม่ใช่ผลคนลองบนมือถือ
- [ ] เทียบปุ่มready/ยาหมด/ถูกจางทับวงเตือนที่844×390และ1200×896; ตัวนับยาเป็นDOMและสถานะหมดอ่านได้ทั้ง0และสีจาง
- [ ] ภาพเต็มก่อน–หลังบนฉากเดียวกัน ผ่านทีม Aและเจ้าของก่อนผลิตชิ้นถัดไป ไม่ถือว่าภาพเดี่ยวที่สวยคือผ่านHUDจริง
- [ ] บันทึกเครื่องมือ/รุ่น/promptที่ใช้จริง/วันที่/licenseเงื่อนไข และอนุมัติไฟล์/hashก่อนใช้จริง

## ที่มา (กรอกเมื่อได้ไฟล์)
| ไฟล์ใน inbox | เครื่องมือ/รุ่น | prompt (ฉบับที่ใช้จริง) | license/เงื่อนไข | วันที่ | จำนวนรอบที่แก้ |
|---|---|---|---|---|---|
| `assets/_inbox/ui_potion_full_raw_v02.png` → `assets/_inbox/ui_potion_full_v02.png` | เครื่องมือสร้างภาพในตัว `image_gen.imagegen`; model id **ไม่ทราบ** (ผลเครื่องมือไม่เปิดเผย) · เตรียมไฟล์ด้วย Node 26/standard library ไม่ใช้แพ็กเกจใหม่ | ข้อความเต็มในหัวข้อPromptด้านบน ใช้จริงตรงกัน; `transparent_background=true`, ไม่มีinputภาพ | **ไม่ทราบ** เครื่องมือไม่ได้ให้เงื่อนไขสิทธิ์ในผลลัพธ์ ไม่อ้างว่าCC0/อนุมัติใช้จริงแล้ว | 2026-11-29 | **1ครั้งสร้าง / 0ครั้งเจนแก้**; ทดลองบีบอัดทางเทคนิค3ระดับ แยกจากจำนวนรอบสร้าง |

## บันทึกการตรวจ
- 2026-11-20 · มีDRAFTก่อนADR-007และข้อเสนอปรับให้เข้าชุด ยังไม่มีผลผลิตที่อนุมัติในใบนี้
- 2026-11-29 · ทีม Aเขียนใหม่ตามREQ-013/DES-013 เปลี่ยนเป็นนำร่องbutton iconหนึ่งไฟล์v02; promptเก่าและแผนfull/empty512²ถูกแทนเฉพาะDRAFTนี้ ไม่ลบassetเก่าและไม่อ้างสิทธิ์ผลผลิตก่อนมีไฟล์จริง
- 2026-11-29 · เจ้าของสั่ง **“อนุมัติ ผลิตนำร่อง”** อนุมัติทิศทางDES-013และการผลิตA0หนึ่งชิ้น ไม่ใช่การอนุมัติassetสำเร็จรูป/ชุดA1/เผยแพร่; Q7ตอบ **“ไม่ต้องปรับจอยสติก แต่จุดอื่นที่หน้าจอปรับ”** จอยจึงคงเดิม ไม่มีงานผลิตจอยในA0
- ภาพดิบจากเครื่องมือ **1254×1254 RGBA8, 928,453bytes**, SHA-256 `81e53760723ff8d2624d0c65640a3ab05cd373c668a316743397520a730f8da3` เก็บสำเนาในinboxตามชื่อrawข้างต้น ไม่มีการวาดทดแทน/สร้างSVGหรือใช้Blender
- เตรียมทางเทคนิคเท่านั้น: เก็บrawเดิม, ย่อรักษาสัดส่วนด้วยarea resamplingแบบlinear-light/premultiplied alpha, จัดพื้นที่โปร่งลงcanvas256²และsafe box224², เขียนPNG RGBA8 พร้อมsRGB chunk ใช้RGBquantization6bits/channelเพื่อผ่าน32KiBโดยคงalpha8bit ไม่ใช่การบีบอัดlosslessจากสีดิบทั้งหมด (8bits39,123bytes; 7bits36,283; **6bits30,626**) ไม่แก้รูปร่าง/เติมรายละเอียดใหม่
- ไฟล์ส่ง SHA-256 **`5e251955948aff26c50b169c2cab70b2268f840bc9fdb24925db82140a4ed43a`**, painted boundsเมื่อalpha>0: x33…223/y28…230 อยู่ในsafe box16…239, RGB #FF3355/#FF7A1A **0pixels** ทั้งดิบและส่งจริง
- หลักฐานส่วนตัวในinbox: `ui_potion_full_v02.inspect.json`, `ui_potion_full_qa28_v02.png`, `ui_potion_full_qa28_{sand,plum}_v02.png`, `ui_potion_full_qa256_{sand,plum}_v02.png` และสคริปต์เตรียมทางเทคนิค `ui_potion_full_prepare_v02.mjs` ใช้Nodeที่ติดตั้งอยู่ ไม่ติดตั้ง/ดาวน์โหลดอะไร
- **ยังเปิด:** ready/ยา0/occludedบนปุ่มจริงที่844×390และ1200×896, ภาพเต็มก่อน–หลังในเกม, Android/iPhone/ผู้เล่นจริง, เงื่อนไขสิทธิ์ที่ยังไม่ทราบ และเจ้าของอนุมัติไฟล์/hashนี้ งานรอบนี้ไม่แก้เกมหรือpublicจึงไม่ทำเครื่องหมายว่าผ่านข้อเหล่านี้ ให้ทีม Bใช้previewส่วนตัวตามpipelineและส่งภาพกลับก่อนขยายไปชิ้นถัดไปหรือย้ายเข้าruntime
- ไฟล์UIชุดนี้ในinboxยังเป็นuntrackedตามกฎrepoปัจจุบัน ไม่ได้ถูกignoreเหมือนHero001/ปู ห้ามทีม Bรวมraw/QA/ไฟล์ยังไม่อนุมัติด้วยgit addเหมารวม การใช้จริงและเผยแพร่ยังไม่อนุมัติ ไม่มีcommitในรอบผลิตนี้
