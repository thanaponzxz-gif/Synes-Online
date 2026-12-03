// HUD look A "Prismatic" (owner's reference 2026-12-03) · TEAM B PROTOTYPE: the owner said "ยังไม่เหมือน" and asked for the designer, so
// the real look comes from team A (REQ-035); this layer stays selectable (pause menu) but B is the default. gold-rimmed glass buttons with painted art per class, a skill row under the
// field, a glass joystick with gems, a cyan arc for the ult meter. DOM extras only; everything is hidden unless body.skinP (look A) is
// on, so look B (Bold Toon) is untouched. Frames + dodge / potion pictures = the owner-approved DES-013 set; the class skill art =
// tools/art/skill-icons (CC0 Kenney sprites + CC0 KayKit weapons). Same buttons, ids, hit boxes and sim data as every look.
import type { World } from '../../shared/sim/world.ts';

const SLOTS: [sel: string, key: string][] = [['#btn-attack', 'atk'], ['#btn-skill', 's1'], ['#btn-skill2', 's2'], ['#btn-skill3', 's3'], ['#btn-ult', 'ult'], ['#btn-dodge', 'dodge'], ['#btn-potion', 'potion']];
const CLASSES = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'] as const;
const METER_MAX = 100; // NINJA.meter.max (not imported: the public bundle keeps the ninja numbers in their lazy chunk)
export const skillIconUrl = (cls: string, key: string, base = '/'): string =>
  `${base}assets/ui/skill/ui_skill_${key === 'dodge' || key === 'potion' ? key : `${(CLASSES as readonly string[]).includes(cls) ? cls : 'knight'}_${key}`}_v01.webp`;

export class HudPrismatic {
  private imgs = new Map<string, HTMLImageElement>();
  private ult: HTMLElement | null; private last = -1; private cls = ''; private base: string;
  constructor(base = import.meta.env.BASE_URL) {
    this.base = base;
    const el = (tag: string, cls: string) => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
    for (const [sel, key] of SLOTS) {
      const btn = document.querySelector(sel) as HTMLElement | null;
      if (!btn) continue;
      const img = el('img', 'pico') as HTMLImageElement; img.alt = ''; img.draggable = false; img.decoding = 'async';
      btn.prepend(img); btn.append(el('span', 'pframe'));
      this.imgs.set(key, img);
    }
    this.ult = document.querySelector('#btn-ult');
    this.ult?.append(el('span', 'marc'));
    const stick = document.querySelector('#stick-base');
    if (stick) { const g = el('span', 'pgems'); for (const d of ['n', 'e', 's', 'w']) g.append(el('i', d)); stick.prepend(g); }
    document.querySelector('#top-left')?.append(el('span', 'pgem'));
    this.setClass('knight');
  }
  /** the picked class's art on the attack / skill / ult buttons (dodge and potion are the same for everyone) */
  setClass(cls: string) {
    if (cls === this.cls) return;
    this.cls = cls;
    for (const [key, img] of this.imgs) img.src = skillIconUrl(cls, key, this.base);
  }
  /** the ult arc follows the sim's meter (0-100, earned by fighting) */
  update(w: World) {
    const m = (w as unknown as { ns?: { meter: number } }).ns?.meter;
    if (m === undefined || m === this.last || !this.ult) return;
    this.last = m; this.ult.style.setProperty('--m', String(Math.min(1, m / METER_MAX)));
  }
}
