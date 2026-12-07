// Start screen v2 + loading screen "Twilight Violet" (owner mockup 2026-12-07, board 12; team A picked it, so it is the design:
// memory owner-mockup-is-the-design). The old title card stays behind ?title=v1 until the owner has seen this one.
// - start: big hero on a violet magic circle with a name plate (left), logo + "เลือกตัวละคร · เริ่มการผจญภัย" + 6 class chips + the
//   start button (right). Portrait: the same pieces stacked.
// - loading: shown at the tap (same frame), stage number + name, round hero with a ribbon, a bar whose % follows the real loading
//   (LoadProgress: the boss / stage wrappers, the monster pictures file by file, the hero, the world, the level build, the first drawn
//   frame), a tip line. It hides only after the first frame of the scene is drawn: the empty screen behind the HUD (start-flow audit
//   P0) is never shown.
// Cheap on purpose (start-flow audit): still pictures and CSS only, no animation loop, nothing runs while the menu waits.
// The hero pictures are the still renders of the game's own KayKit models (public/assets/ui/result, brush lane); the painted
// backgrounds are public/assets/ui/title (Codex image job, docs/ASSETS.md), with a CSS gradient under them.
import { stageRuleset, type Ruleset } from '../../shared/sim/ruleset.ts';
import { resultPortraitUrl } from './brushCard.ts';
import './titleV2.css';

export const titleV2On = (q: URLSearchParams) => q.get('title') !== 'v1';

/** stage number + name on the loading screen, by ruleset id (names = the levels' nameTh in shared/data, checked by tests/titleV2.test.ts;
 *  numbers only where the game numbers the stage: 1 and 2) */
export const STAGE_LABEL: Record<string, { no: string; name: string }> = {
  'ninja-roam-2': { no: 'ด่าน 1', name: 'ทุ่งน้ำค้างแสง' },
  'ninja-roam-1': { no: 'ด่าน 1', name: 'ทุ่งน้ำค้างแสง' },
  'ninja-stage2-2': { no: 'ด่าน 2', name: 'ทะเลสาบผลึกเยือกแข็ง' },
  'ninja-stage2-1': { no: '', name: 'ป่าใบลมผลึก' },
  'ninja-windleaf-1': { no: '', name: 'ป่าใบลมผลึก' },
  'ninja-stage3-1': { no: '', name: 'หุบผาลมกระดิ่ง' },
  'ninja-stage4-1': { no: '', name: 'ชานเมืองระฆังทอง' },
  'ninja-stage5-1': { no: '', name: 'ป่าตะวันระฆังดอก' },
  // DES-043 pack-leader versions (?leader=1): the same stage, so the same label
  'ninja-roam-3': { no: 'ด่าน 1', name: 'ทุ่งน้ำค้างแสง' },
  'ninja-stage2-3': { no: 'ด่าน 2', name: 'ทะเลสาบผลึกเยือกแข็ง' },
  'ninja-windleaf-2': { no: '', name: 'ป่าใบลมผลึก' },
};
export const stageLabel = (ruleset: string) => STAGE_LABEL[stageRuleset(ruleset as Ruleset)] ?? { no: 'ด่าน 1', name: 'ทุ่งน้ำค้างแสง' };

/** tip lines: the how-to page's own wording, shortened (index.html #howto) */
export const TIPS = [
  'ทิป: พุ่งหลบผ่านการโจมตีพอดีจะได้ “เพอร์เฟกต์” และตีครั้งถัดไปแรงขึ้น',
  'ทิป: วงเตือนสีแดงคือท่าหนัก ท่าจะออกเมื่อสีเติมเต็มวง',
  'ทิป: ดาว ✦ บนหัวศัตรูหมายถึงช่วงที่ตีสวนได้',
  'ทิป: ยาฟื้นพลังมี 2 ขวด และบ่อแสงจะเติมให้',
] as const;

export interface PickInfo { id: string; th: string; weapon: string }

/** the loading %: each part has a weight and a done fraction (0..1) reported by the code that really loads it; the shown value never
 *  goes back. Parts that do not exist on a build are reported done at once (skip). */
export class LoadProgress {
  private parts = new Map<string, { w: number; f: number }>();
  private shown = 0;
  private onChange: (v: number) => void;
  constructor(weights: Record<string, number>, onChange: (v: number) => void) {
    this.onChange = onChange;
    for (const [id, w] of Object.entries(weights)) this.parts.set(id, { w, f: 0 });
  }
  set(id: string, f: number) {
    const p = this.parts.get(id); if (!p) return;
    p.f = Math.max(p.f, Math.min(1, Math.max(0, f)));
    let sum = 0, tot = 0; for (const q of this.parts.values()) { sum += q.w * q.f; tot += q.w; }
    const v = tot ? sum / tot : 1;
    if (v > this.shown) { this.shown = v; this.onChange(v); }
  }
  skip(...ids: string[]) { for (const id of ids) this.set(id, 1); }
  get value() { return this.shown; }
}
/** weights of the parts after the tap (rough share of the wait on a phone: the monster pictures and the boss file are the downloads) */
export const LOAD_WEIGHTS = { rest: 0.22, mon: 0.4, hero: 0.06, world: 0.07, level: 0.13, frame: 0.12 } as const;

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T;

/** the violet magic circle behind the hero (one inline SVG, made once; static: no animation) */
function circleSvg() {
  const ticks: string[] = [];
  for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2, r1 = 88, r2 = i % 4 ? 91 : 95; ticks.push(`<line x1="${(100 + r1 * Math.cos(a)).toFixed(1)}" y1="${(100 + r1 * Math.sin(a)).toFixed(1)}" x2="${(100 + r2 * Math.cos(a)).toFixed(1)}" y2="${(100 + r2 * Math.sin(a)).toFixed(1)}"/>`); }
  const runes: string[] = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13, x = 100 + 78 * Math.cos(a), y = 100 + 78 * Math.sin(a); runes.push(`<path d="M${(x - 2.6).toFixed(1)} ${(y - 3).toFixed(1)}l2.6 6 2.6-6M${(x - 2).toFixed(1)} ${(y + 1).toFixed(1)}h4" />`); }
  const star = (r: number, n: number, rot: number) => { const p: string[] = []; for (let i = 0; i < n; i++) { const a = rot + (i * 2 * Math.PI * 2) / n; p.push(`${(100 + r * Math.cos(a)).toFixed(1)},${(100 + r * Math.sin(a)).toFixed(1)}`); } return `<polygon points="${p.join(' ')}"/>`; };
  return `<svg class="t2-circle" viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="currentColor">
    <circle cx="100" cy="100" r="97" stroke-width="1.6"/><circle cx="100" cy="100" r="86" stroke-width="1"/><circle cx="100" cy="100" r="70" stroke-width="1.4"/>
    <g stroke-width="0.9">${ticks.join('')}</g><g stroke-width="1" opacity="0.85">${runes.join('')}</g>
    <g stroke-width="0.9" opacity="0.7">${star(70, 6, -Math.PI / 2)}${star(70, 6, Math.PI / 6)}</g><circle cx="100" cy="100" r="40" stroke-width="0.8" opacity="0.6"/></svg>`;
}

export class TitleV2 {
  private progress: LoadProgress | null = null;
  private shownAt = 0;
  loadingVisible = false;
  private base: string;
  constructor(base: string) {
    this.base = base;
    const root = document.documentElement;
    root.classList.add('t2');
    // the loading screen's painted lake (shown only after the tap; prefetch() asks for it while the title waits)
    // (absolute: a url() inside a custom property resolves against the stylesheet that uses it, i.e. assets/, not the page)
    const abs = (f: string) => `url("${new URL(`${base}assets/ui/title/${f}`, location.href).href}")`;
    root.style.setProperty('--l2-bg-land', abs('bg_loading_land_v01.webp'));
    root.style.setProperty('--l2-bg-port', abs('bg_loading_port_v01.webp'));
    const hero = $('.t2-hero'); if (hero && !hero.querySelector('.t2-circle')) hero.insertAdjacentHTML('afterbegin', circleSvg());
    this.prefetch(); // at boot: on a slow link the lake must be in before the tap (after the button was too late: behind the boss / monster files)
  }
  portrait(id: string) { return resultPortraitUrl(id, this.base); }
  /** the class chips: the hero still of each class as a round face before the name (the same 6 files as the result card) */
  decoratePicks(row: HTMLElement) {
    row.querySelectorAll<HTMLButtonElement>('button[data-id]').forEach((b) => {
      if (b.querySelector('.t2-av')) return;
      const name = document.createElement('span'); name.className = 't2-nm'; name.textContent = b.textContent ?? '';
      const img = document.createElement('img'); img.className = 't2-av'; img.alt = ''; img.decoding = 'async'; img.src = this.portrait(b.dataset.id!);
      const face = document.createElement('span'); face.className = 't2-avw'; face.append(img);
      b.replaceChildren(face, name);
    });
  }
  /** the picked class: the big hero, its name and weapon line on the plate */
  setPick(p: PickInfo) {
    const img = $<HTMLImageElement>('#t2-hero-img'); if (img) { img.src = this.portrait(p.id); img.alt = p.th; }
    const n = $('#t2-name'), r = $('#t2-role'); if (n) n.textContent = p.th; if (r) r.textContent = p.weapon;
    $('#start')?.classList.add('has-pick');
  }
  /** once (at boot): the loading screen's picture (its background is a CSS background of a hidden element, which a
   *  browser does not fetch until it shows) */
  private fetched = false;
  private lake: HTMLImageElement | null = null;
  prefetch() {
    if (this.fetched) return; this.fetched = true;
    const port = matchMedia('(orientation: portrait)').matches;
    // decoded ahead too and kept alive: on a slow phone the first loading frame comes while the main thread is busy for seconds, and an
    // image decoded only then paints a frame later (the lake missed the first frames in the 4G + CPU x4 filmstrip)
    const img = new Image(); img.src = new URL(`${this.base}assets/ui/title/bg_loading_${port ? 'port' : 'land'}_v01.webp`, location.href).href;
    this.lake = img; void img.decode().catch(() => { /* still a CSS background; painted when it arrives */ });
  }
  /** at the tap, in the same frame: the loading screen with the stage, the picked hero and a tip */
  showLoading(p: PickInfo, stage: { no: string; name: string }, tip: string) {
    const el = $('#loading'); if (!el) return;
    $('#l2-no').textContent = stage.no; $('#l2-no').hidden = !stage.no;
    $('#l2-name').textContent = stage.name;
    const img = $<HTMLImageElement>('#l2-img'); img.src = this.portrait(p.id); img.alt = p.th;
    $('#l2-pname').textContent = p.th;
    $('#l2-tip').textContent = tip;
    this.paint(0);
    this.progress = new LoadProgress({ ...LOAD_WEIGHTS }, (v) => this.paint(v));
    el.classList.remove('hidden', 'out'); this.loadingVisible = true; this.shownAt = performance.now();
    (window as unknown as Record<string, unknown>).__loading2 = { shownAt: this.shownAt, value: () => this.progress?.value ?? 0 };
  }
  report(id: keyof typeof LOAD_WEIGHTS, f: number) { this.progress?.set(id, f); }
  skip(...ids: (keyof typeof LOAD_WEIGHTS)[]) { this.progress?.skip(...ids); }
  private paint(v: number) {
    const pct = Math.round(v * 100);
    const fill = $('#l2-fill'); if (fill) fill.style.transform = `scaleX(${v.toFixed(3)})`;
    const t = $('#l2-pct'); if (t) t.textContent = `${pct}%`;
    $('#loading')?.setAttribute('aria-valuenow', String(pct));
  }
  /** the first frame of the scene is drawn: 100 %, then the screen fades out once that frame is on screen */
  firstFrame() {
    if (!this.loadingVisible) return;
    this.progress?.skip('frame');
    requestAnimationFrame(() => requestAnimationFrame(() => this.hideLoading()));
  }
  hideLoading(now = false) {
    const el = $('#loading'); if (!el || !this.loadingVisible) return;
    this.loadingVisible = false; this.progress = null;
    if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.classList.add('hidden'); return; }
    el.classList.add('out'); setTimeout(() => el.classList.add('hidden'), 260);
  }
}
