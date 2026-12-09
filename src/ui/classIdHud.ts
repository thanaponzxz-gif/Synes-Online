// DES-049 class identity (team A; owner approved 2026-12-07), round 1: the small read-out of the class state by the skill buttons,
// and the class tips (DES-049 §8). Only on a class-identity ruleset (?classid=1) with the knight or the ranger; nothing is made
// otherwise. Reads the sim (NinjaWorld.classState), never writes it.
//   knight  ตราปราการ: two hexagons on the slot 2 button (the button that spends them); they blink in the last second.
//   ranger  ตราเปลี่ยนมุม: a diamond on the slot 1 button (the button that sets it) and one over the marked enemy; both turn gold
//           while a basic arrow from where she stands now would get the bonus (>= 1.5 m from the last spot, 30 ticks since the last).
// Team A review 2026-12-08: the knight's count is also written as a number over button 2 ("ตรา n/2"), and a small chip at the top
// says which trial this is for every class (CLASS_TRIAL), with one more line when ?leader=1 is set too. In portrait the chip sits
// under the objective row, so it never covers the name plate.
// Colours: the palette only (DES-045 §6: H #C6FAF6, L #5CF2E6, G #FFC857); never the warning orange / red. Shape + colour, so it
// reads without sound and on Low. DOM only: no draw calls.
import type { World, SimEvent } from '../../shared/sim/world.ts';
import { HINTS } from './hud.ts';

interface ClassState { kit: 'knight' | 'ranger'; wards: number; wardMax: number; wardLeft: number; trailTarget: number; trailLeft: number; trailReady: boolean; trailX: number; trailZ: number; trailMinM: number }
type Project = (id: number, h: number, out: { x: number; y: number; vis: boolean }) => { x: number; y: number; vis: boolean };

/** DES-049 §8 with team A's exact lines (review 2026-12-08, row 8): at most three per class, each shown when what it is about is on
 *  the screen: the class tip, the shared pillar tip, the shared Auto tip. */
export const CLASS_TIPS = {
  knight: 'หลบเพอร์เฟกต์รับตรา แล้วใช้คมตราปราการช่วง ✦',
  ranger: 'ปักตราแล้วเปลี่ยนมุมอย่างน้อย 1.5 เมตร',
  pillar: 'ล่อบอสชนเสาเพื่อเปิดช่อง ✦',
  auto: 'อัตโนมัติช่วยตี คุณต้องหลบเอง',
} as const;
/** team A review 2026-12-08, row 7 and §4: the trial labels (the pick card and the HUD) */
export const CLASS_TRIAL = { kit: 'ทดลอง DES-049', old: 'ทดลอง — ชุดสกิลเดิม', noLeader: 'ชุดทดลองนี้ยังไม่รวมหัวหน้าฝูง' } as const;
/** DES-049 §4: the names on the buttons (slots 1-3, ult) */
export const CLASS_SKILL_NAMES = {
  knight: ['รวบแนว', 'คมตราปราการ', 'เขตยืนหยัด', 'ดาวค้ำแนว'],
  ranger: ['ศรตราทาง', 'ศรเจาะช่อง', 'ศรสานพื้น', 'ดาวตามรอย'],
} as const;

const CSS = `
.ci-pips{position:absolute;left:50%;top:-9px;transform:translateX(-50%);display:flex;gap:3px;pointer-events:none;z-index:3}
.ci-pips i{width:13px;height:13px;display:block;clip-path:polygon(25% 4%,75% 4%,100% 50%,75% 96%,25% 96%,0 50%);background:rgba(198,250,246,.22);transition:background .12s,transform .12s}
.ci-pips i.on{background:radial-gradient(circle at 50% 50%,#C6FAF6 0 42%,#5CF2E6 43% 70%,#FFC857 71%);transform:scale(1.18);filter:drop-shadow(0 0 3px #5CF2E6)}
.ci-pips.last i.on{animation:ci-blink .4s steps(2) infinite}
.ci-count{position:absolute;left:50%;top:-27px;transform:translateX(-50%);min-width:30px;padding:0 5px;height:16px;line-height:16px;border-radius:8px;font-size:11px;font-weight:700;text-align:center;white-space:nowrap;color:#C6FAF6;background:rgba(8,24,28,.82);border:1px solid rgba(92,242,230,.55);pointer-events:none;z-index:3}
.ci-count.on{color:#0b1d20;background:#5CF2E6;border-color:#C6FAF6}
.ci-tag{position:fixed;left:50%;top:max(3px,env(safe-area-inset-top));transform:translateX(-50%);padding:1px 8px;border-radius:9px;font-size:10px;line-height:14px;font-weight:700;white-space:nowrap;color:#C6FAF6;background:rgba(8,24,28,.72);border:1px solid rgba(92,242,230,.5);pointer-events:none;z-index:4}
@media (orientation:portrait){.ci-tag{top:calc(max(3px,env(safe-area-inset-top)) + 111px)}}
.ci-pick-tag{display:inline-block;padding:0 6px;border-radius:8px;font-weight:700;color:#0b1d20;background:#5CF2E6}
.ci-trail{position:absolute;left:50%;top:-10px;width:12px;height:12px;margin-left:-6px;transform:rotate(45deg);border:2px solid rgba(198,250,246,.3);box-sizing:border-box;pointer-events:none;z-index:3;transition:background .12s,border-color .12s}
.ci-trail.on{border-color:#5CF2E6;background:rgba(92,242,230,.35)}
.ci-trail.go{border-color:#FFC857;background:#FFC857;box-shadow:0 0 6px #FFC857}
.ci-trail.last{animation:ci-blink .4s steps(2) infinite}
.ci-mark{position:absolute;left:0;top:0;width:14px;height:14px;margin:-22px 0 0 -7px;border:2px solid #5CF2E6;box-sizing:border-box;background:rgba(92,242,230,.25);pointer-events:none;display:none;will-change:transform}
.ci-mark::after{content:'';position:absolute;inset:0;transform:rotate(45deg)}
.ci-mark.go{border-color:#FFC857;background:rgba(255,200,87,.55)}
@keyframes ci-blink{50%{opacity:.35}}
@media (prefers-reduced-motion: reduce){.ci-pips.last i.on,.ci-trail.last{animation:none;opacity:.6}}
`;

export class ClassIdHud {
  private pips: HTMLElement | null = null; private count: HTMLElement | null = null; private tag: HTMLElement | null = null; private noLeader: boolean; private trail: HTMLElement | null = null; private mark: HTMLElement | null = null;
  private kit: string | null = null; private taught = new Set<string>(); private tmp = { x: 0, y: 0, vis: false };
  private hint: (id: string) => void; private layer: HTMLElement;
  constructor(hint: (id: string) => void, layer: HTMLElement = document.body, noLeader = false) {
    this.hint = hint; this.layer = layer; this.noLeader = noLeader;
    HINTS.pillar = { ...HINTS.pillar, text: CLASS_TIPS.pillar }; // the pillar tip that exists already, with team A's exact line on a class trial
    HINTS.ciNoLeader = { icon: '!', text: CLASS_TRIAL.noLeader };
    HINTS.ciKnight = { icon: '⬡', text: CLASS_TIPS.knight };
    HINTS.ciRanger = { icon: '◆', text: CLASS_TIPS.ranger };
    HINTS.ciAuto = { icon: '↯', text: CLASS_TIPS.auto, low: true };
  }
  /** the trial label on the HUD (every class on a class-identity ruleset): which kit this run plays */
  private label(kit: 'knight' | 'ranger' | null) {
    if (!document.getElementById('ci-style')) { const st = document.createElement('style'); st.id = 'ci-style'; st.textContent = CSS; document.head.appendChild(st); }
    const g = (this.tag ??= document.createElement('div')); g.className = 'ci-tag'; g.id = 'ci-tag';
    g.textContent = (kit ? CLASS_TRIAL.kit : CLASS_TRIAL.old) + (this.noLeader ? ' · ' + CLASS_TRIAL.noLeader : '');
    if (!g.parentNode) (document.querySelector('#hud') ?? document.body).appendChild(g);
    if (this.noLeader) this.teach('ciNoLeader');
  }
  private build(kit: 'knight' | 'ranger') {
    this.kit = kit;
    const btn = (id: string) => document.querySelector(id) as HTMLElement | null;
    if (kit === 'knight') {
      const p = (this.pips = document.createElement('span')); p.className = 'ci-pips'; p.setAttribute('aria-hidden', 'true'); p.innerHTML = '<i></i><i></i>';
      btn('#btn-skill2')?.appendChild(p);
      const c = (this.count = document.createElement('span')); c.className = 'ci-count'; c.id = 'ci-count'; c.textContent = 'ตรา 0/2'; // the number, not only the shapes (team A review 2026-12-08)
      btn('#btn-skill2')?.appendChild(c);
    } else {
      const t = (this.trail = document.createElement('span')); t.className = 'ci-trail'; t.setAttribute('aria-hidden', 'true');
      btn('#btn-skill')?.appendChild(t);
      const m = (this.mark = document.createElement('div')); m.className = 'ci-mark'; m.setAttribute('aria-hidden', 'true');
      this.layer.appendChild(m);
    }
    const names = CLASS_SKILL_NAMES[kit];
    ['#btn-skill', '#btn-skill2', '#btn-skill3'].forEach((id, i) => btn(id)?.setAttribute('aria-label', `สกิล ${i + 1} ${names[i]}`));
    btn('#btn-ult')?.setAttribute('aria-label', `อัลติ ${names[3]}`);
  }
  private labelled: World | null = null;
  private teach(id: string) { if (this.taught.has(id)) return; this.taught.add(id); this.hint(id); }

  update(w: World, project: Project) {
    const s = (w as unknown as { classState?: () => ClassState | null }).classState?.() ?? null;
    if (this.labelled !== w) { this.labelled = w; this.label(s?.kit ?? null); }
    if (!s) return;
    if (this.kit !== s.kit) this.build(s.kit);
    if (w.auto.s.enabled && w.bossStarted) this.teach('ciAuto');
    if (this.pips) {
      const c = this.pips.children;
      for (let i = 0; i < c.length; i++) c[i].classList.toggle('on', i < s.wards);
      this.pips.classList.toggle('last', s.wards > 0 && s.wardLeft <= 30);
      if (this.count) { const txt = `ตรา ${s.wards}/${s.wardMax}`; if (this.count.textContent !== txt) this.count.textContent = txt; this.count.classList.toggle('on', s.wards > 0); }
      if (w.tele.length > 0) this.teach('ciKnight'); // the thing to dodge is on the screen
    }
    if (this.trail && this.mark) {
      const on = s.trailTarget !== 0, p = w.player, dx = p.x - s.trailX, dz = p.z - s.trailZ;
      const go = on && s.trailReady && dx * dx + dz * dz >= s.trailMinM * s.trailMinM;
      this.trail.classList.toggle('on', on); this.trail.classList.toggle('go', go); this.trail.classList.toggle('last', on && s.trailLeft <= 30);
      let vis = false;
      if (on) { project(s.trailTarget, 1.9, this.tmp); vis = this.tmp.vis; if (vis) this.mark.style.transform = `translate(${Math.round(this.tmp.x)}px, ${Math.round(this.tmp.y)}px) rotate(45deg)`; }
      this.mark.style.display = vis ? 'block' : 'none';
      this.mark.classList.toggle('go', go);
    }
  }
  onEvents(evts: SimEvent[]) {
    for (const e of evts) {
      if (e.t === 'class-ward' && e.reason === 'gain') this.teach('ciKnight');
      else if (e.t === 'class-trail' && e.reason === 'set') this.teach('ciRanger');
    }
  }
}
