// DES-012 (owner picked A, 2026-11-29): the stick shows nothing at rest. While a finger drags, a plain 96·S ring with a 32·S knob is drawn
// at the touch; it hides at once over a warning / an actor / the boss / a pillar, and the short move hint replaces the scroll hint.
// Picture only: the stick's input radius, dead zone and floating base stay in src/input.ts (#stick-base is kept, invisible, as its ruler),
// so a pointer trace samples to the same TickInput as before. Used on the ninja-roam-1 / Seyrin review page only (body.stick2).
import type { World } from '../../shared/sim/world.ts';
import type { Input } from '../input.ts';
import type { ButtonFade } from './buttonFade.ts';

type Rect = { l: number; t: number; r: number; b: number };
type ActorRect = (id: number, out: Rect) => 0 | 1 | 2;
const clamp = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(hi, x));
const FADE_OUT_MS = 120;
const TEXT = {
  touch: ['แตะค้างแล้วลากบริเวณซ้ายเพื่อเดิน', 'ปล่อยนิ้วเพื่อหยุด'],
  key: ['เดินด้วย WASD หรือปุ่มลูกศร', 'หรือกดเมาส์ค้างแล้วลากฝั่งซ้าย'],
};

export class StickCue {
  private cue: HTMLElement; private knob: HTMLElement; private hint: HTMLElement; private autoBar: HTMLElement | null;
  private probe: HTMLElement;
  private S = 1; private il = 0; private it = 0; private ir = 0; private ib = 0; private W = 0; private H = 0; private geoDirty = true;
  private wasHeld = false; private mode: 'off' | 'in' | 'out' = 'off'; private outAt = 0;
  private lx = NaN; private ly = NaN; private lkx = NaN; private lky = NaN;
  private a: Rect = { l: 0, t: 0, r: 0, b: 0 };
  // move hint (§4)
  private learned = false; private shows = 0; private showing = false; private suspended = false;
  private visMs = 0; private ctlMs = 0; private holdMs = 0; private safeMs = 0; private hr: Rect | null = null;

  private input: Input; private fade: ButtonFade; private actorRect: ActorRect;
  constructor(input: Input, fade: ButtonFade, actorRect: ActorRect) {
    this.input = input; this.fade = fade; this.actorRect = actorRect;
    const $ = (s: string) => document.querySelector(s) as HTMLElement;
    this.cue = $('#stick-cue'); this.knob = this.cue.firstElementChild as HTMLElement; this.hint = $('#move-hint'); this.autoBar = $('#auto-bar');
    this.probe = document.createElement('div');
    this.probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(this.probe);
    $('#stick-zone').setAttribute('aria-label', 'พื้นที่ลากเพื่อเดิน');
    const how = $('#howto-move');
    if (how) how.innerHTML = `🕹 <b>เดิน</b>: ${TEXT.touch[0]} ${TEXT.touch[1]} (คีย์บอร์ด: ${TEXT.key[0].replace('เดินด้วย ', '')} ${TEXT.key[1]})`;
    // §3.2: the AUTO group (buttons and the gaps between them) and a non-primary mouse button never start the stick
    input.stickBlock = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return true;
      const b = this.autoBar?.getBoundingClientRect();
      return !!b && b.width > 0 && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
    };
    // §2: a turned / resized screen cuts the walk; the next touch starts a new one
    const cut = () => { this.geoDirty = true; if (this.input.stickHeld) this.input.releaseAll(); this.hr = null; };
    addEventListener('resize', cut); addEventListener('orientationchange', cut);
  }

  private geo() {
    this.geoDirty = false;
    const cs = getComputedStyle(this.probe);
    this.it = parseFloat(cs.paddingTop) || 0; this.ir = parseFloat(cs.paddingRight) || 0; this.ib = parseFloat(cs.paddingBottom) || 0; this.il = parseFloat(cs.paddingLeft) || 0;
    this.W = innerWidth; this.H = innerHeight;
    this.S = clamp(0.85, Math.min((this.W - this.il - this.ir) / 844, (this.H - this.it - this.ib) / 390), 1.25);
    document.body.style.setProperty('--S12', this.S.toFixed(4));
  }

  private set(mode: 'off' | 'in' | 'out') {
    if (mode === this.mode) return;
    this.mode = mode;
    this.cue.className = mode === 'off' ? '' : mode === 'in' ? 'on in' : 'on out';
    if (mode === 'out') this.outAt = performance.now();
  }

  /** Call once per frame after the scene was rendered (the projections must be this frame's). `playing` = the run is live and not paused. */
  update(w: World | null, playing: boolean, dt: number) {
    if (this.geoDirty) this.geo();
    const inp = this.input, live = playing && !!w && w.player.alive && !w.finished;
    if (inp.stickHeld && !live) inp.releaseAll(); // §2: defeat / end of run / pause: cut, a new touch is needed
    this.stick(live ? w : null);
    this.moveHint(live ? w : null, dt * 1000);
  }

  private stick(w: World | null) {
    const inp = this.input;
    if (!inp.stickHeld || !w) {
      if (this.wasHeld) { this.wasHeld = false; this.set(inp.stickEndCut || this.mode !== 'in' ? 'off' : 'out'); }
      else if (this.mode === 'out' && performance.now() - this.outAt >= FADE_OUT_MS) this.set('off');
      return;
    }
    this.wasHeld = true;
    const S = this.S, rad = 48 * S, m = 8 * S, ws = this.W - this.il - this.ir, hs = this.H - this.it - this.ib;
    const xLo = this.il + m + rad, xHi = this.il + 0.46 * ws - m - rad, yLo = this.it + 0.22 * hs + m + rad;
    const bar = this.autoBar?.getBoundingClientRect();
    const yHi = (bar && bar.width > 0 ? bar.top : this.H - this.ib) - m - rad;
    if (xHi < xLo || yHi < yLo) { this.set('off'); return; } // no room for the picture: input still works
    const cx = clamp(xLo, inp.stickOx, xHi), cy = clamp(yLo, inp.stickOy, yHi); // the picture only; the input origin stays at the touch
    if (this.hidden(w, cx, cy, rad + 4 * S)) { this.set('off'); return; }
    if (cx !== this.lx || cy !== this.ly) { this.lx = cx; this.ly = cy; this.cue.style.transform = `translate(${cx.toFixed(1)}px,${cy.toFixed(1)}px)`; }
    const k = inp.stickR > 0 ? (28 * S) / inp.stickR : 0, kx = inp.stickDx * k, ky = inp.stickDy * k; // |d| <= stickR, so the knob travels <= 28·S
    if (kx !== this.lkx || ky !== this.lky) { this.lkx = kx; this.lky = ky; this.knob.style.transform = `translate(calc(-50% + ${kx.toFixed(1)}px),calc(-50% + ${ky.toFixed(1)}px))`; }
    this.set('in');
  }

  /** §3.3: warnings, actors and big blockers come first */
  private hidden(w: World, cx: number, cy: number, rad: number) {
    const a = this.a, l = cx - rad, r = cx + rad, t = cy - rad, b = cy + rad;
    for (const x of w.actors) if (this.actorRect(x.id, a) === 0 && a.l <= r && a.r >= l && a.t <= b && a.b >= t) return true;
    return this.fade.covers(w, cx, cy, rad);
  }

  private hintOff(now: boolean) { this.showing = false; this.suspended = false; this.ctlMs = 0; this.hint.className = now ? 'cut' : ''; }
  private hintOn() {
    const dev = this.input.lastDevice || (matchMedia('(pointer: coarse)').matches ? 'touch' : 'key');
    const txt = dev === 'touch' ? TEXT.touch : TEXT.key;
    (this.hint.children[0] as HTMLElement).textContent = txt[0]; (this.hint.children[1] as HTMLElement).textContent = txt[1];
    // below the HP / name block, and below the boss bar when that reaches into the same columns
    const S = this.S, x0 = this.il + 12 * S, x1 = x0 + Math.min(272 * S, 0.46 * (this.W - this.il - this.ir) - 24 * S);
    let y = 0;
    for (const s of ['#top-left', '#boss.show']) {
      const b = document.querySelector(s)?.getBoundingClientRect();
      if (b && b.width > 0 && b.left < x1 && b.right > x0) y = Math.max(y, b.bottom);
    }
    this.hint.style.top = `${(y + 8 * S).toFixed(1)}px`;
    this.hint.className = 'show'; this.showing = true; this.suspended = false; this.visMs = 0; this.safeMs = 0; this.shows++; this.hr = null;
  }

  private moveHint(w: World | null, ms: number) {
    if (this.learned) return;
    if (!w) return; // paused / not in a run: no time passes for the hint
    if (this.input.manualMove() > 0.3) { this.holdMs += ms; if (this.holdMs >= 150) { this.learned = true; this.hintOff(false); return; } } else this.holdMs = 0;
    // another hint, a banner or a warning on screen: the move hint gives its place up at once
    const urgent = w.tele.length > 0 || !!document.querySelector('#hint.show, #banner.show');
    if (this.showing) {
      if (urgent) { this.hintOff(true); return; }
      if (!this.hr) { const b = this.hint.getBoundingClientRect(); this.hr = { l: b.left, t: b.top, r: b.right, b: b.bottom }; }
      const h = this.hr, a = this.a; let over = false;
      for (const x of w.actors) if (this.actorRect(x.id, a) === 0 && a.l <= h.r && a.r >= h.l && a.t <= h.b && a.b >= h.t) { over = true; break; }
      if (over) { if (!this.suspended) { this.suspended = true; this.hint.className = 'cut'; } this.safeMs = 0; return; } // hidden, its clock stops
      if (this.suspended) { this.safeMs += ms; if (this.safeMs >= 500) { this.suspended = false; this.hint.className = 'show'; } return; }
      this.visMs += ms;
      if (this.visMs >= (this.shows === 1 ? 6000 : 4000)) this.hintOff(false);
      return;
    }
    if (this.shows >= 2) return;
    this.ctlMs += ms;
    if (!urgent && this.ctlMs >= (this.shows === 0 ? 400 : 8000)) this.hintOn();
  }
}
