import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
export const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
export function read(file){const data=fs.readFileSync(file),n=data.readUInt32LE(12);return {j:JSON.parse(data.subarray(20,20+n)),bin:data.subarray(28+n),data};}
export function write(j,bin){const s=Buffer.from(JSON.stringify(j)),jp=Buffer.alloc((4-s.length%4)%4,32),bp=Buffer.alloc((4-bin.length%4)%4),h=Buffer.alloc(12),c=(n,t)=>{const b=Buffer.alloc(8);b.writeUInt32LE(n);b.writeUInt32LE(t,4);return b;};h.writeUInt32LE(0x46546c67);h.writeUInt32LE(2,4);h.writeUInt32LE(28+s.length+jp.length+bin.length+bp.length,8);return Buffer.concat([h,c(s.length+jp.length,0x4e4f534a),s,jp,c(bin.length+bp.length,0x004e4942),bin,bp]);}
if(process.argv[1]?.endsWith('patch_v04.mjs')){
 const dir=path.resolve(process.argv[2]??'assets/_inbox'),src=read(path.join(dir,'mon_boss_crab_v03.glb')),fresh=read(path.join(dir,'mon_boss_crab_v04.animation.glb'));
 if(sha(src.data)!=='8ed6f5e570027f261714e44c332a8e6c07fc4633ec014d4b45fa2b7c3acdaae4')throw Error('source hash');
 const j=structuredClone(src.j),parts=[src.bin];let size=src.bin.length;
 const access=new Map();
 function copy(i){if(access.has(i))return access.get(i);const a=structuredClone(fresh.j.accessors[i]),v=fresh.j.bufferViews[a.bufferView],pad=(4-size%4)%4;if(pad){parts.push(Buffer.alloc(pad));size+=pad;}
  a.bufferView=j.bufferViews.length;j.bufferViews.push({...v,buffer:0,byteOffset:size});const bytes=fresh.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);parts.push(bytes);size+=bytes.length;const idx=j.accessors.length;j.accessors.push(a);access.set(i,idx);return idx;}
 for(const name of ['walk','idle']){const a=structuredClone(fresh.j.animations.find(a=>a.name===name));for(const c of a.channels){const node=fresh.j.nodes[c.target.node];c.target.node=j.nodes.findIndex(n=>n.name===node.name);if(c.target.node<0)throw Error(node.name);}
  for(const s of a.samplers){s.input=copy(s.input);s.output=copy(s.output);}j.animations[j.animations.findIndex(a=>a.name===name)]=a;}
 j.buffers=[{byteLength:size}];const result=write(j,Buffer.concat(parts));if(result.length>2097152)throw Error('budget '+result.length);
 fs.writeFileSync(path.join(dir,'mon_boss_crab_v04.glb'),result);
 const m=JSON.parse(fs.readFileSync(path.join(dir,'mon_boss_crab_v03.manifest.json')));m.version='v04';m.output={file:'mon_boss_crab_v04.glb',bytes:result.length,sha256:sha(result)};m.measurements.bytes=result.length;m.tools={blender:'5.3.0',production:'Codex, local headless Blender; no external service',date:'2026-12-04'};
 fs.writeFileSync(path.join(dir,'mon_boss_crab_v04.manifest.json'),JSON.stringify(m,null,2)+'\n');console.log('PATCH',result.length,sha(result));
}
