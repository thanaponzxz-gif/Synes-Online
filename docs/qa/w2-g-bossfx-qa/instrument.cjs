const fs = require('node:fs');
let s=fs.readFileSync('tools/qa/bossfx-shots.mjs','utf8');
s=s.replace("from './pw.mjs'","from '../../../tools/qa/pw.mjs'").replace("from './profiles.mjs'","from '../../../tools/qa/profiles.mjs'");
s=s.replace('width: 844, height: 390','width: +(process.env.BFX_WIDTH || 844), height: +(process.env.BFX_HEIGHT || 390)');
s=s.replace('window.__bfx = {',`window.__bfx = {
 temporal(){const v=S().view,r=v.renderer,g=r.getContext();r.render(v.scene,v.camera);const b=new Uint8Array(g.drawingBufferWidth*g.drawingBufferHeight*4);g.readPixels(0,0,g.drawingBufferWidth,g.drawingBufferHeight,g.RGBA,g.UNSIGNED_BYTE,b);let sum=0,bright=0;for(let i=0;i<b.length;i+=4){const l=(.2126*b[i]+.7152*b[i+1]+.0722*b[i+2])/255;sum+=l;if(l>.9)bright++;}return {mean:sum/(b.length/4),brightFraction:bright/(b.length/4)};},`);
s=s.replace('Object.assign(res, { playerPx:',`
 const hsv=(d,i)=>{const a=d[i]/255,b=d[i+1]/255,c=d[i+2]/255,m=Math.max(a,b,c),n=Math.min(a,b,c),z=m-n;if(m<.5||z/m<.6)return false;let h=z===0?0:m===a?60*(((b-c)/z)%6):m===b?60*((c-a)/z+2):60*((a-b)/z+4);h=(h+360)%360;return [25.6769,350].some(t=>Math.abs(((h-t+540)%360)-180)<=15);};
 let outside=0,baseOutside=0,newOutside=0,playerCard=0,teleCard=0,contrast=0,count=0;
 const card=document.querySelector('#bossfx-title') || document.querySelector('[data-bossfx]');const cr=card?.getBoundingClientRect();const shown=card&&+getComputedStyle(card).opacity>0;
 for(let i=0;i<A.length;i+=4){const t=T&&(T[i]|T[i+1]|T[i+2]);if(!t){if(hsv(A,i))outside++;if(hsv(B,i))baseOutside++;if(hsv(A,i)&&!hsv(B,i))newOutside++;}const x=(i/4)%W,y=H-1-Math.floor(i/4);if(shown&&cr&&x>=cr.left&&x<cr.right&&y>=cr.top&&y<cr.bottom){if(P&&P[i])playerCard++;if(t)teleCard++;}if(t&&Math.max(T[i],T[i+1],T[i+2])>200&&x>4){const j=i-16;if(!(T[j]|T[j+1]|T[j+2])){const lum=k=>(.2126*A[k]+.7152*A[k+1]+.0722*A[k+2])/255;contrast+=Math.abs(lum(i)-lum(j));count++;}}}
 Object.assign(res,{strictOutside:outside,strictOutsideWithoutMeshes:baseOutside,strictNewOutside:newOutside,playerCardOverlap:playerCard,teleCardOverlap:teleCard,cardRect:shown&&cr?{x:cr.x,y:cr.y,width:cr.width,height:cr.height}:null,edgeLocalContrast:count?contrast/count:null,edgeSamples:count,heap:performance.memory?.usedJSHeapSize??null});
 Object.assign(res, { playerPx:`);
s=s.replace('const frames = {};','const frames = {}; rec.temporal={}; rec.field=await page.evaluate(()=>window.__bfx.layers());');
s=s.replace('const n = await page.evaluate((k) => window.__synesQA.stepTicks(k), tk - done); done = tk;',`const n=await page.evaluate(k=>{const a=[];for(let i=0;i<k;i++){window.__synesQA.stepTicks(1);a.push(window.__bfx.temporal());}window.__temporal=a;return k;},tk-done);done=tk;(rec.temporal[moment]??=[]).push(...await page.evaluate(()=>window.__temporal));`);
s=s.replace('s.view.render(s.world, 1, d); t += d;','s.view.render(s.world, 1, d); (window.__victoryTemporal??=[]).push(window.__bfx.temporal()); t += d;');
s=s.replace('rec.fired =','rec.temporal.victory=await page.evaluate(()=>window.__victoryTemporal??[]); rec.fired =');
fs.writeFileSync('docs/qa/w2-g-bossfx-qa/harness.mjs',s);
