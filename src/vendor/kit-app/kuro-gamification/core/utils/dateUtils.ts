// vendored from obsidian-kit@0.161.0, src/apps/kuro-gamification/core/utils/dateUtils.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Date utilities — today / format. Tagesrechnung und Prüfung liegen im Kit
   (`iso-date`: isCalendarDay, addDays, daysBetween, addMonths).
   ========================================================== */

import { localDate, localYearMonth } from '../../../../kit/local-stamp';

export function todayIso(now: Date = new Date()): string {
  return formatIso(now);
}

/** Lokaler Tag `YYYY-MM-DD` / Monat `YYYY-MM` — das Kit (`local-stamp`), nicht `toISOString`, das um Mitternacht den UTC-Vortag nennt. */
export const formatIso = localDate;
export const formatYearMonth = localYearMonth;
