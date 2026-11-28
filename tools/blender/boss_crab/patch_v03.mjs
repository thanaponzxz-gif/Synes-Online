// Replace exactly the two embedded PNG views. Preserve all mesh/skin/animation bytes.
import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';import {fileURLToPath} from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../assets/_inbox'),before=fs.readFileSync(path.join(dir,'mon_boss_crab_v02.glb'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');if(sha(before)!=='2e34363d5d11e4759c47fe24b1d2d26779d3c0f8ce172503e4f39c1d5774c385')throw Error('v02 changed');
const jl=before.readUInt32LE(12),j=JSON.parse(before.subarray(20,20+jl)),bin=before.subarray(28+jl),replace=new Map();
const pbr=j.materials[0].pbrMetallicRoughness;
for(const [info,file]of[[pbr.baseColorTexture,'tex_boss_crab_basecolor_v03.png'],[pbr.metallicRoughnessTexture,'tex_boss_crab_orm_v03.png']])replace.set(j.images[j.textures[info.index].source].bufferView,fs.readFileSync(path.join(dir,file)));
const oldViews=structuredClone(j.bufferViews);let offset=0;const parts=[];
for(let i=0;i<j.bufferViews.length;i++){const v=j.bufferViews[i],d=replace.get(i)??bin.subarray(v.byteOffset,v.byteOffset+v.byteLength),pad=(4-offset%4)%4;if(pad){parts.push(Buffer.alloc(pad));offset+=pad;}v.byteOffset=offset;v.byteLength=d.length;parts.push(d);offset+=d.length;}
j.buffers=[{byteLength:offset}];const text=Buffer.from(JSON.stringify(j)),jp=Buffer.alloc((4-text.length%4)%4,32),b=Buffer.concat(parts),bp=Buffer.alloc((4-b.length%4)%4),head=Buffer.alloc(12);head.writeUInt32LE(0x46546c67);head.writeUInt32LE(2,4);head.writeUInt32LE(28+text.length+jp.length+b.length+bp.length,8);
const chunk=(n,t)=>{const a=Buffer.alloc(8);a.writeUInt32LE(n);a.writeUInt32LE(t,4);return a;};const result=Buffer.concat([head,chunk(text.length+jp.length,0x4e4f534a),text,jp,chunk(b.length+bp.length,0x004e4942),b,bp]);
if(result.length>2097152)throw Error('2 MiB budget exceeded '+result.length);
for(let i=0;i<oldViews.length;i++)if(!replace.has(i)){const a=oldViews[i],v=j.bufferViews[i];if(!bin.subarray(a.byteOffset,a.byteOffset+a.byteLength).equals(b.subarray(v.byteOffset,v.byteOffset+v.byteLength)))throw Error('non-image data changed '+i);}
const production=JSON.parse(fs.readFileSync(path.join(dir,'mon_boss_crab_v02.production.json')));production.parentRuntime={file:'mon_boss_crab_v02.glb',sha256:sha(before)};production.bytes=result.length;production.outputSha256=sha(result);production.blender=JSON.parse(fs.readFileSync(path.join(dir,'mon_boss_crab_v03.paint.json'))).blender;production.textureRevision='DES-010 section11.3, owner order 2026-11-28';production.baseColorPngBytes=replace.get(j.images[j.textures[pbr.baseColorTexture.index].source].bufferView).length;production.approval='Owner ordered v03 production; runtime remains REVIEW';
delete production.unpackedBytes;delete production.unpackedSha256;
fs.writeFileSync(path.join(dir,'mon_boss_crab_v03.glb'),result);fs.writeFileSync(path.join(dir,'mon_boss_crab_v03.production.json'),JSON.stringify(production,null,2));
const report={accepted:true,sourceSha256:sha(before),sha256:sha(result),bytes:result.length,onlyImageViewsChanged:[...replace.keys()],unchangedNonImageViews:oldViews.length-replace.size,geometrySkinAnimationBytesUnchanged:true};fs.writeFileSync(path.join(dir,'mon_boss_crab_v03.binary-diff.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
