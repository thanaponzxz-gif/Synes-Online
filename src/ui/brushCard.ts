// BRUSH HERO result card + stage-title plaque (owner mockups 2026-12-05 "BRUSH HERO" 12 and 13, which are the design: memory
// owner-mockup-is-the-design). Pure DOM/CSS: the white brush panel, the ink strokes and the crimson swashes are SVG made once from a
// fixed seed (no image file, no Math.random), the icons are original ink line drawings. The hero picture is a still render of the game's
// own KayKit model per class (tools/qa/class-portraits.mjs, public/assets/ui/result). Never the reserved warning orange / red: the
// crimson is the fire-ult ink range #8E1126-#B3132F the owner accepted (DES-040 §1.3).
// Nothing here runs per frame: the card is filled once when it opens and the game then holds a still frame (StillFrame).

/** crimson ink (DES-040 fire-ult range) and the ink / paper of the look */
export const BRUSH = { crimson: '#A3122C', crimsonDeep: '#8E1126', ink: '#15110E', paper: '#F6EFE0' } as const;

/** deterministic jitter (no Math.random: the same edge every time and in every shot) */
function lcg(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

const svg = (vb: string, body: string, cls = 'bi') =>
  `<svg class="${cls}" viewBox="${vb}" aria-hidden="true" fill="none" stroke="${BRUSH.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** ink line icons (24 px grid) */
export const BRUSH_ICONS = {
  skull: svg('0 0 24 24', `<path d="M12 3C7 3 4 6.4 4 10.6c0 2.6 1.2 4.3 3 5.3V19h10v-3.1c1.8-1 3-2.7 3-5.3C20 6.4 17 3 12 3Z" fill="${BRUSH.ink}"/><circle cx="8.8" cy="11" r="2" fill="${BRUSH.paper}" stroke="none"/><circle cx="15.2" cy="11" r="2" fill="${BRUSH.paper}" stroke="none"/><path d="M10 19v2M14 19v2M12 14.5v1" stroke="${BRUSH.paper}" stroke-width="1.6"/>`),
  burst: svg('0 0 24 24', `<path d="M12 2l2 6.2 5.6-3.4-3.3 5.7L22 12l-5.7 1.5 3.3 5.7-5.6-3.4L12 22l-2-6.2-5.6 3.4 3.3-5.7L2 12l5.7-1.5-3.3-5.7L10 8.2Z" fill="${BRUSH.ink}" stroke-width="1.4"/>`),
  shield: svg('0 0 24 24', `<path d="M12 2.5 4 5.5v6c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10v-6Z" fill="${BRUSH.ink}"/><path d="M12 6v11" stroke="${BRUSH.paper}" stroke-width="2"/>`),
  run: svg('0 0 24 24', `<circle cx="15" cy="4.2" r="2.3" fill="${BRUSH.ink}" stroke="none"/><path d="M13.5 8 9 11l3 3-2 6M13.5 8l2.5 4 4 1M13.5 8 11 16l-5 2M3 9h4M2 13h3"/>`),
  clock: svg('0 0 24 24', `<circle cx="12" cy="13" r="8.2"/><path d="M12 9v4.4l3 2M9.5 2.5h5"/>`),
  hero: svg('0 0 24 24', `<path d="M5 21 15.5 6.5M14 3l3 3.6L21 5l-1.6 4L23 12M4.2 19.8l-2 2" /><circle cx="16.8" cy="5.8" r="1.5" fill="${BRUSH.ink}"/>`),
  sword: svg('0 0 24 24', `<path d="M20.5 3.5 10 14l-1.6-.4-.4-1.6L18.5 1.5Z" fill="${BRUSH.ink}" stroke-width="1.8"/><path d="M6 12l6 6M8.7 15.3 3.5 20.5"/>`),
  ult: svg('0 0 24 24', `<path d="M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9Z" fill="${BRUSH.ink}" stroke-width="1.6"/>`),
  dot: svg('0 0 24 24', `<circle cx="12" cy="12" r="4" fill="${BRUSH.ink}" stroke="none"/>`),
};
/** a skill row's mark: the slot number in an ink circle */
export const slotIcon = (n: number) => `<span class="bslot" aria-hidden="true">${n}</span>`;

/** the two crimson brush swashes behind the title (one SVG, stretched to the strip; flat fills, no filter) */
export const SWASH_SVG = (() => {
  const c = BRUSH.crimson, d = BRUSH.crimsonDeep;
  // a tapered stroke dragged left-to-right, with dry-brush gaps (thin paper-coloured cuts) and a few drops
  const stroke = (x: number, y: number, w: number, flip: boolean) => {
    const s = flip ? -1 : 1, X = (v: number) => x + s * v;
    return `<path d="M${X(0)} ${y + 6} C${X(w * 0.25)} ${y - 4} ${X(w * 0.6)} ${y - 9} ${X(w)} ${y - 14} C${X(w * 0.97)} ${y - 7} ${X(w * 0.92)} ${y - 5} ${X(w * 0.9)} ${y - 3} C${X(w * 0.6)} ${y + 3} ${X(w * 0.3)} ${y + 12} ${X(w * 0.02)} ${y + 15} Z" fill="${c}"/>` +
      `<path d="M${X(w * 0.18)} ${y + 4} C${X(w * 0.45)} ${y - 2} ${X(w * 0.7)} ${y - 6} ${X(w * 0.88)} ${y - 9}" stroke="${BRUSH.paper}" stroke-width="0.9" opacity="0.55" fill="none"/>` +
      `<path d="M${X(w * 0.1)} ${y + 10} C${X(w * 0.4)} ${y + 4} ${X(w * 0.65)} ${y} ${X(w * 0.84)} ${y - 4}" stroke="${d}" stroke-width="2.2" fill="none"/>` +
      `<circle cx="${X(w * 1.04)}" cy="${y - 17}" r="1.6" fill="${c}"/><circle cx="${X(w * 1.09)}" cy="${y - 13}" r="0.9" fill="${c}"/>`;
  };
  const body = stroke(114, 26, 110, true) + stroke(286, 22, 110, false); // thick ends under the strip, tails out to the sides
  return `<svg class="vswash" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">${body}</svg>`;
})();

/** where each class's result picture is (rendered from the game's own KayKit model; unknown ids fall back to the knight) */
const CLASSES = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'];
export const resultPortraitUrl = (cls: string | undefined, base: string) => `${base}assets/ui/result/ui_result_${CLASSES.includes(cls ?? '') ? cls : 'knight'}_v01.webp`;

/** one-time decoration of the card (the crimson swashes beside the title and around the rank): idempotent. The white brush panel and
 *  the black smear behind the rank are CSS backgrounds (installInkVars). */
export function decorateCard(card: HTMLElement) {
  if (card.dataset.brush) return;
  card.dataset.brush = '1';
  installInkVars();
  const head = card.querySelector<HTMLElement>('.vhead');
  if (head && !head.querySelector('.vswash')) head.insertAdjacentHTML('afterbegin', SWASH_SVG);
  const rank = card.querySelector<HTMLElement>('.vrank');
  if (rank && !rank.querySelector('.rswash')) rank.insertAdjacentHTML('afterbegin', RANK_SWASH_SVG);
}

/** one dry-brush stroke inside the box (x0, y0, W, H): wavy top and bottom, ragged bristle ends, a few dry gaps (even-odd holes) and
 *  bristle streaks. Fixed seed: the same every time and in every shot. */
function strokeParts(seed: number, W: number, H: number, x0 = 0, y0 = 0, endsOnly = false) {
  const r = lcg(seed), inset = Math.min(H * 0.16, 10), amp = Math.min(H * 0.08, 5), t = y0 + inset, b = y0 + H - inset, pts: string[] = [], f = (v: number) => v.toFixed(1), R = x0 + W;
  for (let x = x0 + 16; x <= R - 18; x += 14 + r() * 10) pts.push(`${f(x)} ${f(t + (r() - 0.5) * amp + Math.min(x - x0, R - x) * -0.01)}`);
  for (let y = t + 2, k = 0; y < b - 2; y += Math.min(H * (0.07 + r() * 0.05), 5 + r() * 7), k++) pts.push(`${f(R - 2 - r() * 14 - (k % 2 ? 9 : 0))} ${f(y)}`); // right bristles
  for (let x = R - 18; x >= x0 + 16; x -= 14 + r() * 10) pts.push(`${f(x)} ${f(b + (r() - 0.5) * amp)}`);
  for (let y = b - 2, k = 0; y > t + 2; y -= Math.min(H * (0.06 + r() * 0.05), 5 + r() * 7), k++) pts.push(`${f(x0 + 2 + r() * 12 + (k % 2 ? 10 : 0))} ${f(y)}`); // left bristles
  let d = `M${pts.join(' L')} Z`;
  for (let i = 0; i < 5; i++) { // dry-brush gaps near the ends (endsOnly: short ones in the outer 12 %, never across the middle)
    const y = t + 4 + r() * (b - t - 8), left = r() < 0.5, xs = endsOnly ? (left ? x0 + 4 + r() * W * 0.05 : R - W * 0.12 + r() * W * 0.04) : left ? x0 + 8 + r() * 30 : x0 + W * 0.62 + r() * W * 0.2;
    const len = W * (endsOnly ? 0.04 + r() * 0.06 : 0.12 + r() * 0.22), h = 0.7 + r() * 1.1, xe = Math.min(R - 6, xs + len);
    d += ` M${f(xs)} ${f(y)} L${f(xe)} ${f(y - h * 0.4)} L${f(xe)} ${f(y + h * 0.4)} L${f(xs)} ${f(y + h)} Z`;
  }
  const streaks: string[] = [];
  for (let i = 0; i < 4; i++) { const y = t + 5 + r() * (b - t - 10); streaks.push(`M${f(x0 + 24 + r() * 30)} ${f(y)} Q${f(x0 + W / 2)} ${f(y + (r() - 0.5) * 4)} ${f(R - 30 - r() * 30)} ${f(y + (r() - 0.5) * 3)}`); }
  return { d, outline: d.slice(0, d.indexOf(' M') > 0 ? d.indexOf(' M') : undefined), streaks };
}
const svgDoc = (vb: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="none">${body}</svg>`;
/** a black dry-brush ink stroke. `under` = a crimson copy offset down-right (the red ink edge of mockup 13's title). */
export function inkStrokeSvg(seed: number, W = 240, H = 64, under = false, padY = 4, tilt = 0): string {
  const s = strokeParts(seed, W, H);
  const red = under ? `<path d="${s.outline}" transform="translate(4 3)" fill="${BRUSH.crimsonDeep}"/><path d="${s.outline}" transform="translate(-3 -2)" fill="${BRUSH.crimson}" opacity="0.8"/>` : '';
  const g = tilt ? ` transform="rotate(${tilt} ${W / 2} ${H / 2})"` : '';
  return svgDoc(`-6 ${-padY} ${W + 12} ${H + 2 * padY}`, `<g${g}>${red}<path d="${s.d}" fill="${BRUSH.ink}" fill-rule="evenodd"/>${s.streaks.map((p) => `<path d="${p}" stroke="#3B322B" stroke-width="1" opacity="0.7" fill="none"/>`).join('')}</g>`);
}
/** mockup 12's panel: white dry-brush paint on the dark scene (no border), a wider top stroke under the title and a grey wash */
export function paperSvg(tall = false): string {
  const W = 400, H = tall ? 720 : 210, top = strokeParts(61, 380, 84, 14, -6, true), body = strokeParts(67, 392, H - 10, 0, 24, true), wash = strokeParts(71, 260, tall ? 420 : 120, 34, 70);
  const streak = (p: string) => `<path d="${p}" stroke="#D9D4C8" stroke-width="1.2" opacity="0.8" fill="none"/>`;
  return svgDoc(`0 0 ${W} ${H}`, `<path d="${body.d}" fill="#EFECE5" fill-rule="evenodd"/>${body.streaks.map(streak).join('')}` +
    `<path d="${wash.outline}" fill="#C9C4BA" opacity="0.28"/><path d="${top.d}" fill="#F8F6F1" fill-rule="evenodd"/>${top.streaks.map(streak).join('')}`);
}
/** the black smear behind "อันดับ" and the rank letter (a tilted stroke) */
export const rankSmearSvg = () => inkStrokeSvg(83, 150, 120, false, 10, -64);
const dataUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
/** CSS custom properties with the brush shapes, set once on <html>: the title's ink stroke (crimson under-edge), the white panel, the smear */
export function installInkVars(root: HTMLElement = document.documentElement) {
  if (root.dataset.brushInk) return;
  root.dataset.brushInk = '1';
  root.style.setProperty('--brush-ink-title', dataUri(inkStrokeSvg(5, 260, 64, true)));
  root.style.setProperty('--brush-paper', dataUri(paperSvg()));
  root.style.setProperty('--brush-paper-tall', dataUri(paperSvg(true))); // portrait: the same paint at its own height (bristles keep their size)
  root.style.setProperty('--brush-smear', dataUri(rankSmearSvg()));
  root.style.setProperty('--brush-label', dataUri(inkStrokeSvg(89, 160, 56)));
}
/** two crimson strokes around the rank (mockup 12: one beside "อันดับ", one under the letter) */
export const RANK_SWASH_SVG = (() => {
  const c = BRUSH.crimson, d = BRUSH.crimsonDeep;
  return `<svg class="rswash" viewBox="0 0 100 160" preserveAspectRatio="none" aria-hidden="true">` +
    `<path d="M58 34 C70 30 84 24 98 16 L96 22 C84 30 72 36 60 40 Z" fill="${c}"/><path d="M62 37 C74 33 86 27 97 20" stroke="${d}" stroke-width="1.2" fill="none"/>` +
    `<path d="M30 150 C50 146 74 140 98 130 L97 136 C76 146 52 152 32 156 Z" fill="${c}"/><circle cx="25" cy="153" r="1.6" fill="${c}"/></svg>`;
})();

/** the stage-title plaque of look A (hudPrismatic .ptitle): an ink stroke behind pale-gold brush lettering (mockup 13), once.
 *  Two text layers: the dark outline under the gradient fill (a stroke drawn over a clipped gradient would eat the letters). */
export function decoratePlaque(el: HTMLElement) {
  if (el.dataset.brush) return;
  el.dataset.brush = '1';
  el.classList.add('brush');
  installInkVars();
  el.insertAdjacentHTML('afterbegin', '<span class="pt"></span><span class="pf" aria-hidden="true"></span>');
}
/** the plaque's text (both layers) */
export function setPlaqueText(el: HTMLElement, t: string) { el.querySelectorAll('.pt, .pf').forEach((s) => { s.textContent = t; }); }
