const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const out=__dirname,R={rows:[],errors:[],http:[],contextLost:0};
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info']});try{
const c=await b.newContext({viewport:{width:844,height:390},deviceScaleFactor:1}),p=await c.newPage();
p.on('response',r=>{if(r.status()>=400)R.http.push({url:r.url(),status:r.status()});});p.on('pageerror',e=>R.errors.push(e.message));
await p.exposeFunction('cxLost',()=>R.contextLost++);await p.addInitScript(()=>addEventListener('webglcontextlost',()=>window.cxLost(),true));
for(const who of ['seyrin','knight','barbarian','mage','ranger','rogue','rogue_hooded']){
await p.goto('http://localhost:5173/?ruleset=ninja-roam-1&autostart&debug&q=high&qafreeze&seed=4&player='+who);await p.waitForFunction(()=>window.__synes?.state==='playing');
await p.evaluate(()=>{window.__ev=[];const w=window.__synes.world,step=w.step.bind(w);w.step=i=>{const e=step(i);window.__ev.push(...e);return e;};});
const samples=[];let peak=null;
for(let part=0;part<3;part++){await p.keyboard.press('KeyJ');for(let t=0;t<16;t++){
const s=await p.evaluate(()=>{window.__synesQA.stepTicks(1);return {tick:window.__synes.world.tick,ninja:window.__ninjaFx.snapshot(),layered:window.__layeredFx.snapshot(),ninjaCalls:window.__ninjaFx.calls(),layeredCalls:window.__layeredFx.calls()};});samples.push(s);
if(!peak||s.ninja.tris>peak.ninja.tris){peak=s;await p.screenshot({path:path.join(out,who+'-combo.png')});}
}}
const row={who,peak,samples,...await p.evaluate(()=>({events:window.__ev.filter(e=>e.t==='action-start'),hero:document.querySelector('#ninja-qa')?.textContent,boss:document.querySelector('#boss-qa')?.textContent,look:window.__layeredFx.snapshot().look}))};R.rows.push(row);console.log(who,JSON.stringify(row.events.map(e=>[e.kind,e.step])),row.hero);fs.writeFileSync(path.join(out,'combo-results.json'),JSON.stringify(R,null,2));
}
R.restartMemory=[];
const cd=await c.newCDPSession(p);
for(let n=0;n<=5;n++){
if(n){await p.evaluate(()=>window.__cxOld=window.__synes.world);await p.click('#btn-pause');await p.click('#btn-restart');await p.waitForFunction(()=>window.__synes.world!==window.__cxOld);await p.evaluate(()=>{window.__cxOld=null;window.__synesQA.stepTicks(60);});}
await cd.send('HeapProfiler.collectGarbage');const m=await p.evaluate(()=>({heap:performance.memory?.usedJSHeapSize,memory:{...window.__synes.view.renderer.info.memory},tick:window.__synes.world.tick}));R.restartMemory.push({round:n,...m});console.log('RESTART',n,JSON.stringify(m));
}
await c.close();}finally{await b.close();R.closed=true;fs.writeFileSync(path.join(out,'combo-results.json'),JSON.stringify(R,null,2));}})();


