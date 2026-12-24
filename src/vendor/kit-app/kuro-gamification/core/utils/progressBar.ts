// vendored from obsidian-kit@0.164.6, src/apps/kuro-gamification/core/utils/progressBar.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   ASCII progress bar — used inside <pre class="kuro-status">.
   ========================================================== */

import { getLang } from '../../../../kit/i18n';

export function progressBar(pct: number, width = 22): string {
  const clamped = Math.max(0, Math.min(1, pct));
  const filled = Math.round(clamped * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

/** Integer with the thousand-grouping of the interface language. */
export function fmtNum(n: number): string {
  return n.toLocaleString(getLang());
}
