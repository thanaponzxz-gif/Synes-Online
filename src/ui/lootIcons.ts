// DES-048 §4: the item pictures of the result card (and the pouch of the field drops).
// - Weapons: one picture per class for every tier and +level (never 36-42 pictures), rendered offline with three.js from the CC0 pack
//   KayKit Fantasy Weapons Bits 1.0 (tools/art/render-weapon-icons.mjs; docs/ASSETS.md) into ONE 3x2 atlas of 128 px cells, loaded only
//   when the result card opens. No picture (file missing / failed) = the ink diamond with the full name (DES-048 §4 fallback).
// - Materials, junk and the pouch: original ink line placeholders (no emoji, the same on every device) until the owner generates the
//   §4 set; the rarity frame and corner marks are separate CSS / SVG (rarityLook.ts), never baked in.
// Never the reserved warning orange / red; restrained lumen / violet accents only.
import { CLASS_IDS, type ClassId, type JunkId, type MatId } from '../../shared/rules/loot.ts';
import { INK, POUCH_LOOK } from './rarityLook.ts';

/** the weapon atlas: 3 columns x 2 rows of 128 px, in CLASS_IDS order (knight, barbarian, mage / ranger, rogue, rogue_hooded) */
export const WEAPON_ATLAS = { file: 'assets/ui/loot/ui_loot_weapons_v01.png', cols: 3, rows: 2, cell: 128 } as const;
/** the CSS background of one class's weapon picture inside a box of any size */
export function weaponCell(c: ClassId): { x: string; y: string } {
  const i = Math.max(0, CLASS_IDS.indexOf(c)), col = i % WEAPON_ATLAS.cols, row = Math.floor(i / WEAPON_ATLAS.cols);
  return { x: `${(col * 100) / (WEAPON_ATLAS.cols - 1)}%`, y: `${(row * 100) / (WEAPON_ATLAS.rows - 1)}%` };
}

const svg = (body: string, cls = 'lico') => `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
/** placeholders, 48 px grid (DES-048 §4 list): dewlight droplet, prism horn fragment; junk: three spore beads, blunt thorn, chipped bell */
export const MAT_ICON: Readonly<Record<MatId, string>> = {
  dewlight_shard: svg(`<path d="M24 5 35 22c4 6 2 17-11 19C11 39 9 28 13 22Z" fill="#CFF6F1"/><path d="M24 5v36M13 22l11 6 11-6M18 33l6-5 6 5" stroke-width="1.6"/>`),
  prism_horn_fragment: svg(`<path d="M10 40C12 26 20 13 36 6c-3 7-4 13-2 20l-9 16Z" fill="#DED6FA"/><path d="M14 33c5-2 10-1 13 2M18 25c5-2 9-1 12 1M23 17c4-1 7 0 9 2" stroke-width="1.6"/>`),
};
export const JUNK_ICON: Readonly<Record<JunkId, string>> = {
  faint_spore: svg(`<circle cx="16" cy="29" r="8" fill="#BAC4CD"/><circle cx="31" cy="31" r="6.5" fill="#C7CFD6"/><circle cx="25" cy="17" r="6" fill="#AEB8C2"/><path d="M14 27h.1M30 29h.1M24 15h.1" stroke-width="3"/>`),
  dull_thorn: svg(`<path d="M9 39c4-9 10-20 19-28 3-2 7-1 8 2 1 4-1 7-4 9-7 5-13 11-16 19Z" fill="#AFB9C3"/><path d="M33 12c1 2 0 4-2 5" stroke-width="1.6"/><path d="M12 41h16" stroke-width="2"/>`),
  chipped_bell: svg(`<path d="M24 7c-8 0-12 7-12 15v8l-4 6h32l-4-6v-8c0-8-4-15-12-15Z" fill="#C5CED7"/><path d="M29 8l-3 6 4 2" fill="#F6EFE0" stroke-width="2"/><circle cx="24" cy="40" r="3" fill="#C5CED7"/><path d="M17 18c1-3 3-5 5-6" stroke-width="1.6"/>`),
};
/** DES-048 §4 fallback: an ink diamond (with the full name next to it) when a picture is missing */
export const FALLBACK_ICON = svg(`<path d="M24 6 41 24 24 42 7 24Z" fill="${INK}"/><path d="M24 14 33 24 24 34 15 24Z" fill="#F6EFE0" stroke="none"/>`);

/** DES-048 §5: the closed ink pouch with a "?" (24 px in the field; the colour is the common tier's pale slate #D9E2EA) */
export const POUCH_ICON = `<svg class="lpico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">`
  + `<path d="M8.4 7.4C5.2 9.6 3.6 13 3.9 16.4c.3 3.4 3.6 5.6 8.1 5.6s7.8-2.2 8.1-5.6c.3-3.4-1.3-6.8-4.5-9Z" fill="${POUCH_LOOK.color}"/>`
  + `<path d="M8.4 7.4c1.4.7 5.8.7 7.2 0M9 4.6c1.2 1.2 1 2.4-.6 2.8M15 4.6c-1.2 1.2-1 2.4.6 2.8M9 4.6c1.6-.8 4.4-.8 6 0"/>`
  + `<path d="M10 12.6c0-1.4 1-2.2 2.2-2.2 1.3 0 2.2.8 2.2 2 0 1.6-2.2 1.7-2.2 3.3" stroke-width="2"/><path d="M12.2 18.6h.01" stroke-width="2.6"/></svg>`;
