// Portrait play (owner 2026-12-04 "ทำรองรับจอแนวตั้ง" + his portrait mockup, which counts as team A's design): the boss bar of the
// mockup carries a round picture and the HP numbers. DOM extras only, created for the HUD looks (body.hud3): the portrait CSS shows
// them, landscape hides them (its boss bar is unchanged). The numbers are the sim's own boss HP; no level ("Lv.") until a level
// system exists. The picture slot holds a CSS crystal (no painted boss icon exists yet: team A / owner to brief one).
import type { World } from '../../shared/sim/world.ts';

/** "1248000" -> "1,248,000" (the mockup's grouping) */
export const groupNum = (n: number): string => String(Math.max(0, Math.ceil(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const bossHpText = (hp: number, max: number): string => `${groupNum(hp)} / ${groupNum(max)}`;

export class HudPortrait {
  private hp: HTMLElement | null = null; private last = '';
  constructor() {
    const boss = document.querySelector('#boss');
    if (!boss) return;
    const icon = document.createElement('span'); icon.className = 'bicon'; icon.setAttribute('aria-hidden', 'true');
    icon.append(document.createElement('i'));
    this.hp = document.createElement('span'); this.hp.id = 'boss-hp';
    boss.prepend(icon); boss.append(this.hp);
  }
  update(w: World) {
    if (!this.hp || !w.bossStarted) return;
    const t = bossHpText(w.boss.hp, w.boss.maxHp);
    if (t !== this.last) { this.last = t; this.hp.textContent = t; }
  }
}
