// vendored from code-kit@0.145.0, src/ts/pure/progress-bar.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
// Origin: kuro-gamification `core/utils/progressBar.ts` (Welle 50).

/** A text progress bar of `width` cells: `█` for the part done, `░` for the rest. `pct` is a fraction (0…1), clamped to that range. */
export function progressBar(pct: number, width = 22): string {
  const clamped = Math.max(0, Math.min(1, pct));
  const filled = Math.round(clamped * width);
  return "█".repeat(filled) + "░".repeat(width - filled);
}
