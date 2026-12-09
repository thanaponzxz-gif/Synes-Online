// Talks to the authoritative server when one is reachable on the same origin. Static hosting ⇒ offline mode.
export type NetMode = 'online' | 'offline';
import type { RunVariant } from '../shared/sim/variant.ts';
import { runTuningHash, type Ruleset } from '../shared/sim/ruleset.ts';
import { parseLoadout, type Loadout } from '../shared/sim/loadout.ts';
import type { Vault } from '../shared/rules/vault.ts';
import type { LevelInfo } from '../shared/rules/economy.ts';
import { OfflineVault } from './offlineVault.ts';
export interface RunTicket {
  runId: string; seed: number;
  /** DES-037: a farming run (stage 1 with the server's loot service): items after the run, replayed with `loadout` */
  loot?: boolean; loadout?: Loadout | null; pct?: number; starter?: boolean; store?: 'memory' | 'file';
}
export interface VaultView { vault: Vault; openRun: string | null; store: 'memory' | 'file' | 'offline'; /** DES-039 step C: worked out by the server */ level?: LevelInfo;
  /** ADR-027 offline trial only: false = this browser does not keep it (private mode / storage full) */ persistent?: boolean }

/** DES-037 par.C: the browser keeps only an anonymous token (and nothing else that counts); the server keeps the items */
function makeToken(): string {
  const b = new Uint8Array(18); crypto.getRandomValues(b);
  return 'b' + Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
let memToken = '';
export function playerToken(): string {
  try { let t = localStorage.getItem('synes.token'); if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) { t = makeToken(); localStorage.setItem('synes.token', t); } return t; }
  catch { return (memToken ||= makeToken()); } // private mode: this tab only
}
export const newOpId = (): string => 'o' + makeToken().slice(1, 25);

export class Net {
  mode: NetMode = 'offline';
  /** DES-037: the server's loot store ('memory' = the private trial: gone when the server stops), or null = no vault.
   *  ADR-027: 'offline' = no game server at all: the trial vault in this browser (`offline`), never mixed with a server's vault */
  loot: 'memory' | 'file' | 'offline' | null = null;
  /** ADR-027: the offline trial vault (only when there is no server; ?offlinevault=0 turns it off) */
  offline: OfflineVault | null = null;
  /** the last start had to close a run left open (another tab, a closed tab): its items were not given */
  closedStale = false;
  private headers() { return { 'content-type': 'application/json', 'x-synes-token': playerToken() }; }
  async detect(): Promise<NetMode> {
    const q = new URLSearchParams(location.search);
    if (q.has('offline')) this.mode = 'offline';
    else {
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
        const r = await fetch('./api/health', { signal: ctl.signal, cache: 'no-store' }); clearTimeout(t);
        const j = r.ok ? await r.json() : null;
        this.mode = j?.game === 'synes-online' ? 'online' : 'offline';
        this.loot = this.mode === 'online' && (j?.loot === 'memory' || j?.loot === 'file') ? j.loot : null;
      } catch { this.mode = 'offline'; }
    }
    // ADR-027: no server -> the trial vault in this browser. A page that reached a server never opens it (no mixing, nothing uploaded).
    if (this.mode === 'offline' && q.get('offlinevault') !== '0') {
      let store: Storage | null = null;
      try { store = localStorage; } catch { store = null; }
      this.offline = new OfflineVault(store); this.loot = 'offline';
    }
    return this.mode;
  }
  async start(variant?: RunVariant, ruleset?: Ruleset): Promise<RunTicket | null> {
    if (this.mode !== 'online') return null;
    this.closedStale = false;
    const body = JSON.stringify({ variant, ...(ruleset ? { rulesetVersion: ruleset, tuningHash: runTuningHash(ruleset, variant) } : {}) });
    try {
      for (let i = 0; i < 2; i++) {
        const r = await fetch('./api/run/start', { method: 'POST', body, headers: this.headers() });
        const j = await r.json().catch(() => null);
        if (r.status === 409 && j?.error === 'run-open' && i === 0) { await this.finish(j.runId, [], 2); this.closedStale = true; continue; } // one open run per player: close the old one (nothing from it)
        if (!r.ok || !j) return null;
        if (j.loot) { const l = parseLoadout(j.loadout); if (!l) return null; j.loadout = l; }
        return j as RunTicket;
      }
    } catch { /* offline */ }
    return null;
  }
  /** Retries while the device is offline (e.g. lost signal on the bus); resolves with the server verdict. A farming run answers a
   *  resend with the result it already has (DES-037), so retrying never gives twice. */
  async finish(runId: string, log: number[], tries = 6): Promise<any> {
    for (let i = 0; i < tries; i++) {
      try {
        if (!navigator.onLine) throw new Error('offline');
        const r = await fetch('./api/run/finish', { method: 'POST', body: JSON.stringify({ runId, log }), headers: this.headers() });
        const j = await r.json();
        if (r.ok) return j;
        return { ...j, error: j.error || r.status };
      } catch { await new Promise((res) => setTimeout(res, 1500 * (i + 1))); }
    }
    return { error: 'network' };
  }
  async vault(): Promise<VaultView | null> {
    if (this.offline) return this.offline.view();
    if (!this.loot) return null;
    try { const r = await fetch('./api/vault', { headers: this.headers(), cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; }
  }
  /** One vault move with its operation id. A network failure answers { error: 'network' }: send the SAME id again (never a new roll). */
  async op(opId: string, op: unknown): Promise<any> {
    if (this.offline) return this.offline.op(opId, op); // ADR-027: the same rules, kept in this browser
    try {
      const r = await fetch('./api/vault/op', { method: 'POST', body: JSON.stringify({ opId, op }), headers: this.headers() });
      const j = await r.json();
      return r.ok ? j : { ...j, error: j.error || r.status, status: r.status };
    } catch { return { error: 'network' }; }
  }
}
