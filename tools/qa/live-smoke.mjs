// After a Pages update (synes-pm skill §F step 5): open the live link, start a run, list page errors, console errors and any
// response >= 400 (except /api/health, which a static host never has).   node tools/qa/live-smoke.mjs <url> [tier=low] [sec=20] [extraQuery]
import fs from 'node:fs';
import { chromium } from './pw.mjs';
const [url, tier = 'low', secArg = '20', extra = ''] = process.argv.slice(2); // extra: more query, e.g. '&stage=2'
if (!url) { console.error('usage: live-smoke.mjs <url> [tier] [sec]'); process.exit(2); }
const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
const [vw, vh] = (process.env.SYNES_VIEWPORT || '844x390').split('x').map(Number); // SYNES_VIEWPORT=390x844 = portrait
const page = await browser.newPage({ viewport: { width: vw, height: vh } });
const pageErrors = [], consoleErrors = [], bad = [], health = [], favicon = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
// DevTools network log: also sees what Playwright's response event does not (the browser's own favicon request)
const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable');
cdp.on('Network.responseReceived', (e) => { const r = e.response; if (r.status >= 400) (r.url.includes('/api/health') ? health : r.url.endsWith('/favicon.ico') ? favicon : bad).push(`${r.status} ${r.url}`); });
await page.goto(`${url.replace(/\/?$/, '/')}?offline&q=${tier}&bot=1&seed=3${extra}&nc=${Date.now()}`);
await page.waitForFunction(() => window.__synes?.state === 'playing', null, { timeout: 180000 });
await page.waitForTimeout(+secArg * 1000);
const js = await page.evaluate(() => [...document.scripts].map((s) => s.src.split('/').pop()).filter(Boolean));
const out = { url, tier, scripts: js, state: await page.evaluate(() => window.__synes.state), pageErrors, consoleErrors, bad, health404: health, favicon404: favicon, note: 'each 404 also prints one console error; /api/health (no server on a static host) and the browser own favicon.ico are expected' };
console.log(JSON.stringify(out, null, 1));
await browser.close();
process.exit(pageErrors.length || bad.length ? 1 : 0);
