// DES-010 §11.4: the one REVIEW label of `ninja-roam-1`. It sits in the player's name row of the HP frame (`#top-left .who`), in
// front of the row's right-hand slot; the floating labels of the hero and the boss are gone. What they said (file, clips, tris,
// stand-in clips, failed checks, why a stand-in file is shown) is read-only text in the pause menu, "ข้อมูลบิลด์ทดสอบ".
// The two lines keep the ids the QA tools read (#ninja-qa, #boss-qa). Nothing floats over the field or an overlay.
import { buildInfo, reviewTagStyle, whoName, type ReviewState } from './reviewInfo.ts';
import { liveScreenS } from './screenFactor.ts';

export interface ReviewHud { hero(text: string, fallback?: boolean): void; boss(text: string, fallback?: boolean): void; name(th: string): void }

let made: ReviewHud | null = null;

export function reviewHud(): ReviewHud {
  if (made) return made;
  const state: ReviewState = { hero: null, boss: null }, S = liveScreenS();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, css = '') => { const e = document.createElement(tag); e.style.cssText = css; return e; };

  // the name row: [name] [REVIEW] ......... [right-hand slot]
  const who = document.querySelector<HTMLElement>('#top-left .who');
  const left = el('span', 'display:inline-flex;align-items:center;min-width:0;flex:0 1 auto;white-space:nowrap');
  const name = el('span', 'white-space:nowrap');
  const tag = el('span', 'box-sizing:border-box;height:18px;line-height:16px;font-weight:700;white-space:nowrap;pointer-events:none;flex:none;text-shadow:none;letter-spacing:0');
  tag.textContent = 'REVIEW'; tag.setAttribute('data-review-status', 'review');
  left.append(name, tag);
  if (who) {
    for (const n of [...who.childNodes]) if (n.nodeType === Node.TEXT_NODE) n.remove(); // the old name was bare text
    who.prepend(left);
  }

  // the pause menu
  const box = el('div'); box.className = 'fine'; box.setAttribute('data-build-info', '');
  const head = el('b'), st = el('div'), heroLine = el('div'), bossLine = el('div');
  heroLine.id = 'ninja-qa'; bossLine.id = 'boss-qa';
  box.append(head, st, heroLine, bossLine);
  const card = document.querySelector('#paused .card');
  card?.insertBefore(box, card.querySelector('.build-id'));

  const layout = () => {
    const k = reviewTagStyle(S());
    Object.assign(tag.style, { fontSize: k.fontPx + 'px', padding: `0 ${k.padXPx}px`, borderRadius: k.radiusPx + 'px', color: k.color, background: k.background, border: k.border });
    left.style.gap = k.gapPx + 'px';
    // the name shows only when the row has room for it beside REVIEW and the right-hand slot
    name.style.display = '';
    if (who) {
      let need = left.scrollWidth + k.gapPx;
      for (const c of who.children) if (c !== left) need += (c as HTMLElement).offsetWidth;
      if (need > who.clientWidth) name.style.display = 'none';
    }
  };
  const show = () => {
    const info = buildInfo(state);
    name.textContent = whoName(state);
    tag.setAttribute('data-review-status', state.hero?.fallback || state.boss?.fallback ? 'fallback' : 'review');
    head.textContent = info.heading; st.textContent = info.state; heroLine.textContent = info.hero; bossLine.textContent = info.boss;
    layout();
  };
  addEventListener('resize', () => requestAnimationFrame(layout));
  // the row has no width while the HUD is hidden (title screen, menus): measure again whenever its box changes
  if (who) try { new ResizeObserver(() => layout()).observe(who); } catch { /* old browser: resize is enough */ }
  show();
  made = {
    hero(text, fallback = false) { state.hero = { text, fallback }; show(); },
    boss(text, fallback = false) { state.boss = { text, fallback }; show(); },
    name(th) { state.name = th; show(); },
  };
  return made;
}
