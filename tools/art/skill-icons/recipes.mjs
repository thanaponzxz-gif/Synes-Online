// The class skill icons of HUD style A (owner 2026-12-03). One recipe = one 256 px disc; layers are drawn in order (render.js):
//   tex   a Kenney Particle Pack sprite (n), tinted c, at x,y (0..1), size s (of the disc), turned r deg, sx/sy stretch, a alpha,
//         b blend add|over|screen, hot = a white core on top (alpha)
//   model a KayKit weapon (m) rendered with toon light + ink outline; rot = 3D turn (deg x,y,z), r = 2D turn, glow = halo colour,
//         rim = rim-light colour, copies = more of the same model with other x/y/r/s
//   glow  a soft radial light; stars = seeded glints
// Palette: lumen #5CF2E6 · violet #A78BFA · blossom #FF9EC7 · gold #FFC857 · teal #2BB3A3 (+ tints). Never #FF7A1A / #FF3355.
const KK = (n) => `/kk/${n}.gltf`;
const LUMEN = '#5CF2E6', VIOLET = '#A78BFA', BLOSSOM = '#FF9EC7', GOLD = '#FFC857', TEAL = '#2BB3A3', WHITE = '#FFF8E8', SKY = '#9FD8FF', LEAF = '#8BE07A', MINT = '#7FE3A0';
const twirl = (n, c, s, r, a = 1, x = 0.5, y = 0.5) => ({ t: 'tex', n, c, s, r, a, x, y });

export const RECIPES = [
  // ---------------------------------------------------------------- knight: holy steel, gold
  { id: 'knight_atk', title: 'โจมตี', bg: ['#2e3a52', '#101a2c'], layers: [
    { t: 'tex', n: 'slash_04', c: LUMEN, s: 1.05, r: -40, x: 0.48, y: 0.52, hot: 0.5 },
    { t: 'model', m: KK('sword_1handed'), r: 45, s: 0.92, glow: SKY, glowA: 0.7, rim: SKY },
    { t: 'stars', n: 'star_06', c: WHITE, k: 4, seed: 3, area: [0.2, 0.15, 0.85, 0.5], size: [0.08, 0.16] },
  ] },
  { id: 'knight_s1', title: 'หมุนฟันรอบตัว', bg: ['#4a3a12', '#140f1c'], layers: [
    twirl('twirl_01', GOLD, 1.05, 0), twirl('twirl_02', WHITE, 0.86, 140, 0.8), twirl('twirl_03', GOLD, 0.7, 250, 0.7),
    { t: 'model', m: KK('sword_1handed'), r: 40, s: 0.72, glow: GOLD, glowA: 0.8, rim: GOLD },
    { t: 'stars', n: 'star_07', c: GOLD, k: 5, seed: 11, size: [0.07, 0.14] },
  ] },
  { id: 'knight_s2', title: 'ฟันตัดสิน', bg: ['#4b3f1a', '#12121e'], layers: [
    { t: 'glow', c: 'rgba(255,200,87,0.85)', x: 0.5, y: 0.78, s: 0.42, sy: 0.45 },
    { t: 'tex', n: 'muzzle_02', c: GOLD, s: 0.95, r: 180, x: 0.5, y: 0.42, sx: 0.8, hot: 0.6 },
    { t: 'tex', n: 'slash_03', c: WHITE, s: 0.95, r: 0, x: 0.56, y: 0.48, a: 0.9 },
    { t: 'model', m: KK('sword_1handed'), r: 180, s: 0.86, x: 0.47, y: 0.47, glow: GOLD, glowA: 0.9, rim: GOLD },
    { t: 'tex', n: 'star_09', c: WHITE, s: 0.42, x: 0.47, y: 0.86, hot: 0.4 },
  ] },
  { id: 'knight_s3', title: 'วงปฏิญาณ', bg: ['#3a3214', '#0f1322'], layers: [
    { t: 'tex', n: 'magic_02', c: GOLD, s: 0.98, sy: 0.42, y: 0.7, hot: 0.35 },
    { t: 'tex', n: 'muzzle_04', c: GOLD, s: 1.0, y: 0.36, sx: 0.9, a: 0.85, hot: 0.4 },
    { t: 'tex', n: 'light_02', c: WHITE, s: 0.5, y: 0.66, sy: 0.5, a: 0.6 },
    { t: 'model', m: KK('shield_badge'), mono: '#A8782C', rot: [0, 0, 0], s: 0.46, y: 0.46, glow: GOLD, glowA: 0.5, rim: SKY },
    { t: 'stars', n: 'star_04', c: WHITE, k: 7, seed: 5, area: [0.2, 0.1, 0.8, 0.6], size: [0.05, 0.1] },
  ] },
  { id: 'knight_ult', title: 'ระฆังปราการ', bg: ['#4d3c12', '#0d0f1d'], layers: [
    { t: 'tex', n: 'scorch_01', c: GOLD, s: 1.15, a: 0.9, hot: 0.3 },
    { t: 'tex', n: 'circle_02', c: WHITE, s: 0.98, a: 0.75 },
    { t: 'tex', n: 'circle_03', c: GOLD, s: 0.8, a: 0.8 },
    { t: 'model', m: KK('shield_badge'), mono: '#A8782C', s: 0.6, y: 0.53, glow: GOLD, glowA: 0.55, rim: SKY },
    { t: 'tex', n: 'magic_05', c: WHITE, s: 0.5, x: 0.5, y: 0.2, hot: 0.6 },
    { t: 'stars', n: 'star_07', c: GOLD, k: 4, seed: 21, area: [0.1, 0.1, 0.9, 0.9], size: [0.08, 0.13] },
  ] },
  // ---------------------------------------------------------------- barbarian: lumen forest, teal + green
  { id: 'barbarian_atk', title: 'โจมตี', bg: ['#173f3a', '#08141a'], layers: [
    { t: 'tex', n: 'slash_01', c: LUMEN, s: 1.0, r: 25, y: 0.55, hot: 0.4 },
    { t: 'model', m: KK('axe_1handed'), r: 35, s: 0.9, glow: TEAL, glowA: 0.8, rim: LUMEN },
    { t: 'stars', n: 'star_06', c: WHITE, k: 3, seed: 7, area: [0.15, 0.6, 0.8, 0.9] },
  ] },
  { id: 'barbarian_s1', title: 'ขวานหมุนรอบตัว', bg: ['#14443d', '#071216'], layers: [
    twirl('twirl_03', TEAL, 1.08, 20), twirl('twirl_01', LUMEN, 0.9, 200, 0.85), twirl('twirl_02', LEAF, 0.66, 300, 0.6),
    { t: 'model', m: KK('axe_1handed'), r: -30, s: 0.7, glow: LUMEN, glowA: 0.8, rim: LUMEN },
    { t: 'tex', n: 'dirt_02', c: LUMEN, s: 0.9, a: 0.18 },
  ] },
  { id: 'barbarian_s2', title: 'ผ่าผลึก', bg: ['#123c44', '#08101c'], layers: [
    { t: 'tex', n: 'spark_02', c: LUMEN, s: 1.0, x: 0.42, y: 0.62, hot: 0.55 },
    { t: 'tex', n: 'dirt_01', c: SKY, s: 0.8, x: 0.42, y: 0.66, a: 0.7 },
    { t: 'tex', n: 'magic_04', c: WHITE, s: 0.5, x: 0.42, y: 0.66, hot: 0.5 },
    { t: 'model', m: KK('axe_1handed'), r: -140, s: 0.82, x: 0.6, y: 0.38, glow: LUMEN, glowA: 0.85, rim: LUMEN },
  ] },
  { id: 'barbarian_s3', title: 'พายุขวาน', bg: ['#173b33', '#071113'], layers: [
    { t: 'tex', n: 'smoke_05', c: TEAL, s: 1.0, y: 0.55, a: 0.55, b: 'screen' },
    twirl('twirl_02', LUMEN, 0.92, 10, 0.9, 0.5, 0.74), twirl('twirl_02', LUMEN, 0.74, 120, 0.9, 0.5, 0.52), twirl('twirl_03', LEAF, 0.56, 230, 0.9, 0.5, 0.33),
    { t: 'model', m: KK('axe_1handed'), r: 60, s: 0.42, x: 0.28, y: 0.42, glow: LUMEN, glowA: 0.8, rim: LUMEN, copies: [{}, { x: 0.72, y: 0.62, r: -120 }] },
  ] },
  { id: 'barbarian_ult', title: 'คำรามป่าลูเมน', bg: ['#1b4a2e', '#06120d'], layers: [
    { t: 'tex', n: 'circle_01', c: LEAF, s: 1.1, a: 0.9 }, { t: 'tex', n: 'circle_02', c: LUMEN, s: 0.82, a: 0.9 },
    { t: 'tex', n: 'muzzle_01', c: LUMEN, s: 0.8, r: 0, y: 0.3, a: 0.8 }, { t: 'tex', n: 'muzzle_01', c: LEAF, s: 0.8, r: 120, x: 0.74, y: 0.64, a: 0.8 }, { t: 'tex', n: 'muzzle_01', c: LEAF, s: 0.8, r: 240, x: 0.26, y: 0.64, a: 0.8 },
    { t: 'tex', n: 'scorch_02', c: WHITE, s: 0.62, hot: 0.5 },
    { t: 'model', m: KK('shield_round_barbarian'), s: 0.44, glow: LUMEN, glowA: 0.9, rim: LUMEN },
  ] },
  // ---------------------------------------------------------------- mage: violet + lumen
  { id: 'mage_atk', title: 'โจมตี', bg: ['#2f2058', '#0b0a1e'], layers: [
    { t: 'glow', c: 'rgba(167,139,250,0.9)', x: 0.66, y: 0.3, s: 0.36 },
    { t: 'model', m: KK('staff'), r: 35, s: 0.95, glow: VIOLET, glowA: 0.8, rim: VIOLET },
    { t: 'tex', n: 'star_09', c: LUMEN, s: 0.5, x: 0.68, y: 0.28, hot: 0.6 },
  ] },
  { id: 'mage_s1', title: 'หมุนไม้เท้า', bg: ['#33205e', '#0b0a1e'], layers: [
    twirl('twirl_01', VIOLET, 1.06, 30), twirl('twirl_03', LUMEN, 0.84, 210, 0.85), twirl('twirl_02', BLOSSOM, 0.62, 320, 0.6),
    { t: 'model', m: KK('staff'), r: -40, s: 0.78, glow: VIOLET, glowA: 0.9, rim: LUMEN },
  ] },
  { id: 'mage_s2', title: 'เสาแสง', bg: ['#1e2c58', '#080a1a'], layers: [
    { t: 'tex', n: 'circle_04', c: LUMEN, s: 0.9, sy: 0.36, y: 0.8, a: 0.9 },
    { t: 'tex', n: 'muzzle_03', c: LUMEN, s: 1.25, y: 0.42, sx: 0.7, hot: 0.7 },
    { t: 'tex', n: 'trace_05', c: WHITE, s: 1.1, y: 0.42, sx: 0.8, hot: 0.6 },
    { t: 'tex', n: 'light_01', c: VIOLET, s: 0.7, y: 0.8, sy: 0.4, a: 0.8 },
    { t: 'stars', n: 'star_04', c: LUMEN, k: 8, seed: 9, area: [0.22, 0.2, 0.78, 0.8], size: [0.05, 0.1] },
  ] },
  { id: 'mage_s3', title: 'ม่านปริซึม', bg: ['#2a1d52', '#0a0a1c'], layers: [
    { t: 'tex', n: 'flame_03', c: VIOLET, s: 1.1, a: 0.6, b: 'screen' },
    { t: 'tex', n: 'trace_06', c: VIOLET, s: 1.0, x: 0.3, sx: 1.4, a: 0.95 },
    { t: 'tex', n: 'trace_07', c: BLOSSOM, s: 1.0, x: 0.42, sx: 1.4, a: 0.95 },
    { t: 'tex', n: 'trace_06', c: LUMEN, s: 1.0, x: 0.56, sx: 1.4, a: 0.95 },
    { t: 'tex', n: 'trace_07', c: GOLD, s: 1.0, x: 0.69, sx: 1.4, a: 0.9 },
    { t: 'tex', n: 'magic_03', c: WHITE, s: 0.44, x: 0.5, y: 0.5, hot: 0.5 },
    { t: 'stars', n: 'star_06', c: WHITE, k: 6, seed: 13, size: [0.05, 0.11] },
  ] },
  { id: 'mage_ult', title: 'คณะประสานดาว', bg: ['#2c1e5a', '#08081a'], layers: [
    { t: 'tex', n: 'magic_01', c: VIOLET, s: 1.0, a: 0.55 },
    { t: 'tex', n: 'trace_04', c: LUMEN, s: 0.7, r: -35, x: 0.32, y: 0.32, a: 0.8 }, { t: 'tex', n: 'trace_04', c: BLOSSOM, s: 0.7, r: -35, x: 0.7, y: 0.28, a: 0.8 },
    { t: 'tex', n: 'star_09', c: GOLD, s: 0.78, hot: 0.7 },
    { t: 'tex', n: 'star_07', c: LUMEN, s: 0.34, x: 0.24, y: 0.62, hot: 0.5 }, { t: 'tex', n: 'star_07', c: BLOSSOM, s: 0.3, x: 0.76, y: 0.66, hot: 0.5 }, { t: 'tex', n: 'star_07', c: VIOLET, s: 0.28, x: 0.52, y: 0.84, hot: 0.4 },
    { t: 'stars', n: 'star_04', c: WHITE, k: 6, seed: 17, size: [0.04, 0.09] },
  ] },
  // ---------------------------------------------------------------- ranger: lumen + leaf
  { id: 'ranger_atk', title: 'โจมตี', bg: ['#173e45', '#07121a'], layers: [
    { t: 'tex', n: 'slash_03', c: LUMEN, s: 0.95, r: 30, x: 0.56, y: 0.5, a: 0.8, hot: 0.4 },
    { t: 'model', m: KK('bow_withString'), rot: [90, 0, 0], r: 30, s: 0.9, x: 0.46, glow: LUMEN, glowA: 0.7, rim: LUMEN },
    { t: 'model', m: KK('arrow_bow'), rot: [0, 90, 0], r: -60, s: 0.7, x: 0.54, y: 0.48, glow: WHITE, glowA: 0.5, rim: LUMEN },
  ] },
  { id: 'ranger_s1', title: 'หมุนมีดรอบตัว', bg: ['#16403f', '#07121a'], layers: [
    twirl('twirl_02', LUMEN, 1.06, 60), twirl('twirl_01', LEAF, 0.84, 220, 0.8),
    { t: 'model', m: KK('dagger'), r: 30, s: 0.66, glow: LUMEN, glowA: 0.9, rim: LUMEN },
    { t: 'stars', n: 'star_06', c: WHITE, k: 4, seed: 4 },
  ] },
  { id: 'ranger_s2', title: 'ศรกระจาย', bg: ['#123b42', '#06101a'], layers: [
    ...[15, 45, 75].map((d, i) => ({ t: 'tex', n: 'trace_01', c: i === 1 ? WHITE : LUMEN, s: 0.95, r: 90 - d, x: 0.26 + 0.3 * Math.cos((d * Math.PI) / 180), y: 0.74 - 0.3 * Math.sin((d * Math.PI) / 180), a: 0.7 })),
    { t: 'model', m: KK('arrow_bow'), rot: [0, 90, 0], s: 0.6, glow: LUMEN, glowA: 0.9, rim: LUMEN,
      copies: [15, 45, 75].map((d) => ({ r: -d, x: 0.26 + 0.34 * Math.cos((d * Math.PI) / 180), y: 0.74 - 0.34 * Math.sin((d * Math.PI) / 180) })) },
    { t: 'tex', n: 'magic_04', c: WHITE, s: 0.34, x: 0.24, y: 0.76, hot: 0.4 },
  ] },
  { id: 'ranger_s3', title: 'ห่าศรปักพื้น', bg: ['#173f3d', '#061012'], layers: [
    { t: 'tex', n: 'smoke_03', c: LEAF, s: 0.9, y: 0.84, sy: 0.5, a: 0.6, b: 'screen' },
    ...[0.24, 0.42, 0.6, 0.78].map((x) => ({ t: 'tex', n: 'trace_03', c: LUMEN, s: 0.7, r: 15, x: x - 0.06, y: 0.3, a: 0.7 })),
    { t: 'model', m: KK('arrow_bow'), rot: [90, 0, 0], r: 15, s: 0.5, x: 0.32, y: 0.6, glow: LUMEN, glowA: 0.8, rim: LUMEN,
      copies: [{ x: 0.3, y: 0.62 }, { x: 0.5, y: 0.66, s: 0.56 }, { x: 0.7, y: 0.6 }] },
    { t: 'tex', n: 'dirt_02', c: LEAF, s: 0.7, y: 0.86, sy: 0.4, a: 0.8 },
  ] },
  { id: 'ranger_ult', title: 'สายศรดาวหาง', bg: ['#16385a', '#060c1a'], layers: [
    { t: 'tex', n: 'flame_01', c: LUMEN, s: 1.2, r: -135, x: 0.4, y: 0.6, a: 0.85 },
    { t: 'tex', n: 'trace_04', c: WHITE, s: 1.2, r: 45, x: 0.42, y: 0.58, a: 0.9 },
    { t: 'model', m: KK('arrow_bow'), rot: [0, 90, 0], r: -45, s: 0.8, x: 0.54, y: 0.46, glow: LUMEN, glowA: 1, rim: LUMEN },
    { t: 'tex', n: 'star_09', c: WHITE, s: 0.5, x: 0.76, y: 0.24, hot: 0.7 },
    { t: 'stars', n: 'star_04', c: GOLD, k: 5, seed: 19, area: [0.15, 0.45, 0.6, 0.9], size: [0.05, 0.1] },
  ] },
  // ---------------------------------------------------------------- rogue: night violet + blossom
  { id: 'rogue_atk', title: 'โจมตี', bg: ['#2d1a46', '#0b0714'], layers: [
    { t: 'tex', n: 'scratch_01', c: BLOSSOM, s: 0.9, r: 0, a: 0.7 },
    { t: 'model', m: KK('dagger'), r: 40, s: 0.72, x: 0.42, glow: VIOLET, glowA: 0.8, rim: BLOSSOM, copies: [{ r: 40, x: 0.42 }, { r: -40, x: 0.58, fx: true }] },
  ] },
  { id: 'rogue_s1', title: 'คมหมุนรอบตัว', bg: ['#2e1a4e', '#0a0714'], layers: [
    twirl('twirl_03', VIOLET, 1.06, 0), twirl('twirl_02', BLOSSOM, 0.84, 160, 0.85),
    { t: 'model', m: KK('dagger'), r: 0, s: 0.56, glow: VIOLET, glowA: 0.9, rim: BLOSSOM, copies: [{ r: 45, x: 0.42, y: 0.46 }, { r: 225, x: 0.58, y: 0.56 }] },
  ] },
  { id: 'rogue_s2', title: 'คมคู่', bg: ['#341a4a', '#0b0714'], layers: [
    { t: 'tex', n: 'scratch_01', c: BLOSSOM, s: 1.0, r: 0, hot: 0.4 },
    { t: 'tex', n: 'scratch_01', c: VIOLET, s: 1.0, r: 90, hot: 0.4 },
    { t: 'tex', n: 'star_08', c: WHITE, s: 0.46, hot: 0.6 },
    { t: 'stars', n: 'star_06', c: BLOSSOM, k: 4, seed: 23 },
  ] },
  { id: 'rogue_s3', title: 'วงคมราตรี', bg: ['#221844', '#070612'], layers: [
    { t: 'stars', n: 'star_04', c: WHITE, k: 9, seed: 29, size: [0.03, 0.07] },
    { t: 'tex', n: 'magic_02', c: VIOLET, s: 0.98, a: 0.6 },
    { t: 'tex', n: 'slash_02', c: '#EDE7FF', s: 0.92, r: -30, x: 0.5, y: 0.44, hot: 0.4 },
    { t: 'model', m: KK('dagger'), r: 0, s: 0.36, glow: BLOSSOM, glowA: 0.8, rim: BLOSSOM,
      copies: [{ x: 0.5, y: 0.2, r: 0 }, { x: 0.8, y: 0.5, r: 90 }, { x: 0.5, y: 0.8, r: 180 }, { x: 0.2, y: 0.5, r: 270 }] },
  ] },
  { id: 'rogue_ult', title: 'ระฆังราตรีรัว', bg: ['#341b52', '#0a0716'], layers: [
    { t: 'tex', n: 'circle_02', c: VIOLET, s: 1.0, a: 0.7 }, { t: 'tex', n: 'circle_02', c: BLOSSOM, s: 0.7, a: 0.7 },
    { t: 'tex', n: 'scratch_01', c: BLOSSOM, s: 0.8, r: 20, x: 0.4, y: 0.4, a: 0.9 }, { t: 'tex', n: 'scratch_01', c: VIOLET, s: 0.8, r: 110, x: 0.62, y: 0.42, a: 0.9 },
    { t: 'tex', n: 'scratch_01', c: WHITE, s: 0.7, r: 65, x: 0.5, y: 0.64, a: 0.9 },
    { t: 'tex', n: 'flare_01', c: WHITE, s: 0.8, hot: 0.6 },
  ] },
  // ---------------------------------------------------------------- hooded rogue: hunter green + gold
  { id: 'rogue_hooded_atk', title: 'โจมตี', bg: ['#173a2c', '#06100c'], layers: [
    { t: 'tex', n: 'trace_01', c: MINT, s: 1.0, r: 45, x: 0.66, y: 0.34, a: 0.85 },
    { t: 'model', m: KK('crossbow_1handed'), rot: [90, 0, 0], r: -135, s: 0.9, x: 0.46, y: 0.54, glow: MINT, glowA: 0.7, rim: MINT },
  ] },
  { id: 'rogue_hooded_s1', title: 'หมุนมีดรอบตัว', bg: ['#173d2e', '#060f0c'], layers: [
    twirl('twirl_01', MINT, 1.06, 80), twirl('twirl_03', TEAL, 0.84, 260, 0.8),
    { t: 'model', m: KK('dagger'), r: -35, s: 0.66, glow: MINT, glowA: 0.9, rim: MINT },
  ] },
  { id: 'rogue_hooded_s2', title: 'ยิงจ่อ', bg: ['#1d3a2a', '#070f0c'], layers: [
    { t: 'tex', n: 'muzzle_01', c: GOLD, s: 0.9, r: 90, x: 0.72, y: 0.5, hot: 0.7 },
    { t: 'model', m: KK('crossbow_1handed'), rot: [90, 0, 0], r: -90, s: 0.8, x: 0.4, y: 0.52, glow: MINT, glowA: 0.7, rim: GOLD },
    { t: 'model', m: KK('arrow_crossbow'), rot: [0, 90, 0], r: 0, s: 0.42, x: 0.74, y: 0.5, glow: GOLD, glowA: 0.8, rim: GOLD },
    { t: 'tex', n: 'scorch_01', c: WHITE, s: 0.4, x: 0.84, y: 0.5, hot: 0.5 },
  ] },
  { id: 'rogue_hooded_s3', title: 'กับดักกระดิ่ง', bg: ['#183a2c', '#060e0b'], layers: [
    { t: 'tex', n: 'magic_01', c: MINT, s: 1.0, sy: 0.45, y: 0.68, hot: 0.3 },
    { t: 'tex', n: 'spark_07', c: GOLD, s: 1.0, y: 0.62, a: 0.9 },
    { t: 'tex', n: 'slash_04', c: GOLD, s: 0.5, y: 0.36, a: 0.9 }, { t: 'tex', n: 'slash_04', c: GOLD, s: 0.72, y: 0.3, a: 0.65 }, { t: 'tex', n: 'slash_04', c: GOLD, s: 0.94, y: 0.24, a: 0.4 },
    { t: 'tex', n: 'star_02', c: WHITE, s: 0.36, y: 0.5, hot: 0.5 },
  ] },
  { id: 'rogue_hooded_ult', title: 'ห่ามีดเงียบ', bg: ['#16302a', '#050b0a'], layers: [
    { t: 'tex', n: 'smoke_08', c: TEAL, s: 1.1, a: 0.5, b: 'screen' },
    ...[0.22, 0.4, 0.58, 0.76].map((x) => ({ t: 'tex', n: 'trace_02', c: MINT, s: 0.6, r: 20, x, y: 0.3, a: 0.7 })),
    { t: 'model', m: KK('dagger'), r: 200, s: 0.4, glow: MINT, glowA: 0.8, rim: MINT,
      copies: [{ x: 0.26, y: 0.5 }, { x: 0.44, y: 0.64 }, { x: 0.62, y: 0.48 }, { x: 0.78, y: 0.66 }, { x: 0.4, y: 0.34, s: 0.32 }, { x: 0.68, y: 0.3, s: 0.32 }] },
  ] },
  // ---------------------------------------------------------------- shared: dodge + potion (the approved DES-013 pictures on the same disc)
  { id: 'dodge', title: 'หลบ', bg: ['#1b3c52', '#08121e'], layers: [
    { t: 'tex', n: 'trace_06', c: LUMEN, s: 0.9, r: 90, x: 0.38, y: 0.5, sx: 1.5, a: 0.7 },
    { t: 'img', src: '/ui/ui_icon_dodge_v01.png', s: 0.8, x: 0.52, y: 0.52 },
  ] },
  { id: 'potion', title: 'ดื่มยา', bg: ['#173b46', '#07111a'], layers: [
    { t: 'glow', c: 'rgba(92,242,230,0.7)', y: 0.58, s: 0.4 },
    { t: 'img', src: '/ui/ui_potion_full_v02.png', s: 0.78, x: 0.5, y: 0.52 },
  ] },
];
