// QA SEC matrix: runs BEFORE/AFTER servers and fires identical requests. Usage: node matrix.mjs <beforeWt> <afterWt> <outJson>
import http from 'node:http'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import zlib from 'node:zlib'; import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
const [bw, aw, out] = process.argv.slice(2);
const tmp = fs.mkdtempSync(path.join(process.env.QA_TMP || os.tmpdir(), 'qa-sec-'));
const root = path.join(tmp, 'dist'), sib = path.join(tmp, 'dist-spike');
fs.cpSync(path.join(aw, 'dist'), root, { recursive: true });
fs.mkdirSync(sib); fs.writeFileSync(path.join(sib, 'index.html'), 'SECRET-SIBLING-QA'); fs.writeFileSync(path.join(sib, 'secret.txt'), 'SECRET-SIBLING-QA');
fs.writeFileSync(path.join(tmp, 'outside.txt'), 'SECRET-OUTSIDE-QA');
const SEC = /SECRET-(SIBLING|OUTSIDE)-QA|root:.*:0:0/;
function raw(port, method, p, { headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const r = http.request({ host: '127.0.0.1', port, method, path: p, headers }, (res) => {
      const c = []; res.on('data', (d) => c.push(d)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(c) }));
    });
    r.on('error', (e) => resolve({ status: 'ERR:' + e.code, headers: {}, body: Buffer.alloc(0) }));
    if (body !== undefined) r.write(body); r.end();
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function start(wt, port, env = {}) {
  const log = [];
  const p = spawn('node', ['--experimental-strip-types', '--no-warnings', path.join(wt, 'server/index.ts')], { env: { ...process.env, PORT: String(port), SYNES_STATIC: root, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => log.push(String(d))); p.stderr.on('data', (d) => log.push(String(d)));
  for (let i = 0; i < 50; i++) { const r = await raw(port, 'GET', '/api/health'); if (r.status === 200) break; await sleep(100); }
  return { p, log, stop: async () => { p.kill('SIGTERM'); await sleep(200); } };
}
const sides = { before: { wt: bw, port: 8152 }, after: { wt: aw, port: 8153 } };
const res = { static: {}, api: {}, notes: {} };
const summ = (r) => ({ status: r.status, ct: r.headers['content-type'], cc: r.headers['cache-control'], ce: r.headers['content-encoding'], len: r.body.length, leak: SEC.test(r.body.toString('latin1')) });
const evil = ['/..%2fdist-spike/index.html', '/..%2f..%2fetc/passwd', '/..%5cdist-spike/index.html', '/%5c..%5cdist-spike/index.html', '/%2e%2e/dist-spike/index.html', '/%2e%2e%2fdist-spike/secret.txt', '/..%252fdist-spike/index.html', '/%252e%252e%252fdist-spike/index.html', '/%2E%2E%2Fdist-spike%2Fsecret.txt', '/a%00.html', '/%00', '/index.html%00.png', '/' + 'a'.repeat(5000), '/' + 'a'.repeat(200000), '/' + '..%2f'.repeat(60) + 'etc/passwd', '/..%2fdist-spike/', '/..%2foutside.txt', '/%zz', '/%', '/.%2e/outside.txt', '/..%2f', '/..', '/../outside.txt', '//..%2foutside.txt', '/assets/..%2f..%2foutside.txt', '/assets/%2e%2e%2f%2e%2e%2foutside.txt', '/%c0%ae%c0%ae/outside.txt', '/..%c0%afoutside.txt', '/..%2Fdist-spike%2Findex.html', '/./index.html', '/assets/../index.html', '/dist-spike/index.html', '/%2e/index.html', '//index.html', '/index.html/', '/?x=../..'];
const normal = ['/', '/index.html', '/nope.js', '/assets', '/assets/', '/models', '/favicon.ico', '/robots.txt'];
const fsfiles = (d, pre = '') => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? fsfiles(path.join(d, e.name), pre + e.name + '/') : [pre + e.name]);
const all = fsfiles(root);
const pick = (re, n = 2) => all.filter((f) => re.test(f)).slice(0, n).map((f) => '/' + f);
const files = [...pick(/^assets\/index-.*\.js$/), ...pick(/\.css$/, 1), ...pick(/\.glb$/, 3), ...pick(/\.png$/, 2), ...pick(/\.webp$/, 1), ...pick(/\.svg$/, 1), ...pick(/\.json$/, 1), ...pick(/\.webmanifest$/, 1)];
res.notes.files = files; res.notes.rootFileCount = all.length;
for (const [name, s] of Object.entries(sides)) {
  let sv = await start(s.wt, s.port);
  res.static[name] = {};
  for (const p of [...evil, ...normal]) { const r = await raw(s.port, 'GET', p); const o = summ(r); const h = await raw(s.port, 'GET', '/api/health'); if (h.status !== 200) { o.SERVER_DIED = true; o.stderrTail = sv.log.join('').split('\n').filter(Boolean).slice(0, 4).map((l) => l.replace(/\/tmp\/[^ )]*\//g, '<path>/')); sv = await start(s.wt, s.port); } res.static[name][p.length > 120 ? p.slice(0, 60) + `...(len ${p.length})` : p] = o; }
  for (const p of files) for (const enc of ['', 'gzip']) {
    const r = await raw(s.port, 'GET', p, { headers: enc ? { 'accept-encoding': enc } : {} });
    const b = r.headers['content-encoding'] === 'gzip' ? zlib.gunzipSync(r.body) : r.body;
    res.static[name][`${p} [ae=${enc || '-'}]`] = { ...summ(r), sha: crypto.createHash('sha256').update(b).digest('hex').slice(0, 16), ondisk: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex').slice(0, 16) };
  }
  await sv.stop();
}
// API matrix: each case posted against a fresh server (rate cap 30/min/ip) in small groups
async function apiRun(name, fn) {
  const s = sides[name]; const sv = await start(s.wt, s.port); const o = {};
  const post = async (p, b, raw_) => { const r = await raw(s.port, 'POST', p, { body: raw_ ?? JSON.stringify(b) }); let j; try { j = JSON.parse(r.body.toString()); } catch { j = r.body.toString().slice(0, 200); } return { status: r.status, body: j }; };
  await fn(o, post, s.port);
  await sv.stop(); o.__serverLog = sv.log.join('').split('\n').filter(Boolean).filter((l) => !/^Synes server on/.test(l)).slice(0, 12).map((l) => l.replace(new RegExp(tmp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '<tmp>'));
  return o;
}
const cases = async (o, post, port) => {
  o['health'] = await raw(port, 'GET', '/api/health').then((r) => ({ status: r.status, body: r.body.toString() }));
  o['not-found GET /api/nope'] = await raw(port, 'GET', '/api/nope').then((r) => ({ status: r.status, body: r.body.toString() }));
  o['not-found POST /api/nope'] = await post('/api/nope', {});
  o['start bad-json'] = await post('/api/run/start', null, '{nope');
  o['start bad-variant'] = await post('/api/run/start', { variant: { dodgeCdTicks: 99 } });
  o['start bad-variant2'] = await post('/api/run/start', { variant: 5 });
  o['start bad-ruleset'] = await post('/api/run/start', { rulesetVersion: 'zzz' });
  o['start tuning-mismatch'] = await post('/api/run/start', { tuningHash: 'deadbeef' });
  o['start body null'] = await post('/api/run/start', null, 'null');
  o['start body array'] = await post('/api/run/start', null, '[1]');
  o['start body string'] = await post('/api/run/start', null, '"x"');
  o['start body number'] = await post('/api/run/start', null, '5');
  o['finish body null (unexpected)'] = await post('/api/run/finish', null, 'null');
  o['finish unknown-run'] = await post('/api/run/finish', { runId: 'x' });
  o['finish no runId'] = await post('/api/run/finish', {});
  o['finish bad-json'] = await post('/api/run/finish', null, '{');
  const st = await post('/api/run/start', {}); o['start ok (shape)'] = { status: st.status, keys: Object.keys(st.body).sort() };
  const rid = st.body.runId;
  o['finish ruleset-mismatch'] = await post('/api/run/finish', { runId: rid, rulesetVersion: 'combo-A', log: [30, 0, 0, 0] });
  o['finish bad-log-shape'] = await post('/api/run/finish', { runId: rid, log: [1, 2, 3] });
  o['finish non-integer'] = await post('/api/run/finish', { runId: rid, log: [30, 0, 0, 0.5] });
  o['finish out-of-range'] = await post('/api/run/finish', { runId: rid, log: [30, 100, 0, 0] });
  o['finish log missing'] = await post('/api/run/finish', { runId: rid });
  o['finish faster-than-real-time'] = await post('/api/run/finish', { runId: rid, log: [600, 0, 0, 0] });
  o['finish too-long'] = await post('/api/run/finish', { runId: rid, log: Array.from({ length: 4 }, (_, i) => i === 0 ? 65535 : 0).concat(Array.from({ length: 4 * 70 }, (_, i) => i % 4 === 0 ? 65535 : 0)) });
  const ok1 = await post('/api/run/finish', { runId: rid, log: [30, 0, 0, 0] }); o['finish ok'] = { status: ok1.status, verified: ok1.body?.verified, reward: ok1.body?.reward, summary: ok1.body?.summary };
  o['finish already-finished'] = await post('/api/run/finish', { runId: rid, log: [30, 0, 0, 0] });
  o['finish runId object (String coerce)'] = await post('/api/run/finish', { runId: { toString: 1 } });
  o['finish runId array'] = await post('/api/run/finish', { runId: [rid] });
  o['finish body string'] = await post('/api/run/finish', null, '"abc"');
  o['finish body number'] = await post('/api/run/finish', null, '7');
  o['PUT /api/run/start (falls to static?)'] = await raw(port, 'PUT', '/api/run/start').then((r) => ({ status: r.status, body: r.body.toString() }));
};
// too-large + rate limit in separate runs (own server each)
async function tooLarge(name) {
  const s = sides[name]; const sv = await start(s.wt, s.port); const r = {};
  for (const [lbl, p, size] of [['start 20KB (limit 10KB)', '/api/run/start', 20000], ['start 9KB json', '/api/run/start', 9000], ['finish 2MB (limit 1MB)', '/api/run/finish', 2_000_000]]) {
    const body = size === 9000 ? JSON.stringify({ pad: 'a'.repeat(size - 20) }) : JSON.stringify({ pad: 'a'.repeat(size) });
    r[lbl] = await raw(s.port, 'POST', p, { body }).then((x) => ({ status: x.status, body: x.body.toString().slice(0, 100) }));
    const h = await raw(s.port, 'GET', '/api/health'); r[lbl + ' -> server alive'] = h.status;
  }
  r.__serverLog = sv.log.join('').split('\n').filter(Boolean).filter((l) => !/^Synes server on/.test(l)).slice(0, 6);
  await sv.stop(); return r;
}
async function rate(name, headerFn, env = {}) {
  const s = sides[name]; const sv = await start(s.wt, s.port, env); const codes = [];
  for (let i = 1; i <= 33; i++) { const r = await raw(s.port, 'POST', '/api/run/start', { body: '{}', headers: headerFn(i) }); codes.push(r.status); }
  await sv.stop(); return codes;
}
for (const n of ['before', 'after']) {
  res.api[n] = await apiRun(n, cases);
  res.api[n]['too-large'] = await tooLarge(n);
  const r = {};
  r['no XFF'] = (await rate(n, () => ({}))).map((c) => c).join(',');
  r['XFF varying, env off'] = (await rate(n, (i) => ({ 'x-forwarded-for': `9.9.9.${i}` }))).join(',');
  res.api[n].rate = r;
}
// S-3 with env on (after only; before has no flag)
const on = {};
on['TRUST=1 XFF varying'] = (await rate('after', (i) => ({ 'x-forwarded-for': `9.9.9.${i}` }), { SYNES_TRUST_PROXY: '1' })).join(',');
on['TRUST=1 same XFF'] = (await rate('after', () => ({ 'x-forwarded-for': `9.9.9.9` }), { SYNES_TRUST_PROXY: '1' })).join(',');
on['TRUST=1 no XFF'] = (await rate('after', () => ({}), { SYNES_TRUST_PROXY: '1' })).join(',');
on['TRUST=1 spoof first entry varying, last fixed ("evil_i, 1.1.1.1")'] = (await rate('after', (i) => ({ 'x-forwarded-for': `6.6.6.${i}, 1.1.1.1` }), { SYNES_TRUST_PROXY: '1' })).join(',');
on['TRUST=1 single-entry client-supplied varying (no proxy => spoofable by design)'] = on['TRUST=1 XFF varying'];
on['TRUST=true (not "1")'] = (await rate('after', (i) => ({ 'x-forwarded-for': `9.9.9.${i}` }), { SYNES_TRUST_PROXY: 'true' })).join(',');
on['TRUST=1 two XFF headers (node joins with ", ")'] = '(node merges duplicate XFF into one comma-joined string; covered by last-entry logic)';
res.api.after.trustOn = on;
fs.writeFileSync(out, JSON.stringify(res, null, 1));
fs.rmSync(tmp, { recursive: true, force: true });
console.log('done', out);
