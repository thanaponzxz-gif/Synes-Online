// DES-039 QA: the economy with the test bot. 5 players (seeds) x 3 runs in a row of stage 1 hunt (`ninja-roam-2`, knight), each run
// through the real loot service (open -> bot plays the ticket's world -> close with the replay -> the items into the vault), then the
// player does what the slice lets: sell all junk, buy the first shop item it can. Prints per run: gold / junk / weapons / mail, when
// the bag is full, and the run of the first purchase (target: within run 2).
//   node tools/qa/economy-bot.ts [--json docs/qa/economy/bot-5x3.json] [--md docs/qa/economy/bot-5x3.md]
// Deterministic: a fixed HMAC secret per player and fixed run seeds; no clock (the service gets a fake one).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { LootService, MemoryJournal } from '../../server/loot/service.ts';
import { createWorld } from '../../shared/sim/createWorld.ts';
import { InputLog } from '../../shared/sim/input.ts';
import { NINJA_HUNT_RULESET, tuningHash } from '../../shared/sim/ruleset.ts';
import { parseLoadout } from '../../shared/sim/loadout.ts';
import { TICK } from '../../shared/data/tuning.ts';
import { BAG_SLOTS, allJunkLines, freeSlots, sellTotal } from '../../shared/rules/vault.ts';
import { PRICES, PRICE_VER, SHOP_IDS, levelOf } from '../../shared/rules/economy.ts';
import { Bot } from '../../tests/bot.ts';

const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const SEEDS = [1, 2, 3, 4, 5], RUNS = 3;
const variant = { dodgeCdTicks: 17, start: 'normal', combatClass: 'knight' } as never;

interface RunRow {
  player: number; run: number; victory: boolean; seconds: number; falls: number; rewardGold: number; exp: number;
  junkPieces: number; junkGold: number; mobWeapons: number; bossWeapon: number; cutWeapons: number; mailed: number;
  bagUsed: number; goldAfterSell: number; lv: number; bought: string | null;
}
const rows: RunRow[] = [];
for (const player of SEEDS) {
  const secret = crypto.createHash('sha256').update('economy-bot|' + player).digest('hex');
  const j = new (class extends MemoryJournal { override secret() { return secret; } })();
  const clock = { t: 1_700_000_000_000 };
  let runSeed = player * 1000;
  const svc = new LootService(j, { now: () => clock.t, seed: () => ++runSeed, runId: () => `bot-${player}-${runSeed}`, minFreeBytes: 0 });
  const pid = svc.pid('economy_bot_player_' + player)!;
  let op = 0;
  for (let run = 1; run <= RUNS; run++) {
    const t = svc.startRun(pid, { variant, ruleset: NINJA_HUNT_RULESET, tuning: tuningHash(NINJA_HUNT_RULESET) });
    const w = createWorld(t.seed, variant, NINJA_HUNT_RULESET, parseLoadout(t.loadout)), bot = new Bot(1), log = new InputLog();
    while (!w.finished && w.tick < 30 * 60 * 10) { const i = bot.think(w); log.push(i); w.step(i); }
    clock.t += Math.ceil(log.ticks * TICK * 1000) + 5000;
    const r = svc.finishRun(pid, t.runId, log.data);
    const items = r.items ?? [], junk = items.filter((i) => i.k === 'junk') as { id: 'faint_spore'; n: number }[];
    const wpn = items.filter((i) => i.k === 'wpn');
    const junkPieces = junk.reduce((a, i) => a + i.n, 0), junkGold = sellTotal(junk.map((i) => ({ id: i.id, n: i.n })), PRICES.sell);
    // the player: sell all junk in the bag, then buy one of the first shop item the level opens and the gold pays for
    let v = svc.view(pid).vault;
    const lines = allJunkLines(v);
    if (lines.length) svc.vaultOp(pid, `bot_sell_${player}_${++op}`, { kind: 'sell', lines, priceVer: PRICE_VER });
    v = svc.view(pid).vault;
    let bought: string | null = null;
    for (const id of SHOP_IDS) {
      const res = svc.vaultOp(pid, `bot_buy_${player}_${++op}`, { kind: 'buy', id, n: 1, priceVer: PRICE_VER }).result as { ok: boolean };
      if (res.ok) { bought = id; break; }
    }
    v = svc.view(pid).vault;
    rows.push({
      player, run, victory: r.summary ? (r.summary as { victory: boolean }).victory : false, seconds: Math.round(log.ticks * TICK), falls: (r.kills ?? []).filter((k) => k !== 'boss').length,
      rewardGold: r.reward.gold, exp: r.reward.exp, junkPieces, junkGold, mobWeapons: wpn.length - (r.summary && (r.summary as { victory: boolean }).victory ? 1 : 0),
      bossWeapon: r.summary && (r.summary as { victory: boolean }).victory ? 1 : 0, cutWeapons: r.cut?.weapons ?? 0, mailed: r.mailed.length,
      bagUsed: BAG_SLOTS - freeSlots(v), goldAfterSell: v.gold, lv: levelOf(v.exp).lv, bought,
    });
  }
  svc.close();
}

const avg = (f: (r: RunRow) => number) => Math.round((rows.reduce((a, r) => a + f(r), 0) / rows.length) * 10) / 10;
const firstFull = SEEDS.map((p) => rows.find((r) => r.player === p && (r.mailed > 0 || r.bagUsed >= BAG_SLOTS))?.run ?? null);
const firstBuy = SEEDS.map((p) => rows.find((r) => r.player === p && r.bought)?.run ?? null);
const summary = {
  runs: rows.length, wins: rows.filter((r) => r.victory).length,
  perRun: { falls: avg((r) => r.falls), rewardGold: avg((r) => r.rewardGold), junkPieces: avg((r) => r.junkPieces), junkGold: avg((r) => r.junkGold), mobWeapons: avg((r) => r.mobWeapons), cutWeapons: avg((r) => r.cutWeapons), exp: avg((r) => r.exp) },
  bagFullAtRun: firstFull, firstPurchaseAtRun: firstBuy, firstPurchaseWithin2: firstBuy.every((x) => x !== null && x <= 2),
  levelAfter3: SEEDS.map((p) => rows.find((r) => r.player === p && r.run === RUNS)!.lv),
};
const head = '| ผู้เล่น | รัน | ชนะ | วินาที | ล้ม | ทองรางวัล | ขยะ (ชิ้น / ทอง) | อาวุธมอน (+บอส) | อาวุธที่ตัด | ส่งจดหมาย | กระเป๋าใช้ | ทองหลังขาย+ซื้อ | Lv | ซื้อ |\n|---|---|---|---|---|---|---|---|---|---|---|---|---|---|';
const md = [
  `# DES-039 บอทเศรษฐกิจ · 5 seed × ${RUNS} รันติดกัน (ด่าน 1 ล่ามอน, อัศวิน, บอททดสอบ)`, '',
  `สร้างโดย \`node tools/qa/economy-bot.ts\` · ราคา v${PRICE_VER} · ไม่ใช่คนเล่นจริง (บอทเล่นเกือบตามเส้นทางเดียวกันทุกรัน)`, '',
  head, ...rows.map((r) => `| ${r.player} | ${r.run} | ${r.victory ? 'ชนะ' : 'แพ้'} | ${r.seconds} | ${r.falls} | ${r.rewardGold} | ${r.junkPieces} / ${r.junkGold} | ${r.mobWeapons} (+${r.bossWeapon}) | ${r.cutWeapons} | ${r.mailed} | ${r.bagUsed}/${BAG_SLOTS} | ${r.goldAfterSell} | ${r.lv} | ${r.bought ?? '-'} |`), '',
  `**เฉลี่ยต่อรัน:** ล้ม ${summary.perRun.falls} · ทองรางวัล ${summary.perRun.rewardGold} · ขยะ ${summary.perRun.junkPieces} ชิ้น = ${summary.perRun.junkGold} ทอง · อาวุธจากมอน ${summary.perRun.mobWeapons} (ตัดทิ้ง ${summary.perRun.cutWeapons}) · EXP ${summary.perRun.exp}`,
  `**กระเป๋าเต็ม (เริ่มส่งจดหมาย) ที่รัน:** ${firstFull.map((x, i) => `ผู้เล่น ${SEEDS[i]} = ${x ?? 'ยังไม่เต็มใน ' + RUNS}`).join(' · ')}`,
  `**ซื้อของชิ้นแรกได้ที่รัน:** ${firstBuy.map((x, i) => `ผู้เล่น ${SEEDS[i]} = ${x ?? '-'}`).join(' · ')} → ภายในรันที่ 2: **${summary.firstPurchaseWithin2 ? 'ผ่าน' : 'ไม่ผ่าน'}**`,
  `**เลเวลหลัง ${RUNS} รัน:** ${summary.levelAfter3.join(' / ')}`, '',
].join('\n');
console.log(md);
const jp = arg('--json'), mp = arg('--md');
if (jp) { fs.mkdirSync(path.dirname(jp), { recursive: true }); fs.writeFileSync(jp, JSON.stringify({ summary, rows }, null, 2) + '\n'); }
if (mp) { fs.mkdirSync(path.dirname(mp), { recursive: true }); fs.writeFileSync(mp, md); }
