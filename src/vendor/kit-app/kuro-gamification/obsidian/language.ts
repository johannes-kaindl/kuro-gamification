// vendored from obsidian-kit@0.131.0, src/apps/kuro-gamification/obsidian/language.ts — do not hand-edit; re-vendor via tools/sync-kit.sh
import type { Lang } from '../core/types';
import { pickLang } from '../../../kit/i18n';
import { readObsidianLanguage } from '../../../kit-obsidian/plugin-language';

/** Die Kuro-Sprache aus Obsidians Oberfläche: Regionalvarianten per Präfix, alles andere Englisch. */
export function detectLang(): Lang {
  return pickLang(readObsidianLanguage());
}
