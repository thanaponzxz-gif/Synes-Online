// Thai UI font candidates (owner 2026-12-07 "ฟ้อนภาษาไทยในเกมดูไม่โปร ให้เปลี่ยนได้ไหม" → "โอเค จัดการเลยหัวหน้า"): three self-hosted
// OFL fonts for the general UI text (HUD, buttons, menus, tips, bag/shop, result card body, start screen), picked with ?font=:
//   ?font=a | kanit   → Kanit (Cadson Demak)
//   ?font=b | prompt  → Prompt (Cadson Demak)
//   ?font=c | chakra  → Chakra Petch (Cadson Demak)
//   no ?font / ?font=system → today's system-ui stack, and no font file is fetched (the default until the owner or team A picks)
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

/** ?font=a|b|c|kanit|prompt|chakra (any case) → that candidate; anything else (none, "system", a typo) → null = system font */
export function pickUiFont(q?: URLSearchParams): UiFont | null {
  const v = (q?.get('font') ?? '').replace(/\s+/g, '').toLowerCase();
  if (!v) return null;
  return UI_FONTS.find((f) => f.id === v || f.letter.toLowerCase() === v || f.name.toLowerCase().replace(/\s+/g, '') === v) ?? null;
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
 * loading both faces. Returns null when the system font stays (nothing fetched), else a promise that settles when both faces have
 * loaded or failed (never rejects; a failed face leaves the system font). The caller must not await it before the start button.
 */
export function applyUiFont(q: URLSearchParams | undefined, base: string, doc: Document = document): Promise<boolean> | null {
  const f = pickUiFont(q);
  if (!f) return null;
  const root = doc.documentElement;
  root.style.setProperty('--ui-font', uiFontStack(f));
  root.dataset.uiFont = f.id;
  if (typeof FontFace !== 'function' || !doc.fonts) return Promise.resolve(false);
  return Promise.all(uiFontFaces(f, base).map(async (d) => {
    try { const ff = new FontFace(d.family, d.src, { display: 'swap', weight: d.weight }); doc.fonts.add(ff); await ff.load(); return true; }
    catch { return false; }
  })).then((ok) => ok.every(Boolean));
}
