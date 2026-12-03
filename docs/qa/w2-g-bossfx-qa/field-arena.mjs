import fs from 'node:fs';
import { chromium } from '../../../tools/qa/pw.mjs';
import { LAUNCH_ARGS } from '../../../tools/qa/profiles.mjs';
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:LAUNCH_ARGS});
const rows=[];
for(const base of ['http://127.0.0.1:8080','http://127.0.0.1:5407'])for(const q of ['low','medium','high'])for(const start of ['field','boss']){
 const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1});
 await page.addInitScript(()=>{let n=17;Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);});
 const chunks=[];page.on('request',r=>{if(r.url().includes('bossFxV2'))chunks.push(r.url());});
 await page.goto(`${base}/?offline&seed=1&autostart&qafreeze&q=${q}${start==='boss'?'&start=boss':''}`);await page.waitForFunction(()=>window.__synes?.state==='playing');
 const row=await page.evaluate(()=>{const s=window.__synes,v=s.view,r=v.renderer;window.__synesQA.stepTicks(1);r.render(v.scene,v.camera);const g=r.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight,b=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,b);return {calls:r.info.render.calls,tris:r.info.render.triangles,...r.info.memory,programs:r.info.programs.length,heap:performance.memory.usedJSHeapSize,preDraw:v.preDraw??null,pixels:Array.from(b)};});
 const pixels=Buffer.from(row.pixels);delete row.pixels;const tag=`${base.endsWith('8080')?'candidate':'baseline'}-${start}-${q}`;fs.writeFileSync(`docs/qa/w2-g-bossfx-qa/raw/${tag}.rgba`,pixels);await page.screenshot({path:`docs/qa/w2-g-bossfx-qa/raw/${tag}.png`,timeout:90000});rows.push({base,q,start,...row,fxRequests:chunks.length});await page.close();
}
fs.writeFileSync('docs/qa/w2-g-bossfx-qa/raw/field-arena.json',JSON.stringify(rows,null,2));
await browser.close();
