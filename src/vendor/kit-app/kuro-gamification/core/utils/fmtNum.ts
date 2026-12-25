// vendored from obsidian-kit@0.168.0, src/apps/kuro-gamification/core/utils/fmtNum.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import { getLang } from '../../../../kit/i18n';

/** Integer with the thousand-grouping of the interface language. */
export function fmtNum(n: number): string {
  return n.toLocaleString(getLang());
}
