// Top-down plan of the windleaf forest layout (the owner's stage 3, ADR-022) for the owner and team A to review, drawn from the level
// data itself (shared/data/ninjaWindleaf.ts) and the dressing's fixed pieces (src/render/windleaf.ts), with the DES-017 layout that the
// frost lake (stage 2) uses as a small inset for comparison. North (-z, where the camera looks) is up.
//   node --experimental-strip-types --no-warnings tools/qa/layout-plan.mjs [outDir=docs/qa/windleaf-layout]
// Writes plan.svg always; plan.png too when Playwright + Edge are there (NODE_PATH of the Codex runtime, as the other QA tools).
import fs from 'node:fs'; import path from 'node:path';
const { NINJA_WINDLEAF_LEVEL: L, WINDLEAF_ROUTE } = await import('../../shared/data/ninjaWindleaf.ts');
const { NINJA_STAGE2_FROST_LEVEL: G } = await import('../../shared/data/ninjaStage2.ts');
const { WINDLEAF } = await import('../../src/render/windleaf.ts');
const out = process.argv[2] ?? 'docs/qa/windleaf-layout';
fs.mkdirSync(out, { recursive: true });

const X0 = -34, X1 = 34, Z0 = -100, Z1 = 16;
const panel = (lv, s, ox, oy, full) => {
  const X = (x) => ox + (x - X0) * s, Y = (z) => oy + (z - Z0) * s, parts = [];
  const shape = (sh, fill, stroke, extra = '') => sh.type === 'circle'
    ? `<circle cx="${X(sh.x)}" cy="${Y(sh.z)}" r="${sh.r * s}" fill="${fill}" stroke="${stroke}" ${extra}/>`
    : `<line x1="${X(sh.ax)}" y1="${Y(sh.az)}" x2="${X(sh.bx)}" y2="${Y(sh.bz)}" stroke="${fill}" stroke-width="${sh.r * 2 * s}" stroke-linecap="round"/>`;
  parts.push(`<rect x="${ox}" y="${oy}" width="${(X1 - X0) * s}" height="${(Z1 - Z0) * s}" fill="#1f3b33" rx="6"/>`);
  if (full) for (const c of WINDLEAF.creeks) parts.push(`<polyline points="${c.pts.map(([x, z]) => `${X(x)},${Y(z)}`).join(' ')}" fill="none" stroke="#5cf2e6" stroke-opacity="0.85" stroke-width="${c.r * 2 * s}" stroke-linecap="round" stroke-linejoin="round"/>`);
  for (const sh of lv.walkable) parts.push(shape(sh, sh.gate ? '#b9ad8a' : '#d8cfae', 'none'));
  for (const o of lv.obstacles) {
    const col = o.kind === 'water' ? '#2fa7b0' : o.kind === 'tree' ? '#2e7d4f' : o.model === 'crystal_cluster' ? '#5cf2e6' : o.kind === 'prop' ? '#8a8378' : '#7d8794';
    parts.push(`<circle cx="${X(o.x)}" cy="${Y(o.z)}" r="${Math.max(1.5, o.r * s)}" fill="${col}" stroke="#10241e" stroke-width="0.8"/>`);
  }
  for (const g of lv.gates) { const h = g.width / 2; parts.push(`<line x1="${X(g.x - g.dirx * h)}" y1="${Y(g.z - g.dirz * h)}" x2="${X(g.x + g.dirx * h)}" y2="${Y(g.z + g.dirz * h)}" stroke="#ffc857" stroke-width="${full ? 4 : 2}" stroke-linecap="round"/>`); }
  for (const p of lv.pillars) parts.push(`<rect x="${X(p.x) - p.r * s}" y="${Y(p.z) - p.r * s}" width="${p.r * 2 * s}" height="${p.r * 2 * s}" fill="#a78bfa" stroke="#10241e"/>`);
  parts.push(`<circle cx="${X(lv.spring.x)}" cy="${Y(lv.spring.z)}" r="${lv.spring.r * s}" fill="none" stroke="#5cf2e6" stroke-width="2" stroke-dasharray="3 2"/>`);
  parts.push(`<path d="M${X(lv.boss.x)},${Y(lv.boss.z) - 9} l9,9 l-9,9 l-9,-9 z" fill="#a78bfa" stroke="#fff" stroke-width="1.2"/>`);
  for (const sp of lv.spawns) {
    const cx = X(sp.x), cy = Y(sp.z), col = sp.group === 'clearing' ? '#ff9ec7' : sp.group === 'hollow' ? '#a78bfa' : '#ffffff';
    parts.push(sp.kind === 'thornling' ? `<path d="M${cx},${cy - 4} l4,7 l-8,0 z" fill="${col}" stroke="#10241e" stroke-width="0.8"/>` : `<circle cx="${cx}" cy="${cy}" r="3" fill="${col}" stroke="#10241e" stroke-width="0.8"/>`);
  }
  if (full) {
    const [bx, bz] = WINDLEAF.bridge, a = lv.walkable.find((w) => w.id === 'approach'), deg = Math.atan2(a.bx - a.ax, a.bz - a.az) * 180 / Math.PI;
    parts.push(`<rect x="${X(bx) - WINDLEAF.bridgeW / 2 * s}" y="${Y(bz) - WINDLEAF.bridgeLen / 2 * s}" width="${WINDLEAF.bridgeW * s}" height="${WINDLEAF.bridgeLen * s}" fill="#6b4a2f" stroke="#e9d2a6" transform="rotate(${-deg} ${X(bx)} ${Y(bz)})"/>`);
    for (const [x, z] of WINDLEAF.lanterns) parts.push(`<circle cx="${X(x)}" cy="${Y(z)}" r="2.6" fill="#ffc857"/>`);
    const [fx, fz, fr] = WINDLEAF.ford; parts.push(`<circle cx="${X(fx)}" cy="${Y(fz)}" r="${fr * s}" fill="none" stroke="#e9f2f0" stroke-dasharray="2 2"/>`);
    parts.push(`<polyline points="${WINDLEAF_ROUTE.map(([x, z]) => `${X(x)},${Y(z)}`).join(' ')}" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#arr)"/>`);
  }
  return { svg: parts.join('\n'), X, Y };
};

const S = 7, W = (X1 - X0) * S, H = (Z1 - Z0) * S, PAD = 20, inset = 2.5, IW = Math.ceil((X1 - X0) * inset), RW = 300; // right column: legend + the DES-017 inset
const main = panel(L, S, PAD, 70, true), old = panel(G, inset, PAD * 2 + W, 380, false);
const t = (x, y, s, size = 13, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="#fff" ${extra}>${s}</text>`;
const lab = (n, s, x, z, dx = 10, dy = 0) => t(main.X(x) + dx, main.Y(z) + dy, `(${n}) ${s}`, 13, 'font-weight="700" stroke="#10241e" stroke-width="3" paint-order="stroke"');
const labels = [
  lab(1, 'ลานต้นน้ำ (ค่าย)', 0, 1, 34, 4), lab(2, 'ท่าข้ามลำธาร', -6, -10.6, 14, 0), lab(3, 'ลานเฟิร์น', -12, -20, -96, 4),
  lab(4, 'ทางคู่สันผลึก', -6, -31, -150, 0), lab(5, 'ดงวงแหวนใบลม', 5, -46, 40, -10), t(main.X(5) + 40, main.Y(-46) + 6, '(ประตู A เปิดเมื่อ 8 ตัวล้ม)', 11, 'stroke="#10241e" stroke-width="3" paint-order="stroke"'), lab('5ข', 'ถ้ำผลึก', 24, -60, -30, 58), t(main.X(24) - 30, main.Y(-60) + 72, '(ไม่บังคับ)', 11, 'stroke="#10241e" stroke-width="3" paint-order="stroke"'),
  lab(6, 'สะพานราก', -4.8, -56.3, 14, 4), lab(7, 'น้ำพุ (จุดเซฟ)', -7.7, -61, 18, 8), lab(8, 'ลานบอส + เสา 4 ต้น', -13, -85, 60, 4),
  t(main.X(-2.25) + 10, main.Y(-52.2) - 6, 'A', 14, 'fill="#ffc857" font-weight="700"'), t(main.X(-11.85) + 10, main.Y(-73.05) + 4, 'B', 14, 'fill="#ffc857" font-weight="700"'),
];
const legend = [['#d8cfae', 'พื้นที่เดิน'], ['#b9ad8a', 'พื้นที่หลังประตู'], ['#5cf2e6', 'ลำธาร / ผลึก (มีการชน)'], ['#2fa7b0', 'บ่อน้ำ'], ['#2e7d4f', 'ต้นไม้กำบัง (มีการชน)'], ['#ffc857', 'ประตู A/B · ตะเกียง'],
  ['#ffffff', 'มอนทางเดิน (○ พัฟแคป △ ธอร์นลิง)'], ['#ff9ec7', 'มอนดงใบลม 8 ตัว'], ['#a78bfa', 'มอนถ้ำ · บอส ◆ · เสา ■']]
  .map(([c, s], i) => `<rect x="${PAD * 2 + W}" y="${80 + i * 22}" width="14" height="14" fill="${c}"/>` + t(PAD * 2 + W + 20, 92 + i * 22, s, 12));
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${PAD * 3 + W + RW}" height="${H + 100}" font-family="Sarabun, Tahoma, sans-serif">
<defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#fff"/></marker></defs>
<rect width="100%" height="100%" fill="#13221d"/>
${t(PAD, 30, 'ผังใหม่ ด่าน 3 ป่าใบลมผลึก (ruleset ninja-windleaf-1) · ทีม B ร่างแทนทีม A (ADR-016/022) · ร่าง รอตรวจ', 16, 'font-weight="700"')}
${t(PAD, 52, 'มองจากด้านบน · ทิศเหนือ (−z) อยู่ด้านบน = ทิศที่กล้องมอง · 1 ช่อง = 1 ม. × 7 px · เส้นประขาว = ทางที่บอททดสอบเดิน', 12)}
${main.svg}
${labels.join('\n')}
${legend.join('\n')}
${t(PAD * 2 + W, 362, 'ผังเดิม DES-017 (ตอนนี้ = ด่าน 2 หิมะ)', 12, 'font-weight="700"')}
${old.svg}
</svg>`;
fs.writeFileSync(path.join(out, 'plan.svg'), svg);
try {
  const { chromium } = await import('./pw.mjs');
  const edge = process.env.SYNES_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  const b = await chromium.launch({ timeout: 60000, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(fs.existsSync(edge) ? { executablePath: edge } : {}) });
  const p = await b.newPage({ viewport: { width: PAD * 3 + W + RW, height: H + 100 } });
  await p.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  await p.screenshot({ path: path.join(out, 'plan.png') });
  await b.close();
  console.log('plan.svg + plan.png ->', out);
} catch (e) { console.log('plan.svg ->', out, '(no PNG:', e.message, ')'); }
process.exit(0);
