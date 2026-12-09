// Thai UI font (owner 2026-12-07 "ฟ้อนภาษาไทยในเกมดูไม่โปร ให้เปลี่ยนได้ไหม" → "โอเค จัดการเลยหัวหน้า" → picked "A Kanit"): self-hosted
// OFL fonts for the general UI text (HUD, buttons, menus, tips, bag/shop, result card body, start screen), picked with ?font=:
//   no ?font | ?font=a | kanit → Kanit (Cadson Demak), the default since the owner picked A (2026-12-07)
//   ?font=system               → the old system-ui stack, and no font file is fetched (kept for comparison)
//   ?font=b | prompt           → Prompt (Cadson Demak), the unpicked candidate B, comparison only
//   ?font=c | chakra           → Chakra Petch (Cadson Demak), the unpicked candidate C, comparison only
// Files: public/assets/fonts/font_ui_<id>_{regular,bold}_v01.woff2 (Google Fonts subsets, tools/art/fonts/ui-fonts.mjs, docs/ASSETS.md).
// The brush title (SynesBrushThai) and the damage numbers (SynesBrushNum / the floaters' own stack) set their own font-family and are
// never changed here. The faces load with display "swap" and nothing waits for them: the start button never waits for a font.
export type UiFontId = 'kanit' | 'prompt' | 'chakra';
export interface UiFont { id: UiFontId; letter: 'A' | 'B' | 'C'; name: string; family: string; files: { regular: string; bold: string } }

/** the stack general UI text uses today (src/style.css body); every candidate falls back to it, glyph by glyph */
export const SYSTEM_STACK = 'system-ui, -apple-system, "Segoe UI", "Noto Sans Thai", "Thonburi", sans-serif';

const face = (id: UiFontId, letter: UiFont['letter'], name: string, family: string): UiFont =>
  ({ id, letter, name, family, files: { regular: `font_ui_${id}_regular_v01.woff2`, bold: `font_ui_${id}_bold_v01.woff2` } });
export const UI_FONTS: readonly UiFont[] = [
  face('kanit', 'A', 'Kanit', 'SynesUiKanit'),
  face('prompt', 'B', 'Prompt', 'SynesUiPrompt'),
  face('chakra', 'C', 'Chakra Petch', 'SynesUiChakra'),
];

/** the font the game uses with no ?font (owner picked A Kanit, 2026-12-07) */
export const DEFAULT_UI_FONT_ID: UiFontId = 'kanit';

/** ?font=system → null (the old system stack); ?font=a|b|c|kanit|prompt|chakra (any case) → that font; none or a typo → the default */
export function pickUiFont(q?: URLSearchParams): UiFont | null {
  const v = (q?.get('font') ?? '').replace(/\s+/g, '').toLowerCase();
  if (v === 'system') return null;
  const want = v || DEFAULT_UI_FONT_ID;
  return UI_FONTS.find((f) => f.id === want || f.letter.toLowerCase() === want || f.name.toLowerCase().replace(/\s+/g, '') === want)
    ?? UI_FONTS.find((f) => f.id === DEFAULT_UI_FONT_ID)!;
}

/** the CSS value for --ui-font: the candidate first, then today's stack (marks the subset lacks, emoji, …) */
export function uiFontStack(f: UiFont): string { return `"${f.family}", ${SYSTEM_STACK}`; }

/** the two faces: Regular answers weights up to 550, Bold 551-1000 (the UI asks for 700-900 in ~80 rules), so no faked bold */
export function uiFontFaces(f: UiFont, base: string): { family: string; src: string; weight: string }[] {
  return [
    { family: f.family, src: `url(${base}assets/fonts/${f.files.regular}) format('woff2')`, weight: '1 550' },
    { family: f.family, src: `url(${base}assets/fonts/${f.files.bold}) format('woff2')`, weight: '551 1000' },
  ];
}

/**
 * Applies ?font= to the page: sets --ui-font on <html> (src/style.css reads it for the body and the result card body) and starts
 * loading both faces. Returns null for ?font=system (the old stack stays, nothing fetched), else a promise that settles when both
 * faces have loaded or failed (never rejects; a failed face leaves the system font). The caller must not await it before the start button.
 */
export function applyUiFont(q: URLSearchParams | undefined, base: string, doc: Document = document): Promise<boolean> | null {
  const f = pickUiFont(q);
  const root = doc.documentElement;
  if (!f) { root.dataset.uiFont = 'system'; return null; }
  root.style.setProperty('--ui-font', uiFontStack(f));
  root.dataset.uiFont = f.id;
  if (typeof FontFace !== 'function' || !doc.fonts) return Promise.resolve(false);
  return Promise.all(uiFontFaces(f, base).map(async (d) => {
    try { const ff = new FontFace(d.family, d.src, { display: 'swap', weight: d.weight }); doc.fonts.add(ff); await ff.load(); return true; }
    catch { return false; }
  })).then((ok) => ok.every(Boolean));
}
