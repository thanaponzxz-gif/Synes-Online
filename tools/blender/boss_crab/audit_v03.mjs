// Independent, delivered-byte audit of the texture-only v03 revision.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../../assets/_inbox');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function glb(version){const bytes=fs.readFileSync(path.join(dir,`mon_boss_crab_${version}.glb`)),n=bytes.readUInt32LE(12);return{bytes,j:JSON.parse(bytes.subarray(20,20+n)),bin:bytes.subarray(28+n)};}
function png(b){
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20),c=b[25]===2?3:b[25]===6?4:0;
 assert.equal(b[24],8);assert.ok(c);assert.equal(b[28],0);
 const chunks=[];for(let o=8;o<b.length;){const n=b.readUInt32BE(o);if(b.toString('ascii',o+4,o+8)==='IDAT')chunks.push(b.subarray(o+8,o+8+n));o+=n+12;}
 const raw=zlib.inflateSync(Buffer.concat(chunks)),a=Buffer.alloc(w*h*c),row=w*c;let o=0;
 for(let y=0;y<h;y++){const f=raw[o++];for(let x=0;x<row;x++){
  const l=x>=c?a[y*row+x-c]:0,u=y?a[(y-1)*row+x]:0,ul=y&&x>=c?a[(y-1)*row+x-c]:0;
  const p=l+u-ul,al=Math.abs(p-l),au=Math.abs(p-u),aul=Math.abs(p-ul),paeth=al<=au&&al<=aul?l:au<=aul?u:ul;
  const predictor=[0,l,u,(l+u)>>1,paeth][f];assert.notEqual(predictor,undefined);a[y*row+x]=(raw[o++]+predictor)&255;
 }}return{w,h,c,a};
}
function texture(g,key){const i=g.j.textures[g.j.materials[0].pbrMetallicRoughness[key].index].source,v=g.j.bufferViews[g.j.images[i].bufferView];return png(g.bin.subarray(v.byteOffset,v.byteOffset+v.byteLength));}
const a=glb('v02'),b=glb('v03');
const sourceFiles={mon_boss_crab_raw_v01:'05b6130b99ec0fc9a5e807696551671c3635af53b1767f1c09c8f220de72ce2d',mon_boss_crab_v01:'c8f317633b1f609efca9016b00e60047f1514986fe019552383f2ab85018992a',mon_boss_crab_v02:'2e34363d5d11e4759c47fe24b1d2d26779d3c0f8ce172503e4f39c1d5774c385'};
for(const [stem,want]of Object.entries(sourceFiles))assert.equal(sha(fs.readFileSync(path.join(dir,stem+'.glb'))),want,stem+' must remain unchanged');
const clean=j=>{const c=structuredClone(j);delete c.buffers;delete c.bufferViews;return c;};
assert.deepEqual(clean(a.j),clean(b.j),'GLB contract/mesh/skin/material/animation JSON must be identical');
const imageViews=new Set(a.j.images.map(i=>i.bufferView));let viewsUnchanged=0;
for(let i=0;i<a.j.bufferViews.length;i++)if(!imageViews.has(i)){const av=a.j.bufferViews[i],bv=b.j.bufferViews[i];assert.deepEqual(a.bin.subarray(av.byteOffset,av.byteOffset+av.byteLength),b.bin.subarray(bv.byteOffset,bv.byteOffset+bv.byteLength));viewsUnchanged++;}
const oldBase=texture(a,'baseColorTexture'),base=texture(b,'baseColorTexture'),oldOrm=texture(a,'metallicRoughnessTexture'),orm=texture(b,'metallicRoughnessTexture');
const mask=png(fs.readFileSync(path.join(dir,'tex_boss_crab_underclaw_mask_v03.png')));assert.equal(mask.w,1024);assert.equal(mask.h,1024);
let maskPixels=0,baseChanged=0,ormPixels=0,ormChanged=0,reserved=0;
for(let i=0;i<1024*1024;i++){
 const selected=mask.a[i*mask.c]===255;maskPixels+=+selected;
 const x=base.a.subarray(i*3,i*3+3),old=oldBase.a.subarray(i*3,i*3+3);
 if(!selected)assert.deepEqual(x,old,'base texel outside owned mask');if(!x.equals(old))baseChanged++;
 if((x[0]===255&&x[1]===51&&x[2]===85)||(x[0]===255&&x[1]===122&&x[2]===26))reserved++;
}
for(let y=0;y<512;y++)for(let x=0;x<512;x++){
 const selected=[0,1].every(dy=>[0,1].every(dx=>mask.a[((y*2+dy)*1024+x*2+dx)*mask.c]===255));
 const i=(y*512+x)*3,n=orm.a.subarray(i,i+3),old=oldOrm.a.subarray(i,i+3);
 assert.equal(n[0],old[0],'AO never changes');
 if(selected){ormPixels++;assert.equal(n[1],204);assert.equal(n[2],0);}else assert.deepEqual(n,old,'ORM texel outside owned mask');
 if(!n.equals(old))ormChanged++;
}
assert.equal(reserved,0);assert.ok(baseChanged>0);
const manifest=v=>JSON.parse(fs.readFileSync(path.join(dir,`mon_boss_crab_${v}.manifest.json`),'utf8'));
const normalize=m=>{m=structuredClone(m);delete m.version;delete m.output;delete m.measurements.bytes;for(const t of m.measurements.textureSizes)delete t.bytes;return m;};
assert.deepEqual(normalize(manifest('v02')),normalize(manifest('v03')),'manifest contract unchanged');
const paint=JSON.parse(fs.readFileSync(path.join(dir,'mon_boss_crab_v03.paint.json')));assert.equal(paint.changedBasePixels,baseChanged);assert.equal(paint.paintPixels,maskPixels);assert.equal(paint.ormPixels,ormPixels);assert.equal(paint.roughness,204/255);
const report={accepted:true,sha256:sha(b.bytes),bytes:b.bytes.length,sourceFilesUnchanged:true,manifestContractUnchanged:true,nonImageViewsByteIdentical:viewsUnchanged,glbJsonIdenticalExceptBufferLayout:true,maskPixels,baseChanged,ormPixels,ormChanged,outsideMaskBaseUnchanged:true,outsideMaskOrmUnchanged:true,aoUnchanged:true,roughness:204/255,metallic:0,reservedTexels:reserved};
fs.writeFileSync(path.join(dir,'mon_boss_crab_v03.texture-audit.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
