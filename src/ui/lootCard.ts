// DES-048 §3 (team A, owner approved 2026-12-07; fixes from team A's review 2026-12-08 items 10, 11 + the selected state): the item grid
// of the BRUSH HERO result card (#victory) for runs with a vault (a server farming run or the offline trial, ADR-027). Only the item
// area: the paper, ink, hero picture, rank, stats and the two buttons stay the card's own (another lane restyles the buttons). The card
// switches to its loot layout as it opens (`.card.loot`, style.css) so nothing jumps when the result arrives:
// - waiting: "กำลังตรวจของ…", no guessed picture;
// - no answer / unclear: "ยังไม่ทราบผล · ตรวจอีกครั้ง" (the SAME run id, never "ได้รับ" and never "ไม่ได้รับ");
// - the server refused the request: "ตรวจผลไม่ผ่าน · ดูเหตุผล", the re-check stays; only a run the server / trial vault CLOSED with
//   nothing (its own final result) adds "ไม่ได้รับของ" and drops the re-check (lootGrid.ts verdictState);
// - verified: 64 px slots (48 px picture, 3 px rarity frame + 2 px ink edge, tier mark top-left, "ใหม่" = got in this run, +N
//   bottom-left, ×N bottom-right on an ink label, an envelope when part of it went to the mailbox), at most 12 (11 + "ดูอีก N รายการ");
// - two pinned lines under the grid that never scroll away (>= 14 px, 18 px line height): rank / gold / EXP, then the pieces that
//   went to the bag and to the mailbox; the caps, level, weapon and store lines scroll under them;
// - a tap opens the slot's detail in a panel IN PLACE of the grid (full name, tier name / number / shape, +N (also +0), count, where it
//   went), scrolling inside, with a 44 px close; the slot it came from keeps the selected mark (2 px ink, 2 px clear gap, outside the
//   frame); no hover, no colour alone;
// - the ADR-027 offline label sits above the grid the whole time; the long damage stats open from a 44 px button.
// Nothing here decides anything: the slots come from the result (lootGrid.ts); tapping only shows.
import { lootExtras, type FinishVerdict } from '../rewardText.ts';
import { OFFLINE_LABEL } from '../offlineVault.ts';
import { gridView, haulSlots, haulTotals, reasonWords, slotLabel, tierWords, topTier, verdictState, whereWords, type HaulSlot, type ResItem, type VerdictState } from './lootGrid.ts';
import { RARITY, junkBadge, tierBadge, JUNK_LOOK } from './rarityLook.ts';
import { FALLBACK_ICON, JUNK_ICON, MAT_ICON, WEAPON_ATLAS, weaponCell } from './lootIcons.ts';
import type { ClassId, JunkId, MatId } from '../../shared/rules/loot.ts';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const MAIL_SVG = '<svg class="lmail" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 3h10v6.5H1Z" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M1 3l5 3.6L11 3" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>';
type Store = 'memory' | 'file' | 'offline' | null;

export class LootCard {
  private card: HTMLElement;
  private mode: HTMLElement; private grid: HTMLElement; private detail: HTMLElement; private statBtn: HTMLButtonElement;
  private pin: HTMLElement; private ext: HTMLElement;
  private slots: HaulSlot[] = [];
  /** the slot picked last (keeps the selected mark); `panel` = its detail is open in place of the grid */
  private sel = -1; private panel = false; private all = false;
  private verdict: VerdictState | 'pending' = 'pending'; private res: FinishVerdict | null = null; private why = false; private trial = false;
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
    this.pin = document.createElement('div'); this.pin.className = 'lpin'; this.pin.setAttribute('aria-live', 'polite');
    this.ext = document.createElement('div'); this.ext.className = 'lext';
    this.detail.append(this.pin, this.ext);
    this.grid.setAttribute('aria-label', 'ของที่ได้ในรันนี้');
    this.statBtn.addEventListener('click', () => { const on = this.card.classList.toggle('statsopen'); this.statBtn.textContent = on ? 'ดูของที่ได้' : 'ดาเมจตามทักษะ'; this.statBtn.setAttribute('aria-pressed', String(on)); });
    this.grid.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('.lretry')) { this.onRetry?.(); return; }
      if (t.closest('.lwhy')) { this.why = !this.why; this.renderState(); this.grid.querySelector<HTMLElement>('.lwhy')?.focus(); return; }
      if (t.closest('.lclose')) { this.all = false; this.render(); this.grid.querySelector<HTMLElement>('.lgrid .lmore')?.focus(); return; } // back to where the list was opened
      if (t.closest('.lpclose')) { this.panel = false; this.render(); this.grid.querySelector<HTMLElement>(`.lgrid [data-i="${this.sel}"]`)?.focus(); return; }
      if (t.closest('.lmore')) { this.all = true; this.panel = false; this.render(); this.grid.querySelector<HTMLElement>('.lclose')?.focus(); return; }
      const s = t.closest<HTMLElement>('.lgrid [data-i]'); if (!s) return;
      this.sel = +s.dataset.i!; this.panel = true; this.render(); this.grid.querySelector<HTMLElement>('.lpclose')?.focus();
    });
  }

  /** the card opened for a run WITH a vault: the loot layout at once, waiting for the result */
  open(offline: boolean, persistent = true) {
    const c = this.card;
    c.classList.add('loot'); c.classList.remove('statsopen', 'lootall', 'lpick');
    this.statBtn.textContent = 'ดาเมจตามทักษะ'; this.statBtn.setAttribute('aria-pressed', 'false');
    this.slots = []; this.sel = -1; this.panel = false; this.all = false; this.res = null; this.why = false; this.trial = offline;
    this.setMode(offline ? `${OFFLINE_LABEL}${persistent ? '' : ' · ปิดหน้าแล้วหาย'}` : 'กำลังตรวจของกับ server…', offline);
    this.mode.hidden = this.statBtn.hidden = this.grid.hidden = this.detail.hidden = false;
    this.statBtn.hidden = !this.card.querySelector('.slots')?.innerHTML;
    this.pending();
    this.loadArt();
  }
  /** a run WITHOUT a vault (practice / old rulesets): the card's own layout, nothing of this */
  off() {
    this.card.classList.remove('loot', 'statsopen', 'lootall', 'lpick');
    this.mode.hidden = this.statBtn.hidden = this.grid.hidden = this.detail.hidden = true;
  }
  get on() { return this.card.classList.contains('loot'); }
  /** waiting for the result: no picture is guessed */
  pending() { this.verdict = 'pending'; this.why = false; this.panel = false; this.card.classList.remove('lootall', 'lpick'); this.renderState(); }

  /** the result arrived (or did not). Returns the highest tier for the sound (0 = no sound: nothing confirmed / not new). */
  fill(res: FinishVerdict | null, store: Store, persistent = true): number {
    const off = !!res?.offline || store === 'offline' || this.trial;
    this.res = res; this.why = false; this.panel = false; this.all = false; this.sel = -1;
    this.verdict = verdictState(res);
    if (this.verdict !== 'ok') {
      this.slots = [];
      // never leave "กำลังตรวจของกับ server…" up once an answer (or no answer) came back
      if (off) this.setMode(`${OFFLINE_LABEL}${persistent ? '' : ' · ปิดหน้าแล้วหาย'}`, true);
      else this.setMode(this.verdict === 'unknown' ? 'ยังไม่ทราบผล' : 'ตรวจผลไม่ผ่าน', false);
      this.card.classList.remove('lootall', 'lpick');
      this.renderState();
      return 0;
    }
    const r = res!;
    if (off) this.setMode(`${OFFLINE_LABEL}${persistent ? '' : ' · ปิดหน้าแล้วหาย'}`, true);
    else this.setMode(`บันทึกผลแล้ว${r.repeat ? ' (ผลเดิม)' : ''}${store === 'memory' ? ' · คลังทดลอง: ปิดเซิร์ฟเวอร์แล้วหาย' : ''}`, false);
    this.slots = haulSlots((r.items ?? []) as ResItem[], r.bag as ResItem[] | undefined, r.mailed as ResItem[] | undefined);
    this.pinOk(r);
    this.ext.innerHTML = lootExtras(r, store);
    this.render();
    return r.repeat ? 0 : topTier(this.slots);
  }

  private setMode(text: string, offline: boolean) { this.mode.textContent = text; this.mode.classList.toggle('offline', offline); }
  private lines(a: string, b: string) { this.pin.innerHTML = `<p>${a}</p><p>${b}</p>`; }
  private pinOk(r: FinishVerdict) {
    const w = r.reward, t = haulTotals(this.slots);
    this.lines(w ? `อันดับ <b>${esc(String(w.rank))}</b> · 💰 <b>${w.gold}</b> ทอง · ✨ <b>${w.exp}</b> EXP` : 'อันดับ / ทอง / EXP: ดูในกระเป๋า',
      !this.slots.length ? 'รันนี้ไม่ได้ของ · เข้ากระเป๋า <b>0</b> · ส่งจดหมาย <b>0</b>'
        : t.known ? `ของ <b>${t.n}</b> ชิ้น: เข้ากระเป๋า <b>${t.bag}</b> · ส่งจดหมาย <b>${t.mail}</b>` : `ของ <b>${t.n}</b> ชิ้น · ดูปลายทางในกระเป๋า`);
  }
  /** the grid area when there is no verified result: waiting, unknown, refused, or closed with nothing */
  private renderState() {
    const v = this.verdict, why = `<button type="button" class="lwhy" aria-expanded="${this.why}">${this.why ? 'ซ่อนเหตุผล' : 'ดูเหตุผล'}</button>`;
    const retry = '<button type="button" class="lretry">ตรวจอีกครั้ง</button>', reason = this.why ? `<p class="lwhyt">${esc(reasonWords(this.res))}</p>` : '';
    this.card.classList.remove('lpick');
    // the words read as team A wrote them: "ยังไม่ทราบผล · [ตรวจอีกครั้ง]", "ตรวจผลไม่ผ่าน · [ดูเหตุผล]" (+ "ไม่ได้รับของ" only when final)
    const line = (text: string, btn: string) => `<div class="lline"><p>${text} ·</p>${btn}</div>`;
    const body = v === 'pending' ? '<p>กำลังตรวจของ…</p>'
      : v === 'unknown' ? line('ยังไม่ทราบผล', retry)
      : v === 'reject' ? `${line('ตรวจผลไม่ผ่าน', why)}${reason}${line('ยังไม่ทราบผล', retry)}`
      : v === 'final' ? `${line('ตรวจผลไม่ผ่าน', why)}${reason}<p class="lno">ไม่ได้รับของ</p>`
      : '';
    this.grid.innerHTML = `<div class="lstate" data-v="${v}">${body}</div>`;
    if (v === 'pending') this.lines('กำลังตรวจของ…', 'ของยังไม่ถูกนับจนกว่าจะตรวจเสร็จ');
    else if (v === 'unknown') this.lines('ยังไม่ทราบผล · ของยังไม่ถูกนับ', 'ตรวจอีกครั้งใช้รันเดิม (ไม่สุ่มใหม่)');
    else if (v === 'reject') this.lines('ตรวจผลไม่ผ่าน · ของยังไม่ถูกนับ', 'ตรวจอีกครั้งใช้รันเดิม (ไม่สุ่มใหม่)');
    else if (v === 'final') this.lines('ไม่ได้รับทอง · EXP · ของจากรันนี้', 'เข้ากระเป๋า <b>0</b> · ส่งจดหมาย <b>0</b>');
    if (v !== 'ok') this.ext.innerHTML = '';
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
  /** the slot's face (picture, tier mark, labels); `tag` = a button in the grid, a plain box in the detail panel */
  private slotHtml(s: HaulSlot, i: number, tag: 'button' | 'span' = 'button'): string {
    const color = s.rarity ? RARITY[s.rarity].color : JUNK_LOOK.color, mail = !!s.where?.mail, on = this.sel === i;
    const attrs = tag === 'button' ? ` type="button" role="listitem" data-i="${i}" aria-label="${esc(slotLabel(s))}" aria-pressed="${on}"` : ' aria-hidden="true"';
    return `<${tag}${attrs} class="lslot${s.rarity ? '' : ' lj'}${mail ? ' lm' : ''}${on ? ' on' : ''}" style="--rc:${color}">`
      + `<span class="lart">${this.icon(s)}</span>${s.rarity ? tierBadge(s.rarity) : junkBadge()}<b class="lnew">ใหม่</b>`
      + (s.rarity ? (s.plus ? `<b class="lplus">+${s.plus}</b>` : '') : '<b class="ljunk">ขยะ</b>')
      + (mail ? `<b class="lmailb" title="ส่งจดหมาย">${MAIL_SVG}</b>` : '') + `<b class="lcnt">×${s.n}</b></${tag}>`;
  }
  /** team A review item 11: the picked slot's detail in place of the grid; the lines scroll inside, the close is 44 px */
  private panelHtml(s: HaulSlot, i: number): string {
    const name = `${esc(s.name)}${s.plus ? ` +${s.plus}` : ''}`;
    return `<div class="lpanel" role="group" aria-label="รายละเอียด ${name}">${this.slotHtml(s, i, 'span')}`
      + `<p class="lpn">${s.rarity ? tierBadge(s.rarity) : junkBadge()}<b>${name}</b></p>`
      + '<button type="button" class="lpclose" aria-label="ปิดรายละเอียด">ปิด</button>'
      + `<div class="lpb"><p>${tierWords(s)}</p><p>จำนวน ×${s.n}${s.k === 'wpn' ? ` · ขั้นตีบวก +${s.plus} (แยกจากความหายาก)` : ''}</p>`
      + `<p>${whereWords(s)}</p><p class="lnewt">ใหม่ = ได้ในรันนี้</p></div></div>`;
  }
  private render() {
    const c = this.card;
    c.classList.toggle('lootall', this.all);
    const v = gridView(this.slots), picked = this.panel && this.sel >= 0 ? v.shown[this.sel] : undefined;
    c.classList.toggle('lpick', !!picked);
    if (!this.slots.length) { this.grid.innerHTML = '<div class="lstate" data-v="ok"><p>รันนี้ไม่ได้ของ (ไม่มีมอนที่กำจัด)</p></div>'; return; }
    if (this.all) {
      this.grid.innerHTML = `<div class="lall"><div class="lallh"><span>ของที่ได้ทั้งหมด ${this.slots.length} รายการ</span><button type="button" class="lclose">ปิดรายการ</button></div>`
        + `<div class="lrows" role="list">${this.slots.map((s) => `<div class="lrow" role="listitem" style="--rc:${s.rarity ? RARITY[s.rarity].color : JUNK_LOOK.color}"><span class="lart${s.rarity ? '' : ' lj'}">${this.icon(s)}</span>${s.rarity ? tierBadge(s.rarity) : junkBadge()}`
        + `<span class="lrn"><b>${esc(s.name)}${s.plus ? ` +${s.plus}` : ''}</b><small>${tierWords(s)} · ×${s.n} · ${whereWords(s)}</small></span></div>`).join('')}</div></div>`;
      return;
    }
    if (picked) { this.grid.innerHTML = this.panelHtml(picked, this.sel); return; }
    this.grid.innerHTML = `<div class="lgrid" role="list">${v.shown.map((s, i) => this.slotHtml(s, i)).join('')}${v.more ? `<button type="button" class="lslot lmore" aria-label="ดูอีก ${v.more} รายการ">ดูอีก<b>${v.more}</b>รายการ</button>` : ''}</div>`;
  }
  /** QA: the slots the grid holds, and the state it shows */
  qaSlots() { return this.slots.map((s) => ({ ...s })); }
  qaState() { return { verdict: this.verdict, sel: this.sel, panel: this.panel, all: this.all, pin: this.pin.textContent }; }
  /** QA: open a slot's detail panel as a tap would */
  qaPick(i: number) { this.sel = i; this.panel = true; this.render(); }
}
