import fs from 'node:fs';
import {chromium} from '../../../tools/qa/pw.mjs';
import {LAUNCH_ARGS} from '../../../tools/qa/profiles.mjs';
const src=fs.readFileSync('docs/qa/w2-g-bossfx-qa/harness.mjs','utf8');
const install=src.slice(src.indexOf('function install()'),src.indexOf('\nasync function open')).replace("document.querySelector('#bossfx-title') || document.querySelector('[data-bossfx]')","document.querySelector('#bfx-card')");
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',args:LAUNCH_ARGS});
const results=[];
try{for(const [width,height] of [[844,390],[932,430]])for(const on of [false,true]){
const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
await page.goto(`http://127.0.0.1:5406/?offline&seed=1&start=boss&boss=old&autostart&qafreeze&q=medium${on?'&bossfx=v2':''}`);await page.waitForFunction(()=>window.__synes?.state==='playing');
await page.evaluate(s=>{(0,eval)(s+';install();');let mat;window.__synes.view.scene.traverse(o=>{if(!mat&&o.material?.type==='MeshBasicMaterial')mat=o.material;});window.__bfxWhite=new mat.constructor({color:0xffffff});window.__bfxWhite.fog=false;window.__bfxWhite.toneMapped=false;},install);
await page.evaluate(()=>{const w=window.__synes.world;w.player.hp=w.player.maxHp=99999;window.__bfx.until(w=>w.bossStarted,600,w=>{w.player.x=-2;w.player.z=-70;});});
const rec={width,height,on,real:[]};
for(let i=1;i<=72;i++){await page.evaluate(()=>window.__synesQA.stepTicks(1));if([3,9,17,26,39,57,65,66,67,72].includes(i)){const m=await page.evaluate(()=>window.__bfx.layers());rec.real.push({tick:i,...m});if([9,67].includes(i))await page.screenshot({path:`docs/qa/w2-g-bossfx-qa/raw/layout-${width}-${on}-${i}.png`,timeout:90000});}}
await page.evaluate(()=>{const w=window.__synes.world;window.__bfx.until(w=>w.tele.length>0,300);window.__synesQA.stepTicks(1);});
rec.tele=await page.evaluate(()=>window.__bfx.layers());
if(on){rec.synthetic=[];for(const t of ['boss-start','boss-phase','stun']){await page.evaluate(t=>{const s=window.__synes,fx=window.__synesBossFx;fx.onEvents([{t,id:s.world.boss.id,long:true}],s.world);fx.advance(.15);s.view.render(s.world,1,0);},t);rec.synthetic.push({event:t,...await page.evaluate(()=>window.__bfx.layers())});await page.screenshot({path:`docs/qa/w2-g-bossfx-qa/raw/synthetic-${width}-${t}.png`,timeout:90000});}}
results.push(rec);await page.close();fs.writeFileSync('docs/qa/w2-g-bossfx-qa/raw/layout.json',JSON.stringify(results,null,2));
}}finally{await browser.close();}
