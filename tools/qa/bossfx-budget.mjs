// W2-G: budget table from tools/qa/bossfx-shots.mjs stats (same scripted fight, flag off vs on, same frames).
// Usage: node tools/qa/bossfx-budget.mjs <statsDir> <out.json>   -> prints a Markdown table per tier
import fs from 'node:fs';
import path from 'node:path';

const [dir = 'tools/qa/out/bossfx', outJson] = process.argv.slice(2);
const res = {};
const rows = [];
for (const tier of ['low', 'medium', 'high']) {
  const f = (m) => path.join(dir, `stats-${tier}-${m}.json`);
  if (!fs.existsSync(f('on')) || !fs.existsSync(f('off'))) continue;
  const on = JSON.parse(fs.readFileSync(f('on'))), off = JSON.parse(fs.readFileSync(f('off')));
  const t = { moments: {}, max: {} };
  for (const [k, list] of Object.entries(on.moments)) {
    const offList = off.moments[k] ?? [];
    const per = list.map((m, i) => ({ callsOff: offList[i]?.calls ?? null, callsOn: m.calls, dCalls: offList[i] ? m.calls - offList[i].calls : null, inFrame: m.calls - m.callsNoFx, dTris: offList[i] ? m.tris - offList[i].tris : null, inFrameTris: m.tris - m.trisNoFx }));
    const mx = (key) => Math.max(...per.map((p) => p[key] ?? -Infinity));
    t.moments[k] = { frames: per.length, callsOffMax: mx('callsOff'), callsOnMax: mx('callsOn'), addCallsMax: mx('dCalls'), addCallsInFrameMax: mx('inFrame'), addTrisMax: mx('dTris'), addTrisInFrameMax: mx('inFrameTris'),
      playerChangedMax: Math.max(...list.map((m) => m.playerChanged)), teleEdgeChangedMax: Math.max(...list.map((m) => m.teleEdgeChanged)), teleChangedMax: Math.max(...list.map((m) => m.teleChanged)) };
    rows.push(`| ${tier} | ${k} | ${Number.isFinite(t.moments[k].callsOffMax) ? t.moments[k].callsOffMax : 'n/a (flag on only)'} | ${t.moments[k].callsOnMax} | +${t.moments[k].addCallsInFrameMax} | +${t.moments[k].addTrisInFrameMax} | ${t.moments[k].playerChangedMax} | ${t.moments[k].teleEdgeChangedMax} |`);
  }
  const all = (o, key) => Math.max(...Object.values(o.moments).flat().map((m) => m[key]));
  t.max = { addCalls: Math.max(...Object.values(t.moments).map((m) => m.addCallsInFrameMax)), addTris: Math.max(...Object.values(t.moments).map((m) => m.addTrisInFrameMax)),
    programsOff: all(off, 'programs'), programsOn: all(on, 'programs'), texturesOff: all(off, 'textures'), texturesOn: all(on, 'textures'), geometriesOff: all(off, 'geometries'), geometriesOn: all(on, 'geometries') };
  res[tier] = t;
}
console.log('| tier | moment | calls off (max) | calls on (max) | + calls from boss fx (same frame) | + tris | player px changed | warning-edge px changed |');
console.log('|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
console.log();
for (const [tier, t] of Object.entries(res)) console.log(tier, JSON.stringify(t.max));
if (outJson) fs.writeFileSync(outJson, JSON.stringify(res, null, 1));
