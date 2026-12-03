const fs=require('fs');
const out=[];
for(const t of ['low','medium','high']){
 const a=JSON.parse(fs.readFileSync(`raw/game-${t}/game-${t}-numbers.json`));
 for(const r of a.table){const f=x=>x?`${x.calls}/${x.tris}/${x.programs}/${x.textures}`:'-';
  const fx=a.frames.v2[r.effect].numbers.map(n=>n.fxTris).join('·');
  out.push(`${t} ${r.effect}: off ${f(r.off)} v2 ${f(r.v2)} (batch off ${r.v2.split?.without.calls}) fxTris ${fx}`);}
}
console.log(out.join('\n'));
