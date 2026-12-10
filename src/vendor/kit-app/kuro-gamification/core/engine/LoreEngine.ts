// vendored from obsidian-kit@0.145.0, src/apps/kuro-gamification/core/engine/LoreEngine.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
/* ==========================================================
   LoreEngine — fragment lookup by level. Pure.
   ========================================================== */
import type { KuroLoreFragment, KuroSettings, KuroSnapshot } from '../types';
import { defaultLore } from '../data/default-lore';

/** What a request for a lore fragment finds. Without `level` it is the fragment of the current level. A level above the current one is
 *  `locked`: the fragment is the reward for reaching it. The command „Show current lore fragment“ and the CLI action `lore` read this. */
export type LoreLookup =
  | { kind: 'no-snapshot' }
  | { kind: 'off' }
  | { kind: 'locked'; level: number; current: number }
  | { kind: 'no-fragment'; level: number; current: number }
  | { kind: 'ok'; level: number; current: number; fragment: KuroLoreFragment };

export class LoreEngine {
  static lookup(snapshot: Pick<KuroSnapshot, 'currentLevel'> | null, settings: KuroSettings, level?: number): LoreLookup {
    if (!snapshot) return { kind: 'no-snapshot' };
    if (!settings.enableLore) return { kind: 'off' };
    const current = snapshot.currentLevel.level;
    const wanted = level ?? current;
    if (wanted > current) return { kind: 'locked', level: wanted, current };
    const fragment = LoreEngine.fragmentForLevel(wanted, settings);
    return fragment
      ? { kind: 'ok', level: wanted, current, fragment }
      : { kind: 'no-fragment', level: wanted, current };
  }

  static fragmentForLevel(level: number, settings: KuroSettings): KuroLoreFragment | null {
    if (!settings.enableLore) return null;
    const pool = settings.customLore && settings.customLore.length > 0
      ? settings.customLore
      : defaultLore(settings.language);
    return pool.find((f) => f.level === level) ?? null;
  }

  static allFragmentsUpTo(level: number, settings: KuroSettings): KuroLoreFragment[] {
    if (!settings.enableLore) return [];
    const pool = settings.customLore && settings.customLore.length > 0
      ? settings.customLore
      : defaultLore(settings.language);
    return pool.filter((f) => f.level <= level).sort((a, b) => a.level - b.level);
  }
}
