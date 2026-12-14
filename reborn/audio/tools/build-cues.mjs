// Builds reborn/audio/cues.json + CUES.md: matches cue proposals to owned files and measures them.
// Usage: node build-cues.mjs <ASSET_LIBRARY/Audio dir> <audioOutDir=..>   (read-only on the library)
// Measures only what a header/sample read can show: duration, WAV peak. OGG: duration only (no decoder here).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const lib = process.argv[2];
if (!lib) { console.error('usage: build-cues.mjs <library audio dir>'); process.exit(2); }
const outDir = join(dirname(fileURLToPath(import.meta.url)), '..');

// Licence words, quoted from real files. "file" = quoted from a licence/readme inside the pack folder.
// "provenance" = quoted from our own sfx/real-v03-cc0/PROVENANCE.md (no licence file in that pack folder).
const PACKS = {
  'Kenney_Impact_Sounds': { kind: 'file', src: 'Kenney_Impact_Sounds/License.txt', quote: 'License: (Creative Commons Zero, CC0)' },
  'Kenney_Interface_Sounds': { kind: 'file', src: 'Kenney_Interface_Sounds/License.txt', quote: 'License: (Creative Commons Zero, CC0)' },
  'RPG_Music_28': { kind: 'file', src: 'RPG_Music_28/readme.txt', quote: 'credits are not mandatory, so feel free to use it in any way you want', note: 'readme gives no named licence; sfx/real-v03-cc0/PROVENANCE.md says "HydroGene ... (CC0)"' },
  '400_Sounds_Pack': { kind: 'provenance', src: 'sfx/real-v03-cc0/PROVENANCE.md', quote: '400 Sounds Pack = CC0 when it comes from ci.itch.io', note: 'no licence file in the pack folder; origin via Zone.Identifier record per that PROVENANCE' },
};

function measure(rel) {
  const p = join(lib, rel);
  if (!existsSync(p)) return { missing: true };
  const b = readFileSync(p);
  if (rel.endsWith('.wav')) return measureWav(b);
  if (rel.endsWith('.ogg')) return measureOgg(b);
  return { note: 'unmeasured format' };
}
function measureWav(b) {
  let o = 12, fmt = null, data = null;
  while (o + 8 <= b.length) {
    const id = b.toString('ascii', o, o + 4); let sz = b.readUInt32LE(o + 4);
    if (id === 'fmt ') fmt = { tag: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) };
    if (id === 'data') { if (o + 8 + sz > b.length) sz = b.length - o - 8; data = [o + 8, sz]; break; }
    o += 8 + sz + (sz & 1);
  }
  if (!fmt || !data) return { note: 'unreadable wav' };
  const bps = fmt.bits / 8, n = Math.floor(data[1] / bps), frames = n / fmt.ch;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const q = data[0] + i * bps; let v;
    if (fmt.tag === 3 && fmt.bits === 32) v = b.readFloatLE(q);
    else if (fmt.bits === 16) v = b.readInt16LE(q) / 32768;
    else if (fmt.bits === 24) v = b.readIntLE(q, 3) / 8388608;
    else if (fmt.bits === 8) v = (b[q] - 128) / 128;
    else if (fmt.bits === 32) v = b.readInt32LE(q) / 2147483648;
    else return { note: 'unsupported wav ' + fmt.bits };
    if (Math.abs(v) > peak) peak = Math.abs(v);
  }
  return { durationS: +(frames / fmt.sr).toFixed(3), sampleRate: fmt.sr, channels: fmt.ch, peakDbfs: peak > 0 ? +(20 * Math.log10(peak)).toFixed(1) : null };
}
function measureOgg(b) {
  const i = b.indexOf(Buffer.from([1, 0x76, 0x6f, 0x72, 0x62, 0x69, 0x73])); // \x01vorbis
  const sr = i < 0 ? 0 : b.readUInt32LE(i + 12);
  const j = b.lastIndexOf('OggS');
  if (!sr || j < 0) return { note: 'unreadable ogg' };
  const gp = Number(b.readBigUInt64LE(j + 6));
  return { durationS: +(gp / sr).toFixed(3), sampleRate: sr, peakDbfs: null, peakNote: 'ogg: peak not measured (no decoder)' };
}

const K = (f) => `Kenney_Impact_Sounds/Audio/${f}.ogg`, KI = (f) => `Kenney_Interface_Sounds/Audio/${f}.ogg`, P = (f) => `400_Sounds_Pack/${f}.wav`;
// cue: id, th (Thai name), when, len (target s), loop, prio (1 highest..5), lufs (proposal), synth (recipe id), c (candidate files)
const CUES = [
 ['amb_plaza','เสียงลานระฆัง (ลมเบา + น้ำคลอง)','วนตลอดเวลาอยู่ในเมืองเวลูน',30,true,5,-32,'wind',[P('Environment/water_babbling_loop'),P('Environment/ambient_wind')]],
 ['amb_windmill','เสียงทุ่งกังหันลม','วนตลอดเวลาอยู่ในทุ่งกังหัน',30,true,5,-30,'wind',[P('Environment/ambient_wind')]],
 ['amb_forest_edge','เสียงชายป่า','วนตลอดเวลาที่ชายป่า',30,true,5,-30,null,[P('Environment/ambient_wind')]],
 ['music_town','เพลงเมือง (ชั้นพื้น)','วนในเมือง ปิดเป็นค่าเริ่มต้นตามกฎเดิม',60,true,5,-26,null,['RPG_Music_28/wav/04. Peaceful Village.wav']],
 ['music_town_layer_1','เพลงเมือง ชั้นเครื่องดนตรีที่ 1','เพิ่มเมื่อค้นพบเส้นทางที่ 1 (ต้องเป็น stem แยกไฟล์ ตัดจากเพลงสำเร็จรูปไม่ได้)',60,true,5,-30,null,[]],
 ['music_town_layer_2','เพลงเมือง ชั้นเครื่องดนตรีที่ 2','เพิ่มเมื่อค้นพบเส้นทางที่ 2',60,true,5,-30,null,[]],
 ['music_town_layer_3','เพลงเมือง ชั้นเครื่องดนตรีที่ 3','เพิ่มเมื่อค้นพบเส้นทางที่ 3',60,true,5,-30,null,[]],
 ['bell_plaza','ระฆังลาน','ผู้เล่นเข้าใกล้หรือโต้ตอบระฆังใหญ่ที่ลานเมือง',3.5,false,3,-20,'bell',[K('impactBell_heavy_000'),K('impactBell_heavy_001'),KI('bong_001')]],
 ['mage_bell_melody','ทำนองระฆังสั้นของจอมเวท','เล่นเมื่อจอมเวทกดสัมผัสระฆัง/ค้นพบเส้นทาง (3-5 โน้ต)',2.5,false,3,-20,'melody',[P('Musical Effects/music_box_level_start'),P('Musical Effects/xylophone_chime_quick'),P('Musical Effects/vibraphone_positive_long')]],
 ['fs_stone','ก้าวเดิน พื้นหินลาน','ทุกก้าวบนพื้นหินในเมือง',0.25,false,5,-30,null,[K('footstep_concrete_000'),K('footstep_concrete_001'),P('Footsteps/foley_footstep_concrete_1')]],
 ['fs_grass','ก้าวเดิน พื้นหญ้าทุ่งกังหัน','ทุกก้าวบนหญ้า',0.25,false,5,-30,null,[K('footstep_grass_000'),K('footstep_grass_001'),P('Footsteps/digital/digital_footstep_grass_1')]],
 ['fs_forest','ก้าวเดิน พื้นดิน/ใบไม้ชายป่า','ทุกก้าวที่ชายป่า',0.25,false,5,-30,null,[P('Footsteps/foley_footstep_gravel_1'),K('footstep_wood_000'),K('footstep_grass_002')]],
 ['dodge_warp','จอมเวทหลบ (วาร์ป)','ตอนกดหลบ/วาร์ปสั้น ๆ',0.35,false,2,-18,'warp',[P('Other/whoosh_1'),P('Other/whoosh_2'),KI('glitch_001')]],
 ['firebolt_cast','Fire Bolt ปล่อย','ตอนเริ่มร่ายที่ปลายไม้เท้า',0.5,false,2,-18,null,[P('Environment/fire_lighting'),P('Other/light_match'),P('Environment/air_burst')]],
 ['firebolt_hit','Fire Bolt โดนเป้า','ตอนลูกไฟโดนมอน',0.4,false,2,-18,null,[K('impactSoft_heavy_000'),P('Retro/explosion_small'),K('impactGeneric_light_000')]],
 ['meteor_cast','Meteor Storm ร่าย','ตอนเริ่มร่ายอัลติเมท',1.2,false,1,-14,null,[P('Retro/power_up_2'),P('Weapons/shot_muffled'),P('Retro/ghost')]],
 ['meteor_impact','Meteor Storm อุกกาบาตตก','แต่ละลูกที่ตกถึงพื้น (3 พัลส์)',0.9,false,1,-14,null,[P('Retro/explosion_medium'),P('Weapons/harsh_thud'),P('Retro/explosion_large')]],
 ['mage_hurt','จอมเวทเจ็บ','ตอนโดนตี',0.35,false,1,-16,null,[P('Combat and Gore/punch_3'),P('Retro/hurt'),K('impactSoft_medium_000')]],
 ['mage_heal','จอมเวทฟื้นเลือด','ตอนใช้ยา/ฟื้นเลือด',0.9,false,2,-20,null,[P('Items/heart_collect'),P('Musical Effects/music_box_chime_positive'),P('Items/gem_collect')]],
 ['monA_attack','มอนสเตอร์ A โจมตี','ตอนมอน A เริ่มท่าโจมตี (ต้องแยกจากเสียงวงเตือนให้ชัด)',0.5,false,1,-16,null,[P('Combat and Gore/swipe'),P('Combat and Gore/squelching_1'),P('Other/whoosh_2')]],
 ['monA_hurt','มอนสเตอร์ A โดนตี','ตอนมอน A โดนโจมตี',0.3,false,3,-20,null,[P('Combat and Gore/crunch_splat'),P('Combat and Gore/splat_quick'),K('impactSoft_medium_001')]],
 ['monB_attack','มอนสเตอร์ B โจมตี','ตอนมอน B เริ่มท่าโจมตี',0.5,false,1,-16,null,[P('Combat and Gore/squelching_2'),P('Combat and Gore/kick'),P('Other/whoosh_1')]],
 ['monB_hurt','มอนสเตอร์ B โดนตี','ตอนมอน B โดนโจมตี',0.3,false,3,-20,null,[P('Combat and Gore/crunch_quick'),P('Combat and Gore/splat_double_quick'),K('impactSoft_medium_002')]],
 ['ui_tap','UI แตะ','แตะปุ่มทั่วไป',0.12,false,4,-24,'tap',[KI('click_001'),P('UI/select_1'),P('UI/pop_1')]],
 ['ui_confirm','UI ยืนยัน','กดยืนยัน/รับของ',0.4,false,4,-22,'tap',[KI('confirmation_001'),P('UI/synth_confirmation'),P('UI/select_2')]],
 ['ui_cancel','UI ยกเลิก/ปิด','ปิดหน้าต่าง/ยกเลิก',0.25,false,4,-24,'tap',[KI('close_001'),P('UI/cancel'),P('UI/toggle_off')]],
 ['ui_route_found','UI ค้นพบเส้นทางใหม่','ตอนเส้นทางใหม่เปิด (คู่กับชั้นเพลงที่เพิ่ม)',1.5,false,3,-20,'melody',[P('Musical Effects/grand_piano_level_complete'),P('Musical Effects/xylophone_level_complete'),KI('question_001')]],
];

const out = CUES.map(([id, th, when, len, loop, prio, lufs, synth, cands]) => {
  const candidates = cands.map((rel) => {
    const pack = rel.split('/')[0], lic = PACKS[pack];
    return { file: rel, ...measure(rel), licence: lic ? { quote: lic.quote, source: lic.src, kind: lic.kind, note: lic.note } : { quote: null, source: null, kind: 'UNCHECKED' } };
  });
  const hasFile = candidates.some((c) => !c.missing && c.licence.kind === 'file');
  const status = candidates.filter((c) => !c.missing).length === 0 ? (synth ? 'UNCHECKED' : 'TODO') : hasFile ? 'VERIFIED' : 'UNCHECKED';
  return { id, thaiName: th, when, lengthS: len, loop, priority: prio, loudnessTargetLufs: lufs, status, synthRecipe: synth, candidates };
});
const doc = { note: 'PROPOSAL for team A. Team A did not design sound. Status VERIFIED = a candidate was found AND its licence words were read from a licence file inside the pack; UNCHECKED = candidate or synth exists but licence rests on our provenance note / not heard; TODO = nothing. No status says a sound is good.', generated: 'by reborn/audio/tools/build-cues.mjs', cues: out };
writeFileSync(join(outDir, 'cues.json'), JSON.stringify(doc, null, 1) + '\n');

let md = `# REBORN first slice: sound cue list (PROPOSAL)\n\n**Team A did not design sound.** This list is a proposal for team A to accept, change or reject. Nothing here has been listened to by a person; measurements are only duration / WAV peak read from files. Generated by \`tools/build-cues.mjs\` into \`cues.json\`.\n\nStatus: VERIFIED = candidate found and licence words read from a licence file in the pack · UNCHECKED = licence only via our provenance note, or synth only · TODO = nothing yet. Loudness target is a proposal in LUFS (short cues: loudest-moment, not integrated). Priority 1 = must always be heard (warnings/threats) ... 5 = drop first.\n\n| id | Thai | when | len s | loop | prio | LUFS | status | synth |\n|---|---|---|---|---|---|---|---|---|\n`;
for (const c of out) md += `| ${c.id} | ${c.thaiName} | ${c.when} | ${c.lengthS} | ${c.loop ? 'yes' : 'no'} | ${c.priority} | ${c.loudnessTargetLufs} | ${c.status} | ${c.synthRecipe ?? '-'} |\n`;
md += `\n## Candidates (library-relative names; measured by script)\n\n`;
for (const c of out) { md += `### ${c.id}\n`; if (!c.candidates.length) md += '- none owned: gap\n';
  for (const k of c.candidates) md += k.missing ? `- ${k.file}: MISSING\n` : `- ${k.file}: ${k.durationS ?? '?'} s, peak ${k.peakDbfs ?? 'n/a'} dBFS; licence "${k.licence.quote}" (${k.licence.source}${k.licence.note ? '; ' + k.licence.note : ''}) [${k.licence.kind}]\n`; }
writeFileSync(join(outDir, 'CUES.md'), md);
console.log('cues', out.length, out.map((c) => c.status).join(' '));
