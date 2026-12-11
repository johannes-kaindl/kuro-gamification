// vendored from obsidian-kit@0.149.0, src/apps/kuro-gamification/core/utils/seededRandom.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   Deterministic Seeded RNG — sin-based PRNG from Kuro spec.
   Same seed → same sequence. Used for stable loot options.
   ========================================================== */

export function seededRandom(seed: number): number {
  const x = Math.sin(seed + 1) * 10000;
  return x - Math.floor(x);
}

export function seededShuffle<T>(arr: readonly T[], seed: number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(seededRandom(seed + i) * (i + 1));
    // Tausch über „splice“: er hält auch Einträge mit dem Wert „undefined“ und braucht keine Zusicherung unter noUncheckedIndexedAccess.
    const head = out.slice(i, i + 1);
    out.splice(i, 1, ...out.slice(j, j + 1));
    out.splice(j, 1, ...head);
  }
  return out;
}
