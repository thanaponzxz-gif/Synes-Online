// DES-037 par.E/H: what the player reads about loot. The sim keeps weapon damage unrounded (10.2); the damage number on screen is
// rounded; the result card lists the items, what went to the mailbox and the run's weapon; offline stays "practice, no reward".
import { describe, it, expect, beforeAll } from 'vitest';
import { installFakeDom } from './fakeDom.ts';
import { Floaters } from '../src/ui/floaters.ts';
import { lootHtml, rewardHtml } from '../src/rewardText.ts';
import type { World, SimEvent } from '../shared/sim/world.ts';

beforeAll(() => installFakeDom(844, 390));

describe('DES-037 damage numbers', () => {
  it('a weapon hit with decimals becomes a whole number on screen (never dropped, never 0 for a real hit)', () => {
    const w = { actors: [{ id: 2, x: 1, z: 0 }], player: { id: 1, x: 0, z: 0 } } as unknown as World;
    const hit = (amount: number): SimEvent => ({ t: 'hit', target: 2, amount, x: 1, z: 0, crit: false, byPlayer: true } as SimEvent);
    const out = Floaters.fromEvents(w, [hit(10.2), hit(12.24), hit(0.3), hit(10)], () => false);
    expect(out.map((e) => e.amount)).toEqual([10, 12, 1, 10]);
    for (const e of out) expect(Number.isInteger(e.amount)).toBe(true);
  });
});

describe('DES-037 result card text', () => {
  const res = {
    loot: true, verified: true, reward: { rank: 'S', gold: 160, exp: 600 },
    items: [{ k: 'mat' as const, id: 'dewlight_shard' as const, n: 6 }, { k: 'mat' as const, id: 'prism_horn_fragment' as const, n: 3 }, { k: 'wpn' as const, classId: 'knight' as const, rarity: 'rare' as const }],
    bag: [{ k: 'mat' as const, id: 'dewlight_shard' as const, n: 6 }, { k: 'mat' as const, id: 'prism_horn_fragment' as const, n: 3 }],
    mailed: [{ k: 'wpn' as const, classId: 'knight' as const, rarity: 'rare' as const }],
    loadout: { weapon: { classId: 'knight' as const, rarity: 'common' as const, plus: 1 } },
  };
  it('a farming run: rank / gold / EXP, every item with its tier name + number, the mailbox count, the weapon used, the trial note', () => {
    const s = rewardHtml(res, 'memory');
    expect(s).toBe(lootHtml(res, 'memory'));
    expect(s).toContain('อันดับ <b>S</b> · 💰 160 ทอง · ✨ 600 EXP');
    expect(s).toContain('เศษน้ำค้างแสง ×6');
    expect(s).toContain('เศษเขาปริซึม ×3');
    expect(s).toContain('ดาบกังวาน · หายาก ชั้น3');
    expect(s).toContain('กระเป๋าเต็ม ส่งจดหมาย 1 รายการ');
    expect(s).toContain('ดาบกังวาน ธรรมดา +1 · ดาเมจ +2% · รันอาวุธอัปเกรด');
    expect(s).toContain('ปิดเซิร์ฟเวอร์แล้วหาย');
    expect(s).not.toMatch(/#FF7A1A|#FF3355/i);
    expect(rewardHtml(res, 'file')).toContain('บันทึกในเครื่องนี้แล้ว (ปิดเครื่องของยังอยู่)'); // ADR-021: the owner PC keeps the items
    expect(rewardHtml(res, 'file')).not.toContain('ปิดเซิร์ฟเวอร์แล้วหาย');
  });
  it('the same run sent again says it is the earlier result; a refused log gives nothing', () => {
    expect(rewardHtml({ ...res, repeat: true })).toContain('(ผลเดิม)');
    expect(rewardHtml({ loot: true, verified: false, reason: 'faster-than-real-time' })).toBe('⚠ ตรวจผลไม่ผ่าน จึงไม่ได้รับของ <small>(faster-than-real-time)</small>');
    expect(rewardHtml({ ...res, items: [], bag: [], mailed: [], loadout: { weapon: null } })).toContain('รันนี้ไม่ได้ของ');
  });
});
