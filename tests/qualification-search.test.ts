import { describe, expect, it } from 'vitest';
import {
  launchQualifications,
  searchQualifications,
} from '../packages/schema/src/qualifications.js';

function slugsFor(query: string): string[] {
  return searchQualifications(launchQualifications, query).map(
    (result) => result.slug,
  );
}

describe('searchQualifications', () => {
  // P0-5: the audit found these two returned zero results in production.
  it.each([
    ['宅建士', 'takken'],
    ['宅建', 'takken'],
    ['FP技能士', 'fp'],
    ['FP', 'fp'],
    ['ＦＰ技能士', 'fp'],
    ['ファイナンシャル・プランニング技能検定', 'fp'],
  ])('matches %s to %s', (query, slug) => {
    expect(slugsFor(query)).toContain(slug);
  });

  it.each([
    ['ITパス', 'it-passport'],
    ['基本情報', 'fundamental-it-engineer'],
    ['電工2種', 'electrician-second'],
    ['電工二種', 'electrician-second'],
    ['簿記', 'bookkeeping'],
    ['賃貸経営管理士', 'chintai-kanrishi'],
    ['貸金主任者', 'kashikin-shuninsha'],
    ['マンション管理士', 'mansion-kanrishi'],
    ['介護福祉士', 'kaigo-fukushishi'],
    ['通関士', 'tsukanshi'],
    ['危険物', 'kikenbutsu-otsu-4'],
  ])('keeps the existing alias %s working for %s', (query, slug) => {
    expect(slugsFor(query)).toContain(slug);
  });

  it('returns nothing for an unrelated query', () => {
    expect(slugsFor('存在しない資格')).toEqual([]);
  });

  it('ignores surrounding whitespace', () => {
    expect(slugsFor('  宅建士  ')).toContain('takken');
  });
});
