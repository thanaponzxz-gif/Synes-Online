// Contact sheet of the A1 set (team B intake check): every file alone, then the 7 buttons composed, on sand and plum.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'file:///C:/Users/PC-01/Documents/ChatGPT/Synes%20Online/Synes-Online/.claude/worktrees/free-roam/tools/qa/pw.mjs';
const inbox = process.argv[2], out = process.argv[3];
const uri = (n) => 'data:image/png;base64,' + fs.readFileSync(path.join(inbox, n + '.png')).toString('base64');
const ICONS = ['ui_icon_echo_needle_v01', 'ui_icon_shadow_thread_v01', 'ui_icon_resonant_knot_v01', 'ui_icon_lumen_loom_v01', 'ui_potion_full_v02', 'ui_icon_dodge_v01'];
const btn = (frame, icon, d, k) => `<span class="b" style="width:${d}px;height:${d}px"><img src="${uri(frame)}" style="width:100%;height:100%"><img src="${uri(icon)}" style="position:absolute;left:50%;top:50%;width:${d * k}px;height:${d * k}px;transform:translate(-50%,-50%)"></span>`;
const row = (d) => ICONS.map((i) => btn('ui_btn_frame_v02', i, d, 0.6)).join('') + btn('ui_btn_attack_frame_v01', 'ui_icon_attack_katana_v01', Math.round(d * 1.55), 0.6);
const alone = ['ui_btn_frame_v02', 'ui_btn_attack_frame_v01', 'ui_icon_attack_katana_v01', 'ui_icon_dodge_v01', ...ICONS.slice(0, 5)].map((n) => `<figure><img src="${uri(n)}" style="width:128px;height:128px"><figcaption>${n.replace('ui_', '')}</figcaption></figure>`).join('');
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;font:11px sans-serif;color:#fff}section{padding:14px 16px}.sand{background:#d9b47c;color:#2a1c10}.plum{background:#2a2140}
figure{display:inline-block;margin:0 8px 6px 0;text-align:center}.b{position:relative;display:inline-block;margin:0 10px 0 0;vertical-align:middle}h4{margin:10px 0 6px}</style>
${['sand', 'plum'].map((c) => `<section class="${c}"><h4>each file, 128 px</h4>${alone}<h4>7 buttons composed (icon = 60% of the frame), 44 px</h4>${row(44)}<h4>62 px</h4>${row(62)}<h4>132 px (3x of 44)</h4>${row(132)}</section>`).join('')}`;
const browser = await chromium.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
await page.setContent(html); await page.waitForTimeout(400);
await page.screenshot({ path: out, fullPage: true });
await browser.close();
