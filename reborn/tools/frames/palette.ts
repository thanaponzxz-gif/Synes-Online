// Master palette: materials with one or more flat shades. Pixels are assigned to the nearest shade (CIEDE2000).
// Kinds fire / glow / line are excluded from the colour check (DES-R008: no fire/glow; outline is not base colour).
// fire / glow are also never surrounded by outline B (DES-R006 outline table).
import type { Image } from '../atlas/png.ts';
import { deltaE00, hexToRgb, LabCache, labToRgb, rgbToHex, rgbToLab, type Lab } from './color.ts';

export const MATERIAL_KINDS = ['base', 'fire', 'glow', 'line'] as const;
export type MaterialKind = (typeof MATERIAL_KINDS)[number];

export interface MaterialDef { id: string; name?: string; kind?: MaterialKind; shades: string[] }
export interface PaletteFile { version: 1; assignMaxDeltaE?: number; materials: MaterialDef[] }

export interface Shade { material: number; hex: string; lab: Lab }
export interface Palette {
  materials: { id: string; name: string; kind: MaterialKind; colourChecked: boolean; outlined: boolean }[];
  shades: Shade[];
  assignMaxDeltaE: number;
}

export function parsePalette(json: unknown): Palette {
  const p = json as PaletteFile;
  if (!p || typeof p !== 'object' || p.version !== 1 || !Array.isArray(p.materials) || !p.materials.length) throw new Error('palette: need {version:1, materials:[...]}');
  const ids = new Set<string>();
  const materials: Palette['materials'] = [], shades: Shade[] = [];
  p.materials.forEach((m, mi) => {
    if (!m || typeof m.id !== 'string' || !m.id) throw new Error(`palette: materials[${mi}].id missing`);
    if (ids.has(m.id)) throw new Error(`palette: duplicate material id ${m.id}`);
    ids.add(m.id);
    const kind = m.kind ?? 'base';
    if (!MATERIAL_KINDS.includes(kind)) throw new Error(`palette: ${m.id} kind "${kind}" not in ${MATERIAL_KINDS.join('/')}`);
    if (!Array.isArray(m.shades) || !m.shades.length) throw new Error(`palette: ${m.id} has no shades`);
    materials.push({ id: m.id, name: m.name ?? m.id, kind, colourChecked: kind === 'base', outlined: kind !== 'fire' && kind !== 'glow' });
    for (const h of m.shades) { const c = hexToRgb(h); shades.push({ material: mi, hex: rgbToHex(c), lab: rgbToLab(c[0], c[1], c[2]) }); }
  });
  const amax = p.assignMaxDeltaE ?? 20;
  if (!(amax > 0)) throw new Error('palette: assignMaxDeltaE must be > 0');
  return { materials, shades, assignMaxDeltaE: amax };
}

/** Nearest-shade assignment with a colour cache. Returns shade index or -1 (unassigned). */
export class Assigner {
  private cache = new Map<number, number>();
  private dist = new Map<number, number>();
  readonly labs = new LabCache();
  readonly palette: Palette;
  constructor(palette: Palette) { this.palette = palette; }
  shadeOf(r: number, g: number, b: number): number {
    const k = (r << 16) | (g << 8) | b;
    const c = this.cache.get(k);
    if (c !== undefined) return c;
    const lab = this.labs.get(r, g, b);
    let best = -1, bd = Infinity;
    this.palette.shades.forEach((s, i) => { const d = deltaE00(lab, s.lab); if (d < bd) { bd = d; best = i; } });
    const v = bd <= this.palette.assignMaxDeltaE ? best : -1;
    this.cache.set(k, v); this.dist.set(k, bd);
    return v;
  }
  /** deltaE00 of the colour to its nearest shade (call shadeOf first or it is computed). */
  distOf(r: number, g: number, b: number): number {
    const k = (r << 16) | (g << 8) | b;
    if (!this.dist.has(k)) this.shadeOf(r, g, b);
    return this.dist.get(k)!;
  }
  materialOf(r: number, g: number, b: number): number { const s = this.shadeOf(r, g, b); return s < 0 ? -1 : this.palette.shades[s].material; }
}

/** Derive a STARTING palette from a master picture: k-means in Lab over opaque pixels, one material per cluster.
 *  A person must then name materials and mark fire / glow / line. Deterministic (seeded by sorted histogram). */
export function derivePalette(img: Image, k = 16, iterations = 12): PaletteFile {
  const hist = new Map<number, number>();
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] >= 250) { const key = ((d[i] >> 2) << 12) | ((d[i + 1] >> 2) << 6) | (d[i + 2] >> 2); hist.set(key, (hist.get(key) ?? 0) + 1); }
  const pts = [...hist].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([key, n]) => ({ lab: rgbToLab(((key >> 12) << 2) + 2, (((key >> 6) & 63) << 2) + 2, ((key & 63) << 2) + 2), n }));
  if (!pts.length) throw new Error('derivePalette: no opaque pixels');
  // farthest-point init from the most common colour
  const cent: Lab[] = [pts[0].lab];
  while (cent.length < Math.min(k, pts.length)) {
    let bi = 0, bd = -1;
    pts.forEach((p, i) => { const dd = Math.min(...cent.map(c => deltaE00(p.lab, c))) * Math.sqrt(p.n); if (dd > bd) { bd = dd; bi = i; } });
    cent.push(pts[bi].lab);
  }
  const lab2 = (a: Lab, b: Lab) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  let counts: number[] = [];
  for (let it = 0; it < iterations; it++) {
    const acc = cent.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let bi = 0, bd = Infinity; cent.forEach((c, i) => { const dd = lab2(p.lab, c); if (dd < bd) { bd = dd; bi = i; } }); const a = acc[bi]; a[0] += p.lab[0] * p.n; a[1] += p.lab[1] * p.n; a[2] += p.lab[2] * p.n; a[3] += p.n; }
    acc.forEach((a, i) => { if (a[3]) cent[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]]; });
    counts = acc.map(a => a[3]);
  }
  const order = cent.map((c, i) => ({ c, n: counts[i] ?? 0 })).filter(o => o.n > 0).sort((a, b) => b.n - a.n);
  return {
    version: 1, assignMaxDeltaE: 20,
    materials: order.map((o, i) => ({ id: `m${String(i + 1).padStart(2, '0')}`, kind: 'base' as MaterialKind, shades: [labHex(o.c)] })),
  };
}
const labHex = (l: Lab) => rgbToHex(labToRgb(l[0], l[1], l[2]));
