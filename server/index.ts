// Synes Online — authoritative game server (vertical-slice scope).
// Serves the static client and judges runs by re-simulating the submitted input log.
// Run: npm run server   (PORT=8080, SYNES_SECRET=<random> in production)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { replayRun } from '../shared/rules/validate.ts';
import { parseVariant, DEFAULT_VARIANT, type RunVariant } from '../shared/sim/variant.ts';
import { parseRuleset, tuningHash, runTuningHash, skillAimFor, isNinja, NINJA_RULESET, NINJA_HUNT_RULESET, type Ruleset } from '../shared/sim/ruleset.ts';
import { rewardFor } from '../shared/rules/reward.ts';
import { isClassId } from '../shared/rules/loot.ts';
import { LootError, lootFromEnv, type LootService } from './loot/service.ts';

const PORT = +(process.env.PORT || 8080);
const SECRET = process.env.SYNES_SECRET || crypto.randomBytes(32).toString('hex');
const ROOT = path.resolve(process.env.SYNES_STATIC || 'dist');
/** `ninja-roam-1` is in review (DES-009): the server takes it only when started with SYNES_REVIEW_RULESETS=1, and never gives a
 *  reward for it. Read on every request so a test (or a QA server) can switch it. DES-037: with a loot service, stage 1 (`ninja-roam-1`,
 *  normal start, one of the 6 classes) is the farming mode instead: its runs go through the service. */
const reviewRulesets = () => process.env.SYNES_REVIEW_RULESETS === '1';
function json(res: http.ServerResponse, code: number, body: unknown) {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}
function readBody(req: http.IncomingMessage, limit = 1_000_000): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => { size += c.length; if (size > limit) { reject(new Error('too-large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new Error('bad-json')); } });
    req.on('error', reject);
  });
}
/** Server-secret roll in [0,1): client can't predict or influence loot. */
function roll(runId: string) { return crypto.createHmac('sha256', SECRET).update('loot:' + runId).digest().readUInt32BE(0) / 2 ** 32; }

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff': 'font/woff', '.woff2': 'font/woff2' };
const gzCache = new Map<string, Buffer>();
function serveStatic(req: http.IncomingMessage, res: http.ServerResponse) {
  let p = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
  const ext = path.extname(f), compress = /gzip/.test(String(req.headers['accept-encoding'])) && !['.png', '.webp'].includes(ext);
  let body: Buffer = fs.readFileSync(f);
  if (compress) { const key = `${f}:${fs.statSync(f).mtimeMs}`; if (!gzCache.has(key)) gzCache.set(key, zlib.gzipSync(body, { level: 9 }) as Buffer); body = gzCache.get(key)!; }
  const immutable = p.includes('/assets/') && /-[A-Za-z0-9_-]{8}\./.test(p);
  res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache', ...(compress ? { 'content-encoding': 'gzip' } : {}) });
  res.end(body);
}

export interface ServerOptions {
  /** DES-037: the loot / vault service (null = none: ninja runs stay review runs with no reward) */
  loot?: LootService | null;
  now?: () => number;
  /** requests per minute per address for runs (vault moves get 4x) */
  rateMax?: number;
}
export function makeServer(o: ServerOptions = {}): http.Server {
  const loot = o.loot ?? null, now = o.now ?? Date.now, rateMax = o.rateMax ?? 30;
  const runs = new Map<string, { seed: number; startedAt: number; done: boolean; ip: string; variant: RunVariant; ruleset: Ruleset; tuning: string }>();
  const hits = new Map<string, { n: number; t: number }>();
  function rateLimited(ip: string, max = rateMax) {
    const t = now(), h = hits.get(ip) ?? { n: 0, t };
    if (t - h.t > 60_000) { h.n = 0; h.t = t; }
    h.n++; hits.set(ip, h);
    return h.n > max;
  }
  const lootErr = (res: http.ServerResponse, e: unknown) => { if (e instanceof LootError) return json(res, e.status, { error: e.message, ...e.extra }); throw e; };
  return http.createServer(async (req, res) => {
    const ip = (req.socket.remoteAddress || '?');
    const url = new URL(req.url!, 'http://x');
    const pid = () => loot?.pid(req.headers['x-synes-token']) ?? null;
    try {
      if (url.pathname === '/api/health') return json(res, 200, { ok: true, game: 'synes-online', build: 'slice-1', loot: loot ? loot.journal.kind : null });
      if (url.pathname === '/api/vault' && req.method === 'GET') { // DES-037 par.C/H: the player's vault
        if (!loot) return json(res, 404, { error: 'no-loot' });
        const p = pid(); if (!p) return json(res, 401, { error: 'no-token' });
        return json(res, 200, loot.view(p));
      }
      if (url.pathname === '/api/vault/op' && req.method === 'POST') { // claim / claim what fits / equip / unequip / enhance, with an operation id
        if (!loot) return json(res, 404, { error: 'no-loot' });
        if (rateLimited('v:' + ip, rateMax * 4)) return json(res, 429, { error: 'rate-limited' });
        const p = pid(); if (!p) return json(res, 401, { error: 'no-token' });
        const body = await readBody(req, 10_000);
        try { const r = loot.vaultOp(p, body?.opId, body?.op); return json(res, 200, { ...r, ...loot.view(p) }); } catch (e) { return lootErr(res, e); }
      }
      if (url.pathname === '/api/run/start' && req.method === 'POST') {
        if (rateLimited(ip)) return json(res, 429, { error: 'rate-limited' });
        const body = await readBody(req, 10_000);
        const variant = parseVariant(body?.variant); // missing (old client) -> default; anything off-whitelist -> reject
        if (!variant) return json(res, 422, { error: 'bad-variant' });
        // run envelope (DES-006 §1): rulesetVersion is separate from the input-log format version; missing = combat-1, unknown = reject
        const ruleset = parseRuleset(body?.rulesetVersion);
        if (!ruleset) return json(res, 422, { error: 'bad-ruleset' });
        const farm = !!loot && (ruleset === NINJA_RULESET || ruleset === NINJA_HUNT_RULESET) && variant.start === 'normal' && isClassId(variant.combatClass); // DES-037 par.B: the one farming mode
        if (isNinja(ruleset) && !reviewRulesets() && !farm) return json(res, 422, { error: 'ruleset-in-review' });
        // the ninja's dodge has its own fixed cooldown: the Wayfarer dodge-cooldown variant means nothing there
        if (isNinja(ruleset) && variant.dodgeCdTicks !== DEFAULT_VARIANT.dodgeCdTicks) return json(res, 422, { error: 'bad-variant' });
        // DES-045: the long ult rain only exists where the ult goes to the locked enemy
        if (variant.ult !== undefined && !skillAimFor(ruleset)) return json(res, 422, { error: 'bad-variant' });
        const tuning = runTuningHash(ruleset, variant);
        if (body?.tuningHash !== undefined && body.tuningHash !== tuning) return json(res, 422, { error: 'tuning-mismatch' });
        if (farm) {
          const p = pid(); if (!p) return json(res, 401, { error: 'no-token' });
          try { const r = loot!.startRun(p, { variant, ruleset, tuning }); return json(res, 200, { runId: r.runId, seed: r.seed, variant, rulesetVersion: ruleset, tuningHash: tuning, loot: true, loadout: r.loadout, loadoutHash: r.loadoutHash, starter: r.starter, pct: r.pct, store: loot!.journal.kind }); }
          catch (e) { return lootErr(res, e); }
        }
        const runId = crypto.randomUUID(), seed = crypto.randomBytes(4).readUInt32BE(0);
        runs.set(runId, { seed, startedAt: now(), done: false, ip, variant, ruleset, tuning });
        return json(res, 200, { runId, seed, variant, rulesetVersion: ruleset, tuningHash: tuning });
      }
      if (url.pathname === '/api/run/finish' && req.method === 'POST') {
        if (rateLimited(ip)) return json(res, 429, { error: 'rate-limited' });
        const body = await readBody(req);
        if (loot?.has(String(body.runId))) { // DES-037: a farming run: replayed with its weapon, items once, the same answer when sent again
          const p = pid(); if (!p) return json(res, 401, { error: 'no-token' });
          try { const r = loot.finishRun(p, String(body.runId), body.log); return r.verified ? json(res, 200, r) : json(res, 422, { ...r, error: r.reason }); } catch (e) { return lootErr(res, e); }
        }
        const run = runs.get(String(body.runId));
        if (!run) return json(res, 404, { error: 'unknown-run' });
        if (run.done) return json(res, 409, { error: 'already-finished' });
        if (body.rulesetVersion !== undefined && body.rulesetVersion !== run.ruleset) return json(res, 422, { error: 'ruleset-mismatch' });
        const verdict = replayRun(run.seed, body.log, now() - run.startedAt, run.variant, run.ruleset); // always the ruleset recorded at start
        if (!verdict.ok) return json(res, 422, { error: verdict.reason });
        run.done = true;
        const s = verdict.summary!;
        if (isNinja(run.ruleset)) return json(res, 200, { verified: true, review: true, summary: s, reward: null, rulesetVersion: run.ruleset, tuningHash: run.tuning });
        const reward = rewardFor({ victory: s.victory, seconds: s.seconds, damageTaken: s.damageTaken, deaths: s.deaths, perfect: s.perfect }, roll(String(body.runId)));
        // NOTE: no persistence yet (vertical slice). Next step: account/guest id + DB write here.
        return json(res, 200, { verified: true, summary: s, reward, rulesetVersion: run.ruleset, tuningHash: run.tuning });
      }
      if (url.pathname.startsWith('/api/')) return json(res, 404, { error: 'not-found' });
      serveStatic(req, res);
    } catch (e) {
      json(res, 400, { error: (e as Error).message });
    }
  });
}
/** the module's server, as before: no loot service (tests and old tools import this one) */
export const server = makeServer();

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) { // fileURLToPath: Windows drive letters + spaces
  const loot = lootFromEnv(); // DES-037: SYNES_LOOT=memory for the private trial build; the persistent journal waits for the owner (I1)
  // with a loot service the server answers this PC only (127.0.0.1): nobody else reaches the vaults until the owner decides where they live
  const host = loot ? '127.0.0.1' : process.env.HOST || undefined;
  // DES-037 / ADR-021: closing the server window (SIGHUP on Windows), Ctrl+C or a stop flushes nothing new and frees the journal lock
  if (loot) for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(sig, () => { loot.close(); process.exit(0); });
  makeServer({ loot }).listen(PORT, host, () => console.log(`Synes server on ${host ?? '*'}:${PORT} (static: ${ROOT})${loot ? ` · loot: ${loot.journal.kind}${loot.journal.kind === 'memory' ? ' (gone when this window closes)' : ''}` : ''}`));
}
