# ป่าใบลมผลึก (ด่าน 3 ของเจ้าของ) · ผังใหม่ + ฉาก asset · QA 2026-12-04

ruleset `ninja-windleaf-1` · `?stage=windleaf` · ผัง DES-017 §2.1 (`docs/qa/windleaf-layout/plan.png`) · ฉาก DES-017 §7.2 · branch `claude/lane-stage2-assets-81a845`
วิธีวัด: Edge + SwiftShader บน PC เจ้าของ จอ 844×390 · **ไม่ใช่มือถือ**: เทียบได้เฉพาะ draw call และสามเหลี่ยม · Medium/High นับรอบวาดเงาและรอบ post ด้วย

| ไฟล์ | คืออะไร |
|---|---|
| `low-*.jpg`, `medium-*.jpg`, `high-*.jpg` | 9 จุด: ค่าย, ท่าข้าม, ลานเฟิร์น, ทางคู่, ดงวงแหวน, ถ้ำ, สะพาน, น้ำพุ, ลานบอส (เฟรมเดียวกัน seed 3, sim หยุด) |
| `windleaf-shots.json` | draw call + สามเหลี่ยมของแต่ละจุด (`tools/qa/stage-shots.mjs <build> <out> windleaf low,medium,high`) |
| `stage1-vs-main.json` | ด่าน 1 เทียบบิลด์ `main` 4 จุด × Low/Medium: calls/สามเหลี่ยมเท่ากัน พิกเซลต่าง 0–1 |
| `frost-vs-main.json` | ด่าน 2 หิมะเทียบบิลด์ `main` 8 จุด × Low/Medium: calls/สามเหลี่ยมเท่ากัน · ต่าง 0–1 พิกเซล ยกเว้นลานบอส Low 16k ซึ่งเท่ากับ main เทียบกับตัวเอง (16.5k, ป้ายเปิดบอสขึ้นคนละจังหวะ) |
| `yaw-*.jpg` | หมุนกล้องด้านข้าง 3 จุด: เห็นผู้เล่นทุกภาพ (ยอดไม้/หิน/ผลึกเจาะรูโปร่งรอบเส้นกล้อง-ผู้เล่น, DES-017 B7) |
| `perf-whole-run.json` | บอทเล่นทั้งด่านแบบเวลาจริง (`tools/qa/perf-stage1.mjs`, `PERF_Q='&stage=windleaf'`) |
| `restart-leak.txt` | เริ่มใหม่ 4 รอบ: geometry/texture คงที่หลังรอบแรก (PASS) |
| `lifecycle.txt`, `vitest.txt` | lifecycle 20/20 · vitest 1134/1134 |
| `real-gpu-smoke.json`, `real-gpu-high.jpg` | บิลด์ส่วนตัวบน GPU จริงของ PC นี้ (RTX 3060 Ti, Edge, บอทเดิน 12 วินาที): Low/Medium/High ~178 fps, ไม่มี error, ไม่มีไฟล์ 4xx |
| `old-layout/` | ฉากรอบแรกบนผัง DES-017 เดิม (ก่อนเจ้าของสั่งร่างผังใหม่) เก็บไว้เทียบ |

## ตัวเลข
| ระดับ | draw calls (9 จุด) | สามเหลี่ยม | เป้า |
|---|---|---|---|
| Low | 46–89 | 69k–175k | ≤ 100 calls, ≤ ~200k → ผ่าน |
| Medium | 89–149 (สูงสุดที่สะพาน) | 319k–689k | ≤ 150 calls → ผ่าน |
| High | 89–149 | 331k–702k | ไม่มีเป้า |

เล่นทั้งด่าน (บอท, ชนะทุกรอบ, ไม่มี error): Low 100 วินาที เฉลี่ย 47 calls · 73k (สูงสุด 63 · 104k) · Medium 122 วินาที เฉลี่ย 97 calls · 362k (สูงสุด 127 · 460k) · heap ไม่โต

## ยังไม่ทราบ
FPS และความร้อนบน Android / iPhone (ยังไม่ได้ทดสอบ) · ความเห็นทีม A ต่อผัง L1–L7 และฉาก B1–B22
