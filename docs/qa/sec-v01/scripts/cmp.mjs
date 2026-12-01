import fs from 'node:fs'; const r = JSON.parse(fs.readFileSync(process.argv[2]));
const b = r.static.before, a = r.static.after;
console.log('files', r.notes.files.length, 'rootFiles', r.notes.rootFileCount);
console.log('== static diffs / evil');
for (const k of Object.keys(b)) { const x = b[k], y = a[k]; const same = JSON.stringify(x) === JSON.stringify(y); if (!same || x.leak || y.leak || /\.\./.test(k)) console.log(same ? 'SAME' : 'DIFF', k.slice(0,70), 'B', x.status, x.leak ? 'LEAK' : '', 'A', y.status, y.leak ? 'LEAK' : ''); }
console.log('== normal files all identical?', Object.keys(b).filter(k => /\[ae=/.test(k)).every(k => JSON.stringify(b[k]) === JSON.stringify(a[k]) && b[k].sha === b[k].ondisk), Object.keys(b).filter(k => /\[ae=/.test(k)).length);
console.log('== api diffs');
for (const k of Object.keys(r.api.before)) { if (k.startsWith('__') || k==='rate'||k==='too-large') continue; const x = JSON.stringify(r.api.before[k]), y = JSON.stringify(r.api.after[k]); console.log(x === y ? 'SAME' : 'DIFF', k, '|B', x.slice(0,110), x===y?'':'|A '+y.slice(0,110)); }
console.log(JSON.stringify(r.api.before['too-large']), '\n', JSON.stringify(r.api.after['too-large']));
console.log(JSON.stringify(r.api.before.rate), '\n', JSON.stringify(r.api.after.rate), '\n', JSON.stringify(r.api.after.trustOn, null, 1));
console.log('logs B', r.api.before.__serverLog, '\nA', r.api.after.__serverLog);
