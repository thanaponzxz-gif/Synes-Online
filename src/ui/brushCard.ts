// BRUSH HERO result card + stage-title plaque (owner mockups 2026-12-05 "BRUSH HERO" 12 and 13, which are the design: memory
// owner-mockup-is-the-design). Pure DOM/CSS: torn-paper edges are clip-path polygons made once from a fixed seed (no image file),
// the crimson swashes are one inline SVG, the icons are original ink line drawings. The hero picture is a still render of the game's
// own KayKit model per class (tools/qa/class-portraits.mjs, public/assets/ui/result). Never the reserved warning orange / red: the
// crimson is the fire-ult ink range #8E1126-#B3132F the owner accepted (DES-040 §1.3).
// Nothing here runs per frame: the card is filled once when it opens and the game then holds a still frame (StillFrame).

/** crimson ink (DES-040 fire-ult range) and the ink / paper of the look */
export const BRUSH = { crimson: '#A3122C', crimsonDeep: '#8E1126', ink: '#15110E', paper: '#F6EFE0' } as const;

/** deterministic jitter (no Math.random: the same edge every time and in every shot) */
function lcg(seed: number) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }

/** a torn-paper clip-path: points along the four edges, each pushed in by 0..amp design px (calc with --u), a deeper bite now and then */
export function tornClip(seed: number, amp = 5, step = 4, bite = 0.12): string {
  const r = lcg(seed), pts: string[] = [], u = (v: number) => `${(v).toFixed(1)} * var(--u, 1px)`;
  const j = () => (r() < bite ? amp * (1.6 + r()) : amp * r());
  for (let x = 0; x < 100; x += step * (0.6 + r() * 0.8)) pts.push(`calc(${x.toFixed(1)}% + 0px) calc(0% + ${u(j())})`);
  for (let y = 0; y < 100; y += step * 2 * (0.6 + r() * 0.8)) pts.push(`calc(100% - ${u(j())}) calc(${y.toFixed(1)}% + 0px)`);
  for (let x = 100; x > 0; x -= step * (0.6 + r() * 0.8)) pts.push(`calc(${x.toFixed(1)}% + 0px) calc(100% - ${u(j())})`);
  for (let y = 100; y > 0; y -= step * 2 * (0.6 + r() * 0.8)) pts.push(`calc(0% + ${u(j())}) calc(${y.toFixed(1)}% + 0px)`);
  return `polygon(${pts.join(',')})`;
}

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

/** one-time decoration of the card (paper edges, swash): idempotent */
export function decorateCard(card: HTMLElement) {
  if (card.dataset.brush) return;
  card.dataset.brush = '1';
  const paper = card.querySelector<HTMLElement>('.vpaper');
  if (paper) {
    paper.innerHTML = '<i class="ink"></i><i class="pp"></i>';
    (paper.firstElementChild as HTMLElement).style.clipPath = tornClip(7, 4.5, 2.4, 0.1);
    (paper.lastElementChild as HTMLElement).style.clipPath = tornClip(11, 2.6, 2.2, 0.06);
  }
  const head = card.querySelector<HTMLElement>('.vhead');
  if (head && !head.querySelector('.vswash')) {
    head.insertAdjacentHTML('afterbegin', SWASH_SVG + '<i class="vstrip ink"></i><i class="vstrip pp"></i>');
    (head.querySelector('.vstrip.ink') as HTMLElement).style.clipPath = tornClip(23, 3.4, 2, 0.12);
    (head.querySelector('.vstrip.pp') as HTMLElement).style.clipPath = tornClip(29, 2, 2, 0.05);
  }
}

/** a dry-brush ink stroke (viewBox 0 0 W H): wavy top and bottom, ragged bristle ends, a few dry gaps (even-odd holes) and lighter
 *  bristle streaks. `under` = a crimson copy offset down-right (the red ink edge of mockup 13's title). Fixed seed: same every time. */
export function inkStrokeSvg(seed: number, W = 240, H = 64, under = false, padY = 4, tilt = 0): string {
  const r = lcg(seed), t = H * 0.16, b = H * 0.84, pts: string[] = [], f = (v: number) => v.toFixed(1);
  for (let x = 16; x <= W - 18; x += 14 + r() * 10) pts.push(`${f(x)} ${f(t + (r() - 0.5) * H * 0.08 + Math.min(x, W - x) * -0.01)}`);
  for (let y = t + 2, k = 0; y < b - 2; y += H * (0.07 + r() * 0.05), k++) pts.push(`${f(W - 2 - r() * 14 - (k % 2 ? 9 : 0))} ${f(y)}`); // right bristles
  for (let x = W - 18; x >= 16; x -= 14 + r() * 10) pts.push(`${f(x)} ${f(b + (r() - 0.5) * H * 0.08)}`);
  for (let y = b - 2, k = 0; y > t + 2; y -= H * (0.06 + r() * 0.05), k++) pts.push(`${f(2 + r() * 12 + (k % 2 ? 10 : 0))} ${f(y)}`); // left bristles
  const body = `M${pts.join(' L')} Z`;
  let holes = ''; // dry-brush gaps near the ends (cut out by even-odd)
  for (let i = 0; i < 5; i++) { const y = t + 4 + r() * (b - t - 8), x0 = r() < 0.5 ? 8 + r() * 30 : W * 0.62 + r() * W * 0.2, len = W * (0.12 + r() * 0.22), h = 0.7 + r() * 1.1;
    holes += ` M${f(x0)} ${f(y)} L${f(Math.min(W - 6, x0 + len))} ${f(y - h * 0.4)} L${f(Math.min(W - 6, x0 + len))} ${f(y + h * 0.4)} L${f(x0)} ${f(y + h)} Z`; }
  let streaks = '';
  for (let i = 0; i < 4; i++) { const y = t + 5 + r() * (b - t - 10); streaks += `<path d="M${f(24 + r() * 30)} ${f(y)} Q${f(W / 2)} ${f(y + (r() - 0.5) * 4)} ${f(W - 30 - r() * 30)} ${f(y + (r() - 0.5) * 3)}" stroke="#3B322B" stroke-width="${f(0.6 + r() * 0.8)}" opacity="0.7" fill="none"/>`; }
  const red = under ? `<path d="${body}" transform="translate(4 3)" fill="${BRUSH.crimsonDeep}" fill-rule="evenodd"/><path d="${body}" transform="translate(-3 -2)" fill="${BRUSH.crimson}" opacity="0.8" fill-rule="evenodd"/>` : '';
  const g = tilt ? ` transform="rotate(${tilt} ${W / 2} ${H / 2})"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 ${-padY} ${W + 12} ${H + 2 * padY}" preserveAspectRatio="none"><g${g}>${red}<path d="${body}${holes}" fill="${BRUSH.ink}" fill-rule="evenodd"/>${streaks}</g></svg>`;
}
const dataUri = (svg: string) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
/** the CSS custom property with the title's ink stroke (crimson under-edge), set once on <html> */
export function installInkVars(root: HTMLElement = document.documentElement) {
  if (root.dataset.brushInk) return;
  root.dataset.brushInk = '1';
  root.style.setProperty('--brush-ink-title', dataUri(inkStrokeSvg(5, 260, 64, true)));
}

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
