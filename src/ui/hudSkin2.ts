// DES-013 step A (owner approved the direction and the set, 2026-11-29): bronze / glass button frames and painted icons that match
// Seyrin's real skills. Seyrin review page / ninja-roam-1 only (body.hud2); the Wayfarer pages keep the DES-002 skin and SVG icons.
// Skin only: same 7 buttons, same ids, boxes, input and cooldown data. The icons are separate <img> layers (never baked with numbers),
// so the DES-006 see-through rule still fades frame / icon / badges apart. The ult shows its real meter (ninja sim state) as 4 DOM pips.
import type { World } from '../../shared/sim/world.ts';
import { NINJA as N } from '../../shared/data/tuning.ts';

const ICONS: [sel: string, file: string, label: string][] = [
  ['#btn-attack', 'ui_icon_attack_katana_v01', 'โจมตี'],
  ['#btn-dodge', 'ui_icon_dodge_v01', 'หลบ'],
  ['#btn-skill', 'ui_icon_echo_needle_v01', 'สกิล 1 หมุนฟันรอบตัว'],
  ['#btn-skill2', 'ui_icon_resonant_knot_v01', 'สกิล 2 ปมคมสะท้อน'],
  ['#btn-skill3', 'ui_icon_shadow_thread_v01', 'สกิล 3 วงเวทพายุระฆัง'],
  ['#btn-ult', 'ui_icon_lumen_loom_v01', 'อัลติ ร้อยเงารวมคม'],
  ['#btn-potion', 'ui_potion_full_v02', 'ดื่มยา'],
];

export class HudSkin2 {
  private ult: HTMLElement; private pips: HTMLElement[] = []; private last = -1; private ultName = 'ร้อยเงารวมคม';

  /** screen-reader names of the three skills and the ult (the picked character's, DES-021 option A) */
  names(skills: readonly [string, string, string, string]) {
    ['#btn-skill', '#btn-skill2', '#btn-skill3'].forEach((sel, i) => document.querySelector(sel)?.setAttribute('aria-label', `สกิล ${i + 1} ${skills[i]}`));
    this.ultName = skills[3]; this.last = -1;
  }

  constructor() {
    for (const [sel, file, label] of ICONS) {
      const btn = document.querySelector(sel) as HTMLElement, old = btn.querySelector('.ico');
      const img = document.createElement('img');
      img.className = 'ico'; img.alt = ''; img.draggable = false; img.decoding = 'async'; img.src = `${import.meta.env.BASE_URL}assets/ui/${file}.png`;
      if (old) old.replaceWith(img); else btn.prepend(img);
      btn.setAttribute('aria-label', label);
    }
    this.ult = document.querySelector('#btn-ult') as HTMLElement;
    const meter = document.createElement('span');
    meter.className = 'meter'; meter.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < N.meter.max; i++) { const p = document.createElement('i'); meter.appendChild(p); this.pips.push(p); }
    this.ult.appendChild(meter);
  }

  /** The ult meter comes from the sim (ninja state), never from an animation. */
  update(w: World) {
    const m = (w as unknown as { ns?: { meter: number } }).ns?.meter;
    if (m === undefined || m === this.last) return;
    this.last = m;
    for (let i = 0; i < this.pips.length; i++) this.pips[i].classList.toggle('full', i < m);
    const ready = m >= N.loom.meterCost;
    this.ult.classList.toggle('notready', !ready);
    this.ult.setAttribute('aria-label', `อัลติ ${this.ultName} (มิเตอร์ ${m}/${N.meter.max}${ready ? ' พร้อม' : ''})`);
  }
}
