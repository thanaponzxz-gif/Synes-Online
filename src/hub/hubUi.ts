// DES-050 §4 / §5: the hub's HTML layer (no textures, no draw calls): a name tag over each warp ("ด่าน 1 · ทุ่งน้ำค้างแสง", "เปิดทดลอง",
// "ผ่านแล้ว"), the confirm card ("เดินทาง" / "ยกเลิก"), the supply-point button ("กระเป๋า / ร้าน") and the load-failure panel of the
// loading screen ("ลองใหม่" / "กลับเมือง"). Every button is at least 44 CSS px, the main text at least 14 px; the card sits in the
// middle of the safe area and scrolls. A tag fades while it covers the hero.
import './hub.css';
import { stage, type StageKey, type StageRoute, type TownDef } from './route.ts';

type Project = (x: number, y: number, z: number, out: { x: number; y: number; vis: boolean }) => unknown;
type Rect = { l: number; t: number; r: number; b: number };
type Tag = { box: HTMLElement; done: HTMLElement; check: HTMLElement; fade: number; w: number; h: number; x: number; y: number; z: number; near: boolean };

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
const stageLine = (s: StageRoute) => (s.no ? `${s.no} · ${s.th}` : s.th);

export class HubUi {
  readonly root = el('div', 'hub-ui');
  private tags = new Map<StageKey, Tag>();
  /** a warp within this many metres (the closest one) shows its full tag */
  static readonly NEAR_M = 3.2;
  private shopBtn = el('button', 'hub-shop', 'กระเป๋า / ร้าน');
  private card = el('div', 'hub-card');
  private cardBox = el('div', 'hub-card-box');
  private go = el('button', 'hub-go primary', 'เดินทาง');
  private cancel = el('button', 'hub-cancel', 'ยกเลิก');
  private fail = el('div', 'hub-fail');
  private pt = { x: 0, y: 0, vis: false };
  /** the card's stage while it is open */
  openKey: StageKey | null = null;
  onGo: (key: StageKey) => void = () => {};
  onCancel: () => void = () => {};
  onShop: () => void = () => {};

  constructor(host: HTMLElement) {
    this.root.setAttribute('aria-live', 'polite');
    this.shopBtn.type = 'button'; this.shopBtn.hidden = true;
    this.shopBtn.addEventListener('click', (e) => { e.stopPropagation(); this.onShop(); });
    this.card.setAttribute('role', 'dialog'); this.card.setAttribute('aria-modal', 'true'); this.card.hidden = true;
    this.go.type = 'button'; this.cancel.type = 'button';
    this.go.addEventListener('click', (e) => { e.stopPropagation(); if (this.go.disabled || !this.openKey) return; this.go.disabled = true; this.go.textContent = 'กำลังเดินทาง…'; this.cancel.disabled = true; this.onGo(this.openKey); });
    this.cancel.addEventListener('click', (e) => { e.stopPropagation(); if (this.cancel.disabled) return; this.closeCard(); this.onCancel(); });
    const btns = el('div', 'hub-card-btns'); btns.append(this.go, this.cancel);
    this.card.append(this.cardBox, btns);
    this.fail.hidden = true; this.fail.setAttribute('role', 'alert');
    this.root.append(this.shopBtn, this.probe);
    host.append(this.root, this.card);
    document.getElementById('loading')?.append(this.fail);
    this.measureSafe(); addEventListener('resize', () => this.measureSafe());
  }
  /** the safe-area insets in px (CSS env() is not readable from script: a hidden probe carries them as padding) */
  private probe = el('div', 'hub-safe-probe');
  private safe = { l: 0, t: 0, r: 0 };
  private measureSafe() {
    const s = getComputedStyle(this.probe);
    this.safe = { l: parseFloat(s.paddingLeft) || 0, t: parseFloat(s.paddingTop) || 0, r: parseFloat(s.paddingRight) || 0 };
  }
  /** team A review 2026-12-09 A4: a tag keeps this far (CSS px) from the HUD and from the other tags */
  static readonly GAP = 8;
  /** the HUD's top corners (portrait chip, network chip, menu buttons) and the bag button under them, read in the same frame as the tags are placed (so the first
   *  frame after the load or a turn of the phone already steps clear, and a chip whose text changed is seen at once) */
  private hudCorners() {
    this.avoid.length = 0;
    for (const e of this.corners) { const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) this.avoid.push({ l: r.left, t: r.top, r: r.right, b: r.bottom }); }
  }
  private cornerEls: HTMLElement[] = [];
  private get corners() { if (!this.cornerEls.length) this.cornerEls = [...document.querySelectorAll<HTMLElement>('#top-left, #top-right, #btn-bag')]; return this.cornerEls; }
  private avoid: Rect[] = [];
  /** a tag's size is read again when it changes (a badge shown, the near / far text, a font arriving) */
  private sized = typeof ResizeObserver === 'function' ? new ResizeObserver((list) => { for (const e of list) for (const t of this.tags.values()) if (t.box === e.target) t.w = 0; }) : null;
  /** the town's warps: one tag each, over its frame (a town swap rebuilds them) */
  setTown(town: TownDef) {
    for (const t of this.tags.values()) { this.sized?.unobserve(t.box); t.box.remove(); }
    this.tags.clear();
    for (const wp of town.warps) {
      const s = stage(wp.key)!;
      const box = el('div', `hub-tag g-${s.glyph}`); box.style.setProperty('--hub-c', s.css);
      box.setAttribute('aria-label', stageLine(s));
      // far: the sign + the number (or the name where there is no number) + a check when cleared
      const short = el('span', 'hub-tag-short'), check = el('i', 'hub-tag-check', '✓'); check.setAttribute('aria-label', 'ผ่านแล้ว');
      short.append(el('i', 'hub-tag-sign'), document.createTextNode(s.no || s.th), check);
      // near: the full name + the two badges
      const full = el('span', 'hub-tag-full'), name = el('b', 'hub-tag-name');
      name.append(el('i', 'hub-tag-sign'), document.createTextNode(stageLine(s)));
      const badges = el('span', 'hub-tag-badges');
      const trial = el('i', 'hub-badge trial', 'เปิดทดลอง'), done = el('i', 'hub-badge done', 'ผ่านแล้ว');
      badges.append(trial, done); full.append(name, badges); box.append(short, full);
      this.root.prepend(box); this.tags.set(wp.key, { box, done, check, fade: 1, w: 0, h: 0, x: wp.x, y: town.gateH + 0.7, z: wp.z, near: false });
      this.sized?.observe(box);
    }
  }
  show(on: boolean) { this.root.hidden = !on; if (!on) { this.shopBtn.hidden = true; this.closeCard(); } else this.measureSafe(); }
  /** the badges: "ผ่านแล้ว" per stage, and the last stage taken highlighted */
  marks(cleared: (k: StageKey) => boolean, last: StageKey | null) {
    for (const [k, t] of this.tags) { t.done.hidden = t.check.hidden = !cleared(k); t.box.classList.toggle('last', k === last); t.w = 0; }
  }
  /** each frame: the tags over their frames (the closest warp within NEAR_M shows its full tag; a tag fades while it covers the hero;
   *  tags stay inside the safe area), the shop button near the signpost. `hx` / `hz` = the hero (m), `safe` = the safe-area insets (px). */
  update(project: Project, hero: Rect | null, nearShop: boolean, dt: number, hx: number, hz: number) {
    this.hudCorners();
    const safe = this.safe, G = HubUi.GAP;
    let nearKey: StageKey | null = null, best = HubUi.NEAR_M;
    for (const [k, t] of this.tags) { const d = Math.hypot(hx - t.x, hz - t.z); if (d < best) { best = d; nearKey = k; } }
    const W = innerWidth;
    // where each tag wants to be: centred over its frame, inside the safe area (at the spawn the frames sit high on a landscape screen)
    const want: { t: Tag; near: boolean; x: number; y: number }[] = [];
    for (const [k, t] of this.tags) {
      const near = k === nearKey;
      if (near !== t.near) { t.near = near; t.box.classList.toggle('near', near); t.w = 0; }
      project(t.x, t.y, t.z, this.pt);
      if (!this.pt.vis) { t.box.style.visibility = 'hidden'; continue; }
      t.box.style.visibility = '';
      if (!t.w) { t.w = t.box.offsetWidth; t.h = t.box.offsetHeight; } // its size (read again only when it changes)
      want.push({ t, near, x: Math.max(safe.l + 4, Math.min(W - safe.r - 4 - t.w, this.pt.x - t.w / 2)), y: Math.max(safe.t + 4, this.pt.y - t.h) });
    }
    // the near tag first, then left to right: a tag that would come within GAP px of the HUD's corners or of a tag already placed
    // steps down below it (again until it is clear of all of them)
    want.sort((a, b) => Number(b.near) - Number(a.near) || a.x - b.x);
    const placed: Rect[] = [];
    for (const p of want) {
      const { t } = p, x = p.x; let y = p.y;
      for (let pass = 0, moved = true; moved && pass < 8; pass++) {
        moved = false;
        for (const r of [...this.avoid, ...placed]) if (x < r.r + G && x + t.w > r.l - G && y < r.b + G && y + t.h > r.t - G) { y = r.b + G; moved = true; }
      }
      placed.push({ l: x, t: y, r: x + t.w, b: y + t.h });
      t.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      t.box.style.zIndex = p.near ? '2' : '1';
      let a = 1;
      if (hero && x < hero.r && x + t.w > hero.l && y < hero.b && y + t.h > hero.t) a = 0.28;
      t.fade += Math.sign(a - t.fade) * Math.min(Math.abs(a - t.fade), dt * 5);
      t.box.style.opacity = t.fade.toFixed(2);
    }
    this.shopBtn.hidden = !nearShop || !this.card.hidden;
  }
  /** QA (team A A4): each visible tag's box and the HUD corners, CSS px */
  qaRects() { this.hudCorners(); return { tags: [...this.tags.values()].filter((t) => t.box.style.visibility !== 'hidden').map((t) => t.box.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom })), hud: this.avoid.slice() }; }
  /** the confirm card: the stage, the class, what the trip does; `closing` = the last run is still being closed (travel waits) */
  openCard(s: StageRoute, classTh: string, opts: { cleared: boolean; offlineLabel: string; closing: boolean }) {
    this.openKey = s.key;
    const h = el('h2', 'hub-card-title'); h.style.setProperty('--hub-c', s.css);
    h.append(el('i', `hub-tag-sign g-${s.glyph}`), document.createTextNode(stageLine(s)));
    const lines = [
      el('p', 'hub-card-who', `อาชีพ ${classTh} · อุปกรณ์ที่สวมอยู่`),
      el('p', 'hub-card-note', 'เริ่มรันใหม่ที่จุดเริ่มของด่าน · เลือด ยา และคูลดาวน์เริ่มต้นตามปกติ'),
      el('p', 'hub-card-badges', opts.cleared ? 'เปิดทดลอง · ผ่านแล้ว' : 'เปิดทดลอง'),
    ];
    if (opts.offlineLabel) lines.push(el('p', 'hub-card-fine', `🧪 ${opts.offlineLabel}`));
    this.cardBox.replaceChildren(h, ...lines);
    this.go.disabled = opts.closing; this.go.textContent = opts.closing ? 'รอปิดรันเดิม…' : 'เดินทาง'; this.cancel.disabled = false;
    this.card.hidden = false; this.shopBtn.hidden = true; document.body.classList.add('hub-card-open');
    (opts.closing ? this.cancel : this.go).focus({ preventScroll: true });
  }
  /** the last run finished closing while the card was open: the trip may go */
  closingDone() { if (!this.card.hidden && this.go.textContent === 'รอปิดรันเดิม…') { this.go.disabled = false; this.go.textContent = 'เดินทาง'; } }
  closeCard() { this.card.hidden = true; this.openKey = null; document.body.classList.remove('hub-card-open'); }
  get cardOpen() { return !this.card.hidden; }
  /** QA: everything this layer draws shown / hidden (the tags, the shop button, the card) */
  qaVisible(on: boolean) { for (const e of [this.root, this.card]) e.style.visibility = on ? '' : 'hidden'; }
  /** the loading screen's failure panel: what failed, a retry, and the way back (null = no way back: the hub itself failed) */
  showFail(text: string, retry: () => void, back: { label: string; go: () => void } | null) {
    const p = el('p', 'hub-fail-text', text), r = el('button', 'primary', 'ลองใหม่'); r.type = 'button';
    r.addEventListener('click', () => { this.hideFail(); retry(); }, { once: true });
    const row = el('div', 'hub-card-btns'); row.append(r);
    if (back) { const b = el('button', '', back.label); b.type = 'button'; b.addEventListener('click', () => { this.hideFail(); back.go(); }, { once: true }); row.append(b); }
    this.fail.replaceChildren(p, row); this.fail.hidden = false; r.focus({ preventScroll: true });
  }
  hideFail() { this.fail.hidden = true; this.fail.replaceChildren(); }
}
