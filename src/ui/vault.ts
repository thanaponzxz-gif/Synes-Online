// DES-037 par.H (team A, owner 2026-12-03 "เริ่มเลย"): the bag button, the kill note and the vault page (bag / mailbox / enhance) in the
// Bold Toon ink + cream style, text and CSS shapes only (no image files: the 14 icons wait for their brief and the owner's approval).
// Positions are DES-037 par.H's 844x390 design px, scaled by --vu from the safe area. The page covers the field and the HUD and opens only
// when no run is open; nothing it shows decides anything: every move goes to the server with an operation id, and a lost answer is
// asked for again with the SAME id (never a new roll).
import { JUNK, MATS, RARITY, WEAPON_TH, MAX_PLUS, UPGRADE_VER, upgradeChance, upgradeRow, weaponBonusPct, PITY_FAILS, type ClassId, type JunkId, type MatId, type RarityId } from '../../shared/rules/loot.ts';
import { BAG_SLOTS, allJunkLines, junkCount, matCount, sellTotal, weaponLabel, type Mail, type Vault, type Weapon } from '../../shared/rules/vault.ts';
import { PRICE_VER, PRICES, levelOf, type LevelInfo } from '../../shared/rules/economy.ts';
import type { World } from '../../shared/sim/world.ts';
import { newOpId, type Net, type VaultView } from '../net.ts';
import { SceneGuard } from './objective.ts';

type Project = (x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) => unknown;
type Tab = 'bag' | 'mail' | 'up';
const PENDING = 'synes.pendingOp';
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** a rarity mark: its shape in its colour + the name and the tier number (never colour alone, DES-037 par.A) */
export function rarityMark(r: RarityId, withName = true): string {
  const d = RARITY[r];
  return `<i class="rar" data-shape="${d.shape}" style="--rc:${d.color}" aria-hidden="true"></i>${withName ? `<span class="rar-name" style="--rc:${d.color}">${d.nameTh} · ชั้น${d.tier}</span>` : ''}`;
}
const matShort: Record<MatId, string> = { dewlight_shard: 'น้ำค้าง', prism_horn_fragment: 'เขา' }; // a 48 px slot: the full name is in the detail panel
/** DES-039 step B: junk is drawn as a slate price tag in a dashed slot (never a rarity shape or colour, never orange / red), with
 *  the words "ขยะ · ขายได้อย่างเดียว" in the detail panel. A CSS shape until the icon brief `ui_junk_*` is made and approved. */
export const junkMark = (): string => '<i class="junk" aria-hidden="true"></i>';
/** what the EXP bar says when read out / hovered */
export const expBarText = (L: LevelInfo): string => (L.max ? `Lv ${L.lv} · สูงสุดของรอบนี้ · EXP ${L.exp}` : `Lv ${L.lv} · EXP ${L.into}/${L.need} ถึง Lv ${L.lv + 1}`);
/** "ขายขยะทั้งหมด · +NN ทอง" and its confirm, from the shared price list (the server works the gold out again) */
export function sellAllText(v: Vault, armed: boolean): string {
  const lines = allJunkLines(v), n = lines.reduce((a, l) => a + l.n, 0), g = sellTotal(lines, PRICES.sell);
  return armed ? `ยืนยันขาย ${n} ชิ้น · +${g} ทอง?` : `ขายขยะทั้งหมด · +${g} ทอง`;
}

export class LootUi {
  private net: Net;
  private view: VaultView | null = null;
  private tab: Tab = 'bag';
  private sel: { k: 'slot'; i: number } | { k: 'eq'; c: ClassId } | { k: 'mail'; mid: number } | { k: 'wpn'; uid: string } | null = null;
  private page = 0;
  private armed = false; private busy = false; private retry = 0;
  private note = '';
  readonly btn = document.getElementById('btn-bag') as HTMLButtonElement;
  private badge = this.btn.querySelector('.badge') as HTMLElement;
  private root = document.getElementById('vault') as HTMLElement;
  private toastEl = document.getElementById('loot-toast') as HTMLElement;
  private toastT = 0; private guard: SceneGuard;
  private lvChip = document.getElementById('lv-chip') as HTMLElement | null;
  private expBar = document.getElementById('exp-bar') as HTMLElement | null;
  private expFill = document.getElementById('exp-fill') as HTMLElement | null;
  /** true while a run is open on this client (the page cannot open then) */
  inRun: () => boolean = () => false;
  onBlocked: (text: string) => void = () => {};

  constructor(net: Net, project: Project) {
    this.net = net; this.guard = new SceneGuard(project);
    this.btn.addEventListener('click', (e) => { e.stopPropagation(); if (this.inRun()) this.onBlocked('ดูคลังหลังจบรัน'); else void this.open(); });
    this.$('.v-back').addEventListener('click', () => this.close());
    this.root.querySelectorAll<HTMLButtonElement>('.v-tabs button').forEach((b) => b.addEventListener('click', () => { this.tab = b.dataset.tab as Tab; this.sel = null; this.page = 0; this.armed = false; this.render(); }));
    this.$('.v-prev').addEventListener('click', () => { this.page = Math.max(0, this.page - 1); this.render(); });
    this.$('.v-next').addEventListener('click', () => { this.page++; this.render(); });
    this.$('.v-a1').addEventListener('click', () => this.act(1));
    this.$('.v-a2').addEventListener('click', () => this.act(2));
    this.$('.v-list').addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-sel]'); if (!t) return;
      const [k, v] = t.dataset.sel!.split(':');
      this.sel = k === 'slot' ? { k, i: +v } : k === 'mail' ? { k, mid: +v } : k === 'eq' ? { k, c: v as ClassId } : { k: 'wpn', uid: v };
      this.armed = false; this.render();
    });
    this.$('.v-detail').addEventListener('click', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-sel]'); if (!t) return;
      const [, c] = t.dataset.sel!.split(':'); this.sel = { k: 'eq', c: c as ClassId }; this.armed = false; this.render();
    });
  }
  private $(s: string) { return this.root.querySelector(s) as HTMLElement; }

  /** the server has a vault: show the bag button and read the mail count */
  async enable() { if (!this.net.loot) return; this.btn.classList.remove('hidden'); await this.refresh(); }
  async refresh() { const v = await this.net.vault(); if (v) { this.view = v; this.drawBadge(); this.drawLevel(); } return v; }
  /** DES-039 step C: the "Lv N" chip and the thin EXP bar under the HP bar. They change only when the vault is read again: at load and
   *  when a run has closed (EXP comes only from a closed run), never during a run. The server works the level out (view.level). */
  drawLevel() {
    const L: LevelInfo | null = this.view ? this.view.level ?? levelOf(this.view.vault.exp) : null;
    if (!this.lvChip || !this.expBar || !this.expFill) return;
    this.lvChip.hidden = this.expBar.hidden = !L;
    if (!L) return;
    this.lvChip.textContent = `Lv ${L.lv}`;
    this.expFill.style.width = `${L.max ? 100 : Math.round((1000 * L.into) / L.need) / 10}%`;
    this.expBar.setAttribute('aria-label', expBarText(L));
    this.expBar.title = expBarText(L);
  }
  private drawBadge() { const n = this.view?.vault.mail.length ?? 0; this.badge.hidden = n === 0; this.badge.textContent = n > 99 ? '99+' : String(n); }
  get isOpen() { return !this.root.classList.contains('hidden'); }

  // ---------------------------------------------------------------- the kill note (DES-037 par.H: one at a time, 3 s, no touch)
  killNote() { this.toastEl.textContent = 'บันทึกการกำจัดแล้ว · ตรวจของหลังจบรัน'; this.toastT = 3; }
  /** every frame: count the note down and hide it for a frame while it would cover the player, an enemy or a warning (+8 px) */
  update(w: World | null, dt: number) {
    if (this.toastT > 0) this.toastT -= dt;
    const show = this.toastT > 0 && !!w && !this.guard.covers(this.toastEl, w);
    this.toastEl.classList.toggle('show', show);
  }

  // ---------------------------------------------------------------- the page
  async open(tab?: Tab) {
    if (!this.net.loot || this.inRun()) return;
    if (tab) this.tab = tab;
    this.root.classList.remove('hidden'); this.btn.classList.add('under');
    this.note = 'กำลังโหลดคลัง…'; this.render();
    await this.resume();
    await this.refresh();
    this.note = ''; this.render();
  }
  close() { this.root.classList.add('hidden'); this.btn.classList.remove('under'); this.armed = false; }

  /** a move whose answer was lost (app closed, signal gone): ask again with the same id before anything else */
  private async resume() {
    let p: { opId: string; op: unknown } | null = null;
    try { p = JSON.parse(localStorage.getItem(PENDING) ?? 'null'); } catch { p = null; }
    if (p?.opId) await this.send(p.opId, p.op, true);
  }
  private async send(opId: string, op: unknown, again = false): Promise<any> {
    this.busy = true;
    try { localStorage.setItem(PENDING, JSON.stringify({ opId, op })); } catch { /* private mode */ }
    this.note = again ? 'กำลังตรวจผลเดิม…' : 'กำลังส่งไปเซิร์ฟเวอร์…'; this.render();
    for (;;) {
      const r = await this.net.op(opId, op);
      if (r.error === 'network') { this.note = 'กำลังตรวจผลเดิม · รอสัญญาณ (ไม่มีการสุ่มใหม่)'; this.render(); await new Promise((ok) => setTimeout(ok, 2500)); if (!this.isOpen && ++this.retry > 20) break; continue; }
      try { localStorage.removeItem(PENDING); } catch { /* */ }
      this.busy = false; this.retry = 0;
      if (r.vault) { this.view = { vault: r.vault, openRun: r.openRun, store: r.store, level: r.level }; this.drawBadge(); this.drawLevel(); }
      this.note = r.error ? (r.error === 'run-open' ? 'มีรันค้างอยู่ · จบรันก่อนจึงใช้คลังได้' : r.error === 'op-id-reused' ? 'รายการนี้ส่งไปแล้วด้วยคำสั่งอื่น · โหลดคลังใหม่' : `ทำไม่ได้: ${r.error}`) : this.say(r.result, !!r.repeat);
      this.render();
      return r;
    }
    this.busy = false;
    return null;
  }
  private say(res: any, repeat: boolean): string {
    const pre = repeat ? 'ผลเดิม: ' : '';
    if (!res) return '';
    const ERR: Record<string, string | undefined> = { 'no-room': 'กระเป๋าไม่พอ · รายการยังอยู่ในจดหมาย', 'not-enough': 'ของหรือทองไม่พอ · ไม่หักอะไร', stale: 'ข้อมูลอาวุธเปลี่ยนแล้ว · โหลดใหม่', max: 'ถึง +6 แล้ว', missing: 'ไม่พบของชิ้นนี้', 'stale-price': 'ราคาเปลี่ยนแล้ว · ไม่หักอะไร · โหลดเกมใหม่', 'not-for-sale': 'ขายได้เฉพาะขยะ' };
    if (res.ok === false) return pre + (ERR[res.error] ?? `ทำไม่ได้ (${res.error})`);
    switch (res.kind) {
      case 'claim': return pre + 'รับเข้ากระเป๋าแล้ว';
      case 'claimFitting': return pre + `รับแล้ว ${res.claimed.length} รายการ${res.skipped.length ? ` · ใส่ไม่พอ ${res.skipped.length} รายการยังอยู่` : ''}`;
      case 'equip': return pre + 'สวมแล้ว · ใช้ตั้งแต่รันถัดไป';
      case 'unequip': return pre + (res.mailed ? 'ถอดแล้ว · กระเป๋าเต็มจึงส่งเข้าจดหมาย' : 'ถอดแล้ว');
      case 'sell': return pre + `ขายแล้ว ${(res.lines as { n: number }[]).reduce((a, l) => a + l.n, 0)} ชิ้น · +${res.gold} ทอง`;
      case 'upgrade': return pre + (res.success ? `สำเร็จ! +${res.from} → +${res.plus}` : `พลาด · ขั้นคง +${res.plus} อาวุธไม่พัง (พลาดติด ${res.fails}/${PITY_FAILS})`);
    }
    return '';
  }

  private act(n: 1 | 2) {
    if (this.busy || !this.view) return;
    const v = this.view.vault, s = this.sel;
    if (this.tab === 'bag') {
      const w = this.selWeapon();
      if (n === 1 && !w) { this.sellAll(); return; }
      if (n === 1 && w) { if (s?.k === 'eq') void this.send(newOpId(), { kind: 'unequip', classId: s.c }); else void this.send(newOpId(), { kind: 'equip', uid: w.uid }); }
      if (n === 2 && w) { this.tab = 'up'; this.sel = { k: 'wpn', uid: w.uid }; this.render(); }
    } else if (this.tab === 'mail') {
      if (n === 1 && s?.k === 'mail') void this.send(newOpId(), { kind: 'claim', mid: s.mid });
      if (n === 2 && v.mail.length) void this.send(newOpId(), { kind: 'claimFitting' });
    } else if (n === 2) {
      const w = this.selWeapon();
      if (!w || w.plus >= MAX_PLUS) return;
      if (!this.armed) { this.armed = true; this.render(); return; } // confirm once (DES-037 par.H)
      this.armed = false;
      void this.send(newOpId(), { kind: 'upgrade', uid: w.uid, plus: w.plus, ver: UPGRADE_VER });
    }
  }
  /** DES-039 step B: one press arms, the second sells every junk stack in the bag (the server works the gold out itself) */
  private sellAll() {
    const v = this.view?.vault, lines = v ? allJunkLines(v) : [];
    if (!lines.length) return;
    if (!this.armed) { this.armed = true; this.render(); return; }
    this.armed = false; this.sel = null; // the junk slots empty out: nothing stays picked
    void this.send(newOpId(), { kind: 'sell', lines, priceVer: PRICE_VER });
  }
  private selWeapon(): Weapon | null {
    const v = this.view?.vault, s = this.sel;
    if (!v || !s) return null;
    if (s.k === 'eq') { const u = v.equipped[s.c]; return u ? v.weapons[u] ?? null : null; }
    if (s.k === 'wpn') return v.weapons[s.uid] ?? null;
    if (s.k === 'slot') { const b = v.bag[s.i]; return b?.k === 'wpn' ? v.weapons[b.uid] ?? null : null; }
    return null;
  }

  render() {
    const r = this.root, v = this.view?.vault;
    r.dataset.tab = this.tab;
    r.querySelectorAll<HTMLButtonElement>('.v-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === this.tab)));
    const mn = v?.mail.length ?? 0; this.$('.v-mailn').textContent = mn ? String(mn) : '';
    this.$('.v-purse').innerHTML = v ? `<span>ทอง <b>${v.gold}</b></span><span>EXP <b>${v.exp}</b></span>${this.view?.store === 'memory' ? '<small>คลังทดลอง · ปิดเซิร์ฟเวอร์แล้วของหาย</small>' : this.view?.store === 'file' ? '<small>เก็บในเครื่องนี้ · เปิดจากเบราว์เซอร์เดิมจึงเจอของเดิม</small>' : ''}` : '';
    this.$('.v-note').textContent = this.note;
    const a1 = this.$('.v-a1') as HTMLButtonElement, a2 = this.$('.v-a2') as HTMLButtonElement;
    if (!v) { this.$('.v-list').innerHTML = ''; this.$('.v-detail').innerHTML = this.note ? '' : 'โหลดคลังไม่ได้'; a1.hidden = a2.hidden = true; return; }
    a1.classList.remove('armed', 'wide');
    if (this.tab === 'bag') this.drawBag(v, a1, a2); else if (this.tab === 'mail') this.drawMail(v, a1, a2); else this.drawUp(v, a1, a2);
    a1.disabled ||= this.busy; a2.disabled ||= this.busy;
  }

  private slotHtml(v: Vault, i: number): string {
    const s = v.bag[i], on = this.sel?.k === 'slot' && this.sel.i === i;
    if (!s) return `<button type="button" class="v-slot empty${on ? ' on' : ''}" data-sel="slot:${i}" aria-label="ช่องว่าง ${i + 1}"></button>`;
    if (s.k === 'mat') return `<button type="button" class="v-slot${on ? ' on' : ''}" data-sel="slot:${i}" aria-label="${MATS[s.id].nameTh} ${s.n}">${rarityMark(MATS[s.id].rarity, false)}<span class="nm">${matShort[s.id]}</span><b class="n">${s.n}</b></button>`;
    if (s.k === 'junk') return `<button type="button" class="v-slot junk-slot${on ? ' on' : ''}" data-sel="slot:${i}" aria-label="ขยะ ${JUNK[s.id].nameTh} ${s.n}">${junkMark()}<span class="nm">${JUNK[s.id].shortTh}</span><b class="n">${s.n}</b></button>`;
    const w = v.weapons[s.uid];
    return `<button type="button" class="v-slot${on ? ' on' : ''}" data-sel="slot:${i}" aria-label="${esc(weaponLabel(w))}">${rarityMark(w.rarity, false)}<span class="nm">${WEAPON_TH[w.classId].shortTh}</span>${w.plus ? `<b class="n">+${w.plus}</b>` : ''}</button>`;
  }
  private weaponDetail(w: Weapon, where: string): string {
    const pct = weaponBonusPct(w.rarity, w.plus);
    return `<h3>${esc(WEAPON_TH[w.classId].nameTh)}${w.plus ? ` +${w.plus}` : ''}</h3><p>${rarityMark(w.rarity)}</p>
      <p>อาวุธของ <b>${WEAPON_TH[w.classId].classTh}</b> · ${where}</p><p>ดาเมจ +${pct}% (ระดับ +${RARITY[w.rarity].bonusPct}% · ขั้น +${2 * w.plus}%)</p>
      <p class="fine">ผูกกับอาชีพและผู้เล่น ซื้อขายไม่ได้ · ภาพอาวุธในเกมยังเป็นโมเดลเดิม${w.src === 'starter' ? ' · อาวุธเริ่มต้น' : ''}</p>`;
  }
  private drawBag(v: Vault, a1: HTMLButtonElement, a2: HTMLButtonElement) {
    let h = '<div class="v-grid">';
    for (let i = 0; i < BAG_SLOTS; i++) h += this.slotHtml(v, i);
    this.$('.v-list').innerHTML = h + '</div>';
    const s = this.sel, w = this.selWeapon();
    let d = '';
    const slot = s?.k === 'slot' ? v.bag[s.i] : null;
    if (slot?.k === 'junk') d = this.junkDetail(v, slot.id, slot.n);
    else if (s?.k === 'slot' && v.bag[s.i]?.k === 'mat') { const m = v.bag[s.i] as { id: MatId; n: number }; d = `<h3>${MATS[m.id].nameTh}</h3><p>${rarityMark(MATS[m.id].rarity)}</p><p>ช่องนี้ ${m.n} / 99 · รวมในกระเป๋า ${matCount(v, m.id)}</p><p class="fine">ใช้ตีบวกอาวุธ · ${m.id === 'dewlight_shard' ? 'ได้จากมอนทุกตัว ตัวละ 1' : 'ได้จากบอสเมื่อชนะ ครั้งละ 3'}</p>`; }
    else if (w) d = this.weaponDetail(w, s?.k === 'eq' ? 'สวมอยู่ (ช่องแยก ไม่นับ 24 ช่อง)' : 'ในกระเป๋า');
    else {
      const eq = (Object.keys(v.equipped) as ClassId[]);
      d = `<h3>สวมอยู่</h3>${eq.length ? eq.map((c) => { const x = v.weapons[v.equipped[c]!]; return `<button type="button" class="v-row" data-sel="eq:${c}">${rarityMark(x.rarity, false)}<span>${esc(weaponLabel(x))}</span><small>${WEAPON_TH[c].classTh}</small></button>`; }).join('') : '<p>ยังไม่มี · อาวุธเริ่มต้นได้เมื่อเริ่มรันอาชีพนั้นครั้งแรก</p>'}<p class="fine">แตะช่องในกระเป๋าเพื่อดูรายละเอียด · กระเป๋า ${BAG_SLOTS - v.bag.filter((x) => x === null).length}/${BAG_SLOTS} ช่อง</p>`;
    }
    this.$('.v-detail').innerHTML = d;
    a1.hidden = a2.hidden = !w; a1.disabled = a2.disabled = !w;
    a1.textContent = s?.k === 'eq' ? 'ถอด' : 'สวม'; a2.textContent = 'ไปตีบวก';
    a1.classList.remove('armed', 'wide');
    if (!w && allJunkLines(v).length) { // DES-039 step B: nothing worn picked -> the first button sells all junk (confirm once)
      a1.hidden = false; a1.disabled = false; a1.textContent = sellAllText(v, this.armed); a1.classList.toggle('armed', this.armed); a1.classList.add('wide');
    }
  }
  private junkDetail(v: Vault, id: JunkId, n: number): string {
    return `<h3>${JUNK[id].nameTh}</h3><p>${junkMark()} <span class="junk-name">ขยะ · ขายได้อย่างเดียว</span></p>
      <p>ช่องนี้ ${n} / 99 · รวมในกระเป๋า ${junkCount(v, id)} · ขายชิ้นละ <b>${PRICES.sell[id]}</b> ทอง</p>
      <p class="fine">ได้จาก${JUNK[id].fromTh} · ใช้ตีบวกไม่ได้ · ขายแล้วได้ทองไว้ตีบวก</p>`;
  }
  private mailText(m: Mail, v: Vault): string {
    if (m.item.k === 'mat') return `${rarityMark(MATS[m.item.id].rarity, false)}<span>${MATS[m.item.id].nameTh} ×${m.item.n}</span>`;
    if (m.item.k === 'junk') return `${junkMark()}<span>${JUNK[m.item.id].nameTh} ×${m.item.n} <small>(ขยะ)</small></span>`;
    const w = v.weapons[m.item.uid]; return `${rarityMark(w.rarity, false)}<span>${esc(weaponLabel(w))}</span>`;
  }
  private drawMail(v: Vault, a1: HTMLButtonElement, a2: HTMLButtonElement) {
    const per = 10, pages = Math.max(1, Math.ceil(v.mail.length / per));
    this.page = Math.min(this.page, pages - 1);
    const list = v.mail.slice(this.page * per, this.page * per + per);
    this.$('.v-list').innerHTML = list.length ? list.map((m) => `<button type="button" class="v-row${this.sel?.k === 'mail' && this.sel.mid === m.mid ? ' on' : ''}" data-sel="mail:${m.mid}">${this.mailText(m, v)}<small>${m.src === 'starter' || m.src === 'unequip' ? (m.src === 'unequip' ? 'ถอด' : 'เริ่มต้น') : 'จากรัน'}</small></button>`).join('') : '<p class="v-empty">ไม่มีจดหมาย</p>';
    this.$('.v-page').textContent = `ทั้งหมด ${v.mail.length} รายการ · หน้า ${this.page + 1}/${pages}`;
    (this.$('.v-prev') as HTMLButtonElement).disabled = this.page === 0; (this.$('.v-next') as HTMLButtonElement).disabled = this.page >= pages - 1;
    const s = this.sel, m = s?.k === 'mail' ? v.mail.find((x) => x.mid === s.mid) : undefined;
    this.$('.v-detail').innerHTML = m ? `<h3>รายการจดหมาย</h3><p>${this.mailText(m, v)}</p><p class="fine">ไม่มีวันหมดอายุ · "รับ" ย้ายทั้งรายการเมื่อกระเป๋ามีที่พอ</p>` : '<h3>จดหมาย</h3><p>ของที่กระเป๋าใส่ไม่พอจะมาอยู่ที่นี่ ไม่มีวันหมดอายุ ไม่ถูกลบเอง</p><p class="fine">"รับที่ใส่ได้" รับทีละรายการจากเก่าไปใหม่ ข้ามรายการที่ใส่ไม่พอ</p>';
    a1.hidden = false; a1.textContent = 'รับ'; a1.disabled = !m;
    a2.hidden = false; a2.textContent = 'รับที่ใส่ได้'; a2.disabled = !v.mail.length;
  }
  private drawUp(v: Vault, a1: HTMLButtonElement, a2: HTMLButtonElement) {
    const eqU = new Set(Object.values(v.equipped));
    const list = [...(Object.keys(v.equipped) as ClassId[]).map((c) => v.weapons[v.equipped[c]!]), ...v.bag.flatMap((s) => (s?.k === 'wpn' ? [v.weapons[s.uid]] : []))];
    const cur = this.selWeapon();
    this.$('.v-list').innerHTML = list.length ? list.map((w) => `<button type="button" class="v-row${cur?.uid === w.uid ? ' on' : ''}" data-sel="wpn:${w.uid}">${rarityMark(w.rarity, false)}<span>${esc(weaponLabel(w))}</span><small>${eqU.has(w.uid) ? 'สวมอยู่' : 'กระเป๋า'}</small></button>`).join('') : '<p class="v-empty">ยังไม่มีอาวุธ</p>';
    a1.hidden = true;
    if (!cur) { this.$('.v-detail').innerHTML = '<h3>ตีบวก</h3><p>เลือกอาวุธทางซ้าย · ตีทีละครั้ง ถึง +6</p><p class="fine">พลาดเสียแค่วัสดุและทองตามราคา ขั้นไม่ลด อาวุธไม่พัง · พลาด 2 ครั้งติดกัน ครั้งที่ 3 สำเร็จแน่นอน</p>'; a2.hidden = true; return; }
    const row = upgradeRow(cur.plus);
    if (!row) { this.$('.v-detail').innerHTML = this.weaponDetail(cur, 'ถึงขั้นสูงสุด +6 แล้ว'); a2.hidden = true; return; }
    const dew = matCount(v, 'dewlight_shard'), horn = matCount(v, 'prism_horn_fragment'), ok = dew >= row.dew && horn >= row.horn && v.gold >= row.gold, ch = upgradeChance(cur.plus, cur.fails);
    const have = (n: number, need: number) => `<b class="${n >= need ? 'ok' : 'short'}">${need}</b> (มี ${n})`;
    this.$('.v-detail').innerHTML = `<h3>${esc(weaponLabel(cur))} → +${row.to}</h3>
      <p>ดาเมจ +${weaponBonusPct(cur.rarity, cur.plus)}% → <b>+${weaponBonusPct(cur.rarity, row.to)}%</b></p>
      <p>ใช้ เศษน้ำค้างแสง ${have(dew, row.dew)}${row.horn ? ` · เศษเขาปริซึม ${have(horn, row.horn)}` : ''} · ทอง ${have(v.gold, row.gold)}</p>
      <p>โอกาสสำเร็จ <b>${ch}%</b>${cur.fails >= PITY_FAILS ? ' (ครั้งนี้สำเร็จแน่นอน)' : cur.fails ? ` · พลาดติด ${cur.fails}/${PITY_FAILS}` : ''}</p>
      <p class="fine">ถ้าพลาด: เสียวัสดุและทองตามนี้ ขั้นคง +${cur.plus} อาวุธไม่พัง · ใช้ได้ตั้งแต่รันถัดไป</p>`;
    a2.hidden = false; a2.disabled = !ok;
    a2.textContent = !ok ? 'วัสดุหรือทองไม่พอ' : this.armed ? `ยืนยัน ตี+${row.to}?` : `ตี+${row.to} · ${row.dew} เศษ${row.horn ? ` ${row.horn} เขา` : ''} · ${row.gold} ทอง`;
    a2.classList.toggle('armed', this.armed);
  }
}
