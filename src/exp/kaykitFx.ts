// DES-021 §4.2 (owner 2026-12-01 "ทำเอฟเฟกต์ต่อ", option A): the look of each character's VFX. Picture only (ADR-002): the
// sim, its areas, ranges and moments are Seyrin's for everyone; only colours and shapes change. No engine import, so tests read it.
// Drawn into the two batches that already exist (`ninja-fx`, `layered-fx`): no new draw call.
// Palette only (PROJECT_SYNES §2). #FF7A1A / #FF3355 belong to the warnings and are never here. Gold only in the air: no ground
// ring, ground glint or ground fill is ever gold (`ground()` below).
// Every value is team B's temporary choice for team A's review (ADR-016: PM designs in team A's place on an owner order).

export type Hue = 'lumen' | 'hi' | 'violet' | 'teal' | 'blossom' | 'orchid' | 'gold';
/** the hex of each hue: lumen, lumen-white (#C6FAF6, the bright line of a damage spark), violet, teal, blossom, orchid (vfxstyle.ts), gold */
export const HUE: Readonly<Record<Hue, number>> = { lumen: 0x5cf2e6, hi: 0xc6faf6, violet: 0xa78bfa, teal: 0x2bb3a3, blossom: 0xff9ec7, orchid: 0xd395e2, gold: 0xffc857 };
/** a hue drawn on (or just above) the ground: gold becomes lumen-white */
export const ground = (h: Hue): Hue => (h === 'gold' ? 'hi' : h);

export interface FxLook {
  /** combo trail between the weapon's grip (0) and far end (1): the band drawn spans `from`..`reach` of that line; `rim` = a thin
   *  edge just outside it; `two` = the left-hand weapon leaves the same trail; `skip` = combo steps (0..2) that leave none */
  trail: { hue: Hue; from: number; reach: number; rim?: Hue; two?: boolean; skip?: readonly number[] };
  /** skill 1 (the sim's needle): the head drawn, the three trail layers (wide under-layer, middle, core), the head's colour, the
   *  length of the head (x Seyrin's; the width shown by `ninja-fx` stays the sim's radius), the launch / impact ring, the impact flash */
  shot: { kind: 'needle' | 'shield' | 'axe' | 'orb' | 'arrow' | 'quarrel'; hues: readonly [Hue, Hue, Hue]; head: Hue; len: number; width: number; ring: Hue; flash: Hue };
  /** skill 2 (the sim's field): what comes down on each pulse, its three colours, the shape of the rune ring */
  storm: { rain: 'crystal' | 'arrow' | 'spin'; hues: readonly [Hue, Hue, Hue]; rune: 'lobes' | 'hex' };
  /** ult: Seyrin's loom, or a column of light over the player on every pulse (white in the middle, gold only high up) */
  ult: 'loom' | 'pillar';
  /** damage spark (DES-007 §8.4.5): Seyrin's two parallel lines, or two crossing lines */
  spark: 'pair' | 'cross';
  /** DES-045 §6: the class's strokes from the atlas (no new asset or call). `edge` = the weapon's swing line: hue, accent (a thin line
   *  beside it), width CSS px, life (tail) in ticks. `hit` = the mark a basic hit leaves: two parallel slash_02 lines (pair), one wide
   *  slash_02 (slash), scratch_01 crossing (cross), a trace_04 streak along the way it flew (trace: len x w px) or star_09 where it
   *  landed (star). `dust`: smoke_07 takes one of the streaks. `bolt` (ranged basic attack): orb (flare + magic_02) or arrow (trace),
   *  its tail in ticks. `sil` (B1, team A review 2026-12-09 §1): the class's own skill silhouettes (R45.cls in src/seyrin/fx45.ts): the
 *  mage's star hit, rune petal arcs (skill 1) and standing rune petal (skill 2); the knight's curved blade (skill 1) and hexagonal
 *  shield (skill 2); the ranger's arrow (skill 2). `cls` (team A 2026-12-09, the three other classes): every slot (basic, skills 1-3)
 *  from that class's table in R45.cls: 'axe' (barbarian), 'twin' (rogue), 'stub' (rogue_hooded) */
  s45: { edge: { hue: Hue; accent?: Hue; px: number; tail: number }; hit: 'pair' | 'slash' | 'cross' | 'trace' | 'star'; trace?: { len: number; w: number }; dust?: boolean; bolt?: { kind: 'orb' | 'arrow'; hue: Hue; tail: number };
    sil?: { basic?: 'star'; spin?: 'rune' | 'blade'; knot?: 'petal' | 'shield' | 'arrow'; cls?: 'axe' | 'twin' | 'stub' } };
}

export const LOOKS: Readonly<Record<string, FxLook>> = {
  seyrin: {
    trail: { hue: 'lumen', from: 0, reach: 1 },
    s45: { edge: { hue: 'lumen', accent: 'violet', px: 6, tail: 3 }, hit: 'pair' },
    shot: { kind: 'needle', hues: ['teal', 'violet', 'hi'], head: 'lumen', len: 1, width: 1, ring: 'lumen', flash: 'violet' },
    storm: { rain: 'crystal', hues: ['blossom', 'violet', 'lumen'], rune: 'lobes' }, ult: 'loom', spark: 'pair',
  },
  // sword + shield: a wide lumen-white swing with a gold edge in the air, a hexagonal shield wave, an oath circle of hexes
  knight: {
    trail: { hue: 'hi', from: 0, reach: 1.25, rim: 'gold' },
    s45: { edge: { hue: 'hi', accent: 'gold', px: 6, tail: 3 }, hit: 'slash', sil: { spin: 'blade', knot: 'shield' } },
    shot: { kind: 'shield', hues: ['teal', 'lumen', 'hi'], head: 'hi', len: 1, width: 1, ring: 'lumen', flash: 'hi' },
    storm: { rain: 'crystal', hues: ['hi', 'gold', 'lumen'], rune: 'hex' }, ult: 'loom', spark: 'pair',
  },
  // axe: a teal swing 1.6x as thick, a spinning axe crescent, the field is a spin of axe arcs and dust instead of a rain
  barbarian: {
    trail: { hue: 'teal', from: 0.1, reach: 1.7 },
    s45: { edge: { hue: 'teal', accent: 'hi', px: 10, tail: 3 }, hit: 'slash', dust: true, sil: { cls: 'axe' } },
    shot: { kind: 'axe', hues: ['teal', 'teal', 'hi'], head: 'teal', len: 1, width: 1.2, ring: 'teal', flash: 'hi' },
    storm: { rain: 'spin', hues: ['teal', 'hi', 'lumen'], rune: 'lobes' }, ult: 'loom', spark: 'pair',
  },
  // staff: violet light at the staff's tip only, a violet orb with a lumen head, the ult a white-gold column of light
  mage: {
    trail: { hue: 'violet', from: 0.45, reach: 1.1 }, // 0.7..1.05 was too thin to see in the 2026-12-01 check
    s45: { edge: { hue: 'violet', accent: 'lumen', px: 6, tail: 6 }, hit: 'star', bolt: { kind: 'orb', hue: 'violet', tail: 6 }, sil: { basic: 'star', spin: 'rune', knot: 'petal' } },
    shot: { kind: 'orb', hues: ['violet', 'violet', 'lumen'], head: 'violet', len: 1, width: 1, ring: 'violet', flash: 'lumen' },
    storm: { rain: 'crystal', hues: ['violet', 'orchid', 'lumen'], rune: 'lobes' }, ult: 'pillar', spark: 'pair',
  },
  // dagger + bow: a thin lumen line, a long thin arrow, a rain of arrows; the third combo step is the bow pose (no trail)
  ranger: {
    trail: { hue: 'lumen', from: 0.55, reach: 1, skip: [2] },
    s45: { edge: { hue: 'hi', accent: 'lumen', px: 6, tail: 4 }, hit: 'trace', trace: { len: 24, w: 6 }, bolt: { kind: 'arrow', hue: 'hi', tail: 4 }, sil: { knot: 'arrow' } },
    shot: { kind: 'arrow', hues: ['teal', 'lumen', 'hi'], head: 'hi', len: 1.6, width: 0.55, ring: 'lumen', flash: 'hi' },
    storm: { rain: 'arrow', hues: ['hi', 'lumen', 'lumen'], rune: 'lobes' }, ult: 'loom', spark: 'pair',
  },
  // two daggers: two blossom lines, a thrown blade, crossing strokes where a hit lands
  rogue: {
    trail: { hue: 'blossom', from: 0, reach: 1.1, two: true },
    s45: { edge: { hue: 'blossom', accent: 'violet', px: 6, tail: 3 }, hit: 'cross', sil: { cls: 'twin' } },
    shot: { kind: 'needle', hues: ['violet', 'blossom', 'hi'], head: 'blossom', len: 1, width: 0.8, ring: 'violet', flash: 'blossom' },
    storm: { rain: 'crystal', hues: ['blossom', 'violet', 'hi'], rune: 'lobes' }, ult: 'loom', spark: 'cross',
  },
  // dagger + crossbow: a violet line, a short thick bolt with a violet ring; the third combo step is a kick (no trail)
  rogue_hooded: {
    trail: { hue: 'violet', from: 0, reach: 1.1, skip: [2] },
    s45: { edge: { hue: 'violet', accent: 'hi', px: 8, tail: 3 }, hit: 'trace', trace: { len: 12, w: 8 }, sil: { cls: 'stub' } },
    shot: { kind: 'quarrel', hues: ['violet', 'violet', 'hi'], head: 'violet', len: 0.7, width: 1.3, ring: 'violet', flash: 'violet' },
    storm: { rain: 'crystal', hues: ['violet', 'violet', 'lumen'], rune: 'lobes' }, ult: 'loom', spark: 'pair',
  },
};

/** bodies whose skill pictures another module draws (DES-026: the mage's grand effects): the older batches leave the combo trail,
 *  the knot, the spin, the ult and the field out for them, and keep the feedback every body shares (sparks, mark, perfect, groove) */
export const GRAND_LOOKS = new Set<string>();
export const grandLook = (id: string | null | undefined) => !!id && GRAND_LOOKS.has(id);

/** DES-040 §1 (owner 2026-12-04): bodies whose ult is the red fire (src/render/fireUltFx.ts adds them unless ?fireult=0). Every older
 *  layer leaves only its own ult picture out for them (ninjaFx, the layered batch, the knight / mage sprites, the mage's grand effects). */
export const FIRE_ULT_LOOKS = new Set<string>();
export const fireUltLook = (id: string | null | undefined) => !!id && FIRE_ULT_LOOKS.has(id);

/** the look of a body (`SeyrinHero.look()`): a KayKit adventurer's id; anything else, Seyrin's */
export const lookOf = (id: string | null | undefined): FxLook => (id && Object.hasOwn(LOOKS, id) ? LOOKS[id] : LOOKS.seyrin);
