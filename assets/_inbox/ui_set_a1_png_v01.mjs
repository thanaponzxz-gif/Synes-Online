// Technical preparation of built-in imagegen output, not substitute artwork.
// Only alpha-safe resampling, transparent padding and PNG encoding/quantization.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));
function decode(b){
 assert.equal(b.subarray(1,4).toString(),'PNG');
 const w=b.readUInt32BE(16),h=b.readUInt32BE(20);assert.equal(b[24],8);assert.equal(b[25],6);assert.equal(b[28],0);
 const parts=[];for(let p=8;p<b.length;){const n=b.readUInt32BE(p);if(b.toString('ascii',p+4,p+8)==='IDAT')parts.push(b.subarray(p+8,p+8+n));p+=n+12;}
 const raw=zlib.inflateSync(Buffer.concat(parts)),data=Buffer.alloc(w*h*4),row=w*4;let p=0;
 for(let y=0;y<h;y++){const f=raw[p++];for(let x=0;x<row;x++){
  const a=x>=4?data[y*row+x-4]:0,b=y?data[(y-1)*row+x]:0,c=y&&x>=4?data[(y-1)*row+x-4]:0;
  const v=a+b-c,aa=Math.abs(v-a),bb=Math.abs(v-b),cc=Math.abs(v-c),paeth=aa<=bb&&aa<=cc?a:bb<=cc?b:c;
  const pred=[0,a,b,(a+b)>>1,paeth][f];assert.notEqual(pred,undefined);data[y*row+x]=(raw[p++]+pred)&255;
 }}return{w,h,data};
}
function crc32(b){let c=0xffffffff;for(const n of b){c^=n;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(type,data){const t=Buffer.from(type),b=Buffer.alloc(data.length+12);b.writeUInt32BE(data.length);t.copy(b,4);data.copy(b,8);b.writeUInt32BE(crc32(Buffer.concat([t,data])),data.length+8);return b;}
function encode({w,h,data}){
 const row=w*4,rows=[];let previous=Buffer.alloc(row);
 for(let y=0;y<h;y++){
  const r=data.subarray(y*row,(y+1)*row),variants=Array.from({length:5},()=>Buffer.alloc(row));
  for(let x=0;x<row;x++){
   const a=x>=4?r[x-4]:0,b=previous[x],c=x>=4?previous[x-4]:0,p=a+b-c,aa=Math.abs(p-a),bb=Math.abs(p-b),cc=Math.abs(p-c),paeth=aa<=bb&&aa<=cc?a:bb<=cc?b:c;
   for(const [k,pred]of[0,a,b,(a+b)>>1,paeth].entries())variants[k][x]=(r[x]-pred)&255;
  }
  let k=0,best=Infinity;variants.forEach((v,i)=>{let score=0;for(const n of v)score+=Math.min(n,256-n);if(score<best){best=score;k=i;}});
  rows.push(Buffer.from([k]),variants[k]);previous=r;
 }
 const header=Buffer.alloc(13);header.writeUInt32BE(w);header.writeUInt32BE(h,4);header[8]=8;header[9]=6;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('sRGB',Buffer.from([0])),chunk('IDAT',zlib.deflateSync(Buffer.concat(rows),{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
function bounds(im){let l=im.w,t=im.h,r=-1,b=-1;for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++)if(im.data[(y*im.w+x)*4+3]){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}assert.ok(r>=l);return{l,t,r,b,w:r-l+1,h:b-t+1};}
const linear=Array.from({length:256},(_,i)=>{const s=i/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
const srgb=v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));
function resize(src,w,h,rect={l:0,t:0,w:src.w,h:src.h}){
 const data=Buffer.alloc(w*h*4);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const x0=rect.l+x*rect.w/w,x1=rect.l+(x+1)*rect.w/w,y0=rect.t+y*rect.h/h,y1=rect.t+(y+1)*rect.h/h;
  let a=0,total=0;const rgb=[0,0,0];
  for(let iy=Math.floor(y0);iy<Math.ceil(y1);iy++)for(let ix=Math.floor(x0);ix<Math.ceil(x1);ix++){
   const weight=(Math.min(x1,ix+1)-Math.max(x0,ix))*(Math.min(y1,iy+1)-Math.max(y0,iy)),j=(iy*src.w+ix)*4,alpha=src.data[j+3]/255;
   total+=weight;a+=weight*alpha;for(let c=0;c<3;c++)rgb[c]+=linear[src.data[j+c]]*weight*alpha;
  }
  const j=(y*w+x)*4;data[j+3]=Math.round(a/total*255);if(data[j+3])for(let c=0;c<3;c++)data[j+c]=srgb(Math.min(1,Math.max(0,rgb[c]/a)));
 }return{w,h,data};
}
function audit(im){
 const histogram=Array(256).fill(0);let reservedAll=0,reservedVisible=0;
 for(let i=0;i<im.data.length;i+=4){const [r,g,b,a]=im.data.subarray(i,i+4);histogram[a]++;if((r===255&&g===51&&b===85)||(r===255&&g===122&&b===26)){reservedAll++;reservedVisible+=+(a>0);}}
 return{width:im.w,height:im.h,depth:8,colorType:6,transparentPixels:histogram[0],opaquePixels:histogram[255],partialAlphaPixels:histogram.slice(1,255).reduce((a,b)=>a+b,0),alphaLevels:histogram.filter(n=>n).length,reservedAll,reservedVisible,bounds:bounds(im)};
}

export {decode,encode,resize,bounds,audit};
