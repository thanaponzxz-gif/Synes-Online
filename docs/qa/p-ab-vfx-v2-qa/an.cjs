const d=JSON.parse(require('fs').readFileSync(process.argv[2]));
for(const [k,v] of Object.entries(d)){
 const R=v.rows; const seg=R.filter(r=>r.k>=18&&r.k<=30);
 const fr=seg.map(r=>r.playerFracBright).filter(x=>x!=null);
 const maxD=Math.max(...R.map(r=>r.dMean)), minD=Math.min(...R.map(r=>r.dMean));
 // flashes: direction reversals with |d|>0.02
 let rev=0,last=0;for(const r of R){const s=Math.abs(r.dMean)>0.02?Math.sign(r.dMean):0;if(s&&last&&s!==last)rev++;if(s)last=s;}
 const addRes=R.map(r=>r.resOn-r.resOff); 
 console.log(k,'playerPx',seg.map(r=>r.playerPx).join(','),'| fracBright k18-30 max',Math.max(...fr),'mean',(fr.reduce((a,b)=>a+b,0)/fr.length).toFixed(3),'| dMean max',maxD,'min',minD,'| reversals',rev,'| meanLum max',Math.max(...R.map(r=>r.mean)),'| addedReservedPx max',Math.max(...addRes),'min',Math.min(...addRes),'| resOff max',Math.max(...R.map(r=>r.resOff)),'| maxFxTris',Math.max(...R.map(r=>r.fxTris)));
}
