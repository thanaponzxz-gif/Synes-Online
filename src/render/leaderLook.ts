// DES-043 §5 amendment (owner 2026-12-07 "เรื่องหัวหน้ามอน เอาเปน ตัวเดิมเพิ่มขนาดไปก่อน ค่อยมาอัพทีหลัง"): this round a pack leader is drawn
// as its minion's own model, made LEADER_HEIGHT_MUL as tall (48 px vs 32 px at 844x390, default camera). Render only: the hit radius
// and the rings stay the sim's. The leader's own shapes (DES-043 §5 table, §6 models) come in a later round.
// Not imported from shared/data/tuning.ts: the public bundle keeps the ninja numbers in their lazy chunk (as main.ts NINJA_METER_MAX).

/** = NINJA_LEADER.heightMul (tests/packLeader.test.ts checks they match) */
export const LEADER_HEIGHT_MUL = 1.5;

/** The extra root scale of an actor's picture: 1 for anyone who is not a pack leader. A library puppet (monlib.ts) already grows with
 *  the actor's hit radius, and a leader's radius is larger than its minion's (0.75 vs 0.55, 0.70 vs 0.50), so that part is taken back
 *  out: the leader then stands exactly LEADER_HEIGHT_MUL x its minion. `minionR` = the hit radius of a minion of the same kind. */
export function leaderScale(a: { lead?: string; r: number }, minionR: number | undefined, libPuppet: boolean): number {
  if (!a.lead) return 1;
  return libPuppet && minionR && a.r > 0 ? (LEADER_HEIGHT_MUL * minionR) / a.r : LEADER_HEIGHT_MUL;
}
