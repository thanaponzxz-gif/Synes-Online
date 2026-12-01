const fs=require('node:fs'),path=require('node:path'),O=__dirname;
const R=JSON.parse(fs.readFileSync(path.join(O,'browser-results.json'),'utf8'));
const C=JSON.parse(fs.readFileSync(path.join(O,'combo-results.json'),'utf8'));
const log=fs.readFileSync(path.join(O,'lifecycle.log'));const lc=log.toString(log[0]===255?'utf16le':'utf8').replace(/^\uFEFF/,'');
const calls=x=>x?`${x.withFx}/${x.without} (Δ${x.withFx-x.without})`:'ไม่มี hook';
const lines=[
'# CX-1 · Independent QA · 2026-12-02',
'',
'## ข้อเท็จจริง',
'',
'- ตรวจ worktree นี้เท่านั้น: detached HEAD `093e39ff534c296ab373f322c54058e6ae02d3bf` ไม่มีการแก้โค้ดเกมหรือใช้คำสั่ง git ที่เปลี่ยนสถานะ',
'- อ่าน AGENTS.md, CLAUDE.md ข้อ 0/2/6, HANDOFF.md สามหัวข้อท้าย รวมถึงข้อมูลโปรเจค ทะเบียนงาน และ L-027',
'- PC: Edge headless ผ่าน Playwright ที่ติดมากับ Codex runtime; viewport 844×390, DPR 1, ใช้ SwiftShader ไม่ใช่ GPU ของมือถือ',
'- Android: **ยังไม่ได้ทดสอบ** · iPhone: **ยังไม่ได้ทดสอบ** · ผล UA/touch/layout emulation ใน lifecycle เป็นผล PC เท่านั้น',
'- ไม่ติดตั้ง/ดาวน์โหลดเครื่องมือ ไม่แตะ worktree อื่น ไม่ commit/push/merge/checkout/deploy',
'',
'## สรุปต่อข้อ',
'',
'| ข้อ | สถานะ | หลักฐาน/ขอบเขต |','|---|---|---|',
'| 1 · npm test | PASS | 718 ผ่าน / 0 ไม่ผ่าน; 39 test files ผ่าน [log](npm-test.log) |',
'| 1 · typecheck | PASS | exit 0; TypeScript ไม่รายงาน error [log](typecheck.log) |',
'| 2 · build | PASS | exit 0; มีคำเตือน chunk ใหญ่กว่า 900 kB [log](build.log) |',
'| 2 · lifecycle | PASS | 20/20 [log](lifecycle.log); รายละเอียดทุกข้อด้านล่าง |',
'| 3 · วัด 9 ฉาก | PASS | วัดจริงครบ; ตารางด้านล่าง ใช้ตัวสำรองเซย์ริน/บอสตามไฟล์ที่มี |',
'| 3 · เทียบ baseline บิลด์ PM แบบ asset เดียวกัน | NOT TESTED | private hero/boss pair ไม่มีใน worktree นี้; ตัวเลขต่างกันยังไม่พิสูจน์ regression |',
'| 3 · เกณฑ์ Golden Reference เดิม 56/60 calls | FAIL | ฉากเริ่มเกินเกณฑ์เดิม; ADR-019 ระบุว่าเกินอยู่แล้ว และเพดานใหม่ยังรอทีม A ไม่ได้ปรับเกณฑ์เพื่อให้ผ่าน |',
'| 4 · ตัวละครเซย์รินจริง × 5 ช่อง | NOT TESTED | ได้ทดสอบ ruleset/VFX บนตัวสำรอง; โมเดลเซย์รินจริงไม่ได้โหลด |',
'| 4 · KayKit 6 ตัว × 5 ช่อง | PASS | action-start เป็นหลักฐานว่าคำสั่งทำงานจริง พร้อมภาพและ VFX counters |',
'| 4 · ไม่มี console error ตลอด boot | FAIL | พบ HTTP 404 และ fallback; ดูรายการ URL ด้านล่าง |',
'| 5 · retry ทำงาน / GPU counts | PASS | retry พบ respawn 5/5; geometries/textures คงที่ 79/67 |',
'| 5 · JS heap ไม่โตต่อเนื่อง | FAIL | หลัง GC โต 5/5 รอบ รวม 381496 bytes (+1.15%); ยังไม่พิสูจน์ว่าเป็น leak |',
'| 5 · ปุ่มเริ่มรอบใหม่ 5 รอบ | FAIL | textures 68→109→150→191→232→273 (+41/รอบ), geometries 80 คงที่; heap โตด้วย |',
'| 5 · WebGL2 / context recovery | PASS | WebGL2 ใช้ได้; lifecycle จำลอง context loss แล้วกู้คืนผ่าน |',
'| 5 · context lost ครอบคลุมทุกหน้า action รอบหลัก | NOT TESTED | เก็บตัวนับในฉาก/memory และรอบ combo แล้ว; รอบหลักไม่ได้อ่านตัวนับหลังทุก action จึงไม่ยืนยันทั้งรอบ |',
'| Android / iPhone | NOT TESTED | ยังไม่ได้ทดสอบบนอุปกรณ์จริง |',
'',
'## คำสั่งและวิธีทดสอบ',
'',
'```powershell',
"$env:PATH='%USERPROFILE%\\AppData\\Local\\Programs\\nodejs-v26;'+$env:PATH",
'$env:NODE_PATH="$env:USERPROFILE\\.cache\\codex-runtimes\\codex-primary-runtime\\dependencies\\node\\node_modules"',
"node -e \"console.log(require.resolve('playwright')); console.log(!!require('playwright').chromium)\"",
'npm.cmd test',
'npm.cmd run typecheck',
'npm.cmd run build',
'npm.cmd run server',
'node tools/qa/lifecycle.mjs http://localhost:8080',
'# ปิด production server หลัง lifecycle จบ แล้วเปิด dev server',
'npm.cmd run dev -- --host 127.0.0.1',
'node docs/qa/cx1-2026-12-02/browser-qa.cjs',
'node docs/qa/cx1-2026-12-02/combo-qa.cjs',
'```',
'',
'- require Playwright แบบไม่กำหนด NODE_PATH หา module ไม่พบ; ใช้ตำแหน่ง runtime ที่ repo ระบุใน L-027 แล้ว require สำเร็จ ([หลักฐาน](playwright-check.log)) ไม่ติดตั้งเพิ่ม',
'- URL dev ต้องเพิ่ม `ruleset=ninja-roam-1` เพื่อเข้าหน้าเซย์ริน; ใช้ `autostart&debug&seed=4&q=low|medium|high` แล้วเพิ่ม `bot=1` และ `start=boss` ตามตาราง',
'- ไม่ใช้ตัวเลข FPS บน HUD ในโหมด qafreeze เป็นหลักฐาน performance; งานนี้วัด calls/tris และ resource counts เท่านั้น',
'- ฉาก: รอ playing + 1.5 วินาที อ่าน renderer.info ณ เวลานั้น; tick ในตารางแสดงว่าฉาก bot เป็น snapshot ต้นรอบ ไม่ใช่ค่าสูงสุดทั้งการวิ่ง',
'- สกิล: q=high, qafreeze; กดปุ่ม keyboard ที่เกม bind จริง แล้ว stepTicks ทีละ tick ผ่าน sim/render ของเกม; ไม่เรียกสร้าง VFX โดยตรง ตรวจ events action-start และเก็บ snapshot ทุก tick',
'- รอบคอมโบแรกเว้น 30 ticks จนพ้น reset window จึงได้ท่า 0 ซ้ำ ไม่นับเป็นการผ่านคอมโบ; รันทดสอบซ้ำแยกด้วยช่วง 16 ticks ต่อการกด ได้หลักฐานใน combo-results.json และแทนภาพ combo ด้วยรอบที่ถูกต้อง',
'- calls รูปแบบ withFx/without (Δ) จาก hooks ที่ render scene ซ้ำ; เป็นค่าของเฟรมที่เก็บ ไม่ใช่ draw calls สูงสุดตลอดทุกเฟรม; max tris มาจากการอ่านทุก tick ในช่วงที่ทดสอบ',
'',
'## Lifecycle ทุกข้อ',
'',
'| สถานะ | ข้อทดสอบและผล |','|---|---|'];
for(const l of lc.split(/\r?\n/)){if(/^(PASS|FAIL)\s/.test(l))lines.push(`| ${l.startsWith('PASS')?'PASS':'FAIL'} | ${l.replace(/^(PASS|FAIL)\s+/,'').replaceAll('|','/')} |`);}
lines.push('','ภาพ layout: '+['640x360','760x360','844x390','932x430','1280x720','390x844'].map(s=>`[${s}](layout-${s}.png)`).join(' · '),'','## ฉาก / draw calls / triangles','','| ฉาก | q | tick | Calls | Tris | ภาพ |','|---|---|---:|---:|---:|---|');
for(const s of R.scenes)lines.push(`| ${s.scene} | ${s.q} | ${s.tick} | ${s.calls} | ${s.tris} | [ภาพ](scene-${s.scene}-${s.q}.png) |`);
lines.push('','Baseline PM ฉากเริ่ม: low/medium/high = 105/106/166 calls และประมาณ 175k/190k/356k tris. รอบนี้ 106/107/168 calls และ 168151/182429/341415 tris. ความต่างของ calls = +1/+1/+2; ชุด asset ไม่ตรงกันจึงไม่ตัดสิน PASS/FAIL เทียบ baseline.','','## ตัวละคร × การกระทำ','','| ตัวละคร | ช่อง | สถานะ | action-start | Ninja calls | Layered calls | max layered tris | ภาพ |','|---|---|---|---|---|---|---:|---|');
for(const a of R.actions){const c=C.rows.find(c=>c.who===a.who);const ev=a.action==='combo'?c.events:a.events;const nc=a.action==='combo'?c.peak.ninjaCalls:a.ninjaCalls,lc=a.action==='combo'?c.peak.layeredCalls:a.layeredCalls;const max=a.action==='combo'?Math.max(...c.samples.map(s=>s.layered.tris)):a.maxTris;const accepted=a.action==='combo'?[0,1,2].every(n=>ev.some(e=>e.kind==='attack'&&e.step===n)):ev.some(e=>e.kind===({skill1:'echo_needle',skill2:'chime_storm',skill3:'resonant_knot',ult:'lumen_loom'}[a.action]));const state=a.who==='seyrin'?'NOT TESTED¹':!accepted?'NOT TESTED':max>4000||a.errors.length?'FAIL':'PASS';lines.push(`| ${a.who} | ${a.action} | ${state} | ${ev.map(e=>e.kind==='attack'?'attack '+e.step:e.kind).join(', ')} | ${calls(nc)} | ${calls(lc)} | ${max} | [ภาพ](${a.who}-${a.action}.png) |`);}
lines.push('','¹ เซย์ริน: ตัวสำรองทำงานจริง แต่ยังไม่ได้ทดสอบโมเดลเซย์รินจริง; ค่าที่แสดงเป็นของตัวสำรอง. PASS ของ KayKit เป็นการยืนยัน event/VFX/เพดานในช่วงทดสอบ ไม่ใช่การอนุมัติ asset หรือรับรองคุณภาพภาพทุกเฟรม.','','ข้อมูลตัวละครที่หน้าเกมรายงาน:','');
for(const c of C.rows)lines.push(`- ${c.who}: ${c.hero} · look=${c.look}`);
lines.push('','## Console / ข้อจำกัด / regression','','- รายการ console/pageerror ทั้งหมด: [browser-results.json](browser-results.json); HTTP URLs: [combo-results.json](combo-results.json).','- ไม่พบ private pair `char_hero001_ninja_preview_v01` / `mon_boss_crab_v03` ใน worktree; ไม่คัดลอกจากโฟลเดอร์อื่นตามข้อจำกัดงาน.','- สถานะ console ตอน boot ไม่ผ่านเพราะ HTTP 404; การยืนยันว่าเป็น regression ใหม่จาก commit ก่อนหน้า: NOT TESTED.','',`- pageerror ที่จับได้ในรอบหลัก: ${R.errors.filter(e=>e.type==='pageerror').length}; console error: ${R.errors.filter(e=>e.type==='console').length}; ขณะ action ที่จับได้: ${R.actions.reduce((n,a)=>n+a.errors.length,0)}.`, '');
for(const u of [...new Set(C.http.map(x=>`${x.status} ${x.url}`))])lines.push('- `'+u+'`');
lines.push('','## Memory และ WebGL','','retry ใช้สถานะ QA จำลอง down (`ns.down=true`, downTick ย้อน 30, hp=0) แล้วกด R ผ่าน input ของเกม; ตรวจ event respawn ก่อนวัด ไม่ใช่การตายตามธรรมชาติหรือ reload. หลัง retry เดิน sim อีก 60 ticks แล้วบังคับ `HeapProfiler.collectGarbage`.','','| รอบ | Heap bytes หลัง GC | Geometries | Textures | respawn event | Context lost |','|---:|---:|---:|---:|---|---:|');
for(const m of R.memory)lines.push(`| ${m.round} | ${m.heap} | ${m.memory.geometries} | ${m.memory.textures} | ${m.retryEvents.some(e=>e.t==='respawn')?'พบ':m.round===0?'baseline':'ไม่พบ'} | ${m.contextLost} |`);
lines.push('',`Renderer: \`${R.environment?.renderer}\`. WebGL2=${R.environment?.webgl2}. ค่าบนตารางฉากและ memory ไม่พบ context lost ที่เกิดเอง; รอบ combo มี ${C.contextLost} ครั้ง. Lifecycle มี context loss ที่สั่งจำลอง 1 ครั้งและผ่านการกู้คืน. ไม่ได้ยืนยันว่า context ไม่เคยสูญหายในทุกหน้า action ของรอบหลัก เพราะตัวนับถูก reset ตอน navigation และไม่ได้เก็บหลังทุก action.`,
'',
'**ข้อสรุป memory:** retry ทำงาน 5/5 และ GPU resource counts คงที่ แต่ JS heap หลัง GC โตต่อเนื่องจาก 33303666 เป็น 33685162 bytes (+381496 bytes, +1.15%) จึงไม่ผ่านการตรวจว่า heap ไม่โตต่อเนื่อง. ยังยืนยัน memory leak ไม่ได้: มี input/QA logs สะสมตาม tick ในเกม และยังไม่ได้วิเคราะห์ retained paths. ดูผลปุ่มเริ่มรอบใหม่เพิ่มเติมท้ายรายงาน.',
'',
'## ข้อเสนอ',
'',
'- ให้ PM เตรียม hero/boss pair ใน worktree QA ที่ได้รับอนุญาต แล้วตรวจเซย์รินจริงกับ baseline ด้วยชุด asset เดียวกันอีกครั้ง.',
'- ทดสอบ Android Chrome และ iPhone Safari บนอุปกรณ์จริงก่อนตัดสิน performance, memory pressure และ context loss บนมือถือ.',
'',
'## สิ่งที่ยังไม่ทราบ',
'',
'- ผลบน Android/iPhone จริง, native GPU ของ PC, peak tris ทุกสถานการณ์ที่มีศัตรูหนาแน่น และ memory หลังเล่นระยะยาว.',
'- ความต่าง draw calls เกิดจากแต่ละสาเหตุเท่าใด; ยังแยก asset/fallback/tick ของ snapshot ไม่ได้.',
'',
'## บทเรียน',
'',
'- L-027 ใช้งานได้: require Playwright ผ่าน NODE_PATH ของ Codex runtime กับ Edge ที่ติดเครื่อง ไม่ต้องดาวน์โหลด.',
'- คอมโบต้องพิสูจน์ action-start ของ step 0/1/2; ภาพจากการกด attack สามครั้งเพียงอย่างเดียวไม่พอยืนยันคอมโบ.',
'- worktree detached ไม่มี private inbox pairs โดยอัตโนมัติ ต้องบันทึก fallback ก่อนตีความ perf.',
'',
'## ไฟล์หลักฐานและการปิดงาน',
'',
'- [browser-qa.cjs](browser-qa.cjs), [browser.log](browser.log), [browser-results.json](browser-results.json): ฉาก/สกิล/retry และ snapshot ราย tick.',
'- [combo-qa.cjs](combo-qa.cjs), [combo.log](combo.log), [combo-results.json](combo-results.json): คอมโบที่กดภายในหน้าต่างต่อท่า พร้อมข้อมูลตัวละครและ HTTP status.',
'- lifecycle ปิด browser สำเร็จ (exit 0); สคริปต์ browser/combo มี finally ปิด browser และบันทึก closed=true.',
'- สถานะ server/port หลังจบ: ดู [cleanup.log](cleanup.log).'
);
fs.writeFileSync(path.join(O,'README.md'),lines.join('\n')+'\n');



const first=C.restartMemory[0],last=C.restartMemory.at(-1);
fs.appendFileSync(path.join(O,'README.md'),[
'', '## ประเด็น FAIL เพิ่มเติม: ปุ่มเริ่มรอบใหม่ทำให้ textures โตทุกครั้ง', '',
'ทดสอบเพิ่มเติมผ่าน UI จริงบน rogue_hooded, q=high, qafreeze: กดปุ่มพัก → ปุ่มเริ่มรอบใหม่ (`#btn-pause` → `#btn-restart`) 5 รอบ ตรวจว่า world เปลี่ยนเป็น object ใหม่ เดิน sim 60 ticks และบังคับ GC ก่อนอ่าน renderer.info.memory. ไม่ใช้การจำลอง down ในชุดนี้.', '',
'| รอบเริ่มใหม่ | Heap bytes หลัง GC | Geometries | Textures |', '|---:|---:|---:|---:|',
...C.restartMemory.map(m=>`| ${m.round} | ${m.heap} | ${m.memory.geometries} | ${m.memory.textures} |`), '',
`**FAIL:** textures เพิ่ม ${last.memory.textures-first.memory.textures} (${first.memory.textures} → ${last.memory.textures}) หรือ 41 ต่อการเริ่มใหม่ทุกครั้ง, geometries คงที่ ${last.memory.geometries}, heap เพิ่ม ${last.heap-first.heap} bytes (${first.heap} → ${last.heap}). ไม่ลดลงหลัง GC ในช่วงวัด. หลักฐาน raw: combo-results.json / combo.log.`, '',
'นี่เป็นข้อบกพร่องที่สังเกตและทำซ้ำได้ใน commit ที่ตรวจ; ยังไม่ได้เทียบ commit ก่อนหน้า จึงยังไม่ยืนยันว่าเพิ่งเกิดจากการเปลี่ยนแปลงใด. ยังไม่ได้วิเคราะห์ retained texture paths หรือแยกขนาด GPU bytes; เรียกว่า texture resource growth ที่ต้องตรวจต่อ ไม่อ้างสาเหตุของ leak.', '',
'ข้อเสนอให้ PM ตรวจเป็นอันดับแรก: ทาง newRun/buildLevel และการปล่อย texture ตอนเริ่มใหม่ แล้วให้ independent QA รันปุ่มเดิม 5 รอบหลังแก้. งาน CX-1 นี้ไม่ได้แก้ implementation.', ''
].join('\n'));


