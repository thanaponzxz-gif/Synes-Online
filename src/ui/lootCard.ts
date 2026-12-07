// DES-048 §3 (team A, owner approved 2026-12-07): the item grid of the BRUSH HERO result card (#victory) for runs with a vault (a server
// farming run or the offline trial, ADR-027). Only the item area: the paper, ink, hero picture, rank, stats and the two buttons stay the
// card's own (another lane restyles the buttons). The card switches to its loot layout as it opens (`.card.loot`, style.css) so nothing
// jumps when the result arrives:
// - waiting: "กำลังตรวจของ…", no guessed picture; a lost answer: "ยังไม่ทราบผล" + "ตรวจอีกครั้ง" (the SAME run id, never "ได้รับ");
// - verified: 64 px slots (48 px picture, 3 px rarity frame + 2 px ink edge, tier mark top-left, "ใหม่" = got in this run, +N
//   bottom-left, ×N bottom-right on an ink label, an envelope when part of it went to the mailbox), at most 12 (11 + "ดูอีก N รายการ");
// - a tap opens the full name, tier name / number / shape, +N, count and where it went (no hover, no colour alone);
// - the ADR-027 offline label sits above the grid the whole time; the long damage stats open from a 44 px button.
// Nothing here decides anything: the slots come from the result (lootGrid.ts); tapping only shows.
import { lootHtml, type FinishVerdict } from '../rewardText.ts';
import { OFFLINE_LABEL } from '../offlineVault.ts';
import { gridView, haulSlots, slotLabel, tierWords, topTier, whereWords, type HaulSlot, type ResItem } from './lootGrid.ts';
import { RARITY, junkBadge, tierBadge, JUNK_LOOK } from './rarityLook.ts';
import { FALLBACK_ICON, JUNK_ICON, MAT_ICON, WEAPON_ATLAS, weaponCell } from './lootIcons.ts';
import type { ClassId, JunkId, MatId } from '../../shared/rules/loot.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const MAIL_SVG = '<svg class="lmail" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 3h10v6.5H1Z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M1 3l5 3.6L11 3" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
type Store = 'memory' | 'file' | 'offline' | null;

export class LootCard {
  private card: HTMLElement;
  private mode: HTMLElement; private grid: HTMLElement; private detail: HTMLElement; private statBtn: HTMLButtonElement;
  private slots: HaulSlot[] = [];
  private sel = -1; private all = false; private summary = '';
  private art: 'unknown' | 'ok' | 'none' = 'unknown';
  private base: string;
  /** "ตรวจอีกครั้ง": main.ts asks the server / trial vault again for the SAME run */
  onRetry: (() => void) | null = null;

  constructor(card: HTMLElement, base: string) {
    this.card = card; this.base = base;
    const body = card.querySelector('.vbody') ?? card;
    const mk = <T extends HTMLElement>(tag: string, cls: string, after: Element | null): T => {
      const el = document.createElement(tag) as T; el.className = cls; el.hidden = true;
      if (after) after.after(el); else body.appendChild(el);
      return el;
    };
    const meta = body.querySelector('.vmeta'), reward = body.querySelector('.reward');
    this.mode = mk('div', 'vmode', meta);
    this.statBtn = mk<HTMLButtonElement>('button', 'vstatbtn', this.mode); this.statBtn.type = 'button';
    this.grid = mk('div', 'vloot', reward);
    this.detail = mk('div', 'vlootd', this.grid);
    this.grid.setAttribute('role', 'list'); this.grid.setAttribute('aria-label', 'ของที่ได้ในรันนี้');
    this.detail.setAttribute('aria-live', 'polite');
    this.statBtn.addEventListener('click', () => { const on = this.card.classList.toggle('statsopen'); this.statBtn.textContent = on ? 'ดูของที่ได้' : 'ดาเมจตามทักษะ'; this.statBtn.setAttribute('aria-pressed', String(on)); });
    this.grid.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.lretry')) { this.onRetry?.(); return; }
      if (t.closest('.lclose')) { this.all = false; this.render(); return; }
      if (t.closest('.lmore')) { this.all = true; this.sel = -1; this.render(); return; }
      const s = t.closest<HTMLElement>('[data-i]'); if (!s) return;
      const i = +s.dataset.i!; this.sel = this.sel === i ? -1 : i; this.render();
    });
  }

  /** the card opened for a run WITH a vault: the loot layout at once, waiting for the result */
  open(offline: boolean, persistent = true) {
    const c = this.card;
    c.classList.add('loot'); c.classList.remove('statsopen', 'lootall');
    this.statBtn.textContent = 'ดาเมจตามทักษะ'; this.statBtn.setAttribute('aria-pressed', 'false');
    this.slots = []; this.sel = -1; this.all = false; this.summary = '';
    this.setMode(offline ? `${OFFLINE_LABEL}${persistent ? '' : ' · ปิดหน้าแล้วหาย'}` : 'กำลังตรวจของกับ server…', offline);
    this.mode.hidden = this.statBtn.hidden = this.grid.hidden = this.detail.hidden = false;
    this.statBtn.hidden = !this.card.querySelector('.slots')?.innerHTML;
    this.pending();
    this.loadArt();
  }
  /** a run WITHOUT a vault (practice / old rulesets): the card's own layout, nothing of this */
  off() {
    this.card.classList.remove('loot', 'statsopen', 'lootall');
    this.mode.hidden = this.statBtn.hidden = this.grid.hidden = this.detail.hidden = true;
  }
  get on() { return this.card.classList.contains('loot'); }
  /** waiting for the result: no picture is guessed */
  pending() { this.state('กำลังตรวจของ…'); this.detail.innerHTML = ''; }

  /** the result arrived (or did not). Returns the highest tier for the sound (0 = no sound: nothing confirmed / not new). */
  fill(res: FinishVerdict | null, store: Store, persistent = true): number {
    const off = !!res?.offline || store === 'offline';
    if (!res || (!res.verified && res.error === 'network')) { // no answer (signal lost): unknown, never "received"
      this.state('ยังไม่ทราบผล', true);
      this.detail.innerHTML = `<p class="lsum"><small>ยังไม่ได้รับผลจาก${off ? 'คลังทดลอง' : ' server'} · ของยังไม่ถูกนับ · ตรวจอีกครั้งด้วยรันเดิม (ไม่สุ่มใหม่)${res?.error ? ` (${esc(String(res.error))})` : ''}</small></p>`;
      if (!off) this.setMode('ยังไม่ทราบผล', false);
      return 0;
    }
    if (!res.verified) {
      this.state('ตรวจผลไม่ผ่าน จึงไม่ได้รับของ');
      this.detail.innerHTML = `<p class="lsum"><small>${esc(String(res.reason ?? res.error ?? 'no-reward'))}</small></p>`;
      if (!off) this.setMode('ตรวจผลไม่ผ่าน', false);
      return 0;
    }
    if (off) this.setMode(`${OFFLINE_LABEL}${persistent ? '' : ' · ปิดหน้าแล้วหาย'}`, true);
    else this.setMode(`บันทึกผลแล้ว${res.repeat ? ' (ผลเดิม)' : ''}${store === 'memory' ? ' · คลังทดลอง: ปิดเซิร์ฟเวอร์แล้วหาย' : ''}`, false);
    this.slots = haulSlots((res.items ?? []) as ResItem[], res.bag as ResItem[] | undefined, res.mailed as ResItem[] | undefined);
    this.summary = lootHtml(res, store, { grid: true });
    this.sel = -1; this.all = false;
    this.render();
    return res.repeat ? 0 : topTier(this.slots);
  }

  private setMode(text: string, offline: boolean) { this.mode.textContent = text; this.mode.classList.toggle('offline', offline); }
  private state(text: string, retry = false) {
    this.card.classList.remove('lootall');
    this.grid.innerHTML = `<div class="lstate"><p>${esc(text)}</p>${retry ? '<button type="button" class="lretry">ตรวจอีกครั้ง</button>' : ''}</div>`;
  }
  /** the weapon atlas: ask for it once when the card opens (it is the only image); missing = the ink diamond fallback */
  private loadArt() {
    if (this.art !== 'unknown') return;
    // absolute: a url() inside a CSS variable is resolved against the stylesheet's folder, not the page
    const url = new URL(this.base + WEAPON_ATLAS.file, document.baseURI).href;
    this.card.style.setProperty('--loot-wpn', `url("${url}")`);
    const img = new Image();
    img.onload = () => { this.art = 'ok'; };
    img.onerror = () => { this.art = 'none'; this.card.classList.add('noart'); if (this.slots.length) this.render(); };
    img.src = url;
  }

  private icon(s: HaulSlot): string {
    if (s.k === 'wpn') {
      if (this.art === 'none') return FALLBACK_ICON;
      const p = weaponCell(s.id as ClassId);
      return `<span class="lw" style="background-position:${p.x} ${p.y}"></span>`;
    }
    return s.k === 'mat' ? MAT_ICON[s.id as MatId] ?? FALLBACK_ICON : JUNK_ICON[s.id as JunkId] ?? FALLBACK_ICON;
  }
  private slotHtml(s: HaulSlot, i: number): string {
    const color = s.rarity ? RARITY[s.rarity].color : JUNK_LOOK.color, mail = !!s.where?.mail;
    return `<button type="button" role="listitem" class="lslot${s.rarity ? '' : ' lj'}${mail ? ' lm' : ''}${this.sel === i ? ' on' : ''}" data-i="${i}" style="--rc:${color}" aria-label="${esc(slotLabel(s))}" aria-pressed="${this.sel === i}">`
      + `<span class="lart">${this.icon(s)}</span>${s.rarity ? tierBadge(s.rarity) : junkBadge()}<b class="lnew">ใหม่</b>`
      + (s.rarity ? (s.plus ? `<b class="lplus">+${s.plus}</b>` : '') : '<b class="ljunk">ขยะ</b>')
      + (mail ? `<b class="lmailb" title="ส่งจดหมาย">${MAIL_SVG}</b>` : '') + `<b class="lcnt">×${s.n}</b></button>`;
  }
  private detailHtml(s: HaulSlot): string {
    return `<div class="ldet"><p class="ldt">${s.rarity ? tierBadge(s.rarity) : junkBadge()}<b>${esc(s.name)}${s.plus ? ` +${s.plus}` : ''}</b> <span>${tierWords(s)} · ×${s.n}</span></p>`
      + `<p>${whereWords(s)} · <span class="lnewt">ใหม่ = ได้ในรันนี้</span>${s.k === 'wpn' ? ` · ขั้นตีบวก +${s.plus} (แยกจากความหายาก)` : ''}</p></div>`;
  }
  private render() {
    const c = this.card;
    c.classList.toggle('lootall', this.all);
    if (!this.slots.length) { this.state('รันนี้ไม่ได้ของ (ไม่มีมอนที่กำจัด)'); this.detail.innerHTML = `<div class="lsum">${this.summary}</div>`; return; }
    if (this.all) {
      this.grid.innerHTML = `<div class="lall"><div class="lallh"><span>ของที่ได้ทั้งหมด ${this.slots.length} รายการ</span><button type="button" class="lclose">ปิดรายการ</button></div>`
        + `<div class="lrows">${this.slots.map((s) => `<div class="lrow" role="listitem" style="--rc:${s.rarity ? RARITY[s.rarity].color : JUNK_LOOK.color}"><span class="lart${s.rarity ? '' : ' lj'}">${this.icon(s)}</span>${s.rarity ? tierBadge(s.rarity) : junkBadge()}`
        + `<span class="lrn"><b>${esc(s.name)}${s.plus ? ` +${s.plus}` : ''}</b><small>${tierWords(s)} · ×${s.n} · ${whereWords(s)}</small></span></div>`).join('')}</div></div>`;
      this.detail.innerHTML = `<div class="lsum">${this.summary}</div>`;
      return;
    }
    const v = gridView(this.slots);
    this.grid.innerHTML = `<div class="lgrid">${v.shown.map((s, i) => this.slotHtml(s, i)).join('')}${v.more ? `<button type="button" class="lslot lmore" aria-label="ดูอีก ${v.more} รายการ">ดูอีก<b>${v.more}</b>รายการ</button>` : ''}</div>`;
    const s = this.sel >= 0 ? v.shown[this.sel] : undefined;
    this.detail.innerHTML = (s ? this.detailHtml(s) : '<p class="lhint">แตะช่องเพื่อดูชื่อเต็มและปลายทาง</p>') + `<div class="lsum">${this.summary}</div>`;
  }
  /** QA: the slots the grid holds */
  qaSlots() { return this.slots.map((s) => ({ ...s })); }
}
