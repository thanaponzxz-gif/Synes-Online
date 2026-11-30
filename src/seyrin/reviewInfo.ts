// DES-010 §11.4, the parts without a page: the sizes of the one REVIEW label, the word in the name slot and the read-only text of
// the pause menu.
export interface ReviewLine { text: string; fallback: boolean }
/** name: the character picked on the title card (owner 2026-12-01), shown in the name row; none = Seyrin */
export interface ReviewState { hero: ReviewLine | null; boss: ReviewLine | null; name?: string }

export function reviewTagStyle(S: number) {
  return { fontPx: Math.max(10, 11 * S), padXPx: 4 * S, radiusPx: 4 * S, gapPx: 4 * S, heightPx: 18, lineHeightPx: 16,
    color: '#FFC857', background: 'rgba(23, 21, 38, 0.9)', border: '1px solid #FFC857' };
}

const anyFallback = (s: ReviewState) => !!(s.hero?.fallback || s.boss?.fallback);

/** a stand-in on screen is never shown under the real name */
export const whoName = (s: ReviewState) => (anyFallback(s) ? 'สำรอง' : (s.name ?? 'เซย์ริน'));

export function buildInfo(s: ReviewState) {
  return { heading: 'ข้อมูลบิลด์ทดสอบ', state: 'สถานะ: REVIEW ยังไม่อนุมัติ' + (anyFallback(s) ? ' · ใช้ไฟล์สำรอง' : ''), hero: s.hero?.text ?? '', boss: s.boss?.text ?? '' };
}
