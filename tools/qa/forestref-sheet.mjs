// forest-ref-A contact sheets for the owner (review par.4): the reference crop beside B0 and A4 (the ask), and the whole ladder B0 / A1 / A2 / A3 / A4.
//   node tools/qa/forestref-sheet.mjs <shots dir> <out dir> [reference image] [tiers=low,medium] [scenes=idle,stack,warn-r,boss] [orient=port]
// Reads <tier>-<orient>-<B0|A1..A4>-<scene>.png (full frame with the HUD) from forestref-shots.mjs; writes sheet-owner-<tier>.png (reference | B0 | A4)
// and sheet-ladder-<tier>.png. The reference crop is the scene of the owner's mockup only (no HUD frame), not resized beyond fitting the row height.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from './pw.mjs';
const [dir, out, ref = 'C:/SYNES_ASSETS/_work/codex-q-2026-12-09/j40-art-gap-vs-reference/img/reference.webp', tiersArg = 'low,medium', scenesArg = 'idle,stack60,warn-r,boss', orient = 'port'] = process.argv.slice(2);
if (!dir || !out || !fs.existsSync(dir)) { console.error('usage: forestref-sheet.mjs <shots dir> <out dir> [reference] [tiers] [scenes] [orient]'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const b64 = (f) => (fs.existsSync(f) ? fs.readFileSync(f).toString('base64') : null);
const refB64 = fs.existsSync(ref) ? b64(ref) : null, refMime = ref.endsWith('.webp') ? 'image/webp' : 'image/png';
// round 2: the owner's sheet is reference | B0 | A3 | A4 (OWNER_LEVELS), the ladder B0 / A1 / A2 / A3 (LADDER_LEVELS); both can be changed by env
const LV = (process.env.LADDER_LEVELS || 'B0,A1,A2,A3').split(','), OWN = (process.env.OWNER_LEVELS || 'B0,A3,A4').split(','), SCENES = scenesArg.split(',');
const CAP = { idle: 'idle (nothing cast)', ring: 'one own ring', stack30: 'Auto +30 ticks', stack60: 'all own skills stacked (Auto +60)', stack90: 'Auto +90 ticks', 'warn-o': 'orange warning', 'warn-r': 'red warning', 'warn-ult': 'red warning + ult', blend: 'arena blend (weight ~.5)', 'blend-warn': 'arena blend + warning', boss: 'boss arena centre + warning' };
const pg = await browser.newPage({ viewport: { width: 1800, height: 1000 } });
async function sheet(file, title, cols, rows) {
  await pg.setContent(`<html><body style="margin:0;background:#101a22;color:#e8eef2;font:13px system-ui,sans-serif"><h3 style="margin:10px 12px">${title}</h3><div id="m" style="display:grid;gap:8px;padding:0 12px 12px;grid-template-columns:repeat(${cols.length},auto);justify-content:start"></div></body></html>`);
  await pg.evaluate(([cols, rows]) => { const m = document.getElementById('m'); for (const c of cols) { const h = document.createElement('div'); h.style.cssText = 'font-weight:700;color:#8fe9de'; h.textContent = c; m.append(h); } for (const r of rows) for (const cell of r) { const d = document.createElement('div'); d.style.cssText = 'display:flex;flex-direction:column;gap:3px'; if (cell.img) { const i = document.createElement('img'); i.src = cell.img; i.style.cssText = 'height:' + cell.h + 'px;width:auto;display:block;border:1px solid #2a3b47'; d.append(i); } else d.textContent = cell.text || ''; const cap = document.createElement('div'); cap.style.cssText = 'color:#9fb3bf;font-size:11px'; cap.textContent = cell.cap || ''; d.append(cap); m.append(d); } }, [cols, rows]);
  await pg.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))));
  await pg.screenshot({ path: file, fullPage: true });
}
for (const tier of tiersArg.split(',')) {
  const H = 640, img = (lv, sc) => { const d = b64(path.join(dir, `${tier}-${orient}-${lv}-${sc}.png`)); return d ? 'data:image/png;base64,' + d : null; };
  // the reference scene crop (the right-hand panel of the owner's mockup: the scene between the quest bar and the bottom controls)
  const refCell = refB64 ? { img: `data:${refMime};base64,${refB64}`, h: H, cap: 'owner reference (scene crop)', crop: true } : { text: '(reference missing)' };
  const owner = []; // reference | B0 | A4 per scene
  for (const sc of SCENES) { const imgs = OWN.map((lv) => img(lv, sc)); if (imgs.some((x) => !x)) continue; owner.push([{ ...refCell, cap: refCell.cap }, ...imgs.map((d, i) => ({ img: d, h: H, cap: `${OWN[i]} · ${CAP[sc] ?? sc}` }))]); }
  if (owner.length) {
    // crop the reference to the scene of the right panel inside the page (canvas), once per cell
    await pg.setContent('<html><body></body></html>');
    let refCrop = null;
    if (refB64) refCrop = await pg.evaluate(async ([src, h]) => { const im = new Image(); im.src = src; await im.decode(); const sx = 640, sy = 415, sw = 545, sh = 775, c = document.createElement('canvas'); c.width = sw; c.height = sh; c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, sw, sh); return c.toDataURL('image/png'); }, [`data:${refMime};base64,${refB64}`, H]);
    for (const r of owner) if (refCrop) r[0] = { img: refCrop, h: H, cap: 'owner reference (scene crop of the mockup, right panel)' };
    await sheet(path.join(out, `sheet-owner-${tier}-${orient}.png`), `forest-ref-A · ${tier} · ${orient} 390x844 · reference | ${OWN.join(' | ')}`, ['reference', ...OWN], owner);
  }
  const ladder = [];
  for (const sc of SCENES) { const cells = LV.map((lv) => { const d = img(lv, sc); return d ? { img: d, h: 520, cap: `${lv} · ${CAP[sc] ?? sc}` } : { text: `${lv} missing` }; }); ladder.push(cells); }
  if (ladder.length) await sheet(path.join(out, `sheet-ladder-${tier}-${orient}.png`), `forest-ref-A · ${tier} · ${orient} · the ladder ${LV.join(" / ")}`, LV, ladder);
}
await browser.close();
console.log('sheets in', out);
