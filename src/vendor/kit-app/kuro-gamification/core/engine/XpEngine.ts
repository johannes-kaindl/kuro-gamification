// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/core/engine/XpEngine.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   XpEngine — pure XP arithmetic per daily, per weekly,
   plus aggregation. No I/O — operates on plain data.
   Easy to unit-test.
   ========================================================== */
import type {
  KuroSettings, KuroXpAdjustment, KuroXpBreakdownRow, KuroLevel,
} from '../types';
import type { CheckboxStats } from '../utils/checkboxes';
import { parseNumeric } from '../../../../kit/num';
import { parseNumberFields } from '../utils/numberFields';
import { t } from '../i18n';
import { computeTaskNotesXp, pomodoroBonusSuppressed } from './TaskNotesXp';
import type { TaskNotesInput } from './TaskNotesXp';

export interface DailyInput {
  /** YYYY-MM-DD basename of the daily note. */
  date: string;
  stats: CheckboxStats;
  /** Frontmatter cache for the daily file. */
  frontmatter: Record<string, unknown>;
}

export interface WeeklyInput {
  /** YYYY-Www basename of the weekly note. */
  weekId: string;
  frontmatter: Record<string, unknown>;
}

export interface DailyXpResult {
  date: string;
  xp: number;
  rows: KuroXpBreakdownRow[];
}

export interface AggregateInput {
  dailies: readonly DailyInput[];
  weeklies: readonly WeeklyInput[];
  manualXp: readonly KuroXpAdjustment[];
  /** Optional: XP aus den TaskNotes-Quellen. Fehlt das Feld, bleibt alles wie bisher. */
  taskNotes?: TaskNotesInput;
  streakBonus: number;
  settings: KuroSettings;
}

export interface AggregateResult {
  totalXp: number;
  rows: KuroXpBreakdownRow[];
}

export class XpEngine {
  /** Compute a single daily's XP — pure. Returns rows for verbose breakdown. */
  static computeDaily(
    d: DailyInput,
    s: KuroSettings,
    opts?: { suppressPomodoroBonus?: boolean },
  ): DailyXpResult {
    const rows: KuroXpBreakdownRow[] = [];
    let xp = 0;

    if (s.enableXpFromCheckboxes && d.stats.done > 0) {
      const cb = d.stats.done * s.xpPerCheckbox;
      xp += cb;
      rows.push({
        source: t('xprow.checkboxes', { date: d.date }),
        amount: cb,
        reason: `${d.stats.done} ✓ × ${s.xpPerCheckbox} XP`,
      });
    }

    // Zahlenfelder im Notiz-Kopf (Einstellung `dailyNumberFields`) zählen wie erledigte Aufgaben.
    // `total` und damit der Abschlussbonus bleiben bei den Checkbox-Zeilen: ein Feld sagt nichts darüber, wie viele es hätten sein sollen.
    if (s.enableXpFromCheckboxes) {
      for (const f of parseNumberFields(s.dailyNumberFields)) {
        const n = Math.floor(parseNumeric(d.frontmatter[f.key]) ?? 0);
        if (n <= 0) continue;
        const amount = n * s.xpPerCheckbox;
        xp += amount;
        rows.push({
          source: t('xprow.numberField', { date: d.date }),
          amount,
          reason: `${f.key}: ${n} × ${s.xpPerCheckbox} XP`,
        });
      }
    }

    if (s.enableXpFromCheckboxes && d.stats.total > 0) {
      let bonus = 0;
      let label = '';
      if (d.stats.pct >= 0.9)        { bonus = s.bonusFor90pct; label = '90%+'; }
      else if (d.stats.pct >= 0.75)  { bonus = s.bonusFor75pct; label = '75%+'; }
      else if (d.stats.pct >= 0.5)   { bonus = s.bonusFor50pct; label = '50%+'; }
      if (bonus > 0) {
        xp += bonus;
        rows.push({
          source: t('xprow.completion', { date: d.date }),
          amount: bonus,
          reason: t('xprow.completionReason', { label }),
        });
      }
    }

    if (s.enableXpFromHabits) {
      for (const habit of s.habits) {
        if (d.frontmatter[habit.key] === true) {
          xp += habit.xp;
          rows.push({
            source: t('xprow.habit', { date: d.date }),
            amount: habit.xp,
            reason: habit.label,
          });
        }
      }
      const rawPomos = d.frontmatter[s.pomodoroFrontmatterKey];
      const pomos = Array.isArray(rawPomos) ? countCompletedPomodoros(rawPomos) : numFromFm(rawPomos);
      if (!opts?.suppressPomodoroBonus && pomos !== null && pomos >= s.pomodoroThreshold) {
        xp += s.pomodoroBonus;
        rows.push({
          source: t('xprow.pomodoros', { date: d.date }),
          amount: s.pomodoroBonus,
          reason: t('xprow.pomodorosReason', { n: pomos, threshold: s.pomodoroThreshold }),
        });
      }
    }

    return { date: d.date, xp, rows };
  }

  /** Compute a weekly's XP — review/planning. Pure. */
  static computeWeekly(w: WeeklyInput, s: KuroSettings): { xp: number; rows: KuroXpBreakdownRow[] } {
    if (!s.enableXpFromWeekly) return { xp: 0, rows: [] };
    const rows: KuroXpBreakdownRow[] = [];
    let xp = 0;
    if (w.frontmatter[s.weeklyReviewKey] === true) {
      xp += s.weeklyReviewXp;
      rows.push({
        source: t('xprow.review', { week: w.weekId }),
        amount: s.weeklyReviewXp,
        reason: `${s.weeklyReviewKey}: true`,
      });
    }
    if (w.frontmatter[s.weeklyPlanningKey] === true) {
      xp += s.weeklyPlanningXp;
      rows.push({
        source: t('xprow.planning', { week: w.weekId }),
        amount: s.weeklyPlanningXp,
        reason: `${s.weeklyPlanningKey}: true`,
      });
    }
    return { xp, rows };
  }

  /** Aggregate everything into a total + breakdown. */
  static aggregate(inp: AggregateInput): AggregateResult {
    const rows: KuroXpBreakdownRow[] = [];
    let total = 0;
    const suppressPomodoroBonus = pomodoroBonusSuppressed(inp.taskNotes);

    for (const d of inp.dailies) {
      const r = XpEngine.computeDaily(d, inp.settings, { suppressPomodoroBonus });
      total += r.xp;
      rows.push(...r.rows);
    }

    for (const w of inp.weeklies) {
      const r = XpEngine.computeWeekly(w, inp.settings);
      total += r.xp;
      rows.push(...r.rows);
    }

    if (inp.streakBonus > 0) {
      total += inp.streakBonus;
      rows.push({
        source: t('xprow.streak'),
        amount: inp.streakBonus,
        reason: t('xprow.streakReason'),
      });
    }

    for (const adj of inp.manualXp) {
      total += adj.amount;
      rows.push({
        source: t('xprow.manual', { date: adj.date }),
        amount: adj.amount,
        reason: adj.reason,
      });
    }

    if (inp.taskNotes) {
      const tn = computeTaskNotesXp(inp.taskNotes);
      total += tn.xp;
      rows.push(...tn.rows);
    }

    return { totalXp: total, rows };
  }

  /** Determine current + next level for a given XP value. */
  static levelForXp(xp: number, levels: readonly KuroLevel[]): {
    current: KuroLevel;
    next: KuroLevel | null;
    xpToNext: number;
    pctToNext: number;
  } {
    const sorted = [...levels].sort((a, b) => a.xp - b.xp);
    const [lowest] = sorted;
    if (!lowest) {
      const fallback: KuroLevel = { level: 1, title: 'NULL', xp: 0 };
      return { current: fallback, next: null, xpToNext: 0, pctToNext: 1 };
    }
    let current = lowest;
    for (const l of sorted) {
      if (xp >= l.xp) current = l;
      else break;
    }
    const idx = sorted.indexOf(current);
    const next = idx >= 0 ? sorted[idx + 1] ?? null : null;
    const xpToNext = next ? Math.max(0, next.xp - xp) : 0;
    const pctToNext = next
      ? (xp - current.xp) / Math.max(1, next.xp - current.xp)
      : 1;
    return { current, next, xpToNext, pctToNext };
  }
}

/**
 * Counts completed work sessions in a TaskNotes daily-notes pomodoro session array
 * (`pomodoroStorageLocation: "daily-notes"`). Breaks and interrupted/unfinished
 * sessions don't count.
 */
function countCompletedPomodoros(sessions: unknown[]): number {
  let count = 0;
  for (const entry of sessions) {
    if (
      typeof entry === 'object' && entry !== null
      && (entry as Record<string, unknown>).type === 'work'
      && (entry as Record<string, unknown>).completed === true
    ) {
      count += 1;
    }
  }
  return count;
}

function numFromFm(v: unknown): number | null {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}
