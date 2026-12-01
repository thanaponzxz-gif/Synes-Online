const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path');
const out=__dirname,R={scenes:[],actions:[],memory:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(out,'browser-results.json'),JSON.stringify(R,null,2));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--enable-precise-memory-info','--ignore-gpu-blocklist']});
 try {
 const ctx=await browser.newContext({viewport:{width:844,height:390},deviceScaleFactor:1});
 const page=await ctx.newPage();
 page.on('console',m=>{if(m.type()==='error')R.errors.push({url:page.url(),type:'console',message:m.text()});});
 page.on('pageerror',e=>R.errors.push({url:page.url(),type:'pageerror',message:e.message}));
 await page.addInitScript(()=>{window.__cxContextLost=0;addEventListener('webglcontextlost',()=>window.__cxContextLost++,true);});
 const open=async(q)=>{await page.goto('http://localhost:5173/?ruleset=ninja-roam-1&autostart&debug&seed=4&'+q);await page.waitForFunction(()=>window.__synes?.state==='playing',null,{timeout:60000});await page.waitForTimeout(1500);};
 const stats=()=>page.evaluate(()=>{const s=window.__synes,r=s.view.renderer,g=r.getContext(),ext=g.getExtension('WEBGL_debug_renderer_info');return {tick:s.world.tick,state:s.state,calls:r.info.render.calls,tris:r.info.render.triangles,memory:{...r.info.memory},heap:performance.memory?.usedJSHeapSize,webgl2:g instanceof WebGL2RenderingContext,renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),contextLost:window.__cxContextLost,look:window.__layeredFx?.snapshot(),labels:document.querySelector('#pause')?.textContent};});
 for(const scene of ['start','field','boss']) for(const q of ['low','medium','high']) {
  await open('q='+q+(scene==='start'?'':'&bot=1')+(scene==='boss'?'&start=boss':''));
  const row={scene,q,...await stats()};await page.screenshot({path:path.join(out,`scene-${scene}-${q}.png`)});R.scenes.push(row);save();console.log('SCENE',JSON.stringify(row));
 }
 for(const who of ['seyrin','knight','barbarian','mage','ranger','rogue','rogue_hooded']) {
  await page.evaluate(()=>localStorage.clear());await open('q=high&qafreeze&player='+who);
  await page.evaluate(()=>{window.__cxEvents=[];const w=window.__synes.world,orig=w.step.bind(w);w.step=(inp)=>{const events=orig(inp);window.__cxEvents.push(...events);return events;};});
  for(const action of ['combo','skill1','skill2','skill3','ult']) {
   const errStart=R.errors.length;await page.evaluate(()=>{window.__synesQA.stepTicks(180);window.__cxEvents=[];});
   const key={combo:'KeyJ',skill1:'Digit1',skill2:'Digit2',skill3:'Digit3',ult:'Digit4'}[action];
   let maxTris=0,peakNinja=null,peakLayered=null,peakTick=0;const samples=[];
   for(let part=0;part<(action==='combo'?3:1);part++) {
    await page.keyboard.press(key);const span=action==='combo'?30:150;
    for(let t=0;t<span;t++) {
     const s=await page.evaluate(()=>{window.__synesQA.stepTicks(1);return {layered:window.__layeredFx?.snapshot(),ninja:window.__ninjaFx?.snapshot(),tick:window.__synes.world.tick};});samples.push(s);
     if(t===0||s.layered?.tris>maxTris){maxTris=Math.max(maxTris,s.layered?.tris||0);peakTick=s.tick;peakNinja=await page.evaluate(()=>window.__ninjaFx?.calls());peakLayered=await page.evaluate(()=>window.__layeredFx?.calls());await page.screenshot({path:path.join(out,`${who}-${action}.png`)});}
    }
   }
   const events=await page.evaluate(()=>window.__cxEvents.filter(e=>e.t==='action-start'));
   const row={who,action,maxTris,peakTick,ninjaCalls:peakNinja,layeredCalls:peakLayered,events,errors:R.errors.slice(errStart),samples};R.actions.push(row);save();console.log('ACTION',who,action,maxTris,JSON.stringify(events.map(e=>[e.kind,e.step])));
  }
 }
 await open('q=high&qafreeze&player=knight');const cdp=await ctx.newCDPSession(page);
 for(let i=0;i<=5;i++){
  let retryEvents=[];
  if(i){await page.evaluate(()=>{const w=window.__synes.world;w.ns.down=true;w.ns.downTick=w.tick-30;w.player.hp=0;});await page.keyboard.press('KeyR');await page.evaluate(()=>window.__synesQA.stepTicks(1));retryEvents=await page.evaluate(()=>window.__synes.world.events);await page.evaluate(()=>window.__synesQA.stepTicks(60));}
  await cdp.send('HeapProfiler.collectGarbage');const row={round:i,...await stats(),retryEvents};R.memory.push(row);save();console.log('MEMORY',JSON.stringify(row));
 }
 R.environment=await stats();await ctx.close();
 }catch(e){R.fatal=String(e.stack);console.error(e);}finally{await browser.close();R.closed=true;save();}
})();
