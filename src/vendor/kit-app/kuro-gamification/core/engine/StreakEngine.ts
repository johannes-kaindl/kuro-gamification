// vendored from obsidian-kit@0.159.2, src/apps/kuro-gamification/core/engine/StreakEngine.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   StreakEngine — qualifying-day detection + freeze-token
   absorption. Pure: takes a Set of qualifying ISO dates.
   ========================================================== */
import type { KuroSettings, KuroStreakBonusTier } from '../types';
import { formatIso } from '../utils/dateUtils';
import { addDays, isCalendarDay, parseIsoDay } from '../../../../kit/iso-date';

export interface StreakInput {
  qualifyingDates: ReadonlySet<string>;
  /** Days the user marked as "no work" in the daily note (frontmatter). Neutral unless they qualify. */
  neutralDates?: ReadonlySet<string>;
  /** Today's date — pinned for testability. */
  today: Date;
  settings: KuroSettings;
}

export interface StreakResult {
  /** Current streak length (0 once a gap could not be bridged). */
  streak: number;
  /** Freeze tokens spent over the whole history. */
  freezeUsed: number;
  /** Bonus XP credited over the whole history; an ended streak keeps it. */
  bonus: number;
  /** Freeze tokens left in the current month. */
  tokensLeft: number;
}

/** `Date.getDay()` order, 0 = Sunday. */
const WEEKDAY_KEYS = [
  'streakDaySun', 'streakDayMon', 'streakDayTue', 'streakDayWed',
  'streakDayThu', 'streakDayFri', 'streakDaySat',
] as const;

/** `Date.getDay()` of a valid day text (0 = Sunday). */
function weekdayOf(day: string): number {
  const p = parseIsoDay(day);
  return p ? new Date(p.year, p.month - 1, p.day).getDay() : 0;
}

export class StreakEngine {
  /**
   * Forward replay from the first qualifying day to today — no stored state, so a
   * recompute never pays the same gap twice. Per day:
   *  - qualifying: streak +1, credit bonusFor(L) − bonusFor(L−1) (the sum of an
   *    unbroken streak equals bonusFor(L); an ended streak keeps it);
   *  - neutral (inactive weekday, marked day, or the running day): nothing happens;
   *  - otherwise a gap: a freeze token bridges it, else the streak starts over.
   * Tokens reset to the monthly allowance on the first of each month.
   */
  static compute(inp: StreakInput): StreakResult {
    const perMonth = inp.settings.streakFreezeTokensPerMonth;
    const none: StreakResult = { streak: 0, freezeUsed: 0, bonus: 0, tokensLeft: perMonth };
    if (!inp.settings.enableStreaks || inp.qualifyingDates.size === 0) return none;

    const [first = ''] = [...inp.qualifyingDates].sort();
    if (!isCalendarDay(first)) return none;

    const todayIso = formatIso(inp.today);
    const tiers = inp.settings.streakBonus;
    let streak = 0;
    let bonus = 0;
    let freezeUsed = 0;
    let tokens = perMonth;
    let month = first.slice(0, 7);

    // Calendar steps on day texts (kit `iso-date`), not on Dates: no clock-change day of 23/25 h.
    for (let ds = first; ds <= todayIso; ds = addDays(ds, 1)) {
      const ym = ds.slice(0, 7);
      if (ym !== month) {
        month = ym;
        tokens = perMonth;
      }
      if (inp.qualifyingDates.has(ds)) {
        streak++;
        bonus += StreakEngine.bonusFor(streak, tiers) - StreakEngine.bonusFor(streak - 1, tiers);
      } else if (ds === todayIso) {
        // the running day is neutral until midnight
      } else if (inp.neutralDates?.has(ds) || !inp.settings[WEEKDAY_KEYS[weekdayOf(ds)] ?? 'streakDaySun']) {
        // marked "no work" or an inactive weekday: neither counts nor breaks nor costs a token
      } else if (streak >= 1 && tokens > 0) {
        tokens--;
        freezeUsed++;
      } else {
        streak = 0;
      }
    }

    return { streak, freezeUsed, bonus, tokensLeft: tokens };
  }

  static bonusFor(streak: number, tiers: readonly KuroStreakBonusTier[]): number {
    if (streak <= 0) return 0;
    const sorted = [...tiers].sort((a, b) => b.from - a.from);
    for (const t of sorted) {
      if (streak >= t.from) return streak * t.xpPerDay;
    }
    return 0;
  }

  /** Returns the streak-label key for a given streak length. */
  static labelKey(streak: number): string {
    if (streak >= 30) return 'streak.label.30';
    if (streak >= 14) return 'streak.label.14';
    if (streak >= 7)  return 'streak.label.7';
    if (streak >= 3)  return 'streak.label.3';
    return 'streak.label.0';
  }
}
