import http from 'node:http'; import { spawn } from 'node:child_process'; import path from 'node:path';
const [wt, port] = process.argv.slice(2);
const p = spawn('node', ['--experimental-strip-types','--no-warnings', path.join(wt,'server/index.ts')], { env: { ...process.env, PORT: port, SYNES_STATIC: path.join(wt,'dist') }, stdio: ['ignore','pipe','pipe'] });
let err=''; p.stderr.on('data',d=>err+=d); const done = new Promise(r=>p.on('exit',(c,s)=>r({code:c,sig:s})));
await new Promise(r=>setTimeout(r,1500));
const req = http.request({host:'127.0.0.1',port,method:'GET',path:'//a%2fb'},res=>res.resume()); req.on('error',e=>console.log('client err',e.code)); req.end();
const r = await Promise.race([done, new Promise(r=>setTimeout(()=>r('still-alive'),2500))]);
console.log(path.basename(wt), 'result:', JSON.stringify(r), err.split('\n').filter(l=>/TypeError|ERR_INVALID_URL|input:/.test(l)).join(' | ').slice(0,200));
p.kill();
