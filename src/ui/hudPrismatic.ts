// HUD look A "Prismatic" = the owner's image ref-A-prismatic (2026-12-03), which IS team A's design ("ภาพนี้แหละคือภาพที่ทีม A
// สร้างมา ทำตามให้เหมือน"): team B builds it to match. Pause menu picks A or B. gold-rimmed glass buttons with painted art per class, a skill row under the
// field, a glass joystick with gems, a cyan arc for the ult meter. DOM extras only; everything is hidden unless body.skinP (look A) is
// on, so look B (Bold Toon) is untouched. Frames + dodge / potion pictures = the owner-approved DES-013 set; the class skill art =
// tools/art/skill-icons (CC0 Kenney sprites + CC0 KayKit weapons). Same buttons, ids, hit boxes and sim data as every look.
import type { World } from '../../shared/sim/world.ts';
import { decoratePlaque, setPlaqueText } from './brushCard.ts';

const SLOTS: [sel: string, key: string][] = [['#btn-attack', 'atk'], ['#btn-skill', 's1'], ['#btn-skill2', 's2'], ['#btn-skill3', 's3'], ['#btn-ult', 'ult'], ['#btn-dodge', 'dodge'], ['#btn-potion', 'potion']];
const CLASSES = ['knight', 'barbarian', 'mage', 'ranger', 'rogue', 'rogue_hooded'] as const;
/** DES-047 r4 §3: the top-centre stage plaque during play (off: the stage name lives in the expanded objective box) */
const STAGE_PLAQUE = false;
const METER_MAX = 100; // NINJA.meter.max (not imported: the public bundle keeps the ninja numbers in their lazy chunk)
/** which art version each class uses, for all its slots or per slot (atk, s1, s2, s3, ult): v01 = team B composites (CC0 sprites +
 *  KayKit weapons, stand-ins), v02+ = Codex painted to the design and reviewed by Team A slot by slot */
export const ART_VERSION: Readonly<Record<string, string | Readonly<Record<string, string>>>> = {
  knight: { atk: 'v04', s1: 'v04', s2: 'v05', s3: 'v05', ult: 'v04' }, // Team A: colour, skill 1, ult accepted at v04; skills 2-3 redone
  // Codex-painted sets in the knight style (owner 'Use them' 2026-12-09); ranger skill 1 and hooded skill 3 redrawn bolder as v03
  barbarian: 'v02', mage: 'v02', rogue: 'v02',
  ranger: { atk: 'v02', s1: 'v03', s2: 'v02', s3: 'v02', ult: 'v02' },
  rogue_hooded: { atk: 'v02', s1: 'v02', s2: 'v02', s3: 'v03', ult: 'v02' },
};
const versionOf = (cls: string, key: string): string => { const v = ART_VERSION[cls]; return typeof v === 'string' ? v : v?.[key] ?? 'v01'; };
export const skillIconUrl = (cls: string, key: string, base = '/'): string => {
  const c = (CLASSES as readonly string[]).includes(cls) ? cls : 'knight';
  return key === 'dodge' || key === 'potion' ? `${base}assets/ui/skill/ui_skill_${key}_v01.webp` : `${base}assets/ui/skill/ui_skill_${c}_${key}_${versionOf(c, key)}.webp`;
};

export class HudPrismatic {
  private imgs = new Map<string, HTMLImageElement>();
  private ult: HTMLElement | null; private last = -1; private cls = ''; private base: string; private title: HTMLElement | null = null; private titleText = '';
  private guardTick = 0; private covered = false;
  /** main.ts: does this box cover the hero, a living enemy or a warning (objective.ts SceneGuard) */
  guard: ((el: HTMLElement, w: World) => boolean) | null = null;
  constructor(base = import.meta.env.BASE_URL) {
    this.base = base;
    const el = (tag: string, cls: string) => { const e = document.createElement(tag); e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; };
    for (const [sel, key] of SLOTS) {
      const btn = document.querySelector(sel) as HTMLElement | null;
      if (!btn) continue;
      const img = el('img', 'pico') as HTMLImageElement; img.alt = ''; img.draggable = false; img.decoding = 'async';
      btn.prepend(img, el('span', 'pframe')); // frame first (under the art), the art covers its centre
      if (key !== 'atk') btn.append(el('span', 'pgm')); // the cyan gem on top of the gold ring (the attack frame has its own)
      if (key === 's1' || key === 's2' || key === 's3') btn.append(el('span', 'parc')); // lumen arc while the skill is ready
      this.imgs.set(key, img);
    }
    this.ult = document.querySelector('#btn-ult');
    this.ult?.append(el('span', 'marc'));
    if (this.ult) { const u = el('span', 'ulab'); u.textContent = 'ULT'; this.ult.append(u); }
    const stick = document.querySelector('#stick-base');
    if (stick) { const g = el('span', 'pgems'); for (const d of ['n', 'e', 's', 'w']) g.append(el('i', d)); stick.prepend(g); }
    document.querySelector('#top-left')?.append(el('span', 'pgem'), el('span', 'pgem b'));
    const hud = document.querySelector('#hud');
    // the stage name (top centre): BRUSH HERO plaque (owner mockup 13, 2026-12-05) = pale-gold brush lettering on a black ink stroke.
    // DES-047 r4 §3 (team A 2026-12-09): off during play in both orientations; the name is the first line of the expanded #objective box
    // (objective.ts). Not made at all, so no hidden box is left for the number layout to avoid or mask.
    if (hud && STAGE_PLAQUE) { this.title = el('div', 'ptitle'); hud.append(this.title); decoratePlaque(this.title); }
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
    const t = w.level.nameTh ?? '';
    if (this.title && t !== this.titleText) { this.titleText = t; setPlaqueText(this.title, t); }
    // the plaque is bigger than the old gold line: like the objective box it steps aside (fades) while the hero, an enemy or a
    // warning is under it. Checked 5 times a second (one layout read each), only while it is on screen.
    if (this.title && this.guard && ++this.guardTick % 6 === 0) {
      const on = this.title.offsetParent !== null && this.guard(this.title, w); // offsetParent = null while it is display: none
      if (on !== this.covered) { this.covered = on; this.title.classList.toggle('covered', on); }
    }
    const m = (w as unknown as { ns?: { meter: number } }).ns?.meter;
    if (m === undefined || m === this.last || !this.ult) return;
    this.last = m; this.ult.style.setProperty('--m', String(Math.min(1, m / METER_MAX)));
  }
}
