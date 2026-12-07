// DES-035 par.C: the live damage panel. Off by default (pause menu switch "ดาเมจสด"). The small panel sits top centre, takes no touch,
// and is refreshed every 6 ticks; the pause menu holds the per-skill table and "เริ่มนับใหม่". Reads `hit` events only: it decides nothing.
import type { SimEvent, World } from '../../shared/sim/world.ts';
import { DPS, DpsCore, effective } from './dpsCore.ts';

const KEY = 'synes.dps';
export const loadDps = (): boolean => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
export const saveDps = (on: boolean) => { try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* private mode */ } };
const f1 = (v: number) => (Math.round(v * 10) / 10).toFixed(1);

export class DpsMeter {
  readonly core = new DpsCore();
  private hp = new Map<number, number>();
  private box: HTMLElement; private l1: HTMLElement; private l2: HTMLElement; private table: HTMLElement | null;
  private on = false; private names: Record<string, string> = {};
  constructor(parent: HTMLElement, table: HTMLElement | null) {
    this.box = document.createElement('div'); this.box.id = 'dps-mini'; this.box.setAttribute('aria-hidden', 'true');
    this.l1 = document.createElement('div'); this.l2 = document.createElement('div'); this.box.append(this.l1, this.l2);
    parent.append(this.box); this.table = table; this.setOn(false);
  }
  /** names shown for attack / slot 1 / 2 / 3 / ult */
  setNames(skills: readonly string[]) { this.names = { attack: 'ตีธรรมดา', spin_slash: `1 ${skills[0] ?? ''}`, resonant_knot: `2 ${skills[1] ?? ''}`, chime_storm: `3 ${skills[2] ?? ''}`, lumen_loom: `อัลติ ${skills[3] ?? ''}` }; }
  setOn(on: boolean) { this.on = on; this.box.style.display = on ? '' : 'none'; }
  reset(w?: World) { this.core.reset(); this.hp.clear(); if (w) for (const a of w.actors) this.hp.set(a.id, a.hp); this.draw(w?.tick ?? 0); }
  afterStep(w: World, events: readonly SimEvent[]) {
    const now = w.tick - 1; this.core.tick(now);
    for (const e of events) {
      if (e.t === 'respawn') { this.hp.clear(); continue; }
      if (e.t !== 'hit' || !e.byPlayer || !e.sourceActionKind) continue;
      const kind = e.sourceActionKind === 'echo_needle' && (w as { ciKit?: string | null }).ciKit ? 'spin_slash' : e.sourceActionKind; // DES-049: the ranger's slot 1 arrow counts as slot 1
      this.core.add(now, kind, effective(e.amount, this.hp.get(e.target) ?? e.amount));
      this.hp.set(e.target, Math.max(0, (this.hp.get(e.target) ?? e.amount) - e.amount));
    }
    for (const a of w.actors) if (a.kind !== 'player') this.hp.set(a.id, a.alive ? a.hp : 0); // the sim's own value wins
    if (now % DPS.uiEvery === 0) this.draw(now);
  }
  draw(now: number) {
    const top = this.core.top();
    if (this.on) {
      this.l1.textContent = `คุณ · DPS ${f1(this.core.dps5(now))}`;
      this.l2.textContent = top ? `สูงสุด ${Math.round(top.total)} · ${this.names[top.kind] ?? top.kind}` : 'ยังไม่มีดาเมจ';
    }
    if (this.table && this.table.offsetParent !== null) this.fill(now);
  }
  /** the table in the pause menu */
  fill(now: number) {
    if (!this.table) return;
    const rows = this.core.rows(), head = `ดาเมจรอบนี้ ${Math.round(this.core.sum)} · DPS 5 วิ ${f1(this.core.dps5(now))} · DPS รอบ ${f1(this.core.dpsRound(now))}`;
    const body = this.core.sum > 0 ? rows.map((r) => `<tr><td>${this.names[r.kind] ?? r.kind}</td><td>${Math.round(r.total)}</td><td>${Math.round(r.share * 100)}%</td><td>${r.hits}</td></tr>`).join('') : '<tr><td colspan="4">ยังไม่มีดาเมจ</td></tr>';
    this.table.innerHTML = `<div class="dps-head">${head}</div><table><thead><tr><th>ท่า</th><th>ดาเมจ</th><th>สัดส่วน</th><th>โดน</th></tr></thead><tbody>${body}</tbody></table>`;
  }
}
