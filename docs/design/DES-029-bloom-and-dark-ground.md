# DES-029: แสงฟุ้งเฉพาะเวทและพื้นมืดในทุ่งหญ้า
วันที่ 2026-12-03 · ทีม A ตามคำสั่งเจ้าของ · ตอบ REQ-026 · ส่งทีม B ผลิตและตรวจซ้ำ
ข้อเท็จจริง: ภาพ p-ult3/p-storm1 มีแกนขาวเด่น แต่พื้นหญ้าสว่างแย่งสายตา; ภาพอ้างอิงใช้ดูน้ำหนักแสงและฐานมืดเท่านั้น ห้ามคัดลอกสี รูปทรง หรือลวดลาย
ข้อเสนอ: อนุญาต selective bloom แทนข้อห้าม bloom ใน DES-028 §2; คงเวลา ขนาด hitbox ความสูงเสา และสี V/L/W เดิม
สิ่งที่ยังไม่ทราบ: ค่าใช้จ่าย GPU และความชัดขณะเคลื่อนที่; Android / iPhone / PC: ยังไม่ได้ทดสอบ; เอกสารนี้ไม่รันทดสอบ

## 1. แสงฟุ้ง — three.js r187
- ใช้ addons/postprocessing ที่มีอยู่: EffectComposer, RenderPass, UnrealBloomPass, ShaderPass, OutputPass; ไม่ติดตั้งเพิ่ม
- แยก bloom composer (`renderToScreen=false`): RenderPass ของภาพเฉพาะเวท → UnrealBloomPass; ไม่มี OutputPass ในสายนี้
- ภาพเฉพาะเวท: background ดำ; เฉพาะแกน/ปลอก/แถบ/เศษ/ตราที่เลือกมีสี ส่วนฉากและตัวละครใช้วัสดุดำรักษา depth/alpha cutout; ไม่ซ่อนสิ่งบังจนแสงทะลุ
- HUD และวงเตือนไม่เป็นแหล่ง bloom; พื้น หญ้า ท้องฟ้า และแสงฉากให้ดำในสาย bloom โดยไม่เปลี่ยนภาพฉากหลัก
- final composer: RenderPass ฉากจริง → ShaderPass รวมแสง → OutputPass เพียงครั้งเดียว; target ทั้งสองสายใช้ HalfFloatType และข้อมูล Linear-sRGB
- UnrealBloomPass ผสมภาพต้นทางมาด้วย: ShaderPass ใช้ `base + max(bloomResult - bloomSource, 0) * mask`; เก็บ bloomSource ก่อน pass ห้ามบวกภาพเวทซ้ำ
- คง renderer NeutralToneMapping, toneMappingExposure=1, outputColorSpace=SRGBColorSpace; OutputPass จัด tone mapping/สีท้ายสาย แม้ VFX material มี toneMapped=false
- High: threshold=1.10, strength=1.15, radius=.45; Medium: threshold=1.10, strength=.85, radius=.35; Low และ reduced-motion ปิด bloom
- กำหนด RGB เชิงเส้นหลัง THREE.Color: แกน W คูณ 3.0, ปลอก V/แถบ L คูณ 1.8, เศษคูณ 1.5; คง alpha เดิม; ไม่คูณ PUNCH.a=2 ซ้ำและคืน PUNCH.w=1 ตามขนาด DES-028
- High bloom input=50% และ Medium=35% ของ drawing-buffer width/height จริง ปัดจำนวนเต็มขั้นต่ำ 1px; UnrealBloomPass ลด bright target อีกครึ่งและใช้ mip chain 5 ชั้นตาม r187
- ตั้ง bloom composer pixelRatio=1 และ setSize(Wb,Hb); final composer ใช้ขนาดฉากเดิม; resize ทั้งคู่แล้วตั้ง bloom pass ตาม Wb,Hb อีกครั้ง ห้ามใช้ constructor resolution อย่างเดียว
- mask ขั้นรวมแสงต้องตัด bloom หลัง blur: วงเตือนรวมขอบเผื่อ 4 CSS px เป็น 0; รูผู้เล่น/เป้ารอบอก 18px เป็น 0 แล้วไล่ 0→1 ในอีก 8px; DES-028 mask ของ VFX ต้นทางยังใช้
- HUD แบบ DOM อยู่เหนือ canvas; ถ้าเป็น WebGL ให้วาดหลัง OutputPass; คงวงเตือน renderOrder=10, depthTest=false สี #FF7A1A/#FF3355 เฉพาะคำเตือน
- มุ่งให้ขอบเสามีแสงฟุ้ง 6–14 CSS px ที่ 844×390 แต่เห็นปลอกม่วง/ฟ้าเขียวชัด; หากขาวตันให้ลด gain แกนทีละ .25 ถึงขั้นต่ำ 2.0 ก่อนเพิ่ม strength

## 2. พื้นมืดที่หญ้าไม่บัง
- ใช้ shader tint บน terrain และใบหญ้า instanced ทุกใบในพื้นที่ hit จริงด้วย world XZ; ไม่ยกแผ่นมืดขึ้นเหนือหญ้าและไม่ปิด depthTest
- สี D=#100D2A แปลงเป็น linear; ผสม `mix(litRGB, D, alpha)` หลังคำนวณแสงก่อน tone mapping; ใช้ fragment world position รวม instanceMatrix ไม่ใช้จุดกลาง instance
- alpha สูงสุด: คอมโบ .28, หมุน .48, ปม .58, พายุ .58, อัลติ .68; เต็มถึง .70R แล้วจางด้วย `1-smoothstep(.70R,R,r)`; กรวยตัดตามมุมจริง
- เวลา fade ตาม D ของ DES-028; หลายสกิลทับใช้ max(alpha) จำกัด .68; ไม่ tint ตัวละคร ศัตรู สิ่งของ หรือต้นไม้ และใช้ mask วงเตือนเดิม
- terrain/หญ้าคง y จริง, depthTest=true, depthWrite ตามวัสดุเดิม; ยกเลิกแผ่น D ซ้ำในบริเวณที่ tint แล้ว; ไม่ใช้ renderOrder แก้หญ้าทับพื้น
- ตรา S ยังคง y=พื้น+.04ม., depthTest=true, depthWrite=false, renderOrder=5; เวท 6/flash 7/วงเตือน 10 ตามเดิม; พื้นมืดเป็นส่วนของวัสดุฉากจึงไม่ทับคน

## 3. เกณฑ์รับงานและปิดอัตโนมัติ
1. เทียบเปิด/ปิดที่กล้องและเฟรมเดียวกัน 844×390: ult/pายุมีขอบฟุ้ง 6–14px สีปลอกยังแยกจากแกน และไม่มีแสงขาวเต็มจอ
2. ยืนบนหญ้าและทางดิน: ฐานมืดต่อเนื่องถึง .70R ไม่มีใบหญ้าสว่างทะลุกลางวง; ตัวละคร/ศัตรูไม่ถูก tint และขอบกรวยตรงพื้นที่จริง
3. วงเตือนซ้อนเสา/ฐานมืด/แสงฟุ้งแล้วยังอ่านครบ; HUD ไม่เปลี่ยนสี; เมื่อไม่มีเวท ฉากสว่าง/ท้องฟ้าไม่มี bloom
4. ทีม B บันทึกคลิปและ frame time แยก Android/iPhone/PC พร้อม tier/รุ่นเครื่อง/ความละเอียด; ที่ยังไม่มีเครื่องให้ระบุยังไม่ได้ทดสอบ ห้ามอ้างผ่านมือถือจาก PC
- ใช้ rolling window 120 เฟรมที่แท็บ active หลัง warm-up 2 วินาที: p95 frame time >33.3ms ต่อเนื่อง 2 หน้าต่าง ให้ fade strength→0 ใน .2 วินาที แล้ว bypass/dispose สาย bloom; คงพื้นมืดและเวท Low
- หาก HDR target ไม่รองรับหรือสร้างไม่สำเร็จให้ปิดทันที; หลังปิดเพราะช้าไม่เปิดคืนอัตโนมัติในเซสชัน; ข้ามข้อมูลแท็บซ่อน/กลับแท็บ 2 วินาที; ไม่เปลี่ยน sim 30Hz
