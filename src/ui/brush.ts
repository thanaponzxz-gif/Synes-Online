// BRUSH HERO look (owner mockups 2026-12-05, "ทำตรงที่สี่เหลี่ยมให้เป็นตีมนั้น (แต่เก็บเลขดาเมจแบบเดิมไว้ให้เลือกในตั้งค่าได้)"):
// the two self-hosted OFL brush fonts (public/assets/fonts, ~25 KB together) and the pause-menu choice of damage-number look.
// The fonts are fetched after the start button is ready; until they arrive the brush title / result card fall back to the system
// font and the damage numbers stay in the DES-008 look (a number is never measured with one font and drawn with another).
import type { Floaters } from './floaters.ts';

export type NumStyle = 'brush' | 'classic';
export const NUM_STYLES: readonly { id: NumStyle; th: string }[] = [{ id: 'brush', th: 'พู่กัน' }, { id: 'classic', th: 'แบบเดิม' }];
const KEY = 'synes.dmgnum';

/** ?dmgnum=brush|classic (shots) > the saved choice > brush (the owner's default) */
export function loadNumStyle(q?: URLSearchParams): NumStyle {
  const v = q?.get('dmgnum');
  if (v === 'brush' || v === 'classic') return v;
  try { return localStorage.getItem(KEY) === 'classic' ? 'classic' : 'brush'; } catch { return 'brush'; }
}
export function saveNumStyle(s: NumStyle) { try { localStorage.setItem(KEY, s); } catch { /* private mode: this visit only */ } }

export const BRUSH_FONTS = [
  { family: 'SynesBrushThai', file: 'font_brush_thai_v01.woff' }, // Pattaya subset (Cadson Demak), titles
  { family: 'SynesBrushNum', file: 'font_brush_num_v01.woff' }, // Knewave subset (Tyler Finck), numbers + rank letter
] as const;

let fonts: Promise<{ thai: boolean; num: boolean }> | null = null;
/** loads both faces once (FontFace API: no CSS @font-face, so nothing is fetched before this is called) */
export function loadBrushFonts(base: string): Promise<{ thai: boolean; num: boolean }> {
  if (fonts) return fonts;
  fonts = (async () => {
    if (typeof FontFace !== 'function' || !document.fonts) return { thai: false, num: false };
    const ok = await Promise.all(BRUSH_FONTS.map(async (f) => {
      try { const face = new FontFace(f.family, `url(${base}assets/fonts/${f.file}) format('woff')`, { display: 'swap' }); await face.load(); document.fonts.add(face); return true; }
      catch { return false; } // the system font stays: the look still works without the brush face
    }));
    document.documentElement.classList.toggle('brush-thai', ok[0]);
    return { thai: ok[0], num: ok[1] };
  })();
  return fonts;
}

/** the pause-menu select (#sel-dmgnum) + the damage-number layer. Call once; `ready` = the fonts have been asked for. */
export class BrushUi {
  private style: NumStyle; private numFont = false; private floaters: Floaters;
  constructor(floaters: Floaters, q?: URLSearchParams) {
    this.floaters = floaters;
    this.style = loadNumStyle(q);
    const sel = document.querySelector<HTMLSelectElement>('#sel-dmgnum');
    if (sel) {
      sel.innerHTML = NUM_STYLES.map((s) => `<option value="${s.id}">${s.th}</option>`).join('');
      sel.value = this.style;
      sel.addEventListener('change', () => { this.style = sel.value === 'classic' ? 'classic' : 'brush'; saveNumStyle(this.style); this.apply(); });
    }
    this.apply();
  }
  get numStyle() { return this.style; }
  /** after the start button is ready (the fonts are not needed to see the title card) */
  load(base: string) { return loadBrushFonts(base).then((r) => { this.numFont = r.num; this.apply(); return r; }); }
  private apply() { this.floaters.setBrushNumbers(this.style === 'brush' && this.numFont); }
}
