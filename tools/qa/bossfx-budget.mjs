// W2-G: budget + reserved-colour table from tools/qa/bossfx-shots.mjs stats (same scripted fight, flag off vs on, same ticks).
// Usage: node tools/qa/bossfx-budget.mjs <statsDir> <out.json>   -> prints Markdown tables per tier
// After QA-G (2026-12-02) the headline is the WHOLE-FRAME delta: calls / tris of the flag-on frame minus the flag-off frame at the
// same tick (it counts anything the prototype changes, e.g. how long the boss model stays on screen), not only the module's meshes.
// The "overlap" moment exists only with the flag on (a synthetic worst case), so it has the in-frame (module meshes) delta only.
// Reserved colours: the owner's HSV rule (hue within 15 deg of #FF7A1A / #FF3355, S >= 0.6, V >= 0.5) on the final pixels outside
// the warning mask; new = present only with the module (per pixel vs the same frame rendered flag-off), inherited = also flag off.
import fs from 'node:fs';
import path from 'node:path';

const [dir = 'tools/qa/out/bossfx', outJson] = process.argv.slice(2);
const res = {};
const rows = [], colour = [];
const mx = (list) => list.reduce((a, b) => (b === null || b === undefined ? a : Math.max(a, b)), -Infinity);
for (const tier of ['low', 'medium', 'high']) {
  const f = (m) => path.join(dir, `stats-${tier}-${m}.json`);
  if (!fs.existsSync(f('on')) || !fs.existsSync(f('off'))) continue;
  const on = JSON.parse(fs.readFileSync(f('on'))), off = JSON.parse(fs.readFileSync(f('off')));
  const t = { moments: {}, max: {} };
  for (const [k, list] of Object.entries(on.moments)) {
    const offList = off.moments[k] ?? [];
    const per = list.map((m, i) => {
      const o = offList[i];
      return { callsOff: o?.calls ?? null, callsOn: m.calls, dCalls: o ? m.calls - o.calls : null, inFrame: m.calls - m.callsNoFx, dTris: o ? m.tris - o.tris : null, inFrameTris: m.tris - m.trisNoFx,
        strictOn: m.strictOutside, strictOffRun: o?.strictOutside ?? null, strictNew: m.strictNew, newMesh: m.strictNewMesh ?? null, newLight: m.strictNewLight ?? null, newTiny: m.strictNewTiny ?? null, strictInherited: m.strictInherited, strictGone: m.strictGone };
    });
    const whole = offList.length > 0;
    t.moments[k] = {
      frames: per.length, wholeFrame: whole, callsOffMax: mx(per.map((p) => p.callsOff)), callsOnMax: mx(per.map((p) => p.callsOn)),
      addCallsMax: whole ? mx(per.map((p) => p.dCalls)) : null, addTrisMax: whole ? mx(per.map((p) => p.dTris)) : null,
      addCallsInFrameMax: mx(per.map((p) => p.inFrame)), addTrisInFrameMax: mx(per.map((p) => p.inFrameTris)),
      playerChangedMax: mx(list.map((m) => m.playerChanged)), teleEdgeChangedMax: mx(list.map((m) => m.teleEdgeChanged)), teleChangedMax: mx(list.map((m) => m.teleChanged)),
      strictOnMax: mx(per.map((p) => p.strictOn)), strictOffRunMax: whole ? mx(per.map((p) => p.strictOffRun)) : null,
      strictNewMax: mx(per.map((p) => p.strictNew)), newMeshMax: mx(per.map((p) => p.newMesh)), newLightMax: mx(per.map((p) => p.newLight)), newTinyMax: mx(per.map((p) => p.newTiny)), strictNewSum: per.reduce((a, p) => a + (p.strictNew ?? 0), 0), strictInheritedMax: mx(per.map((p) => p.strictInherited)), strictGoneMax: mx(per.map((p) => p.strictGone)),
      per,
    };
    const M = t.moments[k];
    rows.push(`| ${tier} | ${k} | ${whole ? M.callsOffMax : 'n/a (flag on only)'} | ${M.callsOnMax} | ${whole ? '+' + M.addCallsMax : 'n/a'} | ${whole ? '+' + M.addTrisMax : 'n/a'} | +${M.addCallsInFrameMax} | ${M.playerChangedMax} | ${M.teleEdgeChangedMax} |`);
    colour.push(`| ${tier} | ${k} | ${per.map((p) => p.strictOn).join(' / ')} | ${whole ? per.map((p) => p.strictOffRun).join(' / ') : 'n/a'} | ${per.map((p) => p.strictNew).join(' / ')} | ${per.map((p) => p.newMesh).join(' / ')} | ${per.map((p) => p.newLight).join(' / ')} | ${per.map((p) => p.strictInherited).join(' / ')} | ${per.map((p) => p.strictGone).join(' / ')} |`);
  }
  const all = (o, key) => Math.max(...Object.values(o.moments).flat().map((m) => m[key]));
  const ms = Object.values(t.moments);
  t.max = {
    addCalls: mx(ms.map((m) => m.addCallsMax)), addTris: mx(ms.map((m) => m.addTrisMax)), addCallsInFrame: mx(ms.map((m) => m.addCallsInFrameMax)),
    strictNew: mx(ms.map((m) => m.strictNewMax)), newMesh: mx(ms.map((m) => m.newMeshMax)), newLight: mx(ms.map((m) => m.newLightMax)), newTiny: mx(ms.map((m) => m.newTinyMax)), renderer: on.renderer ?? null, programsOff: all(off, 'programs'), programsOn: all(on, 'programs'), texturesOff: all(off, 'textures'), texturesOn: all(on, 'textures'),
    geometriesOff: all(off, 'geometries'), geometriesOn: all(on, 'geometries'), callsOffPeak: all(off, 'calls'), callsOnPeak: all(on, 'calls'),
  };
  res[tier] = t;
}
console.log('| tier | moment | calls off (max) | calls on (max) | + calls whole frame (on - off, same tick, max) | + tris whole frame (max) | + calls module meshes (same frame) | player px changed | warning-edge px changed |');
console.log('|---|---|---|---|---|---|---|---|---|');
console.log(rows.join('\n'));
console.log();
console.log('| tier | moment | reserved-hue px outside warnings, flag on (per frame) | same, flag-off run | new (only with the module) | of which: by its meshes | of which: by its lighting | inherited (also flag off) | removed by the module |');
console.log('|---|---|---|---|---|---|---|---|---|');
console.log(colour.join('\n'));
console.log();
for (const [tier, t] of Object.entries(res)) console.log(tier, JSON.stringify(t.max));
if (outJson) fs.writeFileSync(outJson, JSON.stringify(res, null, 1));
