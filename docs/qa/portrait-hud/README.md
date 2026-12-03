# QA: เล่นจอแนวตั้ง (owner 2026-12-04 "ทำรองรับจอแนวตั้ง") · `lane/portrait-hud`

ดีไซน์ = mockup แนวตั้งที่เจ้าของส่ง (นับเป็นดีไซน์ของทีม A) ภาพต้นฉบับอยู่นอก repo: `C:/SYNES_ASSETS/reference/owner-ui-2026-12-04-portrait/ref-portrait-hud.png`
ทีม B วัดภาพที่ 390×844 แล้วทำตาม ส่วนที่ภาพไม่ได้บอก ทีม B เลือกเอง (รายการเต็มใน `docs/HANDOFF.md` หัวข้อ "รองรับจอแนวตั้ง")

## ไฟล์ในโฟลเดอร์นี้
| ไฟล์ | คืออะไร |
|---|---|
| `sheet-390-A.png` | mockup (ตัดเฉพาะจอ ย่อเป็น 390×844) วางคู่ภาพเกมจริง 390×844 หน้าตา A: สู้บอส Low, สู้บอส Medium, ทุ่ง Low |
| `sheet-sizes-A.png` | mockup คู่ 360×780, 430×932 (หน้าตา A) และ 390×844 หน้าตา B |
| `p390x844-A-low-boss.png` | ภาพเกมเต็มขนาด (2x) ตอนสู้บอส |
| `layout-portrait.json` | ตัวเลขทุกภาพแนวตั้ง: กรอบปุ่มทุกปุ่ม, ปุ่มทับกัน, ปุ่มเล็กกว่า 44 px, ปุ่มหลุดจอ, ปุ่มทับผู้เล่น, ตำแหน่งผู้เล่น/บอสบนจอ |
| `hud-diff.json` | แนวนอน 844×390 ก่อน/หลัง เฉพาะ HUD (ซ่อนภาพ 3D) เทียบทุกพิกเซล |
| `land-diff.json`, `land-diff-control.json` | แนวนอน 844×390 ก่อน/หลัง รวมภาพ 3D และชุดควบคุม (หลัง/หลัง) |
| `lifecycle-*.log` | lifecycle กับบิลด์ปกติ (:8103) และบิลด์ Seyrin (:8104) |

ภาพครบทุกขนาด (Low/Medium, ทุ่ง/บอส) อยู่นอก repo: `C:/SYNES_ASSETS/_work/portrait-hud/` (repo เป็นสาธารณะ เก็บเฉพาะภาพสรุป)

## วิธีทำซ้ำ
```
SYNES_SEYRIN_PUBLIC=1 SYNES_SEYRIN_DIR=C:/SYNES_ASSETS/seyrin/public-build-source npx vite build --outDir <build> --emptyOutDir
node C:/SYNES_ASSETS/_locks/heavylock.mjs run <ชื่อ> --max-min 25 -- node tools/qa/portrait-shots.mjs <build> <out> portrait
node C:/SYNES_ASSETS/_locks/heavylock.mjs run <ชื่อ> --max-min 25 -- node tools/qa/portrait-shots.mjs <build> <out> landhud
```
ทุกภาพ: ออฟไลน์, `?qafreeze`, seed 3, ขยับ sim ด้วย `__synesQA.stepTicks` (ซ้ำได้) · ทุ่ง = เปิดออโต้ 3 วินาที · บอส = วางผู้เล่นบนจุดเริ่มบอสแล้วรอจนมีวงเตือน
Edge + SwiftShader บน PC ไม่ใช่มือถือ: ขนาดและผังตรง แต่สีจอและ fps ไม่ใช่ของจริง

## สถานะการทดสอบ
- PC (Edge จำลองจอ): ดูผลในตารางด้านล่าง
- Android: ยังไม่ได้ทดสอบ
- iPhone: ยังไม่ได้ทดสอบ (safe area ของรอยบาก/แถบล่างจำลองไม่ได้ในชุดนี้)
