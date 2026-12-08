// DES-048 (team A, owner approved 2026-12-07): loot with pictures, rarity colours and the honest "?" pouch. Pure parts only: the shared
// colour / shape module, the result-card grid model (order, caps, where each item went), the pouch rules (life, cap 4, the 45-fall
// drop right, keep-clear), the loot sound's plan and once-only rule, and the result text without its item list.
import { describe, it, expect } from 'vitest';
import { RARITY_IDS, RARITY, JUNK_IDS, LOOT_CAPS, type ClassId, type RarityId } from '../shared/rules/loot.ts';
import { FIELD_GLOW, JUNK_LOOK, POUCH_LOOK, RESERVED, RESERVED_MIN_DIST, junkBadge, lootColours, rarityMark as lookMark, rgbDist, tierBadge } from '../src/ui/rarityLook.ts';
import { rarityMark as vaultMark, junkMark } from '../src/ui/vault.ts';
import { GRID_MAX, gridView, haulSlots, haulTotals, reasonWords, slotLabel, tierWords, topTier, verdictState, whereWords, type ResItem } from '../src/ui/lootGrid.ts';
import { DropBook, PAD, blocked, blocker, gap, pouchOpacity, pouchRect } from '../src/ui/dropCore.ts';
import { CHIME_GAP_MS, LootChime, chimePlan, planLength } from '../src/sound/lootChime.ts';
import { FALLBACK_ICON, JUNK_ICON, MAT_ICON, POUCH_ICON, WEAPON_ATLAS, weaponCell } from '../src/ui/lootIcons.ts';
import { lootExtras, lootHtml } from '../src/rewardText.ts';
import { BAG_SLOTS, applyGrant, emptyVault } from '../shared/rules/vault.ts';
import { LootService, MemoryJournal } from '../server/loot/service.ts';
import { NINJA_RULESET, tuningHash } from '../shared/sim/ruleset.ts';

describe('DES-048 §2 rarity look (one shared module)', () => {
  it('six tiers keep colour + shape + number from RARITY; the upgrade level is not part of the look', () => {
    expect(RARITY_IDS.map((r) => [RARITY[r].tier, RARITY[r].color, RARITY[r].shape])).toEqual([
      [1, '#D9E2EA', 'circle'], [2, '#66D4AD', 'square'], [3, '#76BFFF', 'triangle'], [4, '#A78BFA', 'diamond'], [5, '#FFC857', 'pentagon'], [6, '#FF9EC7', 'hexagon']]);
  });
  it('every loot colour is >= 60 (RGB distance) from the reserved warning orange and red, and the §2 numbers match', () => {
    for (const c of lootColours()) for (const r of RESERVED) expect(rgbDist(c, r), `${c} vs ${r}`).toBeGreaterThanOrEqual(RESERVED_MIN_DIST);
    expect(rgbDist(RARITY.legendary.color, '#FF7A1A')).toBeCloseTo(99.0, 0);
    expect(rgbDist(RARITY.legendary.color, '#FF3355')).toBeCloseTo(149.0, 0);
    expect(rgbDist(JUNK_LOOK.color, '#FF7A1A')).toBeCloseTo(198.0, 0);
    expect(rgbDist(JUNK_LOOK.color, '#FF3355')).toBeCloseTo(186.8, 0);
  });
  it('no icon, badge or pouch is drawn in a reserved colour', () => {
    const all = [...Object.values(MAT_ICON), ...Object.values(JUNK_ICON), FALLBACK_ICON, POUCH_ICON, junkBadge(), ...RARITY_IDS.map(tierBadge)].join('').toUpperCase();
    for (const r of RESERVED) expect(all).not.toContain(r);
    expect(all).not.toMatch(/RED|ORANGE/);
  });
  it('the corner mark carries the shape AND the tier number; junk has its price tag and no number', () => {
    expect(tierBadge('legendary')).toContain('<polygon'); expect(tierBadge('legendary')).toContain('>5</text>');
    expect(tierBadge('common')).toContain('<circle'); expect(tierBadge('common')).toContain('>1</text>');
    expect(junkBadge()).not.toContain('<text');
  });
  it('the bag / shop take the same marks from the shared module', () => {
    expect(vaultMark).toBe(lookMark);
    expect(vaultMark('rare')).toContain('data-shape="triangle"'); expect(vaultMark('rare')).toContain('หายาก · ชั้น3');
    expect(junkMark()).toContain('class="junk"');
  });
  it('§5 numbers: pouch 24 px, 0.25 m, 1.2 s with a 0.2 s fade, 4 at once; beams only from tier 2, alpha <= 0.18, lumen / violet', () => {
    expect(POUCH_LOOK).toMatchObject({ color: '#D9E2EA', px: 24, liftM: 0.25, lifeMs: 1200, fadeMs: 200, cap: 4 });
    expect(FIELD_GLOW.common).toBeNull();
    for (const r of RARITY_IDS.slice(1)) { const g = FIELD_GLOW[r]!; expect(g.alpha).toBeLessThanOrEqual(0.18); expect(['#5CF2E6', '#A78BFA']).toContain(g.glow); }
    expect(RARITY_IDS.map((r) => FIELD_GLOW[r]?.beamH ?? 0)).toEqual([0, 0.35, 0.5, 0.65, 0.8, 0.95]);
  });
  it('one weapon picture per class in a 3 x 2 atlas (never per tier)', () => {
    expect(WEAPON_ATLAS).toMatchObject({ cols: 3, rows: 2, cell: 128 });
    expect(weaponCell('knight')).toEqual({ x: '0%', y: '0%' });
    expect(weaponCell('mage')).toEqual({ x: '100%', y: '0%' });
    expect(weaponCell('rogue')).toEqual({ x: '50%', y: '100%' });
    expect(weaponCell('rogue_hooded')).toEqual({ x: '100%', y: '100%' });
  });
});

const W = (rarity: RarityId, classId: ClassId = 'knight'): ResItem => ({ k: 'wpn', classId, rarity });
describe('DES-048 §3 the result grid (from the authoritative result only)', () => {
  // the server's / trial vault's answer: materials, junk, then the weapons in drop order (the boss weapon last)
  const items: ResItem[] = [{ k: 'mat', id: 'dewlight_shard', n: 140 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'junk', id: 'chipped_bell', n: 1 }, { k: 'junk', id: 'faint_spore', n: 4 },
    W('common'), W('rare'), W('common'), W('epic'), W('relic')];
  const bag: ResItem[] = [{ k: 'mat', id: 'dewlight_shard', n: 99 }, { k: 'mat', id: 'prism_horn_fragment', n: 3 }, { k: 'junk', id: 'faint_spore', n: 4 }, { k: 'junk', id: 'chipped_bell', n: 1 },
    { k: 'wpn', classId: 'knight', rarity: 'common', uid: 'w1' }, { k: 'wpn', classId: 'knight', rarity: 'rare', uid: 'w2' }];
  const mailed: ResItem[] = [{ k: 'mat', id: 'dewlight_shard', n: 41 }, { k: 'wpn', classId: 'knight', rarity: 'common', uid: 'w3' }, { k: 'wpn', classId: 'knight', rarity: 'epic', uid: 'w4' }, { k: 'wpn', classId: 'knight', rarity: 'relic', uid: 'w5' }];
  const slots = haulSlots(items, bag, mailed);
  it('weapons high to low (ties keep the result order), then horn, dewlight, then junk in JUNK_IDS order', () => {
    expect(slots.map((s) => `${s.k}:${s.rarity ?? s.id}`)).toEqual(['wpn:relic', 'wpn:epic', 'wpn:rare', 'wpn:common', 'wpn:common', 'mat:uncommon', 'mat:common', 'junk:faint_spore', 'junk:chipped_bell']);
    expect(JUNK_IDS.indexOf('faint_spore')).toBeLessThan(JUNK_IDS.indexOf('chipped_bell'));
  });
  it('a weapon is its own slot (x1); materials and junk are one slot per id with the run total, even across 99-stacks', () => {
    expect(slots.filter((s) => s.k === 'wpn').every((s) => s.n === 1)).toBe(true);
    expect(slots.find((s) => s.id === 'dewlight_shard')).toMatchObject({ n: 140, where: { bag: 99, mail: 41 } });
    expect(whereWords(slots.find((s) => s.id === 'dewlight_shard')!)).toBe('เข้ากระเป๋า 99 · ส่งจดหมาย 41');
  });
  it('the i-th weapon went to the bag while it had room, then to the mailbox (applyGrant order) — uid follows', () => {
    const byUid = Object.fromEntries(slots.filter((s) => s.k === 'wpn').map((s) => [s.uid, s.where]));
    expect(byUid).toEqual({ w1: { bag: 1, mail: 0 }, w2: { bag: 1, mail: 0 }, w3: { bag: 0, mail: 1 }, w4: { bag: 0, mail: 1 }, w5: { bag: 0, mail: 1 } });
  });
  it('no bag / mailed lists = where is unknown (never guessed)', () => {
    expect(haulSlots(items).every((s) => s.where === null)).toBe(true);
    expect(whereWords(haulSlots(items)[0])).toBe('ดูปลายทางในคลัง');
  });
  it('at most 12 slots: 13 or more = the first 11 + "ดูอีก N รายการ"; totals are never cut', () => {
    const many = haulSlots(Array.from({ length: 15 }, () => W('rare')));
    expect(GRID_MAX).toBe(12);
    expect(gridView(many.slice(0, 12))).toMatchObject({ more: 0 }); expect(gridView(many.slice(0, 12)).shown).toHaveLength(12);
    const v = gridView(many); expect(v.shown).toHaveLength(11); expect(v.more).toBe(4); expect(v.shown.length + v.more).toBe(15);
  });
  it('a level shows as +N on weapons only and never changes the tier; junk reads as junk; every slot says "new" = got this run', () => {
    const s = haulSlots([{ k: 'wpn', classId: 'mage', rarity: 'legendary', plus: 6 }, { k: 'junk', id: 'dull_thorn', n: 2 }]);
    expect(s[0]).toMatchObject({ plus: 6, rarity: 'legendary', name: 'คทาสายลูเมน' });
    expect(tierWords(s[0])).toBe('ทอง · ชั้น5 · ห้าเหลี่ยม');
    expect(tierWords(s[1])).toBe('ขยะ · ขายได้อย่างเดียว');
    expect(slotLabel(s[0])).toContain('คทาสายลูเมน +6'); expect(slotLabel(s[1])).toContain('ใหม่ (ได้ในรันนี้)');
  });
  it('the sound tier is the highest tier of the set (junk / common = 1, nothing = 0)', () => {
    expect(topTier(slots)).toBe(6);
    expect(topTier(haulSlots([{ k: 'junk', id: 'faint_spore', n: 1 }]))).toBe(1);
    expect(topTier([])).toBe(0);
  });
  it('the card text without the grid is unchanged; the scrolling lines under the pinned totals carry no item list, no totals, no offline tag', () => {
    const res = { verified: true, loot: true, offline: true, reward: { rank: 'A', gold: 20, exp: 9 }, items: items as never, bag: bag as never, mailed: mailed as never, level: { from: 1, to: 2 }, loadout: { weapon: { classId: 'knight' as ClassId, rarity: 'rare' as RarityId, plus: 2 } } };
    const full = lootHtml(res, 'offline'), ext = lootExtras(res, 'offline');
    expect(full).toContain('ได้รับ:'); expect(full).toContain('offline-tag'); expect(full).toContain('20 ทอง'); expect(full).toContain('ส่งจดหมาย 4 รายการ');
    expect(ext).not.toContain('ได้รับ:'); expect(ext).not.toContain('offline-tag'); expect(ext).not.toContain('ทอง');
    expect(ext).toContain('Lv 1 → Lv 2'); expect(ext).toContain('รันนี้ใช้'); expect(ext).toContain('เบราว์เซอร์นี้เท่านั้น');
    expect(lootExtras({ verified: false, reason: 'expired' })).toBe('');
  });
});

describe('team A review 2026-12-08: honest result states (item 10) and pinned totals (item 11)', () => {
  it('only a run the server / trial vault CLOSED with nothing is final ("ไม่ได้รับของ", no re-check); an HTTP error is a reject, the network unknown', () => {
    const closed = { t: 'close', verified: false, reason: 'expired', reward: { rank: 'C', gold: 0, exp: 0 }, items: [], loot: true, bag: [], mailed: [], error: 'expired' };
    expect(verdictState({ verified: true, loot: true, items: [] })).toBe('ok');
    expect(verdictState(closed)).toBe('final');
    expect(verdictState({ ...closed, repeat: true })).toBe('final');
    expect(verdictState({ error: 'network' })).toBe('unknown');
    expect(verdictState(null)).toBe('unknown');
    expect(verdictState({})).toBe('unknown');
    for (const e of ['storage-broken', 'storage-low', 'rate-limited', 'unknown-run', 'no-token', 503, 500]) expect(verdictState({ error: e }), String(e)).toBe('reject');
    // a refusal that is not the loot service's closed result (no `loot`, or items present) is not proof of no payout
    expect(verdictState({ verified: false, reason: 'bad-log-shape', error: 'bad-log-shape' })).toBe('reject');
    expect(verdictState({ ...closed, items: [{ k: 'mat', id: 'dewlight_shard', n: 1 }] })).toBe('reject');
  });
  it('against the real loot service: a failed replay closes the run with nothing = final (also when sent again); an unknown run = reject', () => {
    const svc = new LootService(new MemoryJournal(), { now: () => 1_700_000_000_000, seed: () => 1, minFreeBytes: 0 });
    try {
      const t = svc.startRun('p_test', { variant: { dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' } as never, ruleset: NINJA_RULESET, tuning: tuningHash(NINJA_RULESET) });
      const r = svc.finishRun('p_test', t.runId, 'not-a-log') as unknown as Record<string, unknown>;
      expect(r.verified).toBe(false);
      const http = { ...r, error: r.reason }; // server/index.ts answers it with 422 and error = reason; net.ts keeps the body
      expect(verdictState(http)).toBe('final');
      expect(verdictState({ ...(svc.finishRun('p_test', t.runId, []) as unknown as Record<string, unknown>), error: r.reason })).toBe('final');
      let code = '';
      try { svc.finishRun('p_test', 'no-such-run', []); } catch (e) { code = (e as { code?: string; message: string }).code ?? (e as Error).message; }
      expect(verdictState({ error: code || 'unknown-run' })).toBe('reject');
    } finally { svc.close(); }
  });
  it('the reason is in words with the server code', () => {
    expect(reasonWords({ reason: 'expired' })).toBe('รันเปิดค้างนานเกินกำหนด server จึงปิดรันโดยไม่มีของ (expired)');
    expect(reasonWords({ error: 503 })).toBe('server ตอบรหัส 503 (503)');
    expect(reasonWords({ error: 'odd-thing' })).toBe('server ไม่ยอมรับผลนี้ (odd-thing)');
  });
  it('the pinned totals: every piece went to the bag or the mailbox (n = bag + mail), checked against the real grant with a nearly full bag', () => {
    const v = emptyVault();
    applyGrant(v, Array.from({ length: BAG_SLOTS - 2 }, () => ({ k: 'wpn' as const, classId: 'knight' as const, rarity: 'common' as const })), 0, 0, 'r0');
    const got: ResItem[] = [{ k: 'mat', id: 'dewlight_shard', n: 140 }, { k: 'junk', id: 'faint_spore', n: 150 }, { k: 'wpn', classId: 'mage', rarity: 'epic' }, { k: 'wpn', classId: 'ranger', rarity: 'rare' }, { k: 'wpn', classId: 'rogue', rarity: 'legendary' }];
    const g = applyGrant(v, got as never, 0, 0, 'r1');
    const s = haulSlots(got, g.bag as ResItem[], g.mailed as ResItem[]), t = haulTotals(s);
    expect(t.known).toBe(true);
    expect(t.n).toBe(140 + 150 + 3);
    expect(t.bag + t.mail).toBe(t.n);
    expect(t.mail).toBeGreaterThan(0);
    for (const x of s) expect(x.where!.bag + x.where!.mail, x.key).toBe(x.n);
    // the same result shown again (a re-check, a reconnect, a reopened card) gives the same slots: nothing is added twice
    expect(haulSlots(got, g.bag as ResItem[], g.mailed as ResItem[])).toEqual(s);
    expect(haulTotals(haulSlots(got)).known).toBe(false);
  });
});

describe('DES-048 §5 the honest "?" pouch', () => {
  it('one pouch per fall; a 5th removes the oldest (fall tick, then key); never more than 4', () => {
    const b = new DropBook();
    for (let i = 0; i < 5; i++) b.fall(i, 0, 100 + i, `k${i}`);
    expect(b.list.map((d) => d.key)).toEqual(['k1', 'k2', 'k3', 'k4']);
    b.fall(9, 0, 104, 'k0b'); // same tick as k4: the oldest is still k1 (tick 101)
    expect(b.list).toHaveLength(4); expect(b.list.map((d) => d.key)).not.toContain('k1');
  });
  it('only the falls that can still carry a drop right (the first 45 of a run) get a pouch; reset for a new run', () => {
    const b = new DropBook();
    let made = 0; for (let i = 0; i < 50; i++) if (b.fall(0, 0, i, `s${i}`)) made++;
    expect(made).toBe(LOOT_CAPS.killsPerRun);
    b.reset(); expect(b.fall(0, 0, 1, 'x')).not.toBeNull();
  });
  it('lives 1.2 s on the picture clock and fades over the last 0.2 s', () => {
    expect([0, 999, 1000, 1100, 1199, 1200, 5000].map((t) => +pouchOpacity(t).toFixed(3))).toEqual([1, 1, 1, 0.5, 0.005, 0, 0]);
    const b = new DropBook(); b.fall(0, 0, 30, 'a'); // born at 1000 ms
    b.prune(2199); expect(b.list).toHaveLength(1); b.prune(2200); expect(b.list).toHaveLength(0);
  });
  it('24 px box on the projected point; hidden when the box + 8 px touches anything kept clear (no sliding away)', () => {
    const box = pouchRect(100, 200);
    expect(box).toEqual({ l: 88, r: 112, t: 176, b: 200 });
    expect(PAD).toBe(8);
    expect(blocked(box, [{ l: 119, r: 200, t: 0, b: 400 }])).toBe(true); // 7 px away: inside the 8 px pad
    expect(blocked(box, [{ l: 121, r: 200, t: 0, b: 400 }])).toBe(false);
    expect(blocked(box, [])).toBe(false);
    expect(blocker(box, [{ l: 0, r: 10, t: 0, b: 10, k: 'hud' }, { l: 100, r: 130, t: 150, b: 180, k: 'warn' }])?.k).toBe('warn'); // tells the report what hid it
  });
  it('team A review item 7: the same 8 px for every kind, measured from the area itself: a drawn pouch keeps >= 8 px to all of them', () => {
    const box = pouchRect(100, 200);
    for (const k of ['warn', 'body', 'player', 'bar', 'hud', 'number']) {
      for (const d of [0, 4, 7.9, 8, 8.1, 30]) {
        const areas = [{ l: box.r + d, r: box.r + d + 40, t: 150, b: 260, k }, { l: 60, r: 140, t: box.b + d, b: box.b + d + 20, k }];
        for (const a of areas) {
          expect(blocked(box, [a]), `${k} ${d}`).toBe(d < PAD);
          if (!blocked(box, [a])) expect(gap(box, a)).toBeGreaterThanOrEqual(PAD);
        }
      }
    }
    expect(gap(box, { l: 0, r: 200, t: 0, b: 400 })).toBeLessThan(0); // overlap
  });
});

describe('DES-048 §6 the loot sound (Kenney click, CC0)', () => {
  it('per tier: 80 / 100 / 180 / 220 / 260 / 320 ms, pitches 1 -> 1.2 -> 1.4, one voice (notes never overlap)', () => {
    expect([1, 2, 3, 4, 5, 6].map((t) => Math.round(planLength(chimePlan(t)) * 1000))).toEqual([80, 100, 180, 220, 260, 320]);
    expect(chimePlan(2)[0].rate).toBe(1.1);
    expect(chimePlan(6).map((n) => n.rate)).toEqual([1, 1.2, 1.4]);
    for (let t = 1; t <= 6; t++) { const p = chimePlan(t); for (let i = 1; i < p.length; i++) expect(p[i].at).toBeGreaterThanOrEqual(p[i - 1].at + p[i - 1].dur - 1e-9); }
    expect(chimePlan(0)).toEqual([]);
  });
  it('once per result (never again on a repeat / re-open), at most one per 250 ms', () => {
    const c = new LootChime();
    expect(c.admit('run-1', 3, 0)).toBe(true);
    expect(c.admit('run-1', 3, 5000)).toBe(false);
    expect(c.admit('run-2', 6, 100)).toBe(false); // inside 250 ms of the last one
    expect(c.admit('run-3', 6, CHIME_GAP_MS + 1)).toBe(true);
    expect(c.admit('run-4', 0, 9000)).toBe(false);
  });
});
