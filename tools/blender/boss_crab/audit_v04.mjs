import fs from 'node:fs';import path from 'node:path';import {AnimationMixer,LoopOnce,Vector3,Matrix4} from 'three';import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';import {read,sha} from './patch_v04.mjs';
const started=performance.now(),dir=path.resolve(process.argv[2]??'assets/_inbox'),r=n=>read(path.join(dir,n)),src=r('mon_boss_crab_v03.glb'),dst=r('mon_boss_crab_v04.glb');
globalThis.self=globalThis;globalThis.ProgressEvent=class{constructor(t,p){Object.assign(this,p);}};globalThis.createImageBitmap=async b=>{const a=Buffer.from(await b.arrayBuffer());return{width:a.readUInt32BE(16),height:a.readUInt32BE(20),close(){}};};
const load=async data=>new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const old=await load(src.data),base=await load(r('mon_boss_crab_v04.baseline.glb').data),g=await load(dst.data);
const assert=(v,s)=>{if(!v)throw Error(s);};
let unchanged=0;for(let i=0;i<src.j.bufferViews.length;i++){const a=src.j.bufferViews[i],b=dst.j.bufferViews[i];assert(src.bin.subarray(a.byteOffset,a.byteOffset+a.byteLength).equals(dst.bin.subarray(b.byteOffset,b.byteOffset+b.byteLength)),'view '+i);unchanged++;}
for(const a of src.j.animations)if(!['walk','idle'].includes(a.name))assert(JSON.stringify(a)===JSON.stringify(dst.j.animations.find(b=>b.name===a.name)),'clip changed '+a.name);
const pose=(g,name,t)=>{const m=new AnimationMixer(g.scene),clip=g.animations.find(c=>c.name===name),a=m.clipAction(clip);a.setLoop(LoopOnce,1);a.clampWhenFinished=true;a.play();m.setTime(t);g.scene.updateMatrixWorld(true);return m;};
let baselineError=0;
for(const name of ['walk','idle'])for(let tick=0;tick<=(name==='walk'?24:48);tick+=.5){const a=pose(old,name,tick/30),b=pose(base,name,tick/30);old.scene.traverse(o=>{if(o.isBone){const p=base.scene.getObjectByName(o.name);if(p)for(let k=0;k<16;k++)baselineError=Math.max(baselineError,Math.abs(o.matrixWorld.elements[k]-p.matrixWorld.elements[k]));}});a.stopAllAction();b.stopAllAction();}
assert(baselineError<1e-4,'master mismatch '+baselineError);
let mesh;g.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});const bones=mesh.skeleton.bones,point=new Vector3(),lands={fl:0,br:3,fr:12,bl:15},clips={};
g.scene.updateMatrixWorld(true);const bindLengths=bones.map(b=>b.parent?.isBone?b.getWorldPosition(new Vector3()).distanceTo(b.parent.getWorldPosition(new Vector3())):0),bindFeet=Object.fromEntries(Object.keys(lands).map(l=>[l,g.scene.getObjectByName('leg_'+l+'_foot').getWorldPosition(new Vector3())]));
for(const name of ['walk','idle']){
 const ticks=name==='walk'?24:48,mixer=new AnimationMixer(g.scene),clip=g.animations.find(a=>a.name===name),a=mixer.clipAction(clip);a.setLoop(LoopOnce,1);a.clampWhenFinished=true;a.play();
 const sample=t=>{mixer.setTime(t/30);g.scene.updateMatrixWorld(true);mesh.skeleton.update();};
 sample(0);const initial=bones.map(b=>b.matrixWorld.elements.slice()),lengths=bindLengths;
 let radius=0,minY=Infinity,stretch=0,stretchBone='',footMin=Infinity,loop=0,maxQuarterAir=0,stancePathError=0,lowestFootSurface=Infinity;const feet={},air=[];
 const footVertices=Array.from({length:mesh.geometry.attributes.position.count},(_,v)=>{const skin=mesh.geometry.attributes.skinIndex,w=mesh.geometry.attributes.skinWeight;return [0,1,2,3].some(k=>bones[skin.getComponent(v,k)]?.name.match(/^leg_.*_foot$/)&&w.getComponent(v,k)>.25);});
 for(let t=0;t<=ticks;t+=.25){sample(t);
  for(let v=0;v<mesh.geometry.attributes.position.count;v++){mesh.getVertexPosition(v,point).applyMatrix4(mesh.matrixWorld);radius=Math.max(radius,Math.hypot(point.x,point.z));minY=Math.min(minY,point.y);if(footVertices[v])lowestFootSurface=Math.min(lowestFootSurface,point.y);}
  bones.forEach((b,i)=>{if(/^leg_.*_(lower|foot)$/.test(b.name)&&lengths[i]>1e-6){const e=Math.abs(b.getWorldPosition(point).distanceTo(b.parent.getWorldPosition(new Vector3()))/lengths[i]-1);if(e>stretch){stretch=e;stretchBone=b.name;}}});
  let quarterAir=0;
  for(const label of Object.keys(lands)){const b=g.scene.getObjectByName('leg_'+label+'_foot');b.getWorldPosition(point);footMin=Math.min(footMin,point.y);if(Number.isInteger(t)){(feet[label]??=[]).push([t,point.x,point.y,point.z]);}
   const phase=(t-lands[label]+ticks)%ticks,stance=name==='idle'||phase<=16;
   if(point.y>bindFeet[label].y+(name==='walk'?.008:0)+.002)quarterAir++;
   if(stance){/* Path height is the rest ankle, not the toe tip. */
    if(name==='walk'){const s={fl:.110,br:.100,fr:.121,bl:.105}[label],target=bindFeet[label].clone().add(new Vector3(0,.008,s-2*s*phase/16));stancePathError=Math.max(stancePathError,point.distanceTo(target));}
    else if(feet[label]?.length)stancePathError=Math.max(stancePathError,point.distanceTo(new Vector3(...feet[label][0].slice(1))));}
  }maxQuarterAir=Math.max(maxQuarterAir,quarterAir);
 }
 sample(ticks);bones.forEach((b,i)=>b.matrixWorld.elements.forEach((v,k)=>loop=Math.max(loop,Math.abs(v-initial[i][k]))));
 const events={};for(const [l,rows]of Object.entries(feet)){const floor=Math.min(...rows.map(r=>r[2]));let lift=[],land=[];for(let t=0;t<ticks;t++){const prev=rows[(t+ticks-1)%ticks][2]>floor+.002,now=rows[t][2]>floor+.002;if(!prev&&now)lift.push((t+ticks-1)%ticks);if(prev&&!now)land.push(t);}events[l]={liftOffTicks:lift,touchDownTicks:land};}
 for(let t=0;t<ticks;t++)air.push(Object.values(feet).filter(rows=>rows[t][2]>Math.min(...rows.map(r=>r[2]))+.002).length);
 clips[name]={seconds:clip.duration,maxHorizontalRadiusM:radius,lowestMeshM:minY,lowestFootSurfaceM:lowestFootSurface,lowestFootBoneM:footMin,worstBoneStretch:stretch,stretchBone,loopError:loop,stancePathErrorM:stancePathError,events,feetInAirPerTick:air,maxFeetInAir:Math.max(...air),maxQuarterTickSwingFeet:maxQuarterAir};
 assert(loop<=1e-4&&stretch<=.01&&minY>=-.01&&radius<=2.10&&stancePathError<=.003&&maxQuarterAir<=2,'pose limits '+name+' '+JSON.stringify(clips[name]));
 if(name==='walk'){assert(Math.max(...air)<=2,'air count');for(const key of ['liftOffTicks','touchDownTicks']){const all=Object.values(events).flatMap(e=>e[key]);assert(all.length===4&&new Set(all).size===4,key);}}
 mixer.stopAllAction();
}
const report={accepted:true,seconds:(performance.now()-started)/1000,sourceSha256:sha(src.data),outputSha256:sha(dst.data),bytes:dst.data.length,unchangedOriginalBufferViews:unchanged,unchangedOtherClips:8,masterBaselineMaxWorldMatrixError:baselineError,contactDetectionToleranceM:.002,clips,scope:'Delivered GLB, Three.js CPU skinning, quarter-tick samples; foot bone is ankle; foot surface vertices have >25% foot-bone weight. No WebGL/device claim.'};
fs.writeFileSync(path.join(dir,'mon_boss_crab_v04.audit.json'),JSON.stringify(report,null,2)+'\n');console.log('AUDIT PASS',report.seconds.toFixed(3)+'s',JSON.stringify(clips));
