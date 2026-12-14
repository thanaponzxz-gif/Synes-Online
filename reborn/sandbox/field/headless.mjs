// Headless browser check for the field sandbox (Edge or Chrome over the DevTools protocol; node only, no dependency, node >= 22 for WebSocket).
//   node reborn/sandbox/field/headless.mjs --out <folder outside the repo> [--data <hero set folder>] [--browser <path to msedge/chrome>]
// Runs two passes: with the art set (when --data / REBORN_SANDBOX_DIR has one) and with the flat placeholder hero.
// Each pass: walk, cast Fire Bolt, hit, dummy dies and comes back, cancel by moving, touch joystick and button; asserts no console errors;
// saves landscape / portrait / night screenshots to <out>/<pass>/. Exit code 0 only when every check passed.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assertOutsideRepo } from '../../tools/common/outside.mjs';
import { startServer } from './serve.mjs';

const argv = process.argv.slice(2);
const opt = { out: '', data: process.env.REBORN_SANDBOX_DIR || '', browser: process.env.BROWSER_PATH || '' };
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--out') opt.out = argv[++i];
  else if (argv[i] === '--data') opt.data = argv[++i];
  else if (argv[i] === '--browser') opt.browser = argv[++i];
  else { console.error(`unknown flag ${argv[i]}`); process.exit(2); }
}
if (!opt.out) { console.error('usage: node headless.mjs --out <folder outside the repo> [--data <set folder>] [--browser <exe>]'); process.exit(2); }
let OUT;
try { OUT = assertOutsideRepo(resolve(opt.out)); } catch (e) { console.error(e.message); process.exit(2); }
const CANDIDATES = [opt.browser, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean);
const browserPath = CANDIDATES.find((p) => existsSync(p));
if (!browserPath) { console.error('no Edge/Chrome found: pass --browser <path>'); process.exit(2); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = '') => { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`); };
const hardStop = setTimeout(() => { console.error('timeout: the check took longer than 150 s'); process.exit(3); }, 150000);

async function openBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'reborn-field-'));
  const child = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--mute-audio', '--window-size=900,900', 'about:blank'], { stdio: 'ignore' });
  let port = 0;
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100);
    const f = join(profile, 'DevToolsActivePort');
    if (existsSync(f)) port = +readFileSync(f, 'utf8').split('\n')[0];
  }
  if (!port) { child.kill(); throw new Error('browser did not open a debugging port'); }
  let page = null;
  for (let i = 0; i < 50 && !page; i++) {
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = list.find((t) => t.type === 'page');
    if (!page) await sleep(100);
  }
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = () => fail(new Error('websocket')); });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const p = pending.get(d.id); pending.delete(d.id); if (d.error) p.fail(new Error(d.error.message)); else p.ok(d.result); } else if (d.method) events.push(d);
  };
  const send = (method, params = {}) => new Promise((ok, fail) => { const i = ++id; pending.set(i, { ok, fail }); ws.send(JSON.stringify({ id: i, method, params })); });
  const close = async () => { try { ws.close(); } catch { /* ignore */ } child.kill(); await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ } };
  return { send, events, close };
}

async function runPass(name, base, query) {
  const dir = join(OUT, name);
  mkdirSync(dir, { recursive: true });
  const b = await openBrowser();
  const { send } = b;
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`eval failed: ${expr}`);
    return r.result.value;
  };
  const key = (type, code, k, vk) => send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: vk });
  const KEYS = { right: ['KeyD', 'd', 68], down: ['KeyS', 's', 83], space: ['Space', ' ', 32] };
  const down = (n) => key('rawKeyDown', ...KEYS[n]);
  const up = (n) => key('keyUp', ...KEYS[n]);
  const waitFor = async (expr, ms, label) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { if (await ev(expr)) return true; await sleep(50); }
    console.log(`  (timeout waiting for ${label})`);
    return false;
  };
  const shot = async (file) => { const r = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(join(dir, file), Buffer.from(r.data, 'base64')); };
  const view = (w, h) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  const F = 'window.__field';
  try {
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    await view(844, 390);
    await send('Page.navigate', { url: `${base}/${query}` });
    check(`${name}: page boots and ticks`, await waitFor(`${F} && ${F}.field.tick > 5`, 15000, 'boot'));
    console.log(`  hero set in use: ${await ev(`${F}.set`)}`);
    // walk right for about a second
    const x0 = await ev(`${F}.field.hero.pos[0]`);
    await down('right'); await sleep(1100); await up('right');
    const x1 = await ev(`${F}.field.hero.pos[0]`);
    check(`${name}: walks (x ${x0.toFixed(2)} -> ${x1.toFixed(2)} hero heights)`, x1 > x0 + 0.1);
    await sleep(200);
    // cast and capture the effect in flight
    await down('space'); await up('space');
    await sleep(350);
    await shot('landscape-day-cast.png');
    check(`${name}: cast starts`, (await ev(`${F}.field.stats.casts`)) >= 1);
    // keep casting until a dummy dies
    let kills = 0, hits = 0, guard = 0;
    while (kills < 1 && guard++ < 14) {
      await sleep(700); await down('space'); await up('space'); await sleep(250);
      kills = await ev(`${F}.field.stats.kills`); hits = await ev(`${F}.field.stats.hits`);
      if (guard === 3) await shot('landscape-day-hit.png');
    }
    check(`${name}: bolt hits and a dummy dies (hits ${hits}, kills ${kills})`, hits >= 1 && kills >= 1);
    const vfx = await ev(`${F}.vfxPeak`);
    check(`${name}: VFX core drew items (peak ${vfx})`, vfx > 0);
    check(`${name}: VFX pool refused nothing`, (await ev(`${F}.stats.poolRefused + ${F}.stats.poolCoreRefused`)) === 0);
    check(`${name}: dummy comes back after 3 s`, await waitFor(`${F}.field.stats.respawns >= 1`, 5000, 'respawn'));
    // cancel by moving: cast, then move at once
    const c0 = await ev(`${F}.field.stats.cancels`);
    await sleep(600);
    await down('space'); await up('space'); await waitFor(`${F}.field.cast && !${F}.field.cast.released`, 1000, 'cast started'); await down('down'); // let the cast start first: a press while the stick is held no longer starts a cast
    await sleep(300); await up('down');
    check(`${name}: cancel by moving before the release`, (await ev(`${F}.field.stats.cancels`)) > c0);
    // run and shoot: a press while the stick is held leaves the hero running and still sends the bolt
    await send('Page.navigate', { url: `${base}/${query.replace('runcast=0&smooth=0', 'runcast=1')}` });
    await waitFor(`${F} && ${F}.field && ${F}.field.tick > 5`, 15000, 'page ready again');
    await down('right'); await sleep(250); await down('space'); await up('space');
    const runShot = await waitFor(`${F}.field.stats.releases >= 1`, 3000, 'bolt while running');
    check(`${name}: run and shoot (bolt out, still running, no cancel)`, runShot && (await ev(`${F}.field.hero.state === 'walk' && ${F}.field.stats.cancels === 0`)));
    await up('right');
    // night toggle, then portrait, then back to day
    await ev("document.getElementById('bGround').click()");
    await sleep(700);
    await down('space'); await up('space'); await sleep(300);
    await shot('landscape-night-cast.png');
    await view(390, 844); await sleep(500);
    await shot('portrait-night.png');
    await ev("document.getElementById('bGround').click()");
    await sleep(300);
    await shot('portrait-day.png');
    // touch joystick and cast button (portrait), through touch emulation
    await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await sleep(900);
    const z0 = await ev(`${F}.field.hero.pos[1]`);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 640, id: 1 }] });
    for (let i = 1; i <= 8; i++) { await send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 90, y: 640 + i * 8, id: 1 }] }); await sleep(100); }
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const z1 = await ev(`${F}.field.hero.pos[1]`);
    check(`${name}: touch joystick moves the hero (z ${z0.toFixed(2)} -> ${z1.toFixed(2)})`, Math.abs(z1 - z0) > 0.05);
    const box = await ev("(()=>{const r=document.getElementById('cast').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
    const n0 = await ev(`${F}.field.stats.casts`);
    await sleep(900);
    await send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box[0], y: box[1], id: 2 }] });
    await send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await sleep(300);
    check(`${name}: touch cast button casts`, (await ev(`${F}.field.stats.casts`)) > n0);
    console.log(`  fps shown by the page (headless, software): ${await ev(`${F}.fps`)}`);
    const errs = b.events.filter((e) => e.method === 'Runtime.exceptionThrown'
      || (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error')
      || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
    for (const e of errs) console.log('  console error:', JSON.stringify(e.params).slice(0, 300));
    check(`${name}: no console errors`, errs.length === 0, `(${errs.length})`);
  } catch (e) {
    check(`${name}: run completed (${e.message})`, false);
  } finally { await b.close(); }
}

const passes = [];
const hasSet = opt.data && existsSync(join(opt.data, 'sets.json'));
if (hasSet) passes.push(['art-set', opt.data, '?runcast=0&smooth=0']); // the checks below test the plain cast / cancel rules
passes.push(['placeholder', join(OUT, '_no_data'), '?set=placeholder&runcast=0&smooth=0']);
for (const [name, data, query] of passes) {
  const { server, port } = await startServer({ data, port: 0 });
  try { await runPass(name, `http://127.0.0.1:${port}`, query); } finally { server.close(); }
}
clearTimeout(hardStop);
if (!hasSet) console.log('note: no hero set folder given: only the placeholder pass ran');
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad}/${results.length} checks passed; screenshots in ${OUT}`);
process.exit(bad ? 1 : 0);
