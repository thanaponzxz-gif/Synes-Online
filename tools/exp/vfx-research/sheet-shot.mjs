// Contact sheet of the texture folder served at /tex (for picking pieces). node tools/exp/vfx-research/sheet-shot.mjs <out.png> [base]
import fs from 'node:fs';
import { chromium } from '../../qa/pw.mjs';
const out = process.argv[2] || 'sheet.png';
const base = process.argv[3] || 'http://127.0.0.1:8791';
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const browser = await chromium.launch(fs.existsSync(edge) ? { executablePath: edge } : {});
const page = await browser.newPage({ viewport: { width: 1012, height: 940 } });
await page.goto(`${base}/sheet.html`);
await page.waitForFunction('window.ready === true');
await page.screenshot({ path: out, fullPage: true });
await browser.close();
console.log('wrote', out);
