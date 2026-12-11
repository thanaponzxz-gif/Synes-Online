// Optional short FUNCTIONAL smoke using pre-installed Edge; not a device or performance test.
// Run only while serve.mjs is on 8095. No downloads, no persistent user profile, no timings reported.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const browser = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const evidence = path.join(here, 'evidence'); fs.mkdirSync(evidence, { recursive: true });
const results = [];
for (const engine of ['pixi', 'three']) {
  const screenshot = path.join(evidence, `smoke-${engine}.png`);
  let result;
  try { result = execFileSync(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--disable-background-mode', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
    '--window-size=960,720', '--virtual-time-budget=1500', '--timeout=10000', '--dump-dom', `--screenshot=${screenshot}`,
    `--user-data-dir=${path.join(here, '.cache', 'edge-smoke')}`, `http://127.0.0.1:8095/?engine=${engine}&tier=low&zoom=wide&n=0`],
  { encoding: 'utf8', timeout: 20000, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); }
  catch (error) {
    const gpuBlocked = String(error.stderr).includes("GPU process isn't usable");
    results.push({ engine, functionalStartup: false, status: 'BLOCKED', exitCode: error.status,
      reason: gpuBlocked ? 'Headless Edge GPU process unavailable in execution environment; page not reached.' : 'Browser command failed or timed out.',
      caveat: 'No device/performance result. No browser sandbox overrides attempted.' });
    break; // Do not repeatedly launch a failing GPU process.
  }
  fs.writeFileSync(path.join(evidence, `smoke-${engine}.html`), result);
  const live = result.match(/<pre id="live">([\s\S]*?)<\/pre>/)?.[1] ?? '';
  const ok = live.includes(engine === 'pixi' ? 'Pixi 8.23.0 / WebGL' : 'Three r187 / WebGL2');
  results.push({ engine, functionalStartup: ok, live, screenshot: path.basename(screenshot),
    caveat: 'Headless Edge / SwiftShader only; device performance, thermal, Safari and mobile NOT TESTED.' });
}
fs.writeFileSync(path.join(evidence, 'smoke.json'), JSON.stringify(results, null, 2) + '\n');
console.log(JSON.stringify(results, null, 2));
if (results.some(r => !r.functionalStartup)) process.exitCode = 1;
