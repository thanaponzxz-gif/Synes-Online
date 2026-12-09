// HUD-02 portrait pilot (owner 2026-12-08, work package HUD-02; his golden image with the two states "แสดง" / "ซ่อน" is the design).
// `?hud=02` only: the current portrait HUD stays the default until the owner approves. Portrait + HUD look A only (body.hud3.skinP);
// landscape and look B are untouched (every rule of hud02.css sits inside the portrait query and under body.hud02).
// What it adds (DOM + CSS, never the sim): the framed hero portrait is a button that shows / hides the left skill rail; the rail
// (skill 3, skill 2, skill 1, attack: the game's own buttons, ids and input) on a gold / crystal frame; when hidden, one ring above the
// stick that says which skills Auto really uses ("AUTO 1·2", read from the sim) and opens the rail; the quest pill folds; the Auto
// switch + settings move from the bottom bar into the pause menu (the owner's pick 2026-12-09: their permanent place).
// The face in the frame is the game's own render of the picked hero (hudSkin3.ts), never a picture cut from the concept image.
// Frames = separate SVG pieces in public/assets/ui/hud02 (team B vector work, no external art).
import './hud02.css';
import type { World, Telegraph } from '../../shared/sim/world.ts';
import { autoShown } from '../../shared/sim/auto.ts';
import { WarnOverlay, type Project } from './hud02Warn.ts';

export type RailState = 'shown' | 'hidden';
const RAIL_KEY = 'synes.hud02.rail', QUEST_KEY = 'synes.hud02.quest';
/** the switch: `?hud=02` (the string "02": `?hud=2` is the older bronze DES-013 skin) */
export const hud02On = (q: URLSearchParams): boolean => q.get('hud') === '02';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const store = (): Store | null => { try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; } };
export function loadRail(s: Store | null = store()): RailState { try { return s?.getItem(RAIL_KEY) === 'hidden' ? 'hidden' : 'shown'; } catch { return 'shown'; } }
export function saveRail(v: RailState, s: Store | null = store()) { try { s?.setItem(RAIL_KEY, v); } catch { /* private mode */ } }
export function loadQuestFolded(s: Store | null = store()): boolean { try { return s?.getItem(QUEST_KEY) === '1'; } catch { return false; } }
export function saveQuestFolded(v: boolean, s: Store | null = store()) { try { s?.setItem(QUEST_KEY, v ? '1' : '0'); } catch { /* private mode */ } }
/** first-use hints (team A review 2026-12-09): each shows once per device for 3 s, then never again */
export type HintKey = 'ring' | 'auto';
const hintKey = (k: HintKey) => `synes.hud02.hint.${k}`;
export function hintDue(k: HintKey, s: Store | null = store()): boolean { try { return s?.getItem(hintKey(k)) !== '1'; } catch { return false; } }
export function hintDone(k: HintKey, s: Store | null = store()) { try { s?.setItem(hintKey(k), '1'); } catch { /* private mode */ } }
export const HINT_MS = 3000;
/** the folded quest keeps its progress ("2/30"): the first "a/b" in the quest text, '' when it has none (the boss fight's instruction) */
export function questProgress(text: string): string { const m = /(\d+)\s*\/\s*(\d+)/.exec(text); return m ? `${m[1]}/${m[2]}` : ''; }

/** what Auto really does right now (from the sim), for the collapsed ring */
export interface AutoView { enabled: boolean; allowed: boolean; paused: boolean; skills: readonly boolean[] }
export interface AutoRing { text: string; state: 'off' | 'on' | 'pause'; say: string }
/** "AUTO 1·2" = Auto is on and may use skills 1 and 2. Off, or not allowed here = "AUTO ปิด"; resting (a warning, waiting for the
 *  revive tap) = "AUTO พัก". Never a fixed "1·2": the numbers are the slots switched on in the Auto settings. */
export function autoRingText(a: AutoView): AutoRing {
  if (!a.enabled || !a.allowed) return { text: 'AUTO ปิด', state: 'off', say: 'ออโต้ปิดอยู่' };
  const slots = a.skills.map((on, i) => (on ? String(i + 1) : '')).filter(Boolean);
  if (a.paused) return { text: 'AUTO พัก', state: 'pause', say: `ออโต้พักอยู่${slots.length ? ` (ตั้งสกิล ${slots.join(' ')})` : ''}` };
  return slots.length
    ? { text: `AUTO ${slots.join('·')}`, state: 'on', say: `ออโต้เปิด ใช้สกิล ${slots.join(' ')}` }
    : { text: 'AUTO', state: 'on', say: 'ออโต้เปิด ตีธรรมดาอย่างเดียว' };
}
/** the sim's Auto, read the same way as the slot tags of hudSkin3.ts */
export function autoViewOf(w: World): AutoView {
  const a = w.auto as unknown as { s: { enabled: boolean; skills: boolean[] }; paused?: boolean };
  const down = !!(w as unknown as { ns?: { down?: unknown } }).ns?.down;
  return { enabled: a.s.enabled, allowed: autoShown(w), paused: !!a.paused || down, skills: a.s.skills };
}

export interface Hud02Hooks {
  /** does this box cover the hero, a living enemy or a warning (objective.ts SceneGuard): the rail frame / ring step aside */
  guard?: (el: HTMLElement, w: World) => boolean;
  /** the pause-menu Auto switch (main.ts sends it through Input.queueAuto, so it is logged like the bottom bar's) */
  autoToggle?: (on: boolean) => void;
  /** the pause-menu "ตั้งค่าตีอัตโนมัติ" button: the existing Auto panel */
  autoSettings?: () => void;
  /** world -> CSS px (view.project) and the colour a warning is drawn in (view.teleHex): with both, warning outlines are drawn again over the HUD */
  project?: Project;
  teleColor?: (t: Telegraph) => number | undefined;
}

/** tap = pointerdown (like every HUD button: no 300 ms click delay, no click lost to the double-tap guard); keyboard = click */
function onTap(el: HTMLElement, fn: () => void) {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (e.button === 0) fn(); }); // touch / pen / left mouse only
  el.addEventListener('click', (e) => { if (e.detail === 0) fn(); });
}

export class Hud02 {
  rail: RailState = loadRail();
  private questFolded = loadQuestFolded();
  private face: HTMLButtonElement; private frame: HTMLElement; private ring: HTMLButtonElement; private ringIco: HTMLImageElement; private ringTxt: HTMLElement;
  private quest: HTMLElement | null; private questHit: HTMLButtonElement; private qprog: HTMLElement; private lastProg = '-'; private boss: HTMLElement | null; private bossShown = false;
  private warn: WarnOverlay | null = null; private hintRing: HTMLElement; private hintAuto: HTMLElement; private portrait = matchMedia('(orientation: portrait)');
  private hinted: Record<HintKey, boolean> = { ring: !hintDue('ring'), auto: !hintDue('auto') }; // storage read once, not every frame
  private rowAuto: HTMLLabelElement; private chkAuto: HTMLInputElement; private btnAutoSet: HTMLButtonElement;
  private lastRing = ''; private lastIco = ''; private lastQuest = ''; private tick = 0; private covered = { frame: false, ring: false };
  private world: World | null = null;
  private hooks: Hud02Hooks;

  constructor(hooks: Hud02Hooks = {}) {
    this.hooks = hooks;
    const make = <T extends HTMLElement>(html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; };
    const hud = document.querySelector('#hud') as HTMLElement, before = document.querySelector('#btn-attack');
    document.body.classList.add('hud02');
    for (const s of ['#btn-skill3', '#btn-skill2', '#btn-skill', '#btn-attack']) document.querySelector(s)?.classList.add('h2r'); // the rail's buttons
    document.querySelector('#btn-dodge')?.append(make('<span class="h2-dring" aria-hidden="true"></span>')); // the dodge's outer gold ring (::after is its cooldown shade)
    const vh = () => document.documentElement.style.setProperty('--h2vh', `${innerHeight}px`); // the visible height (iOS 100vh counts the hidden bars)
    vh(); addEventListener('resize', vh);
    // 1. the framed portrait = the rail switch; its chevrons say the state (down = shown, up = hidden, as the golden image)
    this.face = make('<button id="btn-h2-face" type="button" class="h2-face" aria-controls="h2-rail"><i class="h2-chev" aria-hidden="true"></i></button>');
    document.querySelector('#top-left')?.append(this.face);
    const cv = document.querySelector<HTMLCanvasElement>('#top-left .face canvas');
    if (cv) cv.width = cv.height = 192; // sharper face in the bigger frame (hudSkin3 renders at the canvas size, once per run)
    // 2. the rail frame under the four rail buttons (it takes taps between them, so the floating stick does not jump onto the rail)
    this.frame = make('<div id="h2-rail" class="h2-rail" aria-hidden="true"></div>');
    // 3. the collapsed ring above the stick: the attack art, the real Auto state, an up chevron; a tap opens the rail
    this.ring = make('<button id="btn-h2-ring" type="button" class="h2-ring" aria-controls="h2-rail"><img class="h2-ring-ico" alt="" draggable="false" decoding="async"><span class="h2-ring-auto" aria-hidden="true"></span></button>');
    this.ringIco = this.ring.querySelector('img')!; this.ringTxt = this.ring.querySelector('.h2-ring-auto')!;
    hud.insertBefore(this.frame, before); hud.insertBefore(this.ring, before);
    // 4. the quest pill folds: a >= 44 px tap target laid over the pill (the pill's own text is rewritten by objective.ts)
    this.quest = document.querySelector('#objective'); this.boss = document.querySelector('#boss');
    this.questHit = make('<button id="btn-h2-quest" type="button" class="h2-quest-hit"><span class="h2-qprog" aria-hidden="true"></span></button>');
    this.qprog = this.questHit.querySelector('.h2-qprog')!;
    hud.append(this.questHit);
    // 4b. first-use hints (no touch: they never take a tap): where the hidden rail is, and where Auto is set
    this.hintRing = make('<div id="h2-hint-ring" class="h2-hint h2-hint-ring" role="status">แตะเพื่อเปิดสกิล</div>');
    this.hintAuto = make('<div id="h2-hint-auto" class="h2-hint h2-hint-auto" role="status">ตั้งค่า AUTO ในเมนูหยุด</div>');
    hud.append(this.hintRing, this.hintAuto);
    // 4c. warning outlines drawn again above the HUD where a piece crosses them (hud02Warn.ts)
    if (hooks.project && hooks.teleColor) this.warn = new WarnOverlay(hooks.project, hooks.teleColor);
    // 5. Auto access in the pause menu (the bottom AUTO bar is not in the golden image; owner 2026-12-09: the pause menu is its home)
    this.rowAuto = make('<label id="h2-row-auto" class="h2-row-auto"><span>ตีอัตโนมัติ <small class="h2-auto-why"></small></span><input type="checkbox" id="h2-chk-auto" class="tg" role="switch"></label>');
    this.chkAuto = this.rowAuto.querySelector('input')!;
    this.btnAutoSet = make('<button id="h2-btn-autoset" type="button" class="h2-btn-autoset">ตั้งค่าตีอัตโนมัติ</button>');
    // right under "เล่นต่อ": the pause card is taller than a phone screen, so the rows at its end needed a scroll (independent QA 2026-12-08)
    document.querySelector('#btn-resume')?.after(this.rowAuto, this.btnAutoSet);
    this.chkAuto.addEventListener('change', () => this.hooks.autoToggle?.(this.chkAuto.checked));
    this.btnAutoSet.addEventListener('click', () => this.hooks.autoSettings?.());
    addEventListener('synes-pause', () => this.syncAutoRow());

    onTap(this.face, () => this.setRail(this.rail === 'shown' ? 'hidden' : 'shown'));
    onTap(this.ring, () => this.setRail('shown'));
    onTap(this.questHit, () => this.setQuest(!this.questFolded));
    this.frame.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
    this.setRail(this.rail, false); this.setQuest(this.questFolded, false);
  }

  setRail(v: RailState, remember = true) {
    this.rail = v;
    const shown = v === 'shown';
    document.body.classList.toggle('h2-hidden', !shown);
    this.face.setAttribute('aria-expanded', String(shown));
    this.face.setAttribute('aria-label', shown ? 'แถบสกิลแสดงอยู่ · แตะเพื่อซ่อน' : 'แถบสกิลซ่อนอยู่ · แตะเพื่อแสดง');
    this.ring.setAttribute('aria-expanded', String(shown));
    // a held attack (hold-repeat) must not keep firing once its button is gone
    if (!shown) for (const s of ['#btn-attack', '#btn-skill', '#btn-skill2', '#btn-skill3']) document.querySelector(s)?.dispatchEvent(new Event('pointercancel'));
    if (remember) saveRail(v);
    this.lastRing = '';
  }

  setQuest(folded: boolean, remember = true) {
    this.questFolded = folded;
    this.quest?.classList.toggle('h2-fold', folded);
    this.questHit.classList.toggle('h2-fold', folded);
    this.questHit.setAttribute('aria-expanded', String(!folded));
    this.questHit.setAttribute('aria-label', folded ? 'ภารกิจ (ยุบอยู่) · แตะเพื่อขยาย' : 'ภารกิจ · แตะเพื่อยุบ');
    if (remember) saveQuestFolded(folded);
    this.lastQuest = '';
  }

  /** a first-use hint: once per device, for HINT_MS, only where it can be seen (portrait) */
  private hint(k: HintKey, el: HTMLElement) {
    if (this.hinted[k] || !this.portrait.matches) return;
    this.hinted[k] = true; hintDone(k); el.classList.add('show'); setTimeout(() => el.classList.remove('show'), HINT_MS);
  }

  /** every frame (cheap: text only on change, one layout read per box every 6 frames) */
  update(w: World) {
    this.world = w;
    this.warn?.draw(w);
    this.hint('auto', this.hintAuto);
    if (this.rail === 'hidden') this.hint('ring', this.hintRing);
    const a = autoRingText(autoViewOf(w)), key = `${a.text}|${a.state}|${this.rail}`;
    if (key !== this.lastRing) {
      this.lastRing = key; this.ringTxt.textContent = a.text; this.ring.dataset.auto = a.state;
      this.ring.setAttribute('aria-label', `แถบสกิลซ่อนอยู่ · ${a.say} · แตะเพื่อแสดงแถบสกิล`);
    }
    const src = document.querySelector<HTMLImageElement>('#btn-attack .pico')?.src ?? '';
    if (src && src !== this.lastIco) { this.lastIco = src; this.ringIco.src = src; } // the picked class's attack art
    // the boss bar is up: the bag moves to the quest row (hud02.css body.h2-boss)
    const bs = !!this.boss?.classList.contains('show');
    if (bs !== this.bossShown) { this.bossShown = bs; document.body.classList.toggle('h2-boss', bs); }
    if (++this.tick % 6) return;
    // the fold target follows the pill (its width follows its text, its row moves under the boss bar in the boss fight)
    const q = this.quest, on = !!q && q.classList.contains('show') && q.offsetParent !== null;
    // the folded pill keeps the progress: its width follows the number (--h2qw)
    const prog = q ? questProgress(q.textContent ?? '') : '';
    if (prog !== this.lastProg) { this.lastProg = prog; this.qprog.textContent = prog; q?.classList.toggle('h2-noprog', !prog); q?.style.setProperty('--h2qw', `${prog ? this.qprog.offsetWidth || prog.length * 10 : 0}px`); }
    const r = on ? q!.getBoundingClientRect() : null, qk = r ? `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}|${this.bossShown ? Math.round(this.boss!.getBoundingClientRect().bottom) : ''}` : ''; // the boss bar slides in: follow its edge too
    if (qk !== this.lastQuest) {
      this.lastQuest = qk; this.questHit.hidden = !r;
      if (r) {
        const h = Math.max(44, r.height); let top = r.top + (r.height - h) / 2;
        // hud02.css keeps the pill's 44 px hit 8 px under the hero frame / the boss bar; if a screen still squeezes it, the hit starts
        // 8 px under that edge (team A: >= 8 px, never a smaller target) and grows down
        for (const el of [this.face, this.boss]) {
          const f = el && el.offsetParent !== null && (el !== this.boss || this.bossShown) ? el.getBoundingClientRect() : null;
          if (f && r.left < f.right && f.left < r.right && top < f.bottom + 8 && r.top >= f.bottom - 1) top = Math.max(top, Math.min(r.top, f.bottom + 8));
        }
        Object.assign(this.questHit.style, { left: `${r.left}px`, top: `${top}px`, width: `${Math.max(44, r.width)}px`, height: `${h}px` });
        const pw = this.lastProg ? this.qprog.offsetWidth : 0; // the real width of the number, now that the hit is laid out
        if (pw) q!.style.setProperty('--h2qw', `${pw}px`);
      }
    }
    // the rail frame and the ring step aside (picture only, never the hit box) over the hero, an enemy or a warning
    const g = this.hooks.guard;
    if (g) {
      const f = this.rail === 'shown' && this.frame.offsetParent !== null && g(this.frame, w);
      if (f !== this.covered.frame) { this.covered.frame = f; this.frame.classList.toggle('seethru', f); }
      const c = this.rail === 'hidden' && this.ring.offsetParent !== null && g(this.ring, w);
      if (c !== this.covered.ring) { this.covered.ring = c; this.ring.classList.toggle('seethru', c); }
    }
  }

  /** the pause menu opened: its Auto switch shows the sim's state (greyed where Auto cannot run) */
  syncAutoRow() {
    const w = this.world; if (!w) return;
    const v = autoViewOf(w);
    this.chkAuto.checked = v.enabled; this.chkAuto.disabled = !v.allowed;
    (this.rowAuto.querySelector('.h2-auto-why') as HTMLElement).textContent = v.allowed ? '' : '(ใช้ไม่ได้ในพื้นที่นี้)';
  }
}
