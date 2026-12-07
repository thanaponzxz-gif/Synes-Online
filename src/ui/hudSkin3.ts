// DES-027 + DES-028 par.1 (team A, owner 2026-12-03): heavy ink outline, navy plates, solid bright icons, big buttons (body.hud3).
// Skin only: same 7 buttons, same ids, input and cooldown data. Every picture is an original inline SVG; no image file is loaded and
// the reserved warning orange / red is never used. The ult bar shows the sim's meter (0-100, earned by fighting), never an animation.
// The portrait is one 128 px render of the picked character's head, taken from the live scene at the start of a run.
import { PerspectiveCamera, WebGLRenderTarget, type Scene, type WebGLRenderer } from 'three';
import type { World } from '../../shared/sim/world.ts';
import { NINJA as N } from '../../shared/data/tuning.ts';

const INK = '#101C28', NAVY = '#172C42', CREAM = '#FFF4D6', TEAL = '#62DDCF', YEL = '#F2DD54';
const svg = (body: string, cls = 'ico') =>
  `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** the hand-drawn button outline of DES-028 par.1 (viewBox 0 0 100 100) */
const BLOB = 'M50 3 C78 1 98 23 97 51 C100 79 76 98 48 96 C20 99 1 76 4 48 C1 21 25 2 50 3 Z';
const PLATE = `<svg class="plate" viewBox="0 0 100 100" aria-hidden="true"><path class="pf" d="${BLOB}" stroke="${INK}" stroke-width="5.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>` +
  `<path class="pi" d="${BLOB}" transform="translate(50 50) scale(.86) translate(-50 -50)" fill="none" stroke="${CREAM}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
const thick = (d: string, c: string) => `<path d="${d}" stroke="${INK}" stroke-width="8.5"/><path d="${d}" stroke="${c}" stroke-width="4.6"/>`;

const BLADE = `<path d="M41 4 37 23 20 38 11 29 27 12Z" fill="${CREAM}"/>${thick('M9 26 23 40', CREAM)}${thick('M14 35 7 42', CREAM)}`;
const RUN = `${thick('M27 18 21 27 28 33M24 21 34 24M24 21 16 18M28 33 26 43M21 27 12 32', CREAM)}<circle cx="29" cy="10" r="5.2" fill="${CREAM}"/>${thick('M3 19H10M2 27H8', YEL)}`;
const SPIN_HALF = `<path d="M27 3A21 21 0 0 0 13 43L19 32A11 11 0 0 1 27 3Z" fill="${YEL}"/>`;
const SPIN = `${SPIN_HALF}<g transform="rotate(180 24 24)">${SPIN_HALF}</g><circle cx="24" cy="24" r="3" fill="${CREAM}" stroke-width="2.4"/>`;
const KNOT = `${thick('M33 15 42 6M15 33 6 42', YEL)}<ellipse cx="16.5" cy="16.5" rx="14" ry="8.5" transform="rotate(45 16.5 16.5)" fill="${YEL}"/><ellipse cx="31.5" cy="31.5" rx="14" ry="8.5" transform="rotate(45 31.5 31.5)" fill="${YEL}"/>` +
  `<rect x="20" y="20" width="8" height="8" fill="${CREAM}" stroke-width="2.6"/>`;
const bell = (x: number, y: number, k: number) => `<path d="M${x - 2.5 * k} ${y}H${x + 2.5 * k}L${x + 5 * k} ${y + 9 * k}H${x - 5 * k}Z" fill="${CREAM}" stroke-width="2.6"/>`;
const STORM = `<ellipse cx="24" cy="33" rx="21" ry="11" fill="${TEAL}"/><ellipse cx="24" cy="33" rx="11" ry="5" fill="${CREAM}" stroke-width="2.6"/>${bell(11, 12, 1)}${bell(24, 3, 1.25)}${bell(37, 12, 1)}`;
const LOOM = `${thick('M5 7Q17 12 24 24M43 7Q31 12 24 24M24 46Q21 36 24 24', TEAL)}<path class="gem" d="M24 9 36 24 24 39 12 24Z" fill="${CREAM}"/><path d="M24 17 29.5 24 24 31 18.5 24Z" fill="${YEL}" stroke-width="2.2"/>` +
  `<g class="lock"><rect x="16" y="22" width="16" height="14" rx="2" fill="${YEL}"/><path d="M19.5 22V19A4.5 4.5 0 0 1 28.5 19V22"/></g>`;
const POTION = `<rect x="19" y="8" width="10" height="9" fill="${CREAM}"/><ellipse cx="24" cy="30" rx="13" ry="13.5" fill="${TEAL}"/><rect x="16.5" y="3" width="15" height="6" rx="1" fill="${CREAM}"/><path d="M13 27Q24 31 35 27" stroke-width="2.6"/>`;
const GEAR = `${thick('M37 24H43M33.2 33.2 37.4 37.4M24 37V43M14.8 33.2 10.6 37.4M11 24H5M14.8 14.8 10.6 10.6M24 11V5M33.2 14.8 37.4 10.6', CREAM)}` +
  `<path d="M36 29 29 36H19L12 29V19L19 12H29L36 19Z" fill="${CREAM}"/>`;
const GEAR_PAUSE = `${GEAR}<circle cx="24" cy="24" r="5" fill="${NAVY}"/>`;
/** owner 2026-12-04 (portrait mockup, top right): fullscreen = four corners out, back to the normal screen = four corners in */
const FS_IN = thick('M8 18V8H18M30 8H40V18M40 30V40H30M18 40H8V30', CREAM), FS_OUT = thick('M18 8V18H8M30 8V18H40M40 30H30V40M8 30H18V40', CREAM);
const GEAR_AUTO = `${GEAR}<circle cx="24" cy="24" r="7" fill="${NAVY}" stroke-width="2.4"/><path d="M20.5 24H20.6M24 24H24.1M27.5 24H27.6" stroke="${CREAM}" stroke-width="2.6"/>`;
const HEAD = `<circle cx="24" cy="18" r="10" fill="${CREAM}"/><path d="M6 46Q8 30 24 30Q40 30 42 46Z" fill="${CREAM}"/>`; // while the portrait is not taken yet
const ARROWS = `<path d="M24 5 28 11H20ZM24 43 28 37H20ZM5 24 11 20V28ZM43 24 37 20V28Z" fill="${INK}" stroke-width="1.5"/>`;

const ICONS: [sel: string, body: string, label: string][] = [
  ['#btn-attack', BLADE, 'โจมตี'], ['#btn-dodge', RUN, 'หลบ'],
  ['#btn-skill', SPIN, 'สกิล 1 หมุนฟันรอบตัว'], ['#btn-skill2', KNOT, 'สกิล 2 ปมคมสะท้อน'], ['#btn-skill3', STORM, 'สกิล 3 วงเวทพายุระฆัง'],
  ['#btn-ult', LOOM, 'อัลติ ร้อยเงารวมคม'], ['#btn-potion', POTION, 'ดื่มยา'],
];
interface Stage { renderer: WebGLRenderer; scene: Scene; /** off-screen things back for this shot (view.ts, perf set A) */ uncull?(): void }

export class HudSkin3 {
  private ult: HTMLElement; private fill: HTMLElement; private num: HTMLElement; private face: HTMLElement | null = null;
  /** DES-031 par.C: the Auto ring + tag on slots 1-2 */
  private rings: { btn: HTMLElement; tag: HTMLElement; state: string; base: string }[] = [];
  private last = -1; private lastLocked: boolean | null = null; private ultName = 'ร้อยเงารวมคม'; private shotOf: World | null = null;

  /** screen-reader names of the three skills and the ult (the picked character's, DES-021 option A) */
  names(skills: readonly [string, string, string, string]) {
    ['#btn-skill', '#btn-skill2', '#btn-skill3'].forEach((sel, i) => document.querySelector(sel)?.setAttribute('aria-label', `สกิล ${i + 1} ${skills[i]}`));
    this.ultName = skills[3]; this.last = -1; this.shotOf = null;
    for (const r of this.rings) { r.base = ''; r.state = '?'; }
  }

  constructor() {
    const html = (s: string) => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstElementChild as HTMLElement; };
    for (const [sel, body, label] of ICONS) {
      const btn = document.querySelector(sel) as HTMLElement, old = btn.querySelector('.ico'), ico = html(svg(body));
      if (old) old.replaceWith(ico); else btn.prepend(ico);
      btn.prepend(html(PLATE));
      btn.setAttribute('aria-label', label);
    }
    document.querySelector('#btn-pause')?.replaceChildren(html(svg(GEAR_PAUSE)));
    document.querySelector('#btn-fullscreen')?.replaceChildren(html(svg(FS_IN, 'ico fs-in')), html(svg(FS_OUT, 'ico fs-out')));
    document.querySelector('#btn-auto-set')?.replaceChildren(html(svg(GEAR_AUTO)));
    document.querySelector('#stick-base')?.prepend(html(svg(ARROWS, 'dirs')));
    const tl = document.querySelector('#top-left');
    if (tl) { this.face = html(`<span class="face">${svg(HEAD, 'ph')}<canvas width="128" height="128"></canvas></span>`); tl.prepend(this.face); }
    for (const sel of ['#btn-skill', '#btn-skill2', '#btn-skill3']) {
      const btn = document.querySelector(sel) as HTMLElement, tag = html('<span class="atag" aria-hidden="true"></span>');
      btn.append(html('<span class="aring" aria-hidden="true"></span>'), tag);
      this.rings.push({ btn, tag, state: '', base: '' });
    }
    this.ult = document.querySelector('#btn-ult') as HTMLElement;
    this.ult.querySelector('.lbl')?.remove();
    const meter = html('<span class="meter" aria-hidden="true"><i></i></span>');
    this.fill = meter.firstElementChild as HTMLElement; this.num = html('<span class="mnum" aria-hidden="true"></span>');
    this.ult.append(this.num, meter);
  }

  /** `stage` (the live renderer + scene) lets the skin take the portrait once per run */
  update(w: World, stage?: Stage) {
    this.autoRings(w);
    if (stage && this.shotOf !== w && w.tick > 12 && w.player.alive) { this.shotOf = w; try { this.portrait(w, stage); } catch { /* keeps the silhouette */ } }
    const m = (w as unknown as { ns?: { meter: number } }).ns?.meter, locked = this.ult.classList.contains('locked');
    if (m === undefined || (m === this.last && locked === this.lastLocked)) return;
    const max = N.meter.max, ready = m >= N.loom.meterCost, was = this.last >= 0 && this.last < N.loom.meterCost;
    this.last = m; this.lastLocked = locked;
    this.fill.style.width = `${(100 * m) / max}%`;
    this.num.textContent = locked ? 'ล็อก' : ready ? 'พร้อม' : `${m}/${max}`;
    this.ult.classList.toggle('notready', !ready && !locked);
    this.ult.classList.toggle('ready', ready && !locked);
    if (ready && was && !locked) { this.ult.classList.remove('pop'); void this.ult.offsetWidth; this.ult.classList.add('pop'); }
    this.ult.setAttribute('aria-label', `อัลติ ${this.ultName} หลอด ${m} จาก ${max} ${locked ? 'ล็อก' : ready ? 'พร้อม' : 'กำลังสะสม'}`);
  }

  /** which of slots 1-2 Auto may use, and what it is doing with them now: '' (not picked) / off / on / pause / use */
  private autoRings(w: World) {
    const a = w.auto as unknown as { s: { enabled: boolean; skills: boolean[] }; paused: boolean };
    const ns = (w as unknown as { ns?: { down?: unknown; action?: { kind: string; start: number; auto?: boolean } | null } }).ns, act = ns?.action;
    const first = [N.spin.hits[0], N.knot.hit, N.storm.firstPulse], kinds = ['spin_slash', 'resonant_knot', 'chime_storm'];
    const TXT: Record<string, [string, string]> = { off: ['A ปิด', 'ออโต้ปิด'], on: ['AUTO', 'ออโต้เปิด'], pause: ['A พัก', 'ออโต้พัก'], use: ['A ใช้', 'ออโต้กำลังใช้'] };
    this.rings.forEach((r, i) => {
      const st = !a.s.skills[i] ? '' : !a.s.enabled ? 'off' : act?.auto && act.kind === kinds[i] && w.tick - act.start <= first[i] ? 'use' : a.paused || ns?.down ? 'pause' : 'on';
      if (st === r.state) return;
      if (!r.base) r.base = r.btn.getAttribute('aria-label') ?? '';
      r.state = st; r.btn.dataset.auto = st; r.tag.textContent = st ? TXT[st][0] : '';
      r.btn.setAttribute('aria-label', st ? `${r.base} · ${TXT[st][1]}` : r.base);
    });
  }

  /** head-and-shoulders of the body that is on the field, from the front, into the 128 px canvas of the name panel */
  private portrait(w: World, stage: Stage) {
    const { renderer, scene } = stage, cv = this.face?.querySelector('canvas'), g = cv?.getContext('2d');
    if (!cv || !g) return;
    stage.uncull?.(); // the shot looks back at the hero: what the play camera left out behind it must be there (as before)
    const p = w.player as unknown as { x: number; z: number; fx?: number; fz?: number }, fx = p.fx ?? 0, fz = p.fz ?? 1, S = cv.width || 128; // HUD-02 draws a bigger face (192)
    const cam = new PerspectiveCamera(24, 1, 0.1, 40);
    cam.position.set(p.x + fx * 2.3 + fz * 0.5, 1.55, p.z + fz * 2.3 - fx * 0.5); cam.lookAt(p.x, 1.22, p.z);
    const rt = new WebGLRenderTarget(S, S), buf = new Uint8Array(S * S * 4), prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf); renderer.setRenderTarget(prev); rt.dispose();
    const img = g.createImageData(S, S), lut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, 1 / 2.2)); // the target holds linear colour
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const s = ((S - 1 - y) * S + x) * 4, d = (y * S + x) * 4;
      img.data[d] = lut[buf[s]]; img.data[d + 1] = lut[buf[s + 1]]; img.data[d + 2] = lut[buf[s + 2]]; img.data[d + 3] = 255;
    }
    g.putImageData(img, 0, 0); this.face?.classList.add('shot');
  }
}
