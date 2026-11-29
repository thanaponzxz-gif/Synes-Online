// Touch + keyboard input → quantized TickInput once per sim tick. Engine-agnostic.
import { BTN, quantize, type TickInput, type AutoCmd } from '../shared/sim/input.ts';

// 'ult' is pressed only by the ninja-roam-1 playtest entry (src/seyrin/ninjaQa.ts); the Wayfarer rulesets ignore BTN.ULT
type BtnName = 'attack' | 'dodge' | 'skill' | 'skill2' | 'skill3' | 'potion' | 'retry' | 'ult';
const BIT: Record<BtnName, number> = { attack: BTN.ATTACK, dodge: BTN.DODGE, skill: BTN.SKILL, skill2: BTN.SKILL2, skill3: BTN.SKILL3, potion: BTN.POTION, retry: BTN.RETRY, ult: BTN.ULT };

const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];

export class Input {
  private pending: Record<BtnName, number> = { attack: 0, dodge: 0, skill: 0, skill2: 0, skill3: 0, potion: 0, retry: 0, ult: 0 };
  private held: Record<BtnName, boolean> = { attack: false, dodge: false, skill: false, skill2: false, skill3: false, potion: false, retry: false, ult: false };
  private lastBits = 0;
  private stickId: number | null = null; private ox = 0; private oy = 0;
  sx = 0; sy = 0; // stick vector, screen space (y down)
  private keys = new Set<string>();
  bot: (() => TickInput) | null = null;
  /** Auto settings change waiting for the next sim tick. It rides on the TickInput of that tick, so it is logged like any other input. */
  autoPending: AutoCmd | null = null;
  enabled = true;
  usedStick = false; usedAttack = false; usedDodge = false;
  // DES-012 (read by src/ui/stickCue.ts; nothing here changes what a pointer trace samples to)
  /** true = this pointerdown may not start the stick (AUTO group, non-primary mouse button). null on the pages that keep the DES-002 stick. */
  stickBlock: ((e: PointerEvent) => boolean) | null = null;
  /** last drag offset from the stick origin (already clamped to stickR), and the input radius it was clamped to */
  stickDx = 0; stickDy = 0; stickR = 0;
  /** how the last stick hold ended: false = the finger lifted, true = it was cut (cancel, lost capture, blur, pause, releaseAll) */
  stickEndCut = false;
  /** what last asked to move: a touch drag, a mouse drag, or the keyboard ('' = nothing yet) */
  lastDevice: '' | 'touch' | 'mouse' | 'key' = '';
  get stickHeld() { return this.stickId !== null; }
  get stickOx() { return this.ox; } get stickOy() { return this.oy; }
  /** 0..1 size of the player's own move input right now (stick or keys; a bot does not count) */
  manualMove() { if (this.bot || !this.enabled) return 0; return this.moveKeys() ? 1 : Math.hypot(this.sx, this.sy); }
  private moveKeys() { for (const k of MOVE_KEYS) if (this.keys.has(k)) return true; return false; }

  private zone: HTMLElement; private base: HTMLElement; private knob: HTMLElement;
  constructor(zone: HTMLElement, base: HTMLElement, knob: HTMLElement) {
    this.zone = zone; this.base = base; this.knob = knob;
    let radius = 58;
    zone.addEventListener('pointerdown', (e) => {
      if (this.stickId !== null) return;
      if (this.stickBlock?.(e)) return;
      this.lastDevice = e.pointerType === 'mouse' ? 'mouse' : 'touch'; this.stickDx = this.stickDy = 0;
      this.stickId = e.pointerId; zone.setPointerCapture(e.pointerId);
      radius = base.clientWidth * (58 / 124);
      this.ox = e.clientX; this.oy = e.clientY; this.stickR = radius;
      base.style.left = `${e.clientX}px`; base.style.top = `${e.clientY}px`; base.classList.add('on');
      knob.style.transform = 'translate(-50%,-50%)';
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.stickId) return;
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy;
      const l = Math.hypot(dx, dy);
      if (l > radius) { // drag the base along (floating stick)
        this.ox += (dx / l) * (l - radius); this.oy += (dy / l) * (l - radius); dx = (dx / l) * radius; dy = (dy / l) * radius;
        base.style.left = `${this.ox}px`; base.style.top = `${this.oy}px`;
      }
      this.stickDx = dx; this.stickDy = dy; this.stickR = radius;
      const dead = 8; const m = Math.max(0, Math.hypot(dx, dy) - dead) / (radius - dead);
      const n = Math.hypot(dx, dy) || 1;
      this.sx = (dx / n) * m; this.sy = (dy / n) * m;
      if (m > 0.3) this.usedStick = true;
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    });
    const end = (e: PointerEvent) => { if (e.pointerId !== this.stickId) return; this.stickEndCut = e.type !== 'pointerup'; this.stickId = null; this.sx = this.sy = 0; this.resetStick(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
    addEventListener('keydown', (e) => {
      if (e.repeat) return; this.keys.add(e.code); if (MOVE_KEYS.includes(e.code)) this.lastDevice = 'key';
      const map: Record<string, BtnName> = { KeyJ: 'attack', KeyZ: 'attack', KeyK: 'dodge', KeyX: 'dodge', Space: 'dodge', KeyL: 'skill', KeyC: 'skill', Digit1: 'skill', Digit2: 'skill2', Digit3: 'skill3', KeyQ: 'potion', KeyH: 'potion', KeyR: 'retry', Enter: 'retry' };
      const b = map[e.code]; if (b) { this.press(b); e.preventDefault(); }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.releaseAll(); });
  }

  bindButton(el: HTMLElement, name: BtnName, holdRepeat = false) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.press(name); if (holdRepeat) this.held[name] = true; el.classList.add('down'); });
    const up = () => { this.held[name] = false; el.classList.remove('down'); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  }
  queueAuto(c: AutoCmd) { this.autoPending = c; }
  press(name: BtnName) { this.pending[name] = Math.min(2, this.pending[name] + 1); if (name === 'attack') this.usedAttack = true; if (name === 'dodge') this.usedDodge = true; }
  releaseAll() { for (const k of Object.keys(this.held) as BtnName[]) this.held[k] = false; this.stickEndCut = true; this.stickId = null; this.sx = this.sy = 0; this.resetStick(); }

  private resetStick() {
    this.base.classList.remove('on');
    this.base.style.removeProperty('left');
    this.base.style.removeProperty('top');
    this.knob.style.removeProperty('transform');
  }

  /** One quantized input per sim tick. Every tap yields a rising edge (0→1) the sim can see. */
  sample(): TickInput {
    const inp = this.sampleManual();
    if (this.autoPending) { inp.auto = this.autoPending; this.autoPending = null; }
    return inp;
  }
  private sampleManual(): TickInput {
    if (this.bot) return { ...this.bot() };
    if (!this.enabled) { this.lastBits = 0; return quantize(0, 0, 0); }
    let bits = 0;
    for (const k of Object.keys(BIT) as BtnName[]) {
      const bit = BIT[k];
      if (this.lastBits & bit) continue; // force release this tick so the next press is an edge
      if (this.pending[k] > 0) { bits |= bit; this.pending[k]--; }
      else if (this.held[k]) bits |= bit;
    }
    this.lastBits = bits;
    let x = this.sx, y = this.sy;
    const kx = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    const ky = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { const l = Math.hypot(kx, ky); x = kx / l; y = ky / l; this.usedStick = true; }
    // camera looks toward −Z with no yaw, so screen-down maps to +Z
    return quantize(x, y, bits);
  }
}
