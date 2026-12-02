import { setLang, t } from '../src/i18n';
import { en } from '../src/i18n/en';
import { de } from '../src/i18n/de';

describe('i18n.t', () => {
  beforeEach(() => setLang('de'));
  it('returns DE string for known key', () => {
    expect(t('plugin.name')).toBe('Kuro Gamification');
  });
  it('substitutes vars', () => {
    expect(t('status.streakDays', { n: 7 })).toBe('7 TAGE');
  });
  it('follows setLang', () => {
    setLang('en');
    expect(t('status.streakDays', { n: 7 })).toBe(en['status.streakDays']!.replace('{n}', '7'));
    expect(t('status.streakDays', { n: 7 })).not.toBe('7 TAGE');
  });
  it('returns key itself if both langs miss it', () => {
    expect(t('totally.unknown.key')).toBe('totally.unknown.key');
  });
  it('handles repeated var substitutions', () => {
    // status.todayLine has 4 vars
    const out = t('status.todayLine', { xp: 50, done: 5, total: 10, pct: 50 });
    expect(out).toBe('50 XP  (5/10 ✓ = 50%)');
  });
});

describe('i18n EN/DE parity', () => {
  it('en and de define the same keys', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(de).sort());
  });
});
