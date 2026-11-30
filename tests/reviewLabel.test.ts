// DES-010 §11.4: one REVIEW label in the player's name row; the details move to the pause menu.
import { describe, it, expect } from 'vitest';
import { reviewTagStyle, whoName, buildInfo } from '../src/seyrin/reviewInfo.ts';

describe('REVIEW label (DES-010 §11.4)', () => {
  it('sizes follow S: font max(10, 11 S) px, 4 S px sideways padding / radius / gap; the box is 18 px tall with a 16 px line', () => {
    expect(reviewTagStyle(1)).toEqual({ fontPx: 11, padXPx: 4, radiusPx: 4, gapPx: 4, heightPx: 18, lineHeightPx: 16, color: '#FFC857', background: 'rgba(23, 21, 38, 0.9)', border: '1px solid #FFC857' });
    expect(reviewTagStyle(0.85).fontPx).toBe(10); // 9.35 -> the floor of 10
    expect(reviewTagStyle(1.25)).toMatchObject({ fontPx: 13.75, padXPx: 5, radiusPx: 5, gapPx: 5, heightPx: 18, lineHeightPx: 16 });
  });
  it('the name slot says "เซย์ริน" for the real file and "สำรอง" when any stand-in file is on screen', () => {
    expect(whoName({ hero: { text: 'a', fallback: false }, boss: { text: 'b', fallback: false } })).toBe('เซย์ริน');
    expect(whoName({ hero: { text: 'a', fallback: true }, boss: null })).toBe('สำรอง');
    // the title-card pick names the row; a stand-in still never shows under a real name
    expect(whoName({ hero: { text: 'a', fallback: false }, boss: null, name: 'นักเวท' })).toBe('นักเวท');
    expect(whoName({ hero: { text: 'a', fallback: true }, boss: null, name: 'นักเวท' })).toBe('สำรอง');
    expect(whoName({ hero: { text: 'a', fallback: false }, boss: { text: 'b', fallback: true } })).toBe('สำรอง');
    expect(whoName({ hero: null, boss: null })).toBe('เซย์ริน');
  });
  it('the pause menu text: heading, the review state, then the hero and boss lines as given; a missing boss line is left out', () => {
    expect(buildInfo({ hero: { text: 'เซย์ริน P1 (17 คลิป)', fallback: false }, boss: { text: 'บอส: ปูหิน C1', fallback: false } }))
      .toEqual({ heading: 'ข้อมูลบิลด์ทดสอบ', state: 'สถานะ: REVIEW ยังไม่อนุมัติ', hero: 'เซย์ริน P1 (17 คลิป)', boss: 'บอส: ปูหิน C1' });
    expect(buildInfo({ hero: null, boss: null })).toEqual({ heading: 'ข้อมูลบิลด์ทดสอบ', state: 'สถานะ: REVIEW ยังไม่อนุมัติ', hero: '', boss: '' });
    expect(buildInfo({ hero: { text: 'x', fallback: true }, boss: null }).state).toBe('สถานะ: REVIEW ยังไม่อนุมัติ · ใช้ไฟล์สำรอง');
  });
});
