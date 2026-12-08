// DES-036 par.C: the stage objective. The text comes from World.objective() (sim state only); the box sits at (242, 96, 360, 40)
// design px (844x390), and hides for a frame whenever the screen box of the player, an enemy or a warning (+8 px) would fall under it.
// The same text is shown in the pause menu. DES-047 r4 §3: while shown, a tap expands it (the stage name as the first line) or folds it.
import type { World, Telegraph } from '../../shared/sim/world.ts';

type Out = { x: number; y: number; vis: boolean };
type Project = (x: number, y: number, z: number, out: Out) => unknown;
const PAD = 8;

export function objectiveText(o: ReturnType<World['objective']>): string {
  switch (o.id) {
    case 'camp': return 'ตามทางไปลานโล่ง';
    case 'clearing': return `กำจัดผู้เฝ้าลาน ${o.n}/${o.of}`;
    case 'hunt': return `ล้มมอน ${o.n}/${o.of} (อีก ${o.of - o.n})`; // DES-038 (ninja-roam-2): short enough for the landscape box, says how many are left (owner 2026-12-04 "อีกกี่ตัว")
    case 'gate': return 'ผ่านประตู · เติมยาที่น้ำพุ';
    case 'arena': return 'เข้าลานปริซึมแบ็ก';
    case 'boss': return 'หลบพุ่งให้ชนเสา แล้วสวน';
    default: return '';
  }
}

/** Does a screen box (+8 px) cover the player, a living enemy or a warning? Shared by the objective box and the DES-037 kill note. */
export class SceneGuard {
  private out: Out = { x: 0, y: 0, vis: false };
  private r = { l: 0, t: 0, r: 0, b: 0 };
  private hit = false;
  private project: Project;
  constructor(project: Project) { this.project = project; }
  covers(el: HTMLElement, w: World): boolean {
    const b = el.getBoundingClientRect();
    Object.assign(this.r, { l: b.left - PAD, t: b.top - PAD, r: b.right + PAD, b: b.bottom + PAD });
    this.hit = false;
    const p = w.player; this.body(p.x, p.z, p.r, 1.7);
    for (const e of w.actors) if (e.kind !== 'player' && e.alive) this.body(e.x, e.z, e.r, e.kind === 'prismback' ? 3 : 1.2);
    for (const t of w.tele) this.tele(t);
    return this.hit;
  }
  private pt(x: number, y: number, z: number) {
    if (this.hit) return;
    this.project(x, y, z, this.out);
    const o = this.out, q = this.r;
    if (o.vis && o.x >= q.l && o.x <= q.r && o.y >= q.t && o.y <= q.b) this.hit = true;
  }
  /** an upright body: its screen box from feet to head and side to side, sampled on a 3x3 grid */
  private body(x: number, z: number, rad: number, h: number) {
    for (const y of [0, h * 0.5, h]) for (const dx of [-rad, 0, rad]) this.pt(x + dx, y, z);
  }
  private tele(t: Telegraph) {
    if (t.shape === 'circle') { this.pt(t.x, 0.1, t.z); for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) this.pt(t.x + sx * t.r, 0.1, t.z + sz * t.r); return; }
    const px = -t.dz, pz = t.dx, hw = t.shape === 'line' ? t.w / 2 : t.r * 0.7;
    for (let k = 0; k <= 4; k++) { const a = (t.r * k) / 4, cx = t.x + t.dx * a, cz = t.z + t.dz * a; this.pt(cx, 0.1, cz); this.pt(cx + px * hw * (k / 4 || 0.2), 0.1, cz + pz * hw * (k / 4 || 0.2)); this.pt(cx - px * hw * (k / 4 || 0.2), 0.1, cz - pz * hw * (k / 4 || 0.2)); }
  }
}

export class ObjectiveBox {
  private text = ''; private shown = false;
  private guard: SceneGuard;
  private el: HTMLElement; private busy: () => boolean; private hint: HTMLElement | null; private aside = false;
  /** DES-047 r4 §3 (team A 2026-12-09): collapsed = the progress line only; expanded = the stage name as its first line (wrapping inside
   *  the box), then the progress. The centre stage plaque is off during play. Team B detail: a tap on the shown box toggles it. */
  private open = false;
  /** `hint` = the teaching panel at the top left: while it shows and would touch the box, the box moves to its right (team B detail) */
  constructor(el: HTMLElement, project: Project, busy: () => boolean = () => false, hint: HTMLElement | null = null) {
    this.el = el; this.guard = new SceneGuard(project); this.busy = busy; this.hint = hint;
    el.addEventListener('pointerdown', (e) => { if (!this.shown) return; e.preventDefault(); e.stopPropagation(); this.setOpen(!this.open); });
  }
  current(w: World) { return objectiveText(w.objective()); }
  get expanded() { return this.open; }
  setOpen(on: boolean) { if (on === this.open) return; this.open = on; this.el.classList.toggle('open', on); this.el.setAttribute('aria-expanded', String(on)); this.text = '\u0000'; }
  /** the box's words: the progress line, and with it expanded the stage name above it */
  private render(goal: string, stage: string) {
    if (!this.open || !stage) { this.el.textContent = goal; return; }
    const a = document.createElement('span'), b = document.createElement('span');
    a.className = 'obj-stage'; a.textContent = stage; b.className = 'obj-goal'; b.textContent = goal;
    this.el.replaceChildren(a, b);
  }

  /** portrait play (2026-12-04, HUD looks): the box is part of the header band under the boss bar (owner mockup), like the boss bar
   *  itself: the banner and far-off things drawn behind the header no longer hide it (the portrait camera keeps the fight below it) */
  private header = typeof matchMedia === 'function' ? matchMedia('(orientation: portrait)') : null;
  update(w: World) {
    const text = this.current(w), stage = w.level?.nameTh ?? '', key = this.open ? `${stage}\n${text}` : text;
    if (key !== this.text) { this.text = key; this.render(text, stage); }
    const header = !!this.header?.matches && document.body.classList.contains('hud3');
    let show = text !== '' && (header || !this.busy());
    let aside = false;
    if (show && this.hint?.classList.contains('show')) { const h = this.hint.getBoundingClientRect(); aside = h.width > 0 && h.right + PAD > (innerWidth - this.el.offsetWidth) / 2 && h.top < this.el.offsetTop + this.el.offsetHeight; }
    if (aside !== this.aside) { this.aside = aside; this.el.classList.toggle('aside', aside); }
    if (show && !header) show = !this.guard.covers(this.el, w);
    if (show !== this.shown) { this.shown = show; this.el.classList.toggle('show', show); }
  }
  hide() { this.shown = false; this.el.classList.remove('show'); }
}
