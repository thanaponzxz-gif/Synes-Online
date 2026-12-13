// One colour correction per material per sheet: a constant Lab vector pooled over ALL frames of the sheet
// (median of master-shade minus painted colour over the samples of that material). Same vector for every frame.
import { createImage, type Image } from '../atlas/png.ts';
import { labToRgb, quantile, r2, type Lab } from '../frames/color.ts';
import { sampleColors } from '../frames/colorcheck.ts';
import type { Assigner } from '../frames/palette.ts';

export interface MaterialVector { material: string; samples: number; offset: Lab; applied: boolean; reason?: string }
export interface ColourFitOptions { minSamples?: number; maxShift?: number; res?: number }

export function fitSheetColour(frames: Image[], asg: Assigner, opt: ColourFitOptions = {}): MaterialVector[] {
  const pal = asg.palette, minS = opt.minSamples ?? 30, maxShift = opt.maxShift ?? 15;
  const per = pal.materials.map(() => [[], [], []] as number[][]);
  for (const img of frames) {
    const s = sampleColors(img, asg, opt.res ?? 256);
    s.labs.forEach((l, i) => {
      const sh = s.shade[i];
      if (sh < 0) return;
      const t = pal.shades[sh], a = per[t.material];
      a[0].push(t.lab[0] - l[0]); a[1].push(t.lab[1] - l[1]); a[2].push(t.lab[2] - l[2]);
    });
  }
  const out: MaterialVector[] = [];
  pal.materials.forEach((m, i) => {
    if (!m.colourChecked) return;
    const n = per[i][0].length;
    if (n < minS) { out.push({ material: m.id, samples: n, offset: [0, 0, 0], applied: false, reason: 'too few samples' }); return; }
    const off: Lab = [quantile(per[i][0], 0.5), quantile(per[i][1], 0.5), quantile(per[i][2], 0.5)];
    const big = Math.hypot(off[0], off[1], off[2]) > maxShift;
    out.push({ material: m.id, samples: n, offset: [r2(off[0]), r2(off[1]), r2(off[2])], applied: !big, reason: big ? `shift > ${maxShift} (material probably wrong, not tinted)` : undefined });
  });
  return out;
}

/** Add the sheet's vector to every pixel of its material (exactly the same vector for every frame). */
export function applySheetColour(img: Image, vectors: MaterialVector[], asg: Assigner): Image {
  const pal = asg.palette, byMat = new Map(vectors.filter(v => v.applied).map(v => [v.material, v.offset]));
  if (!byMat.size) return img;
  const out = createImage(img.width, img.height); out.data.set(img.data);
  const d = out.data, memo = new Map<number, number>();
  for (let o = 0; o < d.length; o += 4) {
    if (d[o + 3] === 0) continue;
    const key = (d[o] << 16) | (d[o + 1] << 8) | d[o + 2];
    let nv = memo.get(key);
    if (nv === undefined) {
      const sh = asg.shadeOf(d[o], d[o + 1], d[o + 2]), off = sh >= 0 ? byMat.get(pal.materials[pal.shades[sh].material].id) : undefined;
      if (!off) nv = key;
      else { const l = asg.labs.get(d[o], d[o + 1], d[o + 2]), c = labToRgb(l[0] + off[0], l[1] + off[1], l[2] + off[2]); nv = (c[0] << 16) | (c[1] << 8) | c[2]; }
      memo.set(key, nv);
    }
    d[o] = (nv >> 16) & 255; d[o + 1] = (nv >> 8) & 255; d[o + 2] = nv & 255;
  }
  return out;
}
