# REBORN sheet tool (painted action sheets -> playable set)

One command turns painted action sheets (a grid of poses per picture) into frames, a sandbox set and atlas input.
Engine-free, no dependencies (reuses `tools/frames` and `tools/atlas`). Starting values, NOT TESTED on devices (PC / Android / iPhone).
Output folder must be OUTSIDE the repo (checked like `tools/frames` and the sandbox exporter). No art lives in this repo; tests draw synthetic pictures.

```
node --experimental-strip-types reborn/tools/sheets/cli.ts guide <config.json> --out <dir outside repo>   # guide sheets for the painter
node --experimental-strip-types reborn/tools/sheets/cli.ts build <config.json> --out <dir outside repo>   # cut, fit, correct, check, export
```

Config (paths relative to the config file): `id, canvas, characterHeightPx, pivot, frames, guideDir, palette?, sheets[], sandbox?`.
`frames` is either a plain list `[{id,tick,hold,pivot?}]` or the `tools/frames` guides.json object. `guideDir` holds one guide png per frame id.
Each sheet: `{id, painted, cols, rows, cells?, pivot?, cell?:{size,scale?,shift?,margin?}, edgePct?, bottomPct?}`. Cells are row-major, blank cells are allowed
(`cells` may contain `null`); without `cells` the frames of the sheet (id without `_f<N>` = sheet id) are used and trailing cells stay blank.

What it does, per sheet:
1. guide sheet: grid, ONE scale per sheet, cell mapping `cell = scale * canvas + shift` (auto-chosen from the union of poses when scale/shift are omitted);
2. cutter: crop cells, whiten grid-line edges and the bottom margin (chips), remove background; enclosed white is judged against the guide (pockets removed, eye whites kept);
3. ONE scale + shift for the whole sheet, fitted jointly (mean silhouette IoU), never per frame; the pivot is one per sheet (frames list or config);
4. ONE colour vector (Lab) per material per sheet, pooled over all frames (needs `palette`; without it colour steps are skipped and the report says so);
5. the checks of `tools/frames` on the aligned frames (registration is identity, nothing moves per frame); a per-frame best fit is reported as a diagnostic only;
6. export: `frames/<id>.png`, `frames.json` (plain list with the sheet pivot), `sandbox/<setId>/set.json` + strips (+ `sandbox/sets.json`), `atlas-input/` (one-row sheets per tier + `pack-config.draft.json`), `contact_<sheet>.png`, `report.json`, `report.th.md`.

Sandbox clip names come from the sheet id: `<walk|idle|cast|turn>_<s|se|e|ne|n|nw|w|sw>`; other ids are skipped from the sandbox set (the report says which).
Tests: `npx vitest run reborn/tools/sheets`.

## ภาษาไทย (สั้น ๆ)
คำสั่งเดียวเปลี่ยนชีทที่วาดแล้วเป็นชุดเล่นได้: `cli.ts guide` สร้างชีทไกด์, `cli.ts build` ตัดช่อง ปรับสเกล/เลื่อนครั้งเดียวต่อชีท
แก้สีหนึ่งเวกเตอร์ต่อวัสดุต่อชีท ตรวจตาม `tools/frames` แล้วส่งออกชุด sandbox, อินพุต atlas และรายงานภาษาไทย (`report.th.md`)
โฟลเดอร์ผลลัพธ์ต้องอยู่นอก repo เสมอ ห้ามใส่ภาพ/พาธเครื่อง/คีย์ใน repo ตัวเลขทั้งหมดยังไม่ได้ทดสอบบน PC / Android / iPhone
