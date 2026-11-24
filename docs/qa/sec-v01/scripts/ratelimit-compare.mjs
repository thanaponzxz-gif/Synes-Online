// Compares BEFORE rateLimited (source extracted verbatim from BEFORE file, Date injected) vs AFTER createRateLimiter. Usage: node --experimental-strip-types ratelimit-compare.mjs <beforeWt> <afterWt> <out>
import fs from 'node:fs'; import path from 'node:path';
const [bw, aw, out] = process.argv.slice(2);
const src = fs.readFileSync(path.join(bw, 'server/index.ts'), 'utf8');
const m1 = src.match(/const hits = new Map<[^\n]*\n/)[0], m2 = src.match(/function rateLimited\([\s\S]*?\n}\n/)[0];
const js = (m1 + m2).replace(/<string, \{ n: number; t: number \}>/, '').replace(/ip: string, max = 30/, 'ip, max = 30');
const mkBefore = (clock) => new Function('Date', js + '\nreturn { hit: rateLimited, size: () => hits.size };')({ now: () => clock.v });
const { createRateLimiter } = await import(path.join(aw, 'server/index.ts'));
const mkAfter = (clock) => { const r = createRateLimiter(() => clock.v); return { hit: (ip, max) => r.hit(ip, max), size: r.size }; };
const scenarios = {
  'burst 35 at t0': (h, c) => { const o = []; for (let i = 1; i <= 35; i++) o.push(h.hit('a')); return o.map(Number).join(''); },
  'cap boundary then +59999/+60000/+60001': (h, c) => { c.v = 1000; const o = []; for (let i = 0; i < 31; i++) h.hit('a'); [59999, 1, 1].forEach((d) => { c.v += d; o.push(h.hit('a')); }); return o.map(Number).join(''); },
  'exactly 60000 after first hit (t=0 start)': (h, c) => { c.v = 0; h.hit('a'); for (let i = 0; i < 30; i++) h.hit('a'); c.v = 60000; const a = h.hit('a'); c.v = 60001; const b = h.hit('a'); const d = h.hit('a'); return [a, b, d].map(Number).join(''); },
  'window anchored to first hit, not last': (h, c) => { c.v = 0; const o = []; for (let i = 0; i < 20; i++) h.hit('a'); c.v = 50000; for (let i = 0; i < 12; i++) o.push(h.hit('a')); c.v = 60001; o.push(h.hit('a')); return o.map(Number).join(''); },
  'custom max=3': (h, c) => { c.v = 5; return [1, 2, 3, 4, 5].map(() => Number(h.hit('z', 3))).join(''); },
  'independent ips': (h, c) => { c.v = 0; for (let i = 0; i < 31; i++) h.hit('a'); return [h.hit('a'), h.hit('b'), h.hit('c')].map(Number).join(''); },
  'long idle then return': (h, c) => { c.v = 0; for (let i = 0; i < 31; i++) h.hit('a'); c.v = 10 * 60_000; return [h.hit('a'), h.hit('a')].map(Number).join(''); },
};
const res = { scenarios: {}, mismatches: 0 };
for (const [k, f] of Object.entries(scenarios)) { const cb = { v: 0 }, ca = { v: 0 }; const b = f(mkBefore(cb), cb), a = f(mkAfter(ca), ca); res.scenarios[k] = { before: b, after: a, equal: a === b }; if (a !== b) res.mismatches++; }
// randomized differential: 200 seeds x 400 ops, 6 ips, random time jumps incl. exact multiples/edges
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
let ops = 0, diff = 0;
for (let s = 0; s < 200; s++) { const cb = { v: 0 }, ca = { v: 0 }, B = mkBefore(cb), A = mkAfter(ca);
  for (let i = 0; i < 400; i++) { const jump = [0, 1, 999, 30000, 59999, 60000, 60001, 120000][Math.floor(rnd() * 8)] * (rnd() < 0.3 ? 1 : 0) + Math.floor(rnd() * 500); cb.v += jump; ca.v += jump; const ip = 'ip' + Math.floor(rnd() * 6), max = rnd() < 0.2 ? 5 : 30; ops++; if (B.hit(ip, max) !== A.hit(ip, max)) diff++; } }
res.random = { seeds: 200, ops, decisionMismatches: diff };
// sweep proof: many unique ips, then advance, then confirm map shrinks
{ const c = { v: 0 }, r = createRateLimiter(() => c.v); for (let i = 0; i < 5000; i++) r.hit('ip' + i); const before = r.size(); c.v = 60_001; r.hit('trigger'); const after = r.size(); const cb = { v: 0 }; const B = mkBefore(cb); for (let i = 0; i < 5000; i++) B.hit('ip' + i); cb.v = 5 * 60_000; B.hit('trigger'); res.sweep = { afterBefore5000: before, afterSweepAfter: after, beforeCodeSizeAfterIdle: B.size() }; }
// sweep boundary: entry at exactly window age is retained (matches `>`), 1ms later dropped
{ const c = { v: 0 }, r = createRateLimiter(() => c.v); r.hit('e'); c.v = 60_001; r.hit('t'); res.sweepBoundary = { afterFirstSweepAt60001: r.size() }; }
fs.writeFileSync(out, JSON.stringify(res, null, 1)); console.log(JSON.stringify(res, null, 1));
