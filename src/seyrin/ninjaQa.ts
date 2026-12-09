// Dev-only playtest entry for `ninja-roam-1` (DES-009 §3, DES-007 rev 4): ?ruleset=ninja-roam-1 on the vite dev server, on this
// machine only (src/seyrin/gate.ts). Seyrin's model, clips, VFX, sounds and HUD are not in yet: the registered Wayfarer placeholder
// plays her rules, and the screen says so. Never part of a published build (main.ts loads this under import.meta.env.DEV only).
import type { Input } from '../input.ts';
import { reviewHud } from './reviewLabel.ts';
import { UltHold, type UltWorld } from './ultHold.ts';

export const NINJA_QA_LABEL = 'ninja-roam-1 · ตัวสำรอง Wayfarer · ยังไม่ผ่าน asset';

/** returns a setter for the hero's line of the test-build text (which body is shown; fallback = a stand-in). DES-010 §11.4: the
 *  screen carries one REVIEW label in the name row, the line itself is in the pause menu */
export function attachNinjaQa(input: Input, ultBtn: HTMLElement, world?: () => unknown): (text: string, fallback?: boolean) => void {
  const hud = reviewHud();
  hud.hero(NINJA_QA_LABEL, true);
  ultBtn.classList.remove('locked'); ultBtn.setAttribute('aria-label', 'อัลติ');
  const lbl = ultBtn.querySelector('.lbl'); if (lbl) lbl.textContent = 'อัลติ';
  // the ult is a real command in this ruleset: stop the old "locked" message (capture phase on the same element runs first)
  ultBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopImmediatePropagation(); input.press('ult'); }, { capture: true });
  addEventListener('keydown', (e) => { if (!e.repeat && e.code === 'Digit4') input.press('ult'); });
  if (world) { // owner 2026-12-07: a tap during a combo / skill / Auto's attack waits for the move to end (ultHold.ts); the button breathes meanwhile
    // team A 2026-12-08 §4: while waiting the label reads "รอ" (look A's "ULT" plate, look B's meter number); the real text comes back
    // the moment the tap goes out or lets go (the HUD then writes the new meter as usual)
    const saved = new Map<Element, string | null>();
    const hold = new UltHold((on) => {
      ultBtn.classList.toggle('ult-wait', on);
      for (const el of ultBtn.querySelectorAll('.ulab, .mnum')) {
        if (on) { if (!saved.has(el)) saved.set(el, el.textContent); el.textContent = 'รอ'; }
        else if (saved.has(el)) { el.textContent = saved.get(el) ?? ''; saved.delete(el); }
      }
    });
    const cur = (): UltWorld | null => { const w = world() as UltWorld | null; return w && w.ns && typeof w.ns.meter === 'number' ? w : null; };
    input.ultHold = {
      press: () => { const w = cur(); if (w) hold.press(w); },
      take: (bits, last) => { const w = cur(); return w ? hold.take(w, bits, last) : 0; },
      clear: () => hold.clear(),
    };
  }
  return (text, fallback = false) => hud.hero(text, fallback);
}
