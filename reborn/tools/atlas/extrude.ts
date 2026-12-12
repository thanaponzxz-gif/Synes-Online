// Edge-pixel extrusion (bleed): replicate border pixels n px outward; corners replicate the corner pixel.
import { createImage, type Image } from './png.ts';

export function extrude(img: Image, n = 2): Image {
  if (!Number.isInteger(n) || n < 0) throw new Error('extrude must be an integer >= 0');
  if (img.width < 1 || img.height < 1) throw new Error('cannot extrude empty image');
  const W = img.width + 2 * n, H = img.height + 2 * n;
  const out = createImage(W, H);
  for (let y = 0; y < H; y++) {
    const sy = Math.min(img.height - 1, Math.max(0, y - n));
    for (let x = 0; x < W; x++) {
      const sx = Math.min(img.width - 1, Math.max(0, x - n));
      const s = (sy * img.width + sx) * 4, d = (y * W + x) * 4;
      out.data[d] = img.data[s]; out.data[d + 1] = img.data[s + 1]; out.data[d + 2] = img.data[s + 2]; out.data[d + 3] = img.data[s + 3];
    }
  }
  return out;
}
