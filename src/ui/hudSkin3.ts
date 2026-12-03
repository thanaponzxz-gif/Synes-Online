// DES-027 (team A, owner request 2026-12-03): bold ink outline + flat cream HUD for ninja-roam-1 (body.hud3).
// Skin only: same 7 buttons, same ids, hit boxes, input and cooldown data as before. Every picture here is an original inline SVG
// (viewBox 0 0 48 48, circles / lines / quadratic curves / arcs); no image file is loaded. Never the reserved warning orange / red.
// The ult meter and its "รอ" label come from the sim (ninja state), never from an animation.
import type { World } from '../../shared/sim/world.ts';
import { NINJA as N } from '../../shared/data/tuning.ts';

const INK = '#192526', CREAM = '#FFF4D6', TEAL = '#62DDCF', YEL = '#F2DD54', VIO = '#BAA5EA';
const svg = (body: string, cls = 'ico') =>
  `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

const BLADE = `<path d="M37 8 33 21 19 33 15 29 27 15Z" fill="${CREAM}"/><path d="M12 26 22 36M16 32 9 39"/>`;
const RUN = `<circle cx="28" cy="11" r="4" fill="${TEAL}"/><path d="M26 17 21 26 27 32M24 20 32 23M24 20 17 17M27 32 26 41M21 26 13 31M4 20H11M3 27H9"/>`;
const SPIN_HALF = `<path d="M25 7A17 17 0 0 0 18 40L20 33A10 10 0 0 1 25 7Z" fill="${CREAM}"/>`;
const SPIN = `${SPIN_HALF}<g transform="rotate(180 24 24)">${SPIN_HALF}</g>`;
const KNOT = `<ellipse cx="17" cy="17" rx="11" ry="6" transform="rotate(45 17 17)" fill="${CREAM}"/><ellipse cx="31" cy="31" rx="11" ry="6" transform="rotate(45 31 31)" fill="${CREAM}"/>` +
  `<rect x="21" y="21" width="6" height="6" fill="${INK}" stroke-width="2"/><path d="M31 17 39 9M17 31 9 39"/>`;
const bell = (x: number, y: number) => `<path d="M${x - 2} ${y}H${x + 2}L${x + 4} ${y + 7}H${x - 4}Z" fill="${CREAM}" stroke-width="2.4"/>`;
const STORM = `<ellipse cx="24" cy="32" rx="16" ry="8" fill="${CREAM}"/><ellipse cx="24" cy="32" rx="11" ry="5" stroke-width="2.4"/>${bell(13, 12)}${bell(24, 7)}${bell(35, 12)}`;
const LOOM = `<path d="M6 9Q17 13 24 24M42 9Q31 13 24 24M24 45Q22 35 24 24"/><path class="gem" d="M24 14 32 24 24 34 16 24Z" fill="${CREAM}"/>` +
  `<g class="lock"><rect x="17" y="23" width="14" height="12" rx="1.5" fill="${YEL}"/><path d="M20 23V20A4 4 0 0 1 28 20V23"/></g>`;
const POTION = `<rect x="20" y="9" width="8" height="8" fill="${CREAM}"/><ellipse cx="24" cy="30" rx="11" ry="12" fill="${TEAL}"/><rect x="18" y="5" width="12" height="5" fill="${CREAM}"/><path d="M15 28H33" stroke-width="2.4"/>`;
const GEAR = `<path d="M37 24H42M33.2 33.2 36.7 36.7M24 37V42M14.8 33.2 11.3 36.7M11 24H6M14.8 14.8 11.3 11.3M24 11V6M33.2 14.8 36.7 11.3"/>` +
  `<path d="M36 29 29 36H19L12 29V19L19 12H29L36 19Z" fill="${CREAM}"/>`;
const GEAR_PAUSE = `${GEAR}<circle cx="24" cy="24" r="5" fill="#34464A"/>`;
const GEAR_AUTO = `${GEAR}<circle cx="24" cy="24" r="7" fill="#FFFDF4" stroke-width="2.4"/><path d="M20.5 24H20.6M24 24H24.1M27.5 24H27.6" stroke-width="2.6"/>`;
const FACE = `<path d="M24 5Q38 19 38 28A14 14 0 0 1 10 28Q10 19 24 5Z" fill="${TEAL}"/><path d="M11 25H37M11 31H37" stroke-width="2.6"/>`;
const ARROWS = `<path d="M24 5 28 11H20ZM24 43 28 37H20ZM5 24 11 20V28ZM43 24 37 20V28Z" fill="${INK}" stroke-width="1.5"/>`;

const ICONS: [sel: string, body: string, label: string][] = [
  ['#btn-attack', BLADE, 'โจมตี'], ['#btn-dodge', RUN, 'หลบ'],
  ['#btn-skill', SPIN, 'สกิล 1 หมุนฟันรอบตัว'], ['#btn-skill2', KNOT, 'สกิล 2 ปมคมสะท้อน'], ['#btn-skill3', STORM, 'สกิล 3 วงเวทพายุระฆัง'],
  ['#btn-ult', LOOM, 'อัลติ ร้อยเงารวมคม'], ['#btn-potion', POTION, 'ดื่มยา'],
];

export class HudSkin3 {
  private ult: HTMLElement; private lbl: HTMLElement | null; private pips: HTMLElement[] = []; private last = -1; private ultName = 'ร้อยเงารวมคม';

  /** screen-reader names of the three skills and the ult (the picked character's, DES-021 option A) */
  names(skills: readonly [string, string, string, string]) {
    ['#btn-skill', '#btn-skill2', '#btn-skill3'].forEach((sel, i) => document.querySelector(sel)?.setAttribute('aria-label', `สกิล ${i + 1} ${skills[i]}`));
    this.ultName = skills[3]; this.last = -1;
  }

  constructor() {
    const html = (s: string) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild as Element; };
    for (const [sel, body, label] of ICONS) {
      const btn = document.querySelector(sel) as HTMLElement, old = btn.querySelector('.ico'), ico = html(svg(body));
      if (old) old.replaceWith(ico); else btn.prepend(ico);
      btn.setAttribute('aria-label', label);
    }
    document.querySelector('#btn-pause')?.replaceChildren(html(svg(GEAR_PAUSE)));
    document.querySelector('#btn-auto-set')?.replaceChildren(html(svg(GEAR_AUTO)));
    document.querySelector('#stick-base')?.prepend(html(svg(ARROWS, 'dirs')));
    const tl = document.querySelector('#top-left');
    tl?.prepend(html(svg(FACE, 'face'))); // the REVIEW tag is the one of seyrin/reviewLabel.ts (restyled in CSS)
    this.ult = document.querySelector('#btn-ult') as HTMLElement;
    this.lbl = this.ult.querySelector('.lbl');
    const meter = document.createElement('span');
    meter.className = 'meter'; meter.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < N.meter.max; i++) { const p = document.createElement('i'); meter.appendChild(p); this.pips.push(p); }
    this.ult.appendChild(meter);
  }

  update(w: World) {
    const m = (w as unknown as { ns?: { meter: number } }).ns?.meter;
    if (m === undefined || m === this.last) return;
    this.last = m;
    for (let i = 0; i < this.pips.length; i++) this.pips[i].classList.toggle('full', i < m);
    const ready = m >= N.loom.meterCost, locked = this.ult.classList.contains('locked');
    this.ult.classList.toggle('notready', !ready);
    if (this.lbl) this.lbl.textContent = locked ? 'ล็อก' : ready ? '' : 'รอ';
    this.ult.setAttribute('aria-label', `อัลติ ${this.ultName} (มิเตอร์ ${m}/${N.meter.max}${ready ? ' พร้อม' : ''})`);
  }
}
