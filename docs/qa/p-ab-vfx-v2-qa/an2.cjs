const fs=require('fs');const out=[];
for(const f of ['safety-ult-medium','safety-s2-medium','safety-rest-medium','safety-ult-high']){
 const d=JSON.parse(fs.readFileSync(`raw/${f}.json`));
 for(const [k,v] of Object.entries(d)){const R=v.rows;
  const mx=Math.max(...R.map(r=>Math.abs(r.dMean)));
  let rev=0,last=0;for(const r of R){const s=Math.abs(r.dMean)>0.02?Math.sign(r.dMean):0;if(s&&last&&s!==last)rev++;if(s)last=s;}
  const add=Math.max(...R.map(r=>r.resOn-r.resOff));
  const rat=R.filter(r=>r.resOff>200).map(r=>r.resOn/r.resOff);const minRat=rat.length?Math.min(...rat):null;
  const fb=R.map(r=>r.playerFracBright).filter(x=>x!=null);const pp=R.map(r=>r.playerPx).filter(x=>x>0);
  out.push({run:f.replace('safety-',''),case:k,maxAbsDeltaMeanLum:+mx.toFixed(4),reversals:rev,maxMeanLum:Math.max(...R.map(r=>r.mean)),addedReservedPxMax:add,orangeKeptMinRatio:minRat&&+minRat.toFixed(3),playerFracBrightMax:Math.max(...fb),playerPxMin:Math.min(...pp),fxTrisMax:Math.max(...R.map(r=>r.fxTris)),refused:v.refused});}
}
fs.writeFileSync('safety-summary.json',JSON.stringify(out,null,1));
for(const o of out)console.log(o.run.padEnd(11),o.case.padEnd(13),'dLum',o.maxAbsDeltaMeanLum,'rev',o.reversals,'meanLum',o.maxMeanLum,'+res',o.addedReservedPxMax,'orangeRatioMin',o.orangeKeptMinRatio,'playerBright',o.playerFracBrightMax,'pxMin',o.playerPxMin,'tris',o.fxTrisMax,'ref',o.refused);
