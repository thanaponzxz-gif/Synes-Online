// Visual tone presets ("โทน"). Render-only; used by the game (?tone=) and by the tone-study renderer.
export interface Tone {
  id: string; nameTh: string; nameEn: string; noteTh: string;
  fog: number; fogNear: number; fogFar: number;
  hemiSky: number; hemiGround: number; hemiI: number; sun: number; sunI: number; exposure?: number;
  grassA: number; grassB: number; path: number; pathEdge: number; rune: number;
  treeMix: string[];
}

export const DEFAULT_TONE: Tone = {
  id: 'dewlight', nameTh: 'น้ำค้างยามเช้า', nameEn: 'Dewlight Morning', noteTh: 'สดใส เขียวสด คริสตัลฟ้า แดดอุ่น เป็นโทนหลักของด่านแรก',
  fog: 0xbfe6f2, fogNear: 22, fogFar: 60, hemiSky: 0xdff3ff, hemiGround: 0x86b86c, hemiI: 1.7, sun: 0xfff0d2, sunI: 2.1,
  grassA: 0x86c95f, grassB: 0x6fb85a, path: 0xead1a4, pathEdge: 0xc9a77a, rune: 0x5cf2e6, treeMix: ['tree_round', 'tree_round', 'tree_pine', 'tree_round_b'],
};

/** DES-018 stage 3 "หุบผาลมกระดิ่ง" (team B, owner 2026-11-30 "ด่านใหม่ทำไมรู้สึกเหมือนเดิม"): warm sand and stone, gold accents.
 *  Not in the TONES gallery; the stage picks it unless ?tone= is given. Tan and cream only: no orange near #FF7A1A, no red. */
export const CANYON_TONE: Tone = {
  id: 'canyon', nameTh: 'หุบผาลมกระดิ่ง', nameEn: 'Chime-wind Canyon', noteTh: 'ทรายและหินโทนอุ่น ทองอ่อน ฟ้าใสอมครีม',
  fog: 0xeedfc6, fogNear: 24, fogFar: 66, hemiSky: 0xfff1da, hemiGround: 0xa88f6c, hemiI: 1.65, sun: 0xffe9c8, sunI: 2.3,
  grassA: 0xcdb791, grassB: 0xbba27c, path: 0xf0e0bf, pathEdge: 0xc3a57f, rune: 0xffc857, treeMix: ['tree_pine'],
};

/** DES-019 stage 4 "ชานเมืองระฆังทอง" (team B): warm afternoon, the fight ground stays green; gold and blossom accents.
 *  Not in the TONES gallery; the stage picks it unless ?tone= is given. No orange near #FF7A1A, no red. */
export const GOLDBELL_TONE: Tone = {
  id: 'goldbell', nameTh: 'ชานเมืองระฆังทอง', nameEn: 'Goldbell Outskirts', noteTh: 'บ่ายอุ่น หญ้าเขียวอมทอง ใบไม้ชมพูทอง ฟ้าใส',
  fog: 0xe6eef2, fogNear: 26, fogFar: 74, hemiSky: 0xf4f6ff, hemiGround: 0x8e9a5e, hemiI: 1.7, sun: 0xffecc4, sunI: 2.35,
  grassA: 0x8fb653, grassB: 0x7aa64c, path: 0xe9d2a6, pathEdge: 0xbf9f74, rune: 0xffc857, treeMix: ['tree_round_b', 'tree_round', 'tree_round_b'],
};

/** DES-020 stage 5 "ป่าตะวันระฆังดอก" (team B in team A's place, ADR-016): bright midday woods, saturated leaf greens, warm sun,
 *  a long clear view down the trail. Not in the TONES gallery; the stage picks it unless ?tone= is given. No orange near #FF7A1A, no red. */
export const SUNBLOOM_TONE: Tone = {
  id: 'sunbloom', nameTh: 'ป่าตะวันระฆังดอก', nameEn: 'Sunbloom Woods', noteTh: 'เที่ยงแดดจ้า ใบไม้เขียวสด ทางดินอุ่น มองไกลตามทาง',
  fog: 0xd9f0e4, fogNear: 30, fogFar: 84, hemiSky: 0xf2fbff, hemiGround: 0x6f9a4a, hemiI: 1.6, sun: 0xfff1d0, sunI: 2.6, exposure: 1.05,
  grassA: 0x7cbf4a, grassB: 0x66ad42, path: 0xe3c491, pathEdge: 0xb89466, rune: 0x5cf2e6, treeMix: ['tree_round', 'tree_round_b', 'tree_round', 'tree_round_b', 'tree_pine'],
};

/** DES-017 stage 2 "ป่าใบลมผลึก" asset pass (team B in team A's place, ADR-016/020, owner 2026-12-04): cooler light than stage 1, a teal
 *  sky light from above, a soft violet haze in the distance, deep blue-green ground and a cool mossy trail. Not in the TONES gallery; the
 *  stage picks it unless ?tone= is given (`?forest=0` keeps the stage-1 tone, the graybox picture). No orange near #FF7A1A, no red. */
export const WINDLEAF_TONE: Tone = {
  id: 'windleaf', nameTh: 'ป่าใบลมผลึก', nameEn: 'Windleaf Crystal Forest', noteTh: 'ป่าสนสูงแสงเย็น แสงฟ้าโทนเขียวหัวเป็ด หมอกม่วงอ่อนไกล ๆ ลำธารและผลึกสีลูเมน',
  fog: 0x9ea2d4, fogNear: 24, fogFar: 64, hemiSky: 0xaadfe2, hemiGround: 0x4c7466, hemiI: 1.55, sun: 0xeaf6ff, sunI: 2.1, exposure: 1.0,
  grassA: 0x5a9e6c, grassB: 0x4a8e66, path: 0xab9f82, pathEdge: 0x716c58, rune: 0x5cf2e6, treeMix: ['tree_pine', 'tree_round'],
};

/** DES-023 stage 2 "ทะเลสาบผลึกเยือกแข็ง" (owner 2026-12-03 "สั่งให้ทำด่าน2"): snow #E8F1F8 with shade #9FB6CC, toned down to a grey-blue
 *  white (DES-023 §1.1: bright white glares on a phone in the sun), cold white low sun, light blue haze far away. The lake, ice,
 *  aurora and snowfall are in frost.ts. Not in the TONES gallery; the stage picks it unless ?tone= is given. No orange, no red.
 *  Values are team B placeholders, to be checked on a real phone screen. */
export const FROST_TONE: Tone = {
  id: 'frostglass', nameTh: 'ทะเลสาบผลึกเยือกแข็ง', nameEn: 'Frostglass Lake', noteTh: 'หิมะขาวอมเทาฟ้า น้ำแข็งใส ผลึก lumen แสงต่ำขาวเย็น ออโรร่าบนฟ้า',
  fog: 0xd2e2ef, fogNear: 20, fogFar: 60, hemiSky: 0xe8f1ff, hemiGround: 0x8ea3bf, hemiI: 1.3, sun: 0xf2f6ff, sunI: 1.55, exposure: 0.92,
  grassA: 0xd3dfea, grassB: 0xc6d4e2, path: 0xb9cbdd, pathEdge: 0x9fb6cc, rune: 0x5cf2e6, treeMix: ['tree_pine'],
};

export const TONES: Tone[] = [
  DEFAULT_TONE,
  { id: 'blossom', nameTh: 'กลีบบุปผาล่องลม', nameEn: 'Blossom Drift', noteTh: 'ต้นไม้ชมพู ทางเดินลาเวนเดอร์ แสงนุ่ม เหมาะกับเมืองริมน้ำ',
    fog: 0xf3d9ec, fogNear: 20, fogFar: 55, hemiSky: 0xffe6f4, hemiGround: 0x9fb87e, hemiI: 1.75, sun: 0xffe3ee, sunI: 1.9,
    grassA: 0x9ccf74, grassB: 0x8cc46d, path: 0xe6d3ea, pathEdge: 0xbca0c4, rune: 0xff9ec7, treeMix: ['tree_round_b', 'tree_round_b', 'tree_round'] },
  { id: 'amber', nameTh: 'ตลาดอำพัน', nameEn: 'Amber Market', noteTh: 'แสงตะเกียงทองอุ่น ไม้และหินสีอิฐ ให้ความรู้สึกปลอดภัยของเมืองและร้านค้า',
    fog: 0xf2d6a8, fogNear: 18, fogFar: 50, hemiSky: 0xffe2b0, hemiGround: 0x9a7c55, hemiI: 1.5, sun: 0xffc46b, sunI: 2.4, exposure: 1.0,
    grassA: 0xa8bf62, grassB: 0x97b35a, path: 0xd9b48a, pathEdge: 0xa9825c, rune: 0xffc857, treeMix: ['tree_round', 'tree_round_b'] },
  { id: 'prism', nameTh: 'เที่ยงปริซึม', nameEn: 'Prism Noon', noteTh: 'อิ่มสีสูงสุด แสงจ้า คริสตัลเด่น สดใสที่สุดแต่ต้องระวังไม่ให้แย่งสายตาจากวงเตือน',
    fog: 0xd4f1ff, fogNear: 26, fogFar: 70, hemiSky: 0xf2fbff, hemiGround: 0x7fcf7a, hemiI: 1.9, sun: 0xffffff, sunI: 2.4, exposure: 1.1,
    grassA: 0x7fd36a, grassB: 0x68c463, path: 0xf2e2c2, pathEdge: 0xcdb48c, rune: 0xa78bfa, treeMix: ['tree_round', 'tree_pine', 'tree_round_b'] },
  { id: 'dusk', nameTh: 'สนธยาลมกระซิบ', nameEn: 'Hushwind Dusk', noteTh: 'ฟ้าส้มอมม่วง แสงเฉียงต่ำ เงายาว ให้อารมณ์การเดินทางกลับบ้าน',
    fog: 0xe9b7a3, fogNear: 18, fogFar: 52, hemiSky: 0xffc7a8, hemiGround: 0x6b6a8a, hemiI: 1.35, sun: 0xff9a5c, sunI: 2.3, exposure: 1.0,
    grassA: 0x7aa25c, grassB: 0x6b9256, path: 0xe0b58f, pathEdge: 0xa97e66, rune: 0xffc857, treeMix: ['tree_round', 'tree_pine'] },
  { id: 'moonpetal', nameTh: 'ราตรีกลีบจันทร์', nameEn: 'Moonpetal Night', noteTh: 'กลางคืนสีน้ำเงิน เห็ดและคริสตัลเรืองแสงนำทาง ใช้กับพื้นที่ลึกลับ',
    fog: 0x283a66, fogNear: 14, fogFar: 42, hemiSky: 0x8fa6ff, hemiGround: 0x2b3a4f, hemiI: 1.25, sun: 0xb7c8ff, sunI: 0.9, exposure: 1.15,
    grassA: 0x2f5a52, grassB: 0x284d4a, path: 0x7d86a8, pathEdge: 0x55607f, rune: 0x5cf2e6, treeMix: ['tree_pine', 'tree_round'] },
  { id: 'mistvale', nameTh: 'ซากหุบหมอก', nameEn: 'Mistvale Ruins', noteTh: 'หมอกเขียวอมฟ้า หินโบราณ อักขระเรือง สีลดลงเพื่อให้ของสำคัญเด่น',
    fog: 0x9fc4c0, fogNear: 10, fogFar: 36, hemiSky: 0xd2ece8, hemiGround: 0x5f7a6e, hemiI: 1.45, sun: 0xe4f2ea, sunI: 1.2,
    grassA: 0x6e9a7a, grassB: 0x628d72, path: 0xbcb6a6, pathEdge: 0x8c8678, rune: 0x5cf2e6, treeMix: ['tree_pine', 'tree_pine', 'tree_round'] },
  { id: 'stormglass', nameTh: 'ลานแก้วพายุ', nameEn: 'Stormglass Arena', noteTh: 'พื้นหินเทาม่วงเข้ม แสงฟ้าเย็น ทำให้วงเตือนสีส้มแดงเด่นที่สุด เหมาะกับลานบอส',
    fog: 0x4b4a6e, fogNear: 16, fogFar: 46, hemiSky: 0xb3b8ff, hemiGround: 0x3d3b52, hemiI: 1.4, sun: 0xd7dcff, sunI: 1.6,
    grassA: 0x4f6b5e, grassB: 0x465f56, path: 0x8f8aa6, pathEdge: 0x66617e, rune: 0xa78bfa, treeMix: ['tree_pine'] },
  { id: 'frostchime', nameTh: 'ทุ่งระฆังน้ำแข็ง', nameEn: 'Frostchime Glade', noteTh: 'หิมะขาวอมฟ้า คริสตัลซีด แสงสะอาด ต้องเพิ่มเส้นขอบตัวละครเพราะพื้นสว่างมาก',
    fog: 0xe3f0fb, fogNear: 20, fogFar: 56, hemiSky: 0xf4fbff, hemiGround: 0xaebfd2, hemiI: 1.6, sun: 0xffffff, sunI: 1.8, exposure: 0.95,
    grassA: 0xdfe9f2, grassB: 0xcfdde9, path: 0xb7c6d8, pathEdge: 0x93a6bd, rune: 0x5cf2e6, treeMix: ['tree_pine', 'tree_pine', 'tree_round'] },
  { id: 'verdant', nameTh: 'ป่าลึกมรกต', nameEn: 'Verdant Deep', noteTh: 'ป่าทึบเขียวเข้ม แสงลอดใบ หิ่งห้อย ให้ความรู้สึกผจญภัยระหว่างเส้นทาง',
    fog: 0x7fae86, fogNear: 14, fogFar: 40, hemiSky: 0xd7f7c9, hemiGround: 0x3c5c3c, hemiI: 1.5, sun: 0xfff2b0, sunI: 1.9,
    grassA: 0x4f9450, grassB: 0x468749, path: 0xc9b07f, pathEdge: 0x93805c, rune: 0xffc857, treeMix: ['tree_round', 'tree_pine', 'tree_pine'] },
];

export function toneById(id: string | null): Tone { return TONES.find((t) => t.id === id) ?? DEFAULT_TONE; }

// ------------------------------------------------------------------ DES-046 evening mood (team A, owner approved 2026-12-07)
/** the three stages DES-046 §2 gives evening values for; every other tone (canyon, goldbell, sunbloom, the gallery) stays as it is */
export type EveningStage = 'meadow' | 'frost' | 'windleaf';
type EveningValues = Pick<Tone, 'fog' | 'fogNear' | 'fogFar' | 'hemiSky' | 'hemiGround' | 'hemiI' | 'sun' | 'sunI' | 'exposure' | 'grassA' | 'grassB' | 'path' | 'pathEdge'>;
/** DES-046 §2 tables, word for word ("ค่าขอทดลอง"; fog far is the stage's old value, so fogShift and the instance culler see the same far).
 *  The rune (#5CF2E6) and treeMix are kept. The boss arenas keep their own ARENA_ATMOS / FROST_ARENA_ATMOS blend (atmosphere.ts, frost.ts). */
export const EVENING: Readonly<Record<EveningStage, EveningValues>> = {
  meadow: { fog: 0xc7c2e4, fogNear: 22, fogFar: 60, hemiSky: 0xddd9fa, hemiGround: 0x86b86c, hemiI: 1.6, sun: 0xfff0d2, sunI: 1.8, exposure: 1.0,
    grassA: 0x86c95f, grassB: 0x6fb85a, path: 0xead1a4, pathEdge: 0xc9a77a },
  frost: { fog: 0xc7d2ea, fogNear: 20, fogFar: 60, hemiSky: 0xdddff7, hemiGround: 0x8ea3bf, hemiI: 1.3, sun: 0xf2f6ff, sunI: 1.45, exposure: 0.92,
    grassA: 0xd3dfea, grassB: 0xc6d4e2, path: 0xb9cbdd, pathEdge: 0x9fb6cc },
  windleaf: { fog: 0xa8a4d8, fogNear: 24, fogFar: 64, hemiSky: 0xc3dbea, hemiGround: 0x4c7466, hemiI: 1.55, sun: 0xeaf6ff, sunI: 1.9, exposure: 1.0,
    grassA: 0x5a9e6c, grassB: 0x4a8e66, path: 0xab9f82, pathEdge: 0x716c58 },
};
/** team A review 2026-12-08 §1 (docs/design/REVIEW-teamA-2026-12-08-evening.md): the sky / background colour per stage, sky only (never the
 *  hemisphere light or the ground bounce). Meadow: the v2 backdrop's sky; frost: the aurora dome's top (its horizon already follows the fog);
 *  windleaf has no sky mesh: its background is the fog colour, already this value. The boss arenas fade back to their own sky by weight. */
export const EVENING_SKY: Readonly<Record<EveningStage, number>> = { meadow: 0xc7c2e4, frost: 0xc7d2ea, windleaf: 0xa8a4d8 };
/** DES-046 §2: the field sun stands 61° up, 53° from +z toward +x on all three stages = the vector (8, 18, 6) (atmosphere.ts BASE_SUN_OFFSET) */
export const EVENING_SUN: readonly [number, number, number] = [8, 18, 6];
/** `?evening=1` turns the trial on; off by default (DES-046 §3: turning it on by default is the owner's call after §7) */
export const eveningFromQuery = (q: URLSearchParams) => q.get('evening') === '1';
/** which evening set a tone takes: the stage-1 meadow tone (dewlight, also after the opening / env / v2 passes), the frost lake, the windleaf forest */
export function eveningStage(t: Tone): EveningStage | null {
  if (t.id.startsWith('dewlight')) return 'meadow';
  if (t.id.startsWith('frostglass')) return 'frost';
  if (t.id.startsWith('windleaf')) return 'windleaf';
  return null;
}
/** the tone with its stage's evening values; the id stays, so every look hook keyed on it (the v2 sky, ground patches, rim) is as before */
export function eveningTone(t: Tone): Tone {
  const k = eveningStage(t);
  return k ? { ...t, ...EVENING[k], nameEn: t.nameEn + ' · Evening (DES-046)' } : t;
}

/** DES-046 §4: the stage-1 camp at dusk. The pool is painted into the ground canvas (no mesh, no light); the flames keep their quads. */
export const CAMP_EVENING = {
  /** firelight pool on the ground around the campfire (view.ts puts the fire at (1.6, 1.2) inside the DES-044 camp at (0, 0)) */
  pool: { r: 2.5, core: 0xffe9a0, edge: 0xc6faf6, alpha: 0.12 },
  /** flame colours (cream gold + lumen, no orange-red) and the flame's top including its flicker (m) */
  flame: { gold: 0xffe9a0, lumen: 0x5cf2e6, maxTop: 1.2 },
} as const;
