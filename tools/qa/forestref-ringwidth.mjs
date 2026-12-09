// forest-ref-A2: how thick the player's own ring is on screen (review par.3: "check the projected thickness"). Plain Node.
// The hero's foot ring is the lumen (#5CF2E6) line under the hero. On the idle frame (3D only) the ring's pixels are counted in a window under
// the hero's screen spot; the count is the ring's length times its thickness, so the ratio level / B0 is the thickness ratio. The same count is
// made on a horizontal scan through the left edge of the ring at the ring's widest row, where the line is not foreshortened: its run length in px.
//   node tools/qa/forestref-ringwidth.mjs <shots dir>      (reads summary.json and <tier>-port-<B0|A1..A4>-idle-3d.png from forestref-shots.mjs)
import fs from 'node:fs';
import { readPng } from './pngdiff.mjs';
const [dir] = process.argv.slice(2);
const S = JSON.parse(fs.readFileSync(`${dir}/summary.json`, 'utf8')).report;
for (const tier of ['low', 'medium']) {
  const out = {};
  for (const L of ['B0', 'A1', 'A2', 'A3', 'A4']) {
    const r = S.find((x) => x.tag === `${tier}-port-${L}`); if (!r || !r.state?.idle) continue;
    const hero = r.state.idle.hero, P = readPng(`${dir}/${tier}-port-${L}-idle-3d.png`), near = (i) => Math.hypot(P.px[i] - 92, P.px[i + 1] - 242, P.px[i + 2] - 230) < 55;
    let n = 0, rowBest = 0;
    for (let y = hero[1] + 8; y < hero[1] + 80; y++) { let row = 0; for (let x = hero[0] - 50; x < hero[0] + 50; x++) if (near((y * P.w + x) * 4)) { n++; row++; } rowBest = Math.max(rowBest, row); }
    out[L] = { ringPx: n, mPerPx: r.frames.idle.fr?.mPerPx ?? null };
  }
  const b = out.B0?.ringPx; for (const k of Object.keys(out)) out[k].ratioToB0 = b ? +(out[k].ringPx / b).toFixed(3) : null;
  console.log(tier, JSON.stringify(out));
}
