// Thai report (plain markdown) for the sheet build.
import type { BuildSummary } from './build.ts';

const f2 = (n: number) => (Number.isFinite(n) ? n.toFixed(2) : '-');
const ST: Record<string, string> = { pass: 'ผ่าน', warn: 'ผ่านแต่มีข้อสังเกต', fail: 'ไม่ผ่าน' };

export function renderReportTh(s: BuildSummary): string {
  const L: string[] = [];
  L.push(`# รายงานการตัดและตรวจชีทแอนิเมชัน: ${s.id}`, '');
  L.push(`- เฟรมทั้งหมด ${s.totals.frames} · ผ่าน ${s.totals.pass} · ผ่านแต่มีข้อสังเกต ${s.totals.warn} · ไม่ผ่าน ${s.totals.fail} · ช่องว่าง/ไม่มีภาพ ${s.totals.missing}`);
  L.push(`- ชุดสี (palette): ${s.hasPalette ? 'มี (แก้สีและตรวจสีแล้ว)' : 'ไม่มี (ข้ามการแก้สีและการตรวจสี)'}`);
  if (s.sandbox) L.push(`- ชุดสำหรับหน้าทดสอบ sandbox: เขียนแล้ว${s.sandbox.hasIdle ? '' : ' (ยังไม่มีคลิป idle หน้า sandbox จะไม่โหลดชุดนี้)'}${s.sandbox.skipped.length ? ` · ข้ามชีท: ${s.sandbox.skipped.join(', ')}` : ''}`);
  L.push('- ตัวเลขทั้งหมดเป็นค่าเริ่มต้นเพื่อทดลอง ยังไม่ผ่านการทดสอบบน PC / Android / iPhone', '');
  for (const r of s.sheets) {
    L.push(`## ชีท ${r.id}`, '');
    L.push(`- pivot ของชีท (หนึ่งค่าต่อชีท): [${r.plan.pivot.map(v => +v.toFixed(1)).join(', ')}] · ช่อง ${r.layout.size}px สเกลไกด์ ${r.layout.scale.toFixed(3)}${r.layout.fits ? '' : ' (ไม่พอดีช่อง)'}`);
    if (r.joint) L.push(`- ปรับภาพครั้งเดียวทั้งชีท: สเกล ${r.joint.s.toFixed(4)} · เลื่อน (${f2(r.joint.dx)}, ${f2(r.joint.dy)}) พิกเซล · IoU เฉลี่ยกับไกด์ ${r.joint.meanIoU.toFixed(3)}`);
    if (r.missing.length) L.push(`- ไม่พบภาพในช่อง: ${r.missing.join(', ')}`);
    for (const w of r.warnings) L.push(`- ข้อสังเกต: ${w}`);
    if (r.colour.length) {
      L.push('- แก้สีหนึ่งเวกเตอร์ต่อวัสดุต่อชีท (ใช้ค่าเดียวกันกับทุกเฟรม):');
      for (const c of r.colour) L.push(`  - ${c.material}: ΔLab [${c.offset.join(', ')}] จาก ${c.samples} ตัวอย่าง · ${c.applied ? 'ใช้แล้ว' : `ไม่ใช้ (${c.reason})`}`);
    }
    const dep = Object.entries(r.diagnostic);
    if (dep.length) {
      const worst = dep.map(([id, d]) => ({ id, ...d })).sort((a, b) => Math.abs(b.scale - 1) - Math.abs(a.scale - 1))[0];
      L.push(`- ตัวเลขวินิจฉัย (ไม่ได้นำไปใช้จริง): ถ้าจัดทีละเฟรม เฟรมที่ห่างสุด ${worst.id} สเกล ${worst.scale} เลื่อน (${worst.dx}, ${worst.dy})`);
    }
    if (r.check) {
      L.push('', '| เฟรม | สถานะ | IoU 64/128 | เหตุผล |', '|---|---|---|---|');
      for (const fr of r.check.report.frames) L.push(`| ${fr.id} | ${ST[fr.status]} | ${fr.iou ? `${fr.iou[64]} / ${fr.iou[128]}` : '-'} | ${[...fr.reasonsTh, ...fr.warningsTh].join('; ').replace(/\|/g, '/') || '-'} |`);
      for (const c of r.check.report.clips) if (c.reasonsTh.length) L.push('', `ข้อสังเกตคลิป ${c.clip}: ${c.reasonsTh.join('; ')}`);
    }
    L.push('');
  }
  L.push('ไฟล์: frames/ (เฟรมพร้อมใช้ ขนาดแคนวาส) · cut/ (ช่องที่ตัดแล้ว) · guide-sheets/ · sandbox/ · atlas-input/ · frames.json · report.json · contact_*.png');
  return L.join('\n') + '\n';
}
