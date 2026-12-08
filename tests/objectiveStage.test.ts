// DES-047 r4 §3 (team A 2026-12-09): the centre stage plaque is off during play; the stage name is the first line of the expanded
// objective box only (collapsed keeps the progress line). Team B detail: a tap on the shown box expands / folds it.
import { describe, it, expect, beforeAll } from 'vitest';
import { installFakeDom, FakeElement } from './fakeDom.ts';
import type { World } from '../shared/sim/world.ts';
import { ObjectiveBox } from '../src/ui/objective.ts';

class Box extends FakeElement {
  on: Record<string, (e: unknown) => void> = {}; attrs: Record<string, string> = {};
  offsetWidth = 272; offsetTop = 84; offsetHeight = 36;
  override addEventListener(t?: string, f?: (e: unknown) => void) { if (t && f) this.on[t] = f; }
  override setAttribute(k?: string, v?: string) { if (k) this.attrs[k] = v ?? ''; }
  replaceChildren(...c: FakeElement[]) { for (const x of [...this.children]) x.remove(); this.textContent = ''; for (const x of c) this.appendChild(x); }
  tap() { let stopped = false; this.on.pointerdown?.({ preventDefault() {}, stopPropagation() { stopped = true; } }); return stopped; }
}
const LONG = 'ทุ่งน้ำค้างแสงแห่งลูเมนที่ยาวมากจนต้องขึ้นบรรทัดใหม่ในกล่อง';
const world = (name = LONG) => ({
  objective: () => ({ id: 'hunt', n: 2, of: 30 }), level: { nameTh: name },
  player: { x: 0, z: 0, r: 0.5 }, actors: [], tele: [],
}) as unknown as World;

describe('DES-047 r4 §3 stage name in the expanded objective box', () => {
  beforeAll(() => installFakeDom());
  const make = () => { const el = new Box(); const box = new ObjectiveBox(el as unknown as HTMLElement, (_x, _y, _z, out) => { out.vis = false; }); return { el, box }; };
  it('collapsed: the progress line only (no stage name)', () => {
    const { el, box } = make();
    box.update(world());
    expect(el.textContent).toBe('ล้มมอน 2/30 (อีก 28)'); expect(el.children.length).toBe(0);
    expect(el.classList.contains('show')).toBe(true); expect(el.classList.contains('open')).toBe(false);
  });
  it('a tap on the shown box expands it: the stage name (whole, wrapping in the box) first, then the progress; a second tap folds it', () => {
    const { el, box } = make();
    box.update(world());
    expect(el.tap()).toBe(true); // the touch stays with the box (no stick under it)
    box.update(world());
    expect(el.classList.contains('open')).toBe(true); expect(el.attrs['aria-expanded']).toBe('true');
    expect(el.children.map((c) => [c.className, c.textContent])).toEqual([['obj-stage', LONG], ['obj-goal', 'ล้มมอน 2/30 (อีก 28)']]);
    el.tap(); box.update(world());
    expect(el.classList.contains('open')).toBe(false); expect(el.textContent).toBe('ล้มมอน 2/30 (อีก 28)'); // (a real DOM drops the spans with it)
  });
  it('a hidden box takes no tap (nothing invisible over the stick)', () => {
    const { el, box } = make();
    box.update(world()); box.hide();
    expect(el.tap()).toBe(false); expect(box.expanded).toBe(false);
  });
});
