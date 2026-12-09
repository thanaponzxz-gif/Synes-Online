// DOM HUD: bars, buttons, hints, damage numbers, menus, results. Thai-first copy.
import type { World, SimEvent, DefeatCause } from '../../shared/sim/world.ts';
import { PLAYER, ENEMIES, SKILLS, ULT, TICK } from '../../shared/data/tuning.ts';
import { rankFor, RANK_RULES } from '../../shared/rules/reward.ts';
import { dodgeCdSeconds } from '../../shared/sim/variant.ts';
import { Floaters, type FloatHost } from './floaters.ts';
import type { Rect } from './floatCore.ts';
import type { Tier } from '../render/quality.ts';
import { BRUSH_ICONS, decorateCard, resultPortraitUrl, slotIcon } from './brushCard.ts';

/** Hint copy. `when` = only show while the thing it talks about is on screen (round-1 playtest: hints arrived before/after the event). */
/** `low`: secondary tip; it never takes the slot from another ready hint, and any ready hint may replace it once it has been read for 1.5 s. */
export const HINTS: Record<string, { icon: string; text: string; when?: (w: World) => boolean; urgent?: boolean; low?: boolean }> = {
  move: { icon: '🕹', text: 'ลากนิ้วที่ครึ่งจอซ้ายเพื่อเดิน เดินตามทางไปยังคริสตัลข้างหน้า' },
  attack: { icon: '⚔', text: 'แตะ ⚔ เพื่อฟัน แตะต่อเนื่องเพื่อคอมโบ 3 จังหวะ', when: (w) => w.actors.some((e) => e.kind !== 'player' && e.alive && e.active) },
  dodge: { icon: '↯', text: 'วงสีส้มคือจุดที่จะโดนโจมตี เดินออกนอกวง หรือกด ↯ พุ่งหลบ', when: (w) => w.tele.some((t) => t.area && t.t > 0.35), urgent: true },
  perfectTeach: { icon: '✨', text: 'เคล็ดลับ: กด ↯ ตอนวงใกล้เต็ม ถ้าพุ่งผ่านการโจมตีพอดีจะได้ PERFECT ตีแรงขึ้น ×1.5' },
  counter: { icon: '✦', text: 'ศัตรูที่มีดาว ✦ หมุนบนหัวกำลังเสียหลัก ตีสวนตอนนี้!', when: (w) => w.actors.some((e) => e.kind !== 'player' && e.alive && (e.state === 'recover' || e.state === 'stunned')) },
  skill: { icon: '✧', text: 'ศัตรูหลายตัว! ✧ ระฆังสะท้อนตีรอบตัวและขัดจังหวะท่าที่กำลังชาร์จ', when: (w) => w.actors.filter((e) => e.kind !== 'player' && e.alive && e.active).length >= 2 },
  line: { icon: '➤', text: 'แถบยาวคือแนวพุ่งชน ก้าวออกด้านข้าง อย่าถอยหลังตามแถบ', when: (w) => w.tele.some((t) => t.shape === 'line' && t.t > 0.3), urgent: true },
  perfect: { icon: '✨', text: 'หลบเพอร์เฟกต์! ตีครั้งถัดไปแรงขึ้น ×1.5 และคูลดาวน์สกิลลดลง' },
  spring: { icon: '💧', text: 'เข้าใกล้บ่อเติมยาเพื่อเติมขวดยา ถ้าแพ้ที่บอส จะกลับมาเริ่มที่นี่' }, // team A 2026-12-08: "บ่อเติมยา" (was บ่อแสง),
  pillar: { icon: '💎', text: 'ยืนหน้าเสาคริสตัลเพื่อล่อบอสพุ่งชน แล้วก้าวหลบด้านข้าง บอสจะมึนนาน', when: (w) => w.boss.state !== 'intro' },
  phase2: { icon: '⚠', text: 'บอสโกรธแล้ว! เสางอกใหม่ ท่าเร็วขึ้น และมีฝนผลึก ให้เดินตลอด', urgent: true },
  pillarP2: { icon: '💎', text: 'หลังฝนผลึก บอสจะพุ่งชนทุกครั้ง รีบไปยืนหน้าเสาแล้วหลบด้านข้าง!', urgent: true },
  /** DES-023 S6 (Hymar, stage 2 frost): the ice prison */
  prison: { icon: '🧊', text: 'คุกน้ำแข็ง! วิ่งออกทางช่องที่เรืองแสงฟ้าก่อนวงแดงข้างในระเบิด เศษกำแพงใช้บังหอกได้', when: (w) => w.tele.some((t) => t.atk.id === 'ice_prison'), urgent: true },
  /** DES-006 Q32: first time an action button fades over a warning (queued by Hud, shown while a button is still faded) */
  fadedButtons: { icon: '👆', text: 'ปุ่มจางลงเพื่อให้เห็นวงเตือนข้างใต้ แต่ยังกดได้ตามปกติ', when: () => !!document.querySelector('.act.seethru'), low: true },
};
/** the world height an enemy's small HP bar is drawn at, or null for an actor without one (the hero; the boss has the top bar).
 *  DES-047 r4 §1 reserves the bar's box from this height for every such actor, before its first hit (main.ts anchor host). */
export const hpBarHeight = (kind: string): number | null => (kind === 'player' || kind === 'prismback' ? null : kind === 'puffcap' ? 1.35 : 1.25);
const HINT_SECS = 4.5, HINT_GAP = 0.5;
/** DES-006 Q29: one "หลบเร็วไป" per dodge, and at most one per 30 sim ticks */
const EARLY_GAP_TICKS = 30;
const POTION_SVG = (full: boolean) => `<svg viewBox="0 0 12 16" width="12" height="16" aria-hidden="true"><rect x="4" y="0.5" width="4" height="3" rx="0.6" fill="#e9dcc4"/><path d="M4 3.5h4v2l2.6 3.2a4.6 4.6 0 1 1-9.2 0L4 5.5z" fill="${full ? '#6ee07a' : 'rgba(255,255,255,0.12)'}" stroke="#fff" stroke-width="0.9"/></svg>`;

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class Hud {
  private hp = $('#hp-fill'); private hpText = $('#hp-text'); private potions = $('#potions');
  private boss = $('#boss'); private bossFill = $('#boss-fill'); private bossName = $('#boss-name');
  private timer = $('#timer'); private hint = $('#hint'); private hintTimer = 0; private hintGap = 0; private hintQueue: string[] = []; private hintCur = ''; private hintShown = 0;
  private lastPotions = -1; private taughtPerfect = false; private taughtFade = false;
  private w: World | null = null; private earlyAt = { w: null as World | null, tick: 0 };
  private actBtns = [...document.querySelectorAll<HTMLElement>('.act')];
  private skillBtns = [$('#btn-skill'), $('#btn-skill2'), $('#btn-skill3')]; private skillNums = this.skillBtns.map((b) => b.querySelector('.cdnum') as HTMLElement); private skillShown = [-1, -1, -1];
  /** accessible names come from the data (Thai names), not hard-coded English */
  private _aria = (() => { this.skillBtns.forEach((b, i) => b.setAttribute('aria-label', `สกิล ${i + 1} ${SKILLS[i].nameTh}`)); $('#btn-ult').setAttribute('aria-label', `อัลติ ${ULT.nameTh} (ล็อก)`); })();
  private get skillBtn() { return this.skillBtns[0]; }
  private dodgeBtn = $('#btn-dodge'); private potionBtn = $('#btn-potion');
  private layer = $('#floaters'); private vignette = $('#vignette'); private banner = $('#banner');
  private bars = new Map<number, HTMLElement>();
  /** DES-008: enemy HP bar rects this frame (numbers keep 4·S px away from them) */
  private barRects: Rect[] = [];
  /** DES-008 damage numbers (pooled, placed around warnings / bodies / HUD) */
  readonly floaters = new Floaters(this.layer, { debug: new URLSearchParams(location.search).has('floatdebug') });
  private tmp = { x: 0, y: 0, vis: false };
  netChip = $('#net-chip');

  constructor() {
    this.bossName.textContent = ENEMIES.prismback.nameTh;
    // DES-006 Q30: feedback on the button when a skill that is not ready is pressed (touch and the 1/2/3, L/C keys). UI only: the press
    // still reaches the sim through Input exactly as before, and the sim starts nothing, so there is no swing/hit sound.
    this.skillBtns.forEach((b, i) => b.addEventListener('pointerdown', () => this.denyIfNotReady(i + 1 as 1 | 2 | 3)));
    addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const slot = ({ Digit1: 1, KeyL: 1, KeyC: 1, Digit2: 2, Digit3: 3 } as Record<string, 1 | 2 | 3>)[e.code];
      if (slot) this.denyIfNotReady(slot);
    });
  }

  /** Will a press now be refused on the next sim tick? Mirrors World.updatePlayer: cooldowns tick down before the check, dodge/cast timers after it. */
  private notReady(slot: 1 | 2 | 3) {
    const w = this.w; if (!w || !w.player.alive || w.finished) return false;
    const ps = w.ps, c = w.skillCooldown(slot);
    if (c.remaining > TICK + 1e-6) return true;
    return ps.dodgeT > 0 || ps.castT > 0 || (!!ps.cast && (ps.cast.slot === 1 || ps.cast.tick + 1 < ps.cast.endTick));
  }
  private denyIfNotReady(slot: 1 | 2 | 3) {
    if (!this.notReady(slot)) return;
    const el = this.skillBtns[slot - 1];
    el.classList.remove('denied'); void el.offsetWidth; el.classList.add('denied');
    clearTimeout((el as any)._deny); (el as any)._deny = setTimeout(() => el.classList.remove('denied'), 400);
  }

  setFloatHost(host: FloatHost, tier: Tier) { this.floaters.setHost(host); this.setFloatTier(tier); }
  /** DES-008 §5.2: the low tier uses the Low caps / lives; medium and high use Medium */
  setFloatTier(tier: Tier) { this.floaters.setQuality(tier === 'low' ? 'low' : 'medium'); }

  /** numbers: the damage-number frame step (DES-008 §14.3): alpha between ticks while playing (null = hold) and this frame's UI seconds */
  update(w: World, dt: number, project: (id: number, h: number, out: { x: number; y: number; vis: boolean }) => typeof this.tmp, numbers: { alpha: number | null; dt: number }) {
    const p = w.player, ps = w.ps;
    this.w = w;
    if (!this.taughtFade && this.actBtns.some((b) => b.classList.contains('seethru'))) { this.taughtFade = true; this.queueHint('fadedButtons'); }
    this.hp.style.width = `${(p.hp / p.maxHp) * 100}%`;
    this.hp.classList.toggle('low', p.hp / p.maxHp < 0.3);
    this.hpText.textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;
    if (ps.potions !== this.lastPotions) { this.lastPotions = ps.potions; this.potions.innerHTML = Array.from({ length: PLAYER.potion.charges }, (_, i) => POTION_SVG(i < ps.potions)).join(''); this.potions.title = `ยาฟื้นพลัง ${ps.potions} ขวด`; }
    this.potionBtn.classList.toggle('empty', ps.potions <= 0);
    this.potionBtn.querySelector('.count')!.textContent = String(ps.potions);
    for (let i = 0; i < 3; i++) this.skillCd(w, i + 1 as 1 | 2 | 3);
    cd(this.dodgeBtn, Math.max(0, ps.dodgeCd) / dodgeCdSeconds(w.variant));
    this.skillBtn.classList.toggle('empowered', ps.empowered);
    $('#btn-attack').classList.toggle('empowered', ps.empowered);
    this.timer.textContent = fmt(w.tick / 30);
    const showBoss = w.bossStarted && w.boss.alive;
    this.boss.classList.toggle('show', showBoss);
    if (showBoss) {
      this.bossFill.style.width = `${(w.boss.hp / w.boss.maxHp) * 100}%`;
      this.boss.classList.toggle('stunned', w.boss.state === 'stunned');
      this.boss.classList.toggle('p2', w.phase === 2);
    }
    // enemy HP bars (only once engaged)
    this.barRects.length = 0;
    for (const e of w.actors) {
      if (e.kind === 'player' || e.kind === 'prismback') continue;
      let bar = this.bars.get(e.id);
      const show = e.alive && e.active && e.hp < e.maxHp;
      if (!show) { if (bar) bar.style.display = 'none'; continue; }
      if (!bar) { bar = document.createElement('div'); bar.className = 'ebar'; bar.innerHTML = '<i></i>'; this.layer.appendChild(bar); this.bars.set(e.id, bar); }
      project(e.id, hpBarHeight(e.kind) ?? 1.25, this.tmp);
      bar.style.display = this.tmp.vis ? 'block' : 'none';
      bar.style.transform = `translate(${this.tmp.x - 22}px, ${this.tmp.y}px)`;
      if (this.tmp.vis) this.barRects.push({ l: this.tmp.x - 22, t: this.tmp.y, r: this.tmp.x + 24, b: this.tmp.y + 8, id: e.id }); // 44x6 + 1 px border; id: whose bar (QA counters only)
      (bar.firstChild as HTMLElement).style.width = `${(e.hp / e.maxHp) * 100}%`;
    }
    this.tickHints(w, dt);
    this.floaters.frame(w, numbers.alpha, numbers.dt, this.barRects);
  }
  /** QA stepping: repaint the damage numbers for the stepped state (alpha 1 = its end, as the scene is drawn); null = hold */
  floatStep(w: World, alpha: number | null) { this.floaters.frame(w, alpha, 0, this.barRects); }

  onEvents(evts: SimEvent[], w: World, project: (id: number, h: number, out: { x: number; y: number; vis: boolean }) => typeof this.tmp) {
    void project;
    if (evts.some((e) => e.t === 'respawn')) this.floaters.clear(); // retry: no number survives into the new attempt
    // DES-008: damage numbers / status words for this tick, as one batch (§5.2); "หลบเร็วไป" keeps its HUD throttle (DES-006 Q29)
    this.floaters.take(w, evts, () => {
      if (this.earlyAt.w === w && w.tick - this.earlyAt.tick < EARLY_GAP_TICKS) return false;
      this.earlyAt.w = w; this.earlyAt.tick = w.tick; return true;
    });
    for (const e of evts) {
      // teach perfect dodge right after the first hit from a dodgeable area attack (the moment the lesson is relevant)
      if (e.t === 'hit' && !e.byPlayer && !this.taughtPerfect && w.stats.perfect === 0 && w.ps.cause && !['rush', 'charge'].includes(w.ps.cause.attackId)) { this.taughtPerfect = true; this.queueHint('perfectTeach'); }
      if (e.t === 'hint') this.queueHint(e.id);
      else if (e.t === 'hit') {
        if (e.byPlayer && e.counterApplied && e.amount > 0 && e.sourceActionId !== this.counterShown) { this.counterShown = e.sourceActionId ?? -1; this.showBanner('✦ เสียงสวน', 0.6); } // DES-032 stage 1
        if (!e.byPlayer) { this.vignette.classList.remove('flash'); void this.vignette.offsetWidth; this.vignette.classList.add('flash'); try { navigator.vibrate?.(35); } catch { /* not allowed */ } }
      }
      else if (e.t === 'stun' && e.long) this.showBanner(w.bossStunTh(), 2.6); // DES-032 stage 1: the stun's real length (78 ticks); DES-023 Hymar words its own
      else if (e.t === 'stun' && w.actors.find((a) => a.id === e.id)?.kind === 'prismback') this.showBanner('✦ ช่องสวน', 0.9); // 27 ticks // the "เสียหลัก" word comes from the floaters (DES-008 §2)
      else if (e.t === 'gate' && e.open && e.id === 'clearingExit') this.showBanner('ประตูคริสตัลเปิดแล้ว เดินต่อตามทางข้างหน้า', 2.5);
      else if (e.t === 'auto-off') this.showBanner(e.reason === 'boss' ? 'ออโต้ปิด: เขตบอส · ควบคุมเอง' : 'ออโต้ปิด: ล้มแล้ว · เปิดใหม่หลังคืนชีพ', 2.6);
      else if (e.t === 'checkpoint') this.showBanner('💧 บันทึกจุดเกิดใหม่แล้ว', 1.8);
      else if (e.t === 'boss-start') { this.bossName.textContent = w.bossNameTh(); this.showBanner(`⚔ ${w.bossNameTh()}`, 2.4, true); } // DES-023: stage 2 has its own boss
      else if (e.t === 'boss-phase') this.showBanner(w.bossPhaseTh(), 2, true);
      else if (e.t === 'boss-roar') { const u = w.bossUltTh(); if (u) this.showBanner(u, 2.6, true); } // DES-023 ult
    }
  }

  /** Cooldown ring + whole seconds for skill slot 1..3. Uses World.skillCooldown (sim lane) when present, else slot 1 falls back to ps.skillCd. */
  private skillCd(w: World, slot: 1 | 2 | 3) {
    const api = (w as unknown as SkillApi).skillCooldown;
    const c = api ? api.call(w, slot) : slot === 1 ? { remaining: w.ps.skillCd, total: PLAYER.skill.cooldown } : { remaining: 0, total: 1 };
    const rem = Math.max(0, c.remaining), sec = Math.ceil(rem - 1e-6);
    const el = this.skillBtns[slot - 1];
    cd(el, c.total > 0 ? rem / c.total : 0);
    const ch = (w as unknown as ChargeApi).skillCharges?.call(w, slot); // skill 1 needles (owner 2026-11-30): ready count badge
    if (ch && ch.max > 1) {
      let b = el.querySelector('.count') as HTMLElement | null;
      if (!b) { b = document.createElement('span'); b.className = 'count'; b.setAttribute('aria-hidden', 'true'); el.appendChild(b); }
      if (b.textContent !== String(ch.ready)) b.textContent = String(ch.ready);
    }
    if (this.skillShown[slot - 1] !== sec) { this.skillShown[slot - 1] = sec; this.skillNums[slot - 1].textContent = sec > 0 ? String(sec) : ''; }
  }
  private counterShown = -1;
  showBanner(text: string, secs: number, big = false) {
    this.banner.textContent = text; this.banner.className = big ? 'show big' : 'show';
    clearTimeout((this.banner as any)._t); (this.banner as any)._t = setTimeout(() => (this.banner.className = ''), secs * 1000);
  }
  queueHint(id: string) { if (!HINTS[id] || this.hintQueue.includes(id) || this.hintCur === id) return; this.hintQueue.push(id); }
  /** One hint at a time, short gap between them, and context hints wait until what they describe is visible. Urgent ones cut a hint that has been read for 1.5 s;
   *  a low (secondary) hint waits behind every other ready hint and is cut by any of them after 1.5 s. */
  private tickHints(w: World, dt: number) {
    if (this.hintTimer > 0) { this.hintTimer -= dt; this.hintShown += dt; if (this.hintTimer <= 0) { this.hint.classList.remove('show'); this.hintCur = ''; this.hintGap = HINT_GAP; } }
    else if (this.hintGap > 0) this.hintGap -= dt;
    const ready = (id: string) => !HINTS[id].when || HINTS[id].when!(w);
    if (this.hintCur && this.hintShown > 1.5) {
      const cur = HINTS[this.hintCur];
      const u = this.hintQueue.find((id) => (HINTS[id].urgent || (cur.low && !HINTS[id].low)) && ready(id));
      if (u && !HINTS[this.hintCur].urgent) { this.show(u); return; }
    }
    if (this.hintTimer > 0 || this.hintGap > 0) return;
    const next = this.hintQueue.find((id) => !HINTS[id].low && ready(id)) ?? this.hintQueue.find(ready);
    if (next) this.show(next);
  }
  private show(id: string) {
    this.hintQueue = this.hintQueue.filter((x) => x !== id);
    const h = HINTS[id];
    this.hint.innerHTML = `<b>${h.icon}</b><span>${h.text}</span>`; this.hint.classList.add('show');
    this.hintCur = id; this.hintShown = 0; this.hintTimer = id === 'move' ? 7 : HINT_SECS;
  }
  dismissHintIf(id: string) { if (this.hintCur === id) this.hintTimer = Math.min(this.hintTimer, 0.6); }

  /** `onCamp` (team A 2026-12-08 §1): the second plate "กลับแคมป์" (hidden without it); the first plate "ลองด่านนี้อีกครั้ง" = the retry */
  showDefeat(c: DefeatCause, atSpring: boolean, onRetry: () => void, onCamp?: () => void) {
    const el = $('#defeat');
    el.querySelector('.cause')!.innerHTML = `แพ้ให้ <b>${c.enemyTh}</b> ด้วยท่า <b>“${c.attackTh}”</b>`;
    el.querySelector('.tip')!.textContent = `เคล็ดลับ: ${c.tipTh}`;
    el.querySelector('.where')!.textContent = atSpring ? 'จะกลับไปเริ่มที่บ่อเติมยาหน้าลานบอส บอสจะฟื้นเต็ม' : 'จะกลับไปเริ่มที่จุดพักล่าสุด';
    el.classList.add('show');
    const btn = el.querySelector('.replay') as HTMLButtonElement;
    btn.onclick = () => { el.classList.remove('show'); onRetry(); };
    const camp = el.querySelector('.camp') as HTMLButtonElement | null;
    if (camp) { camp.hidden = !onCamp; camp.onclick = () => { el.classList.remove('show'); onCamp?.(); }; }
  }

  /** DES-036 par.C: the result card. `run` = the ninja sim's whole-run numbers (absent on the old ruleset); `names` = attack, 1, 2, 3, ult */
  /** `quit` (DES-037 par.B): the player ended the exploration before the boss fell: same card, no rank, the items come from the server */
  /** BRUSH HERO (owner mockup 12, 2026-12-05): the same numbers laid out as the mockup: class | time, four stat cells with icons, the
   *  damage per skill (largest first), the big crimson rank letter, the hero in ink wash (`classId` = the picked KayKit class). */
  showVictory(w: World, onReplay: () => void, more: { onCamp?: () => void; classTh?: string; classId?: string; names?: readonly string[]; offline?: boolean; quit?: boolean; warp?: { label: string; go: () => void } } = {}) {
    const s = w.summary();
    const run = (w as unknown as { run?: { start: number; end: number; ults: number; dmg: Record<string, number> } }).run;
    const rank = rankFor({ victory: true, seconds: s.seconds, damageTaken: s.damageTaken, deaths: s.deaths, perfect: s.perfect });
    const el = $('#victory'), card = el.querySelector('.card') as HTMLElement;
    decorateCard(card);
    el.querySelector('.rank')!.textContent = more.quit ? '–' : rank;
    el.querySelector('.rank')!.className = more.quit ? 'rank' : `rank r${rank}`;
    const h2 = el.querySelector('.vhead h2') as HTMLElement;
    h2.textContent = more.quit ? 'จบการสำรวจ' : `พิชิต${w.level?.nameTh || 'ทุ่งน้ำค้างแสง'}!`; // every stage words its own name
    h2.classList.toggle('long', h2.textContent.replace(/[ัิ-ฺ็-๎]/g, '').length > 16); // spacing letters only (Thai marks stack)
    (el.querySelector('.next') as HTMLElement | null)?.toggleAttribute('hidden', !!more.quit);
    const fig = el.querySelector('.vfig img') as HTMLImageElement | null;
    if (fig) { // the picked class's still (rendered from its in-game model); no pick (old ruleset) = no picture
      const src = more.classId ? resultPortraitUrl(more.classId, import.meta.env.BASE_URL) : '';
      card.classList.toggle('nofig', !src);
      if (src && fig.getAttribute('src') !== src) { fig.classList.remove('on'); fig.onload = () => fig.classList.add('on'); fig.src = src; }
    }
    const t0 = run && run.start >= 0 ? run.start : 0, t1 = run && run.end >= 0 ? run.end : w.tick, runSec = (t1 - t0 + 1) * TICK;
    const I = BRUSH_ICONS, cell = (ico: string, k: string, v: string | number) => `<div>${ico}<span>${k}</span><b>${v}</b></div>`;
    el.querySelector('.vmeta')!.innerHTML = `<span class="m">${I.hero}<span>${esc(more.classTh ?? '—')}</span></span><i class="sep" aria-hidden="true"></i><span class="m">${I.clock}<span>เวลา</span><b>${fmt(run ? runSec : s.seconds)}</b></span>`;
    el.querySelector('.stats')!.innerHTML = cell(I.skull, 'ตาย', s.deaths) + cell(I.burst, 'ใช้ท่าไม้ตาย', run ? run.ults : '—') + cell(I.shield, 'รับดาเมจ', s.damageTaken) + cell(I.run, 'หลบสมบูรณ์', s.perfect);
    if (run) {
      const kinds = ['attack', 'spin_slash', 'resonant_knot', 'chime_storm', 'lumen_loom'], names = more.names ?? ['ตีธรรมดา', 'สกิล 1', 'สกิล 2', 'สกิล 3', 'อัลติ'];
      const icons = [I.sword, slotIcon(1), slotIcon(2), slotIcon(3), I.ult];
      let total = 0; for (const k in run.dmg) total += run.dmg[k];
      const other = total - kinds.reduce((n, k) => n + (run.dmg[k] ?? 0), 0);
      const rows = kinds.map((k, i) => [icons[i], names[i] ?? k, run.dmg[k] ?? 0] as const).concat(other > 0 ? [[I.dot, 'อื่น ๆ', other] as const] : [])
        .filter((r) => r[2] > 0).sort((a, b) => b[2] - a[2]);
      const dps = (total * 30) / (t1 - t0 + 1);
      el.querySelector('.slots')!.innerHTML = `<div class="vtagrow"><span class="vtag">ดาเมจตามทักษะ</span><span class="vsum">รวม ${Math.round(total)} · DPS ${dps.toFixed(1)}</span></div>`
        + `<div class="vrows${rows.length > 3 ? ' two' : ''}">${rows.map(([ico, n, v]) => `<div class="vrow" title="${total > 0 ? Math.round((v / total) * 100) : 0}%">${ico}<span>${esc(n)}</span><b>${Math.round(v)}</b></div>`).join('') || '<div class="vrow"><span>ยังไม่มีดาเมจ</span></div>'}</div>`;
    } else el.querySelector('.slots')!.innerHTML = '';
    el.querySelector('.rankinfo')!.classList.toggle('quit', !!more.quit);
    el.querySelector('.rankinfo')!.innerHTML = more.quit ? '<div>ออกก่อนชนะบอส: ได้ของเฉพาะมอนที่กำจัดแล้ว ไม่มีของบอสและอันดับ</div>' : rankInfo(rank, s);
    el.querySelector('.reward')!.innerHTML = more.offline ? `<b>ผลฝึก · ไม่บันทึกอันดับหรือรางวัล</b><br><small>อันดับ ${rank} คำนวณตามสูตรเดิม แสดงให้ดูเท่านั้น</small>` : '<span class="pending">กำลังบันทึกผล…</span>';
    this.floaters.resultScreen(w); // DES-008 §14.7: no number of the run is painted over (or beside) its result screen
    el.classList.add('show');
    // owner 2026-12-07 + DES-050 §3: after a boss that leaves a warp, "เริ่มใหม่" becomes "ไปที่วาป" (it closes the card for the walk to the gate)
    const replay = el.querySelector('.replay') as HTMLButtonElement;
    replay.textContent = more.warp ? more.warp.label : 'เริ่มใหม่';
    replay.onclick = () => { el.classList.remove('show'); if (more.warp) more.warp.go(); else onReplay(); };
    const camp = el.querySelector('.camp') as HTMLButtonElement | null;
    if (camp) { camp.hidden = !more.onCamp; camp.onclick = () => { el.classList.remove('show'); more.onCamp?.(); }; }
  }
  setReward(html: string) { $('#victory .reward').innerHTML = html; }
}

function rankInfo(rank: string, s: { damageTaken: number; deaths: number; seconds: number }) {
  const R = RANK_RULES;
  const rules = `S: ไม่แพ้ · โดน ≤ ${R.S.damage} · ไม่เกิน ${fmt(R.S.seconds)} &nbsp;|&nbsp; A: ไม่แพ้ · โดน ≤ ${R.A.damage}`;
  let next = '';
  if (rank === 'A') next = `อีกนิดได้ S: โดนดาเมจให้ไม่เกิน ${R.S.damage}${s.seconds > R.S.seconds ? ` และจบใน ${fmt(R.S.seconds)}` : ''} (หลบเพอร์เฟกต์ช่วยได้มาก)`;
  else if (rank !== 'S') next = s.deaths > 0 ? 'ได้ A ถ้าชนะโดยไม่แพ้เลย' : `ได้ A ถ้าโดนดาเมจไม่เกิน ${R.A.damage}`;
  return `<div>${rules}</div>${next ? `<div class="nextrank">${next}</div>` : ''}`;
}

/** Contract with the sim lane (World.skillCooldown); optional until that lane is merged. */
interface SkillApi { skillCooldown?: (slot: 1 | 2 | 3) => { remaining: number; total: number } }
interface ChargeApi { skillCharges?: (slot: 1 | 2 | 3) => { ready: number; max: number } }

function cd(el: HTMLElement, frac: number) {
  el.style.setProperty('--cd', String(frac));
  el.classList.toggle('cooling', frac > 0.001);
}
