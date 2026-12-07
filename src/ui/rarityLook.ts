// DES-048 §2 (team A, owner approved 2026-12-07 "Approve DES-048"): the ONE place the result card (lootCard.ts), the bag / shop
// (vault.ts) and the field drops (lootDrops.ts) take the rarity colours, shapes, numbers and the junk look from. Six tiers from
// shared/rules/loot.ts RARITY (colour + shape + number, never colour alone); the upgrade level +0..+6 is another axis and never
// recolours anything. Junk is not a 7th tier: slate #8FA3B8, a dashed border, a price-tag shape and the word "ขยะ".
// The two reserved warning colours (#FF7A1A orange, #FF3355 red) are never used here: every colour is >= 60 (RGB distance) from both
// (tests/lootRarity.test.ts). Pure strings, no DOM: safe to import from anywhere in src/.
import { RARITY, RARITY_IDS, type RarityDef, type RarityId } from '../../shared/rules/loot.ts';

export { RARITY, RARITY_IDS, type RarityId };
/** the warning rings' colours: nothing in this module may be drawn in them */
export const RESERVED = ['#FF7A1A', '#FF3355'] as const;
/** DES-048 §2: the least RGB distance any loot colour keeps from each reserved colour */
export const RESERVED_MIN_DIST = 60;
/** ink and paper of the brush look (brushCard.ts BRUSH) */
export const INK = '#15110E', PAPER = '#F6EFE0';

/** junk (DES-039 step B, DES-048 §2): never a rarity colour or shape */
export const JUNK_LOOK = { color: '#8FA3B8', word: 'ขยะ' } as const;
/** DES-048 §5 "honest version": the closed pouch at a kill spot of a run with a vault, before any per-kill result exists */
export const POUCH_LOOK = { color: '#D9E2EA', px: 24, liftM: 0.25, lifeMs: 1200, fadeMs: 200, cap: 4 } as const;

/** DES-048 §5 (the per-kill version, NOT drawn yet: it waits for per-kill receipts from the server / offline vault). Kept here so the
 *  numbers have one home: the beam's height / width in metres above the 0.25 m float, the soft glow's colour, alpha, pulse period and
 *  billboard size. Tier 1 has no beam or glow. Lumen #5CF2E6 / violet #A78BFA only (DES-045: no gold on the ground, no pink bloom). */
export interface FieldGlow { beamH: number; beamW: number; glow: string; alpha: number; periodS: number; glowPx: number }
export const FIELD_GLOW: Readonly<Record<RarityId, FieldGlow | null>> = {
  common: null,
  uncommon: { beamH: 0.35, beamW: 0.06, glow: '#5CF2E6', alpha: 0.08, periodS: 1.6, glowPx: 24 },
  rare: { beamH: 0.5, beamW: 0.07, glow: '#5CF2E6', alpha: 0.1, periodS: 1.4, glowPx: 28 },
  epic: { beamH: 0.65, beamW: 0.08, glow: '#A78BFA', alpha: 0.12, periodS: 1.2, glowPx: 32 },
  legendary: { beamH: 0.8, beamW: 0.09, glow: '#5CF2E6', alpha: 0.14, periodS: 1.2, glowPx: 36 },
  relic: { beamH: 0.95, beamW: 0.1, glow: '#A78BFA', alpha: 0.16, periodS: 1.0, glowPx: 40 },
};

/** RGB distance (8 bit) of two #RRGGBB colours (DES-048 §2's formula) */
export function rgbDist(a: string, b: string): number {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}
/** every colour this module draws with (tests check each against RESERVED) */
export function lootColours(): string[] {
  return [...RARITY_IDS.map((r) => RARITY[r].color), JUNK_LOOK.color, POUCH_LOOK.color, ...RARITY_IDS.flatMap((r) => (FIELD_GLOW[r] ? [FIELD_GLOW[r]!.glow] : []))];
}

export const tierOf = (r: RarityId): number => RARITY[r].tier;
export const rarityDef = (r: RarityId): RarityDef => RARITY[r];

/** a shape's outline inside a 0..16 box (SVG points), the same six shapes as the CSS `.rar[data-shape]` clip paths */
export const SHAPE_POINTS: Readonly<Record<RarityDef['shape'], string>> = {
  circle: '',
  square: '2,2 14,2 14,14 2,14',
  triangle: '8,1 15,14.5 1,14.5',
  diamond: '8,0.5 15.5,8 8,15.5 0.5,8',
  pentagon: '8,0.8 15.4,6.2 12.6,15 3.4,15 0.6,6.2',
  hexagon: '4.2,1 11.8,1 15.6,8 11.8,15 4.2,15 0.4,8',
};

/** a rarity mark for text rows: its shape in its colour + the name and the tier number (never colour alone, DES-037 par.A) */
export function rarityMark(r: RarityId, withName = true): string {
  const d = RARITY[r];
  return `<i class="rar" data-shape="${d.shape}" style="--rc:${d.color}" aria-hidden="true"></i>${withName ? `<span class="rar-name" style="--rc:${d.color}">${d.nameTh} · ชั้น${d.tier}</span>` : ''}`;
}
/** DES-039 step B: junk is a slate price tag (never a rarity shape or colour, never orange / red) */
export const junkMark = (): string => '<i class="junk" aria-hidden="true"></i>';

/** DES-048 §3: the 16 px corner mark of a slot: the tier's shape in its colour, ink edge, the tier number inside (SVG, so it reads in
 *  grayscale and for colour-blind players by shape + number) */
export function tierBadge(r: RarityId): string {
  const d = RARITY[r], body = d.shape === 'circle'
    ? `<circle cx="8" cy="8" r="7.2" fill="${d.color}" stroke="${INK}" stroke-width="1.3"/>`
    : `<polygon points="${SHAPE_POINTS[d.shape]}" fill="${d.color}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>`;
  const ty = d.shape === 'triangle' ? 13 : d.shape === 'pentagon' ? 12.4 : 11.6;
  return `<svg class="ltier" viewBox="0 0 16 16" aria-hidden="true">${body}<text x="8" y="${ty}" text-anchor="middle" font-size="${d.shape === 'triangle' ? 8 : 9}" font-weight="900" fill="${INK}" font-family="system-ui,sans-serif">${d.tier}</text></svg>`;
}
/** the junk corner mark: a slate price tag with a hole (no number: junk has no tier) */
export const junkBadge = (): string =>
  `<svg class="ltier" viewBox="0 0 16 16" aria-hidden="true"><path d="M1.5 4h9l4 4-4 4h-9Z" fill="${JUNK_LOOK.color}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><circle cx="10" cy="8" r="1.3" fill="${INK}"/></svg>`;
