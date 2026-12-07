// What the victory screen says about the server's verdict on a finished run. A ruleset that is still in review (DES-009, server
// started with SYNES_REVIEW_RULESETS=1) comes back verified with `review: true` and no reward: it is never shown as saved.
export const REVIEW_TEXT = 'ทดสอบเพื่อตรวจรับ · ไม่บันทึกผล/ไม่ได้รับรางวัล';
import { OFFLINE_LABEL } from './offlineVault.ts';
import { JUNK, LOOT_CAPS, MATS, RARITY, WEAPON_TH, weaponBonusPct, type ClassId, type JunkId, type MatId, type RarityId } from '../shared/rules/loot.ts';

interface Reward { rank: string; gold: number; exp: number; drop?: { rarity: string; nameTh: string } | null }
type Out = { k: 'mat'; id: MatId; n: number } | { k: 'junk'; id: JunkId; n: number } | { k: 'wpn'; classId: ClassId; rarity: RarityId; uid?: string };
export interface FinishVerdict {
  verified?: boolean; review?: boolean; reward?: Reward | null; error?: unknown;
  /** DES-037: a farming run */
  loot?: boolean; items?: Out[]; bag?: Out[]; mailed?: Out[]; kills?: string[]; repeat?: boolean; reason?: string;
  /** DES-039 step A: what the per-run caps left out */
  cut?: { falls: number; weapons: number };
  /** DES-039 step C: the level before and after the run (the server's) */
  level?: { from: number; to: number };
  /** ADR-027: closed by the offline trial vault in this browser (no server) */
  offline?: boolean;
  loadout?: { weapon: { classId: ClassId; rarity: RarityId; plus: number } | null } | null;
}
const itemText = (i: Out) => (i.k === 'mat' ? `${MATS[i.id].nameTh} ×${i.n}` : i.k === 'junk' ? `${JUNK[i.id].nameTh} ×${i.n} <small>(ขยะ ขายได้)</small>` : `<span class="rar-name" style="--rc:${RARITY[i.rarity].color}">${WEAPON_TH[i.classId].nameTh} · ${RARITY[i.rarity].nameTh} ชั้น${RARITY[i.rarity].tier}</span>`);
const count = (l?: Out[]) => (l ?? []).length;

/** DES-037 par.H: the result card's items (the scroll area of the card): what was given, what went to the mailbox, the run's weapon */
/** ADR-027: the words every offline trial item is shown with */
export const OFFLINE_TEXT = OFFLINE_LABEL;
/** `grid` (DES-048 §3): the result card shows the items as its picture grid and the offline label above it, so this text drops its own
 *  item list and offline tag and keeps the totals (rank, gold, EXP, caps, level, bag / mailbox counts, the run's weapon, the store) */
export function lootHtml(res: FinishVerdict, store: 'memory' | 'file' | 'offline' | null = null, o: { grid?: boolean } = {}): string {
  const off = res.offline || store === 'offline';
  if (!res.verified) return `⚠ ตรวจผลไม่ผ่าน จึงไม่ได้รับของ <small>(${String(res.reason ?? res.error ?? 'no-reward')})</small>`;
  const r = res.reward!, items = res.items ?? [], w = res.loadout?.weapon;
  const pct = w ? weaponBonusPct(w.rarity, w.plus) : 0;
  return [
    off && !o.grid ? `<b class="offline-tag">🧪 ${OFFLINE_TEXT}</b>` : '',
    `${off ? '🧪 ผลทดลอง' : '✅ บันทึกผลแล้ว'}${res.repeat ? ' (ผลเดิม)' : ''}: อันดับ <b>${r.rank}</b> · 💰 ${r.gold} ทอง · ✨ ${r.exp} EXP`,
    o.grid ? '' : items.length ? `ได้รับ: ${items.map(itemText).join(' · ')}` : 'รันนี้ไม่ได้ของ (ไม่มีมอนที่กำจัด)',
    capText(res.cut),
    levelText(res.level),
    items.length ? `เข้ากระเป๋า ${count(res.bag)} รายการ${count(res.mailed) ? ` · <b>กระเป๋าเต็ม ส่งจดหมาย ${count(res.mailed)} รายการ</b>` : ''} · เปิดดูที่ปุ่มกระเป๋ามุมขวาบน` : '',
    w ? `<small>รันนี้ใช้ ${WEAPON_TH[w.classId].nameTh} ${RARITY[w.rarity].nameTh}${w.plus ? ` +${w.plus}` : ''} · ดาเมจ +${pct}%${pct > 0 ? ' · รันอาวุธอัปเกรด (แยกจากหลักฐาน baseline)' : ''}</small>` : '',
    off ? '<small>ของทดลองนี้อยู่ในเบราว์เซอร์นี้เท่านั้น · ย้ายเข้าคลังจริงของ server ไม่ได้</small>' : store === 'memory' ? '<small>คลังทดลอง: ของอยู่ในเซิร์ฟเวอร์เครื่องนี้ ปิดเซิร์ฟเวอร์แล้วหาย</small>' : store === 'file' ? '<small>บันทึกในเครื่องนี้แล้ว (ปิดเครื่องของยังอยู่) · ใช้เบราว์เซอร์เดิมจึงเจอกระเป๋าเดิม</small>' : '',
  ].filter(Boolean).join('<br>');
}

/** DES-039 step C: one line on a level-up (nothing otherwise) */
export function levelText(l?: { from: number; to: number }): string {
  return l && l.to > l.from ? `<b>⬆ เลเวลอัป! Lv ${l.from} → Lv ${l.to}</b> <small>(เลเวลไม่เพิ่มพลัง · ใช้ปลดของในร้าน)</small>` : '';
}

/** DES-039 step A: one short line when a per-run cap left something out (nothing otherwise) */
export function capText(cut?: { falls: number; weapons: number }): string {
  if (!cut || (!cut.falls && !cut.weapons)) return '';
  return `<small>${[cut.falls ? `ได้ของจาก ${LOOT_CAPS.killsPerRun} ตัวแรกที่ล้ม (เพดานต่อรัน)` : '', cut.weapons ? `อาวุธจากมอนเก็บ ${LOOT_CAPS.mobWeaponsPerRun} ชิ้นระดับสูงสุด (ไม่ได้อีก ${cut.weapons} ชิ้น)` : ''].filter(Boolean).join(' · ')}</small>`;
}

/** text only from team A's review answer or the old screen; a verified run without a reward falls back to the old "not saved" line */
export function rewardHtml(res: FinishVerdict, store: 'memory' | 'file' | 'offline' | null = null): string {
  if (res.loot) return lootHtml(res, store);
  if (res.verified && res.review) return REVIEW_TEXT;
  if (res.verified && res.reward) {
    const r = res.reward;
    return `✅ บันทึกผลแล้ว: อันดับ <b>${r.rank}</b><br>💰 ${r.gold} ทอง · ✨ ${r.exp} EXP${r.drop ? `<br>ได้รับ <span class="${r.drop.rarity}">${r.drop.nameTh}</span>` : ''}`;
  }
  return `⚠ บันทึกผลไม่สำเร็จ จึงยังไม่ได้รับรางวัล <small>(${res.error ?? 'no-reward'})</small>`;
}
